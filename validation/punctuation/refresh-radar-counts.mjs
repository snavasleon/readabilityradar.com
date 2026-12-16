import fs from 'node:fs/promises';
import { loadCore } from '../technical/load-core.mjs';

const file = new URL('external-results-template.csv', import.meta.url);
const countColumn = 'recuento de Radar';

function parseCsv(text) {
  const rows = [];
  let row = [];
  let value = '';
  let quoted = false;
  for (let index = 0; index < text.length; index += 1) {
    const character = text[index];
    if (quoted && character === '"' && text[index + 1] === '"') { value += '"'; index += 1; }
    else if (character === '"') quoted = !quoted;
    else if (!quoted && character === ',') { row.push(value); value = ''; }
    else if (!quoted && (character === '\n' || character === '\r')) {
      if (character === '\r' && text[index + 1] === '\n') index += 1;
      row.push(value); rows.push(row); row = []; value = '';
    } else value += character;
  }
  if (row.length || value) { row.push(value); rows.push(row); }
  const [headers, ...records] = rows;
  return {
    headers,
    records: records.filter(record => record.length === headers.length).map(record => Object.fromEntries(headers.map((header, index) => [header, record[index]]))),
  };
}

const quote = value => `"${String(value ?? '').replaceAll('"', '""')}"`;
const { core } = await loadCore();
const source = await fs.readFile(file, 'utf8');
const hasByteOrderMark = source.startsWith('\uFEFF');
const { headers, records } = parseCsv(source.replace(/^\uFEFF/, ''));
if (!headers.includes(countColumn)) throw new Error(`Missing ${countColumn} column.`);
for (const row of records) {
  if (!['es', 'en'].includes(row.idioma)) throw new Error(`Unsupported corpus language for ${row.text_id}.`);
  row[countColumn] = String(core.textStats(row.texto, row.idioma).sentences);
}
const csv = [headers, ...records.map(row => headers.map(header => row[header]))]
  .map(row => row.map(quote).join(','))
  .join('\r\n');
await fs.writeFile(file, `${hasByteOrderMark ? '\uFEFF' : ''}${csv}\r\n`);
console.log(`Refreshed Radar sentence counts for ${records.length} punctuation-corpus snippets.`);
