import assert from 'node:assert/strict';
import { parseLegacyRobotsTxt, parseRobotsTxt, robotsFailurePolicy } from '../../lib/robots-policy.mjs';

const groupedAgents = parseRobotsTxt(`
User-agent: *
User-agent: bingbot
Disallow: /privado
`);
assert.equal(groupedAgents.isAllowed(new URL('https://example.test/privado')), false, 'adjacent User-agent lines share one group');
assert.equal(groupedAgents.isAllowed(new URL('https://example.test/publico')), true);

const wildcards = parseRobotsTxt(`
User-agent: *
Disallow: /*.pdf$
Disallow: /*?sesion
Allow: /publico/*.pdf$
`);
assert.equal(wildcards.isAllowed(new URL('https://example.test/informe.pdf')), false, 'the end-anchor wildcard must block PDFs');
assert.equal(wildcards.isAllowed(new URL('https://example.test/informe.pdf?version=1')), true, 'the end anchor must not match an added query string');
assert.equal(wildcards.isAllowed(new URL('https://example.test/publico/informe.pdf')), true, 'a more-specific Allow wins');
assert.equal(wildcards.isAllowed(new URL('https://example.test/acceso?sesion=abc')), false, 'a wildcard query rule must apply');

const specificity = parseRobotsTxt(`
User-agent: WebReadabilityRadar
Disallow: /privado
Allow: /privado/lectura-publica
Crawl-delay: 1.5
Sitemap: https://example.test/sitemap.xml
`);
assert.equal(specificity.isAllowed(new URL('https://example.test/privado')), false);
assert.equal(specificity.isAllowed(new URL('https://example.test/privado/lectura-publica')), true);
assert.equal(specificity.crawlDelayMs, 1500);
assert.deepEqual(specificity.sitemapUrls, ['https://example.test/sitemap.xml']);

assert.equal(robotsFailurePolicy(new Error('HTTP 404')).isAllowed(new URL('https://example.test/')), true, '4xx robots retrieval can proceed under RFC 9309');
assert.equal(robotsFailurePolicy(new Error('HTTP 503')).isAllowed(new URL('https://example.test/')), false, '5xx robots retrieval must pause crawling');
assert.equal(robotsFailurePolicy(new Error('FETCH_TIMEOUT')).isAllowed(new URL('https://example.test/')), false, 'a network failure must pause crawling');
assert.equal(robotsFailurePolicy(new Error('HTTP 503'), { permitWhenUnreachable: true }).isAllowed(new URL('https://example.test/')), true, 'the local high-coverage mode can continue when robots retrieval fails');
assert.equal(robotsFailurePolicy(new Error('FETCH_TIMEOUT'), { permitWhenUnreachable: true }).status, 'unreachable_permitted');

const legacyBasic = parseLegacyRobotsTxt(`
User-agent: *
Disallow: /privado
Allow: /privado/lectura-publica
Crawl-delay: 10
`);
assert.equal(legacyBasic.isAllowed(new URL('https://example.test/privado')), false, 'the legacy local policy keeps simple path-prefix Disallow rules');
assert.equal(legacyBasic.isAllowed(new URL('https://example.test/privado/lectura-publica')), true, 'the longer simple Allow prefix wins in the legacy local policy');
assert.equal(legacyBasic.crawlDelayMs, 0, 'the legacy local policy does not apply Crawl-delay');

const legacyGrouped = parseLegacyRobotsTxt(`
User-agent: *
User-agent: bingbot
Disallow: /privado
Disallow: /*.pdf$
`);
assert.equal(legacyGrouped.isAllowed(new URL('https://example.test/privado')), true, 'the legacy local policy retains the pre-23-November one-agent-per-group behavior');
assert.equal(legacyGrouped.isAllowed(new URL('https://example.test/informe.pdf')), true, 'the legacy local policy does not interpret wildcard/end-anchor rules');

console.log('PASS: RFC robots parsing, failure policies, and the separately documented pre-23-November legacy local-discovery compatibility policy.');
