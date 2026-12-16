import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import { createHash, webcrypto } from 'node:crypto';
import { createReadabilityCore, processingFingerprintMaterial } from '../../public/core/readability-core.mjs';

const root = new URL('../../', import.meta.url);
const sha256 = value => createHash('sha256').update(value).digest('hex');
const quote = value => `"${String(value ?? '').replaceAll('"', '""')}"`;

// This diagnostic deliberately creates the shared core with empty dictionaries.
// It measures the rules-only fallback separately from the normal production
// validation, which always uses the checked-in language dictionaries.
const [coreSource, spanishSource, englishSource] = await Promise.all([
  fs.readFile(new URL('public/core/readability-core.mjs', root), 'utf8'),
  fs.readFile(new URL('validation/spanish/technical/syllables/reference-counts.json', root), 'utf8'),
  fs.readFile(new URL('validation/english/technical/syllables/reference-counts.json', root), 'utf8'),
]);
const core = createReadabilityCore({ crypto: webcrypto });
const rulesOnlyProcessingSha256 = sha256(processingFingerprintMaterial(coreSource, {}));

function summarize(source, language) {
  const referenceRows = JSON.parse(source.replace(/^\uFEFF/, ''));
  const rows = referenceRows
    .map(row => ({
      word: row.word,
      frequency: Number(row.frequency),
      reference: Number(row.reference),
      current: core.countSyllables(row.word, language),
    }))
    .filter(row => Number.isFinite(row.reference) && row.reference >= 1);
  const totalFrequency = rows.reduce((sum, row) => sum + row.frequency, 0);
  const exact = rows.filter(row => row.current === row.reference);
  const mismatches = rows.filter(row => row.current !== row.reference);
  return {
    language,
    calculation_mode: 'rules_only_no_dictionaries',
    total_word_types: referenceRows.length,
    compared_word_types: rows.length,
    excluded_word_types: referenceRows.length - rows.length,
    exact_count: exact.length,
    exact_type_agreement: exact.length / rows.length,
    mismatch_count: mismatches.length,
    one_syllable_discrepancies: mismatches.filter(row => Math.abs(row.current - row.reference) === 1).length,
    multiple_syllable_discrepancies: mismatches.filter(row => Math.abs(row.current - row.reference) >= 2).length,
    frequency_weighted_agreement: exact.reduce((sum, row) => sum + row.frequency, 0) / totalFrequency,
    rules_only_processing_sha256: rulesOnlyProcessingSha256,
    reference_source: language === 'es'
      ? 'pylabeador 0.9.0 reference syllable counts'
      : 'CMU Pronouncing Dictionary, first listed pronunciation',
  };
}

const summaries = [summarize(spanishSource, 'es'), summarize(englishSource, 'en')];
// These values deliberately pin the fallback rules, independently of the
// dictionaries used in production. A change here requires a documented
// validation review rather than silently changing the diagnostic.
assert.deepEqual(
  summaries.map(({ language, compared_word_types, exact_count, mismatch_count, one_syllable_discrepancies }) => ({ language, compared_word_types, exact_count, mismatch_count, one_syllable_discrepancies })),
  [
    { language: 'es', compared_word_types: 4962, exact_count: 4961, mismatch_count: 1, one_syllable_discrepancies: 1 },
    { language: 'en', compared_word_types: 4979, exact_count: 4325, mismatch_count: 654, one_syllable_discrepancies: 630 },
  ],
  'rules-only syllable baseline',
);
assert.ok(Math.abs(summaries[1].frequency_weighted_agreement - 0.948) < 0.001, 'English rules-only weighted agreement');

const headers = Object.keys(summaries[0]);
const csv = [headers, ...summaries.map(summary => headers.map(header => summary[header]))]
  .map(row => row.map(quote).join(','))
  .join('\r\n');
await fs.writeFile(new URL('syllable-rules-only-summary.csv', import.meta.url), `\uFEFF${csv}\r\n`);

// The interface uses this diagnostic instead of the dictionary-backed
// production check. Keeping both files makes the distinction inspectable:
// production measures the released calculation, while this file tests only
// the fallback rules against external references.
const browserSnapshot = Object.fromEntries(summaries.map(summary => [summary.language, {
  ...summary,
  core_sha256: sha256(coreSource),
  generated_at: new Date().toISOString(),
}]));
await fs.writeFile(
  new URL('public/syllable-rules-only-validation.json', root),
  `${JSON.stringify(browserSnapshot, null, 2)}\n`,
);

console.log(`PASS: rules-only syllable diagnostics: Spanish ${summaries[0].exact_count}/${summaries[0].compared_word_types}; English ${summaries[1].exact_count}/${summaries[1].compared_word_types}, ${(summaries[1].frequency_weighted_agreement * 100).toFixed(1)}% frequency-weighted agreement.`);
