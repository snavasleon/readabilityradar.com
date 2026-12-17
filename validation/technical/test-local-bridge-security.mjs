import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { createServer } from 'node:http';
import net from 'node:net';
import { createHash } from 'node:crypto';
import { setTimeout as wait } from 'node:timers/promises';
import { processingFingerprintMaterial } from '../../public/core/readability-core.mjs';

const serverSource = await fs.readFile(new URL('../../server.mjs', import.meta.url), 'utf8');
const publicAppSource = await fs.readFile(new URL('../../public/app.js', import.meta.url), 'utf8');
const canonicalCoreSource = await fs.readFile(new URL('../../public/core/readability-core.mjs', import.meta.url), 'utf8');
const packagedServerFingerprint = await fs.readFile(new URL('../../public/core/server-fingerprint.txt', import.meta.url), 'utf8');
assert.equal(packagedServerFingerprint, serverSource, 'the packaged server fingerprint must remain byte-identical to server.mjs');
assert.match(serverSource, /!requestPolicy\.publicBridge && \(exactPageMode \|\| dynamicSignals\.shouldRender\)/u);
assert.match(serverSource, /static_public_bridge/u);
assert.match(serverSource, /open the local edition directly to render JavaScript-only content/u);
assert.match(serverSource, /getCACertificates\('system'\)/u, 'the Windows local edition must incorporate trusted system certificates');
assert.match(serverSource, /certificateAuthorities\.push\(\.\.\.getCACertificates\('bundled'\)\)/u, 'bundled Node certificates must remain in the trust set');
assert.match(serverSource, /certificateAuthorities\.push\(\.\.\.getCACertificates\('system'\)\)/u, 'system certificates must supplement, not replace, bundled Node certificates');
assert.match(serverSource, /windowsRootCertificates\(\)/u, 'the packaged Windows edition must fall back to Windows root certificates when Node cannot expose the full system store');
assert.match(serverSource, /Cert:\\\\CurrentUser\\\\Root,Cert:\\\\LocalMachine\\\\Root/u, 'the fallback must only read trusted Windows root stores');
assert.doesNotMatch(serverSource, /rejectUnauthorized\s*:\s*false/u, 'the certificate fallback must never disable TLS verification');
assert.match(serverSource, /fetchWindowsTrustedText\(/u, 'the Windows edition must have a Schannel fallback for a packaged Node certificate-store failure');
assert.match(serverSource, /--resolve/u, 'the Windows certificate fallback must pin curl to the address already resolved by Node');
assert.match(serverSource, /--noproxy/u, 'the Windows certificate fallback must not route a pinned local crawl through a proxy');
assert.doesNotMatch(serverSource, /--insecure|\s-k(?:['",\s]|$)/u, 'the Windows certificate fallback must never suppress curl certificate checks');
assert.match(serverSource, /setDefaultCACertificates\(trusted\)/u, 'the merged certificate authorities must become the runtime default');
assert.match(serverSource, /fetchSystemTrustedText\(/u, 'local crawling must explicitly use the system-trusted HTTPS requester when available');
assert.match(serverSource, /ca: trustedCertificateAuthorities/u, 'the pinned HTTPS requester must receive the trusted certificate authorities explicitly');
assert.match(serverSource, /options\?\.all[\s\S]*\[\{ address, family \}\]/u, 'the pinned DNS lookup must return the array shape Node requests for automatic family selection');
assert.match(serverSource, /parseLegacyRobotsTxt/u, 'the local complete-domain engine must use the documented pre-23-November high-coverage compatibility policy');
assert.match(serverSource, /fetchLegacyRobotsPolicy/u, 'the local complete-domain engine must retrieve the legacy-compatible robots policy');
assert.match(serverSource, /robotsFailurePolicy\(error, LOCAL_PERMISSIVE_ROBOTS_FALLBACK\)/u, 'the local complete-domain engine must retain its documented permissive robots fallback');
assert.match(serverSource, /maxAnalysisConcurrency: 8/u, 'the local complete-domain engine must retain high-coverage parallel processing');
assert.match(serverSource, /minHostRequestIntervalMs: 0/u, 'the local complete-domain engine must not impose an extra interval beyond a declared Crawl-delay');
assert.match(publicAppSource, /window\.location\.assign\(base\)/u, 'the public page must hand complete-domain work to the local edition');
assert.match(publicAppSource, /checkLocalEngine\.addEventListener\('click', \(\) => void openLocalEdition\(\)\)/u);
assert.doesNotMatch(publicAppSource, /watchForLocalEngine|localEngineWatcher|localEngineChecking/u, 'the public page must not probe loopback automatically before a user action');

async function availablePort() {
  const server = net.createServer();
  server.listen(0, '127.0.0.1');
  await once(server, 'listening');
  const port = server.address().port;
  server.close();
  await once(server, 'close');
  return port;
}

async function waitForServer(child, port) {
  const deadline = Date.now() + 10_000;
  while (Date.now() < deadline) {
    try {
      const response = await fetch(`http://127.0.0.1:${port}/api/bridge-status`);
      if (response.ok) return;
    } catch {
      // The process is still binding its local port.
    }
    await wait(50);
  }
  throw new Error('Timed out while starting the local bridge test server.');
}

const port = await availablePort();
const child = spawn(process.execPath, ['server.mjs', '--port', String(port)], {
  cwd: new URL('../../', import.meta.url),
  stdio: ['ignore', 'pipe', 'pipe'],
  windowsHide: true,
});
let stderr = '';
child.stderr.on('data', chunk => { stderr += chunk; });
let unavailableRobotsFixture;
let legacyRobotsFixture;

try {
  await waitForServer(child, port);
  const base = `http://127.0.0.1:${port}`;
  const index = await fetch(`${base}/`);
  const indexHtml = await index.text();
  assert.equal(index.status, 200);
  assert.doesNotMatch(indexHtml, /challenges\.cloudflare\.com/i);
  const core = await fetch(`${base}/core/readability-core.browser.js`);
  assert.match(core.headers.get('content-type') || '', /^text\/javascript/i);
  const coreSource = await core.text();
  assert.equal(coreSource, canonicalCoreSource, 'the browser module must remain byte-identical to the canonical shared core');
  for (const language of ['es', 'en']) {
    const demo = await fetch(`${base}/demo/${language}`);
    assert.equal(demo.status, 200, `local /demo/${language}`);
    assert.match(await demo.text(), new RegExp(`<html lang="${language}"`, 'i'));
  }
  const dictionaryResponse = await fetch(`${base}/api/dictionary?language=es`);
  assert.equal(dictionaryResponse.status, 200);
  const spanishDictionary = await dictionaryResponse.json();

  const bridgePreflight = await fetch(`${base}/api/analyze`, {
    method: 'OPTIONS',
    headers: {
      origin: 'https://readabilityradar.com',
      'access-control-request-method': 'POST',
      'access-control-request-headers': 'content-type',
      'access-control-request-private-network': 'true',
    },
  });
  assert.equal(bridgePreflight.status, 204);
  assert.equal(bridgePreflight.headers.get('access-control-allow-origin'), 'https://readabilityradar.com');
  assert.match(bridgePreflight.headers.get('access-control-allow-methods') || '', /POST/u);
  assert.match(bridgePreflight.headers.get('access-control-allow-headers') || '', /content-type/u);
  assert.equal(bridgePreflight.headers.get('access-control-allow-private-network'), 'true');

  for (const input of [
    `http://127.0.0.1:${port}/demo/es`,
    `http://localhost:${port}/demo/es`,
    `http://[::1]:${port}/demo/es`,
    'http://192.168.1.1/',
    'http://169.254.169.254/latest/meta-data',
  ]) {
    const response = await fetch(`${base}/api/analyze`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', origin: 'https://readabilityradar.com' },
      body: JSON.stringify({ language: 'es', scope: 'page', input, minWords: 20, minFragmentWords: 10 }),
    });
    assert.equal(response.status, 400, input);
    assert.equal(response.headers.get('access-control-allow-origin'), 'https://readabilityradar.com');
    assert.match((await response.json()).error, /public http\(s\)/i);
  }

  const queuedPrivateTarget = await fetch(`${base}/api/analyze`, {
    method: 'POST',
    headers: { 'content-type': 'application/json', origin: 'https://readabilityradar.com' },
    body: JSON.stringify({ background: true, language: 'es', scope: 'page', input: `http://127.0.0.1:${port}/demo/es` }),
  });
  assert.equal(queuedPrivateTarget.status, 400, 'background jobs must reject a private target before queuing');

  const exactLocalPage = await fetch(`${base}/api/analyze`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({
      language: 'es',
      scope: 'page',
      maxPages: 'all',
      input: `${base}/demo/es`,
      minWords: 20,
      minFragmentWords: 10,
    }),
  });
  const exactLocalPageResult = await exactLocalPage.json();
  assert.equal(exactLocalPage.status, 200);
  assert.equal(exactLocalPageResult.pages[0].status, 'analyzed');
  assert.equal(exactLocalPageResult.criteria.analysisTimeBudgetMs, null);
  assert.equal(exactLocalPageResult.criteria.maxPagesLabel, 'URL exacta o HTML local');

  const local = await fetch(`${base}/api/analyze`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({
      language: 'es',
      scope: 'page',
      maxPages: 'all',
      htmlInput: '<html lang="es"><body><p>Este texto de prueba tiene suficientes palabras para demostrar que el análisis local sigue funcionando correctamente después de proteger el puente de la web pública.</p></body></html>',
      minWords: 20,
      minFragmentWords: 10,
    }),
  });
  const result = await local.json();
  assert.equal(local.status, 200);
  assert.equal(result.pages[0].status, 'analyzed');
  assert.equal(result.syllableValidation.matchesCurrentProcessing, true);
  assert.equal(result.syllableValidation.matchesCurrentServer, true);
  assert.equal(result.criteria.analysisTimeBudgetMs, null, 'an exact local page must not inherit the 30-second multi-page deadline');
  assert.equal(result.criteria.maxPagesLabel, 'URL exacta o HTML local');
  const expectedProcessingHash = createHash('sha256')
    .update(processingFingerprintMaterial(coreSource, spanishDictionary))
    .digest('hex');
  assert.equal(result.syllableValidation.data.processing_sha256, expectedProcessingHash);

  const mixedLanguage = await fetch(`${base}/api/analyze`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({
      language: 'en',
      scope: 'page',
      maxPages: 'all',
      htmlInput: '<main><p>Este contenido en español explica la investigación universitaria y los estudiantes con palabras suficientes para una comprobación metodológica clara.</p><p>This English paragraph contains enough words to be eligible for a full readability calculation and makes the page linguistically mixed for testing.</p></main>',
      minWords: 20,
      minFragmentWords: 10,
    }),
  });
  const mixedResult = await mixedLanguage.json();
  assert.equal(mixedLanguage.status, 200);
  assert.equal(mixedResult.pages[0].status, 'discarded');
  assert.equal(mixedResult.pages[0].exclusionCategory, 'language');
  assert.equal(mixedResult.pages[0].score, null);
  assert.equal(mixedResult.pages[0].fragments.length, 0);

  const frenchLanguage = await fetch(`${base}/api/analyze`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({
      language: 'es',
      scope: 'page',
      maxPages: 'all',
      htmlInput: '<html lang="fr"><main><p>Ce paragraphe en français explique la recherche universitaire avec des étudiants, des résultats et des exemples suffisamment détaillés pour une vérification claire.</p></main></html>',
      minWords: 20,
      minFragmentWords: 10,
    }),
  });
  const frenchResult = await frenchLanguage.json();
  assert.equal(frenchLanguage.status, 200);
  assert.equal(frenchResult.pages[0].status, 'discarded');
  assert.equal(frenchResult.pages[0].exclusionCategory, 'language');
  assert.equal(frenchResult.pages[0].extraction.detectedPageLanguage, 'fr');
  assert.equal(frenchResult.summary.analyzed, 0);

  // The complete-domain edition retains broad compatibility behaviour when
  // robots.txt cannot be retrieved. Exercise that real server path with a
  // temporary local site; detailed parser behaviour is tested below and in
  // test-robots-policy.mjs.
  unavailableRobotsFixture = createServer((request, response) => {
    if (request.url === '/robots.txt') {
      response.writeHead(503, { 'content-type': 'text/plain' });
      response.end('Temporary robots service failure');
      return;
    }
    if (request.url === '/sitemap.xml') {
      response.writeHead(200, { 'content-type': 'application/xml' });
      response.end(`<?xml version="1.0"?><urlset><url><loc>http://127.0.0.1:${unavailableRobotsFixture.address().port}/from-sitemap</loc></url></urlset>`);
      return;
    }
    response.writeHead(200, { 'content-type': 'text/html; charset=utf-8' });
    response.end('<main><p>This test page has enough English content for the local complete-domain discovery check and links to a second public-style page.</p><a href="/from-link">More information</a></main>');
  });
  unavailableRobotsFixture.listen(0, '127.0.0.1');
  await once(unavailableRobotsFixture, 'listening');
  const fixturePort = unavailableRobotsFixture.address().port;
  const permissiveDomain = await fetch(`${base}/api/analyze`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({
      language: 'en',
      scope: 'domain',
      input: `http://127.0.0.1:${fixturePort}/`,
      estimateOnly: true,
      maxPages: 'all',
      minWords: 20,
      minFragmentWords: 10,
    }),
  });
  const permissiveResult = await permissiveDomain.json();
  assert.equal(permissiveDomain.status, 200);
  assert.equal(permissiveResult.domains[0].robotsStatus, 'unreachable_permitted');
  assert.ok(permissiveResult.summary.candidates >= 2, 'the local crawler must continue through sitemap/internal-link discovery after robots retrieval fails');
  assert.equal(permissiveResult.summary.eligibleCandidates, permissiveResult.summary.candidates);

  // The user-selected Windows complete-domain edition intentionally retains
  // the pre-23-November broad discovery semantics for a readable robots.txt:
  // simple prefix rules apply, while adjacent-agent groups and wildcard/end
  // anchors do not narrow the candidate set.
  legacyRobotsFixture = createServer((request, response) => {
    if (request.url === '/robots.txt') {
      response.writeHead(200, { 'content-type': 'text/plain' });
      response.end('User-agent: *\nUser-agent: bingbot\nDisallow: /private\nDisallow: /*.pdf$\nCrawl-delay: 20\n');
      return;
    }
    if (request.url === '/sitemap.xml') {
      response.writeHead(200, { 'content-type': 'application/xml' });
      response.end(`<?xml version="1.0"?><urlset><url><loc>http://127.0.0.1:${legacyRobotsFixture.address().port}/private</loc></url><url><loc>http://127.0.0.1:${legacyRobotsFixture.address().port}/report.pdf</loc></url></urlset>`);
      return;
    }
    response.writeHead(200, { 'content-type': 'text/html; charset=utf-8' });
    response.end('<main><p>This test page has enough English content for a legacy high-coverage discovery check and links to pages that modern robots directives would exclude.</p><a href="/private">Private-style link</a><a href="/report.pdf">Report</a></main>');
  });
  legacyRobotsFixture.listen(0, '127.0.0.1');
  await once(legacyRobotsFixture, 'listening');
  const legacyPort = legacyRobotsFixture.address().port;
  const legacyDomain = await fetch(`${base}/api/analyze`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({
      language: 'en',
      scope: 'domain',
      input: `http://127.0.0.1:${legacyPort}/`,
      estimateOnly: true,
      maxPages: 'all',
      minWords: 20,
      minFragmentWords: 10,
    }),
  });
  const legacyResult = await legacyDomain.json();
  assert.equal(legacyDomain.status, 200);
  assert.equal(legacyResult.domains[0].robotsStatus, 'legacy_available');
  assert.ok(legacyResult.summary.candidates >= 3, 'the legacy-compatible local crawler must retain sitemap and internal-link candidates despite grouped/wildcard directives');
  assert.equal(legacyResult.summary.eligibleCandidates, legacyResult.summary.candidates);
  console.log('PASS: local edition avoids Turnstile, serves shared demos and the shared module, keeps exact pages outside the legacy multi-page deadline, blocks public-web requests to private network targets, sends a CORS-compatible loopback preflight response, keeps JavaScript rendering out of public-site bridge requests, hands complete-domain work to the directly opened local edition, and retains the documented pre-23-November broad discovery behaviour.');
} finally {
  if (unavailableRobotsFixture?.listening) {
    unavailableRobotsFixture.close();
    await once(unavailableRobotsFixture, 'close');
  }
  if (legacyRobotsFixture?.listening) {
    legacyRobotsFixture.close();
    await once(legacyRobotsFixture, 'close');
  }
  child.kill();
  await Promise.race([once(child, 'exit'), wait(2_000)]);
  if (stderr) process.stderr.write(stderr);
}
