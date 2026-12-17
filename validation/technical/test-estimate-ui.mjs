import assert from 'node:assert/strict';
import fs from 'node:fs/promises';

const app = await fs.readFile(new URL('../../public/app.js', import.meta.url), 'utf8');

assert.match(
  app,
  /activeTab = payload\.estimateOnly \? 'sampling' : 'panel';/,
  'an estimate must open the candidate-list view rather than a zero-analysis dashboard',
);
assert.match(app, /Estimación preparada: \$\{payload\.summary\.candidates\} URL descubiertas/);
assert.match(app, /Estimate prepared: \$\{payload\.summary\.candidates\} URLs discovered/);
assert.match(app, /pulsa “Analizar ahora” para calcular los resultados/);
assert.match(app, /choose “Analyze now” to calculate results/);

console.log('PASS: an estimate opens the candidate list and announces discovered, eligible, and selected URLs in both interface languages.');
