# Punctuation and boundary corpus

This controlled corpus contains 20 Spanish and 20 English text snippets for
manual comparison of sentence boundaries. It makes punctuation conventions
visible without treating a manual external result as if it had already been
measured.

- [`punctuation-corpus.html`](punctuation-corpus.html) presents the exact text
  in an ordinary HTML document.
- [`external-results-template.csv`](external-results-template.csv) is the
  record sheet for Radar, Word, INFLESZ, or another named external program.
  The external-result fields are intentionally empty until a human records the
  exact program, version, date, and observed result.
- `refresh-radar-counts.mjs` fills only the `recuento de Radar` column from
  the shared core. It preserves the external-result fields for later human
  entry.
- [`KNOWN_LIMITATIONS.md`](KNOWN_LIMITATIONS.md) records the shared
  punctuation-boundary convention and the deliberately narrow English
  abbreviation heuristic that is not part of the automatic regression suite.

The corpus includes periods, semicolons, colons, dashes, closing quotation
marks and parentheses, abbreviations at the beginning, middle and end of text,
and headings, lists and table cells without final punctuation. It is not a
representative readability corpus and it does not prescribe an external
reference value.

The shared `;`, `:`, and em-dash convention follows Flesch (1979, *How to
Write Plain English*) and the INFLESZ-oriented separator list described by
Porras-Garzón and Estopà (2020, pp. 209–210). The corpus makes the convention
visible; it does not invent an external reference result.
