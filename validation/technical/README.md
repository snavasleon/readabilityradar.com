# Technical validation materials

This folder contains reproducible checks for the shared processing core used by
the web edition and the local Windows edition. It does not replace independent
validation of the underlying readability formula.

## What each check establishes

- `test-processing.mjs` checks documented Spanish tokenisation, sentence and
  syllable conventions, English sentence boundaries and contextual
  abbreviations, numeric/symbol exclusion, category boundaries, HTML-implied paragraph closures, common
  consent/menu exclusions, mixed-language and unsupported-language safeguards,
  short unconfirmed interface microcopy, and the HTML size boundary.
- `syllable-rules-only.mjs` repeats the word-list syllable comparison with both
  syllable dictionaries disabled. Its separate
  `syllable-rules-only-summary.csv` distinguishes type agreement from
  frequency-weighted agreement and does not overwrite the production evidence.
- `test-edition-parity.mjs` compares the local and browser-safe core on Spanish
  and English easy/difficult corpora, the public demo pages, and synthetic
  decimal, URL, navigation/footer and hiatus cases. It also checks that the
  web edition rejects a hidden multi-URL request instead of silently truncating
  it.
- `test-local-bridge-security.mjs` starts the local engine and checks the
  user-initiated loopback handoff, its CORS preflight, static demo routes,
  public-web restrictions, current processing fingerprints, the absence of
  the old 30-second multi-page deadline for one exact page or local HTML
  file, and the rule that a public-page request cannot trigger local browser
  rendering or a complete-domain analysis.
- `test-robots-policy.mjs` checks the RFC-oriented parser (adjacent
  `User-agent` groups, wildcard/end-anchor rules, Allow/Disallow specificity,
  and `Crawl-delay`) separately from the pre-23-November high-coverage
  compatibility parser used by the local complete-domain edition. It also
  checks the RFC default for 5xx/network failures and the explicit permissive
  local fallback.
- `test-export-thresholds.mjs` checks that the English traffic light, summary
  and CSV export share the same Flesch difficulty boundary (60), that the
  Methodology tab uses the exact Flesch category names, and that no retired
  random-sampling label remains in the export documentation.
- `load-core.mjs` loads the same browser-safe core and exact syllable
  dictionaries used by both editions. Its fingerprints identify the server
  source, core source and language-specific calculation material.

## Validation evidence

- `../spanish/technical/index-comparison/` contains 100 paired Spanish Radar
  and INFLESZ values.
- `../english/technical/index-comparison/` contains 100 paired English Radar
  and Microsoft Word Flesch Reading Ease values. User-facing agreement values
  use the common bounded 0-100 scale; raw diagnostic values remain in the
  technical files.
- `../spanish/technical/syllables/` and
  `../english/technical/syllables/` contain word-level syllable comparisons.
- `../../public/index-validation.json` and
  `../../public/syllable-validation.json` are the versioned report snapshots.
  They are valid only when their `processing_sha256` matches the shared core
  and language dictionary in the edition that produced the report.
- `../punctuation/` contains 20 Spanish and 20 English controlled snippets and
  an empty external-results template for manual Word/INFLESZ comparison. It
  records no invented external values.

The Spanish index-comparison material is a controlled synthetic corpus, not a
representative collection of real webpages. Its 100 records contain 98 texts
without accented characters, 60 texts below the operational 30-word fragment
threshold, and sparse middle-difficulty coverage. It can support regression
checking only. It must not be used to claim validation of the whole webpage
workflow.

## Reproduction order

Run these commands from the repository root after a change to processing code,
a syllable dictionary, or `server.mjs`:

```text
node validation/technical/test-processing.mjs
node validation/technical/syllable-rules-only.mjs
node validation/punctuation/refresh-radar-counts.mjs
node validation/spanish/technical/index-comparison/calculate-radar.mjs
node validation/spanish/technical/syllables/rerun-syllables.mjs
node validation/english/technical/index-comparison/calculate-radar.mjs
python validation/english/technical/index-comparison/summarize.py
node validation/english/technical/syllables/rerun-syllables.mjs
node validation/technical/test-edition-parity.mjs
node validation/technical/test-robots-policy.mjs
node validation/technical/test-export-thresholds.mjs
node validation/technical/test-local-bridge-security.mjs
```

