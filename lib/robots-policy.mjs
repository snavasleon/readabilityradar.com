// RFC 9309-oriented robots.txt parsing.  It deliberately stays dependency-free
// so the local edition can be packaged as one executable.

const DEFAULT_CRAWLER_TOKEN = 'webreadabilityradar/1.1.16';

function uniqueSitemapUrls(values) {
  const seen = new Set();
  const result = [];
  for (const value of values) {
    try {
      const url = new URL(value);
      url.hash = '';
      if (seen.has(url.href)) continue;
      seen.add(url.href);
      result.push(url.href);
    } catch {
      // A malformed Sitemap directive is ignored rather than making the whole
      // policy unusable.
    }
  }
  return result;
}

function ruleMatcher(value) {
  const source = String(value ?? '').trim();
  const anchored = source.endsWith('$');
  const pattern = anchored ? source.slice(0, -1) : source;
  const expression = [...pattern].map((character) => {
    if (character === '*') return '.*';
    return /[\\^$.*+?()[\]{}|]/u.test(character) ? `\\${character}` : character;
  }).join('');
  return {
    match: new RegExp(`^${expression}${anchored ? '$' : ''}`, 'u'),
    // RFC 9309 resolves competing rules by the most specific match. Wildcards
    // do not add specificity; an Allow wins a tie.
    specificity: [...pattern].filter(character => character !== '*').length,
  };
}

function selectedGroups(groups, crawlerToken) {
  const token = String(crawlerToken || DEFAULT_CRAWLER_TOKEN).toLowerCase();
  const matches = groups.map((group) => ({
    group,
    specificity: Math.max(...group.agents
      .filter(agent => agent !== '*' && token.includes(agent))
      .map(agent => agent.length), 0),
  }));
  const best = Math.max(...matches.map(match => match.specificity), 0);
  if (best > 0) return matches.filter(match => match.specificity === best).map(match => match.group);
  return groups.filter(group => group.agents.includes('*'));
}

export function parseRobotsTxt(text, { crawlerToken = DEFAULT_CRAWLER_TOKEN } = {}) {
  const groups = [];
  const sitemapUrls = [];
  let current = null;

  for (const rawLine of String(text ?? '').split(/\r?\n/u)) {
    const line = rawLine.replace(/#.*/u, '').trim();
    if (!line) continue;
    const match = line.match(/^([^:]+):\s*(.*)$/u);
    if (!match) continue;
    const key = match[1].trim().toLowerCase();
    const value = match[2].trim();
    if (key === 'sitemap' && value) {
      sitemapUrls.push(value);
      continue;
    }
    if (key === 'user-agent' && value) {
      // Adjacent User-agent fields belong to the same group.  A new group
      // begins only after the previous group has received a directive.
      if (!current || current.hasDirectives) {
        current = { agents: [], rules: [], crawlDelays: [], hasDirectives: false };
        groups.push(current);
      }
      current.agents.push(value.toLowerCase());
      continue;
    }
    if (!current) continue;
    if (key === 'allow' || key === 'disallow') {
      current.hasDirectives = true;
      // An empty Disallow means "allow all" and must not become a catch-all
      // prohibition.
      if (value) current.rules.push({ allow: key === 'allow', path: value, ...ruleMatcher(value) });
      continue;
    }
    if (key === 'crawl-delay') {
      current.hasDirectives = true;
      const seconds = Number(value.replace(',', '.'));
      if (Number.isFinite(seconds) && seconds >= 0) current.crawlDelays.push(seconds * 1000);
    }
  }

  const active = selectedGroups(groups, crawlerToken);
  const rules = active.flatMap(group => group.rules);
  const crawlDelayMs = active.flatMap(group => group.crawlDelays).reduce((maximum, value) => Math.max(maximum, value), 0);

  return {
    available: true,
    status: 'available',
    sitemapUrls: uniqueSitemapUrls(sitemapUrls),
    crawlDelayMs,
    isAllowed(url) {
      const target = url instanceof URL ? url : new URL(url);
      const path = `${target.pathname}${target.search}`;
      const matching = rules.filter(rule => rule.match.test(path));
      if (!matching.length) return true;
      matching.sort((left, right) => right.specificity - left.specificity || Number(right.allow) - Number(left.allow));
      return matching[0].allow;
    },
  };
}

// Compatibility parser used exclusively by the Windows complete-domain
// edition. It reproduces the broad discovery behaviour shipped through
// 23 November 2026: one User-agent per group, simple path-prefix matching,
// and no support for wildcard/end-anchor or Crawl-delay directives. Keep the
// RFC-oriented parser above as the default reusable implementation.
export function parseLegacyRobotsTxt(text, { crawlerToken = 'webreadabilityradar' } = {}) {
  const groups = [];
  const sitemapUrls = [];
  let current = null;

  for (const rawLine of String(text ?? '').split(/\r?\n/u)) {
    const line = rawLine.replace(/#.*/u, '').trim();
    if (!line) continue;
    const match = line.match(/^([^:]+):\s*(.*)$/u);
    if (!match) continue;
    const key = match[1].trim().toLowerCase();
    const value = match[2].trim();
    if (key === 'sitemap' && value) {
      sitemapUrls.push(value);
      continue;
    }
    if (key === 'user-agent' && value) {
      current = { agents: [value.toLowerCase()], rules: [] };
      groups.push(current);
      continue;
    }
    if ((key === 'allow' || key === 'disallow') && current && value) {
      current.rules.push({ allow: key === 'allow', path: value });
    }
  }

  const token = String(crawlerToken).toLowerCase();
  const exact = groups.filter(group => group.agents.includes(token));
  const wildcard = groups.filter(group => group.agents.includes('*'));
  const rules = (exact.length ? exact : wildcard).flatMap(group => group.rules);

  return {
    available: true,
    status: 'legacy_available',
    sitemapUrls: uniqueSitemapUrls(sitemapUrls),
    crawlDelayMs: 0,
    isAllowed(url) {
      const target = url instanceof URL ? url : new URL(url);
      const path = `${target.pathname}${target.search}`;
      const matching = rules.filter(rule => path.startsWith(rule.path));
      if (!matching.length) return true;
      matching.sort((left, right) => right.path.length - left.path.length || Number(right.allow) - Number(left.allow));
      return matching[0].allow;
    },
  };
}

export function robotsFailurePolicy(error, { permitWhenUnreachable = false } = {}) {
  const message = error instanceof Error ? error.message : String(error ?? '');
  const statusCode = Number(message.match(/\bHTTP\s+(\d{3})\b/i)?.[1] ?? 0);
  // RFC 9309 permits access when robots.txt is unavailable because of a client
  // error (4xx). The caller can explicitly choose the legacy local-crawler
  // fallback on a 5xx, timeout or DNS error: continue discovery while still
  // respecting every rule that was successfully retrieved.
  const clientError = statusCode >= 400 && statusCode < 500;
  const permitted = clientError || permitWhenUnreachable;
  return {
    available: false,
    status: clientError ? 'unavailable_4xx' : permitWhenUnreachable ? 'unreachable_permitted' : 'unreachable',
    statusCode: statusCode || null,
    sitemapUrls: [],
    crawlDelayMs: 0,
    isAllowed: () => permitted,
  };
}
