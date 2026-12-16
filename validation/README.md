# Validation

This folder holds the reproducible evidence for the shared processing core
used by the public website and the local Windows edition. It does not claim to
validate every stage of webpage extraction or reader comprehension.

## Start with the current evidence

- [`../docs/Web_Readability_Radar_technical_documentation.pdf`](../docs/Web_Readability_Radar_technical_documentation.pdf)
  explains the method, architecture, limits, and current comparison results.
- [`spanish/technical/index-comparison/`](spanish/technical/index-comparison/)
  contains 100 paired Radar and recorded INFLESZ values, including the readable
  `agreement-summary.csv`.
- [`english/technical/index-comparison/`](english/technical/index-comparison/)
  contains 100 paired Radar and recorded Microsoft Word Flesch Reading Ease
  values.
- [`technical/`](technical/) contains the regeneration order, automatic checks,
  fingerprints, and syllable diagnostics.
- [`punctuation/`](punctuation/) contains a separate 40-text manual comparison
  corpus. Its external-result fields are blank until a named program and
  version are used to record them.

The retired `validation-report.es.pdf`, `validation-report.en.pdf`, and
`validation-results.xlsx` files are intentionally not retained: they were
dated snapshots that could conflict with the current CSV/JSON evidence.

## What is compared

Each language folder contains `easy.html` and `difficult.html`, generated from
the corresponding 100-text controlled corpus. Specialist reproduction files,
CSV outputs, and word-level syllable checks are in `technical/`.

- **Spanish:** current Radar scores are compared with 100 recorded INFLESZ
  values.
- **English:** current Radar scores are compared with recorded Microsoft Word
  Flesch Reading Ease values. The reported user-facing agreement uses the
  common bounded 0–100 scale; raw diagnostics remain available in the
  technical files.
- **Syllables:** production comparisons use the checked-in Spanish and English
  dictionaries. `technical/syllable-rules-only.mjs` repeats the same word-list
  comparison with dictionaries disabled and saves a distinct summary.

## Scope of the Spanish index comparison

The 100 Spanish items are controlled, synthetic texts rather than a probability
sample of real web pages. They are useful for detecting regressions in the
implementation, but they do not validate the full website-extraction workflow.
The current dataset has known limits: 98 of the 100 texts omit accented
characters, 60 have fewer than 30 words, and the middle difficulty bands are
sparse.

A future replacement corpus should contain licensed, correctly accented real
web content across the full difficulty range, retain source and provenance
metadata, and record exact external INFLESZ settings and outputs.
