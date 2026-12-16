# Changelog

## 1.1.10 — 16 December 2026

### English sentence boundaries

- Corrected sentence detection after documented English abbreviations.
- Recognises `.`, `?`, and `!` before closing quotation marks, apostrophes,
  parentheses, brackets, or braces.
- Counts a final English segment with words when it has no terminal
  punctuation.
- Spanish formulas and Spanish segmentation rules are unchanged.

### Validation and evidence

- Added automatic regression cases for the documented English abbreviation,
  quotation, parenthesis, and final-segment examples.
- Added a dictionary-free syllable diagnostic with separate type and
  frequency-weighted agreement results.
- Added a 40-text Spanish/English punctuation corpus and an empty external
  comparison sheet; it contains no invented external values.
- Regenerated fingerprints and current Spanish/English validation summaries.
  The existing 100 Spanish and 100 English validation texts produced no score
  or category changes because they do not contain the corrected English
  phenomena.
- Made Spanish category mismatches readable in the CSV summary while retaining
  structured data in the public JSON snapshot.

### Repository maintenance

- Removed the obsolete dated PDF and workbook snapshots in favour of the
  current technical documentation and CSV/JSON evidence.
- Removed retired random-sampling code and stale validation-status fields.
- Versioned browser module imports so a deployed release retrieves the matching
  calculation core instead of a previously cached module.