The English summary script relies on the checked-in Microsoft Word comparison
data; it does not automate Microsoft Word. Regenerate the Word measurements in
Word before rerunning it if the English corpus changes.

The release-specific outcome for the current regeneration is recorded in
[`v1.1.18-validation-summary.md`](v1.1.18-validation-summary.md). Version
1.1.18 changes the documented tokenisation convention for pure figures and
standalone symbols; both checked-in 100-text score corpora are regenerated and
their results compared before release.

## Limits

The tokenisation conventions for opening punctuation, time expressions with a
colon, URLs, decimal values, pure numeric tokens, standalone symbols and documented common abbreviations are explicit
implementation decisions. Changing them requires an author decision and a
fresh validation run before new evidence can be attributed to the project.

Radar uses the same documented separators in both supported languages: `.`,
`;`, `:`, `?`, `!`, and the em dash (`—`). This follows Flesch's stated
counting convention (Flesch, 1979, *How to Write Plain English*) and the
INFLESZ-oriented separator list described by Porras-Garzón and Estopà (2020,
pp. 209–210). In English, `;` and `:` close only when followed by whitespace,
a closing quotation mark, parenthesis, bracket or brace, or the end of the
text. Thus `10:30`, `3:1`, and URL syntax remain inside a sentence. The en
dash (`–`) is not a separator in either language.

Sources: Flesch, R. (1979). *How to Write Plain English: A Book for Lawyers
and Consumers*. Harper & Row. Porras-Garzón, J. M., & Estopà, R. (2020).
“Escalas de legibilidad aplicadas a informes médicos: límites de un análisis
cuantitativo formal.” *Círculo de Lingüística Aplicada a la Comunicación*, 83,
205–216. https://doi.org/10.5209/clac.70574

For English, Radar also checks a closing quote, apostrophe, parenthesis,
bracket or brace after `.`, `?` or `!` before deciding whether the mark closes
a sentence.
It protects `Mr.`, `Mrs.`, `Ms.`, `Dr.`, `Prof.` and `St.` before a following
word; protects `No.` and `Fig.` before a number; and resolves `e.g.`, `i.e.`,
`etc.`, `vs.`, `Inc.`, `Ltd.`, `Jr.`, `U.S.` and `U.K.` from the next token.
Those latter abbreviations stay within a sentence before lowercase text, a
comma or a number, and close it only before this short documented set of
sentence starters: `The`, `This`, `That`, `These`, `It`, `I`, `We`, `They`,
`He`, `She`, `There`, `In`, `On`, `At`, `A`, `An`. Any remaining final segment
with words counts as one sentence even without terminal punctuation. The
separate punctuation corpus records cases for manual comparison. A documented
edge case outside the ordinary regression suite is kept in
`../punctuation/KNOWN_LIMITATIONS.md`.

Pages with a declared unsupported language do not receive a score, and the
screen scores only paragraphs confirmed as Spanish or English. French,
Portuguese, Catalan and Galician are explicitly distinguished because their
close overlap with Spanish creates the highest foreseeable false-positive risk;
they are not the only excluded languages. Any other unsupported or
unconfirmed text, including text in another script, remains outside the score
and fragment list. Text for which the screen has insufficient evidence is not
treated as proof of an unsupported language and therefore cannot invalidate an
otherwise clearly Spanish or English page. A Spanish-English mixed page can
receive a score only when the selected language accounts for at least 80% of
paragraph text; only that language's paragraphs are used. The compact screen is
not a universal language-identification model: an incorrect HTML `lang`
declaration or unusually similar text can still need human review. Common
consent/menu exclusions are intentionally conservative heuristics; the exact
fragments remain visible in the report for human review.
