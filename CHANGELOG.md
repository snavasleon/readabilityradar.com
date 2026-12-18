# Changelog

## 1.1.18 — 18 December 2026

### Context-neutral numeric handling

- Purely numeric tokens and standalone symbols are now excluded from word and
  syllable totals in Spanish and English. Their spoken form depends on context:
  a number can be a date, range, fraction, legal reference, code, monetary
  amount, or unit.
- Letter-based text remains in scope. This avoids treating every figure as a
  one-syllable word, which could systematically make legal, statistical, and
  date-heavy content appear easier than its text warrants.
- Added regression checks for numeric-only input, dates/ranges, percentages,
  decimal values, currency symbols, and text containing figures. Existing
  100-text Spanish and English validation-corpus scores are unchanged.

## 1.1.17 — 18 December 2026

### Restored pre-23-November candidate discovery

- The Windows complete-domain edition now matches the broad local discovery
  policy used through 23 November 2026.
- A readable `robots.txt` uses the former simple `Allow`/`Disallow`
  path-prefix interpretation. Adjacent `User-agent` groups, wildcards,
  end anchors, and `Crawl-delay` do not narrow the candidate set in this
  compatibility mode.
- A server, network, or timeout failure while retrieving `robots.txt` continues
  through standard sitemap locations and internal links.
- Added regression checks for both the RFC-oriented reusable parser and the
  legacy-compatible local discovery policy. Calculation rules, text extraction,
  language handling, and validation corpus results are unchanged.

## 1.1.16 — 18 December 2026

### High-coverage complete-domain discovery

- Restored the original permissive local discovery behavior when `robots.txt`
  is unavailable because of a server error, timeout, or network failure.
  Explicit Allow/Disallow rules from a successfully retrieved policy remain
  binding.
- Restored up to eight parallel local page requests and removed the additional
  750 ms host interval. A declared `Crawl-delay` remains in effect.
- Added automated checks for the explicit local fallback, while retaining the
  RFC-oriented default policy as a separately tested function.

## 1.1.15 — 17 December 2026

### Clear candidate estimates

- Estimating a complete domain now opens the candidate-list view directly and
  states the numbers discovered, eligible, and selected. It no longer presents
  a successful estimate as “0 pages analyzed,” which is technically true but
  misleading before the visitor chooses **Analyze now**.
- Added an automated interface regression check for this estimate-only flow.

## 1.1.14 — 17 December 2026

### Windows certificate retrieval fallback

- Corrected a remaining v1.1.13 case where the GitHub-built Windows package
  could still reject a certificate trusted by Windows and consequently pause a
  domain at `robots.txt` with zero selected pages.
- When, and only when, Node reports an HTTPS certificate-trust failure during
  local crawling, the Windows edition now retries through Windows Schannel.
  The request remains pinned to the address already resolved by the engine,
  does not follow redirects automatically, and never disables certificate
  verification.
- Added checks that the fallback uses curl's Windows trust store, fixed-address
  resolution, no proxy, and no insecure option.

## 1.1.13 — 17 December 2026

### Windows certificate compatibility

- Corrected a packaged-Windows issue that could make the local complete-domain
  edition treat a public site as unreachable even though its HTTPS certificate
  was trusted by Windows. This could leave a complete-domain review with zero
  selected pages.
- The local engine now retains Node's bundled certificate authorities, uses
  Node's system list when available, and reads the trusted Current User and
  Local Machine Windows root stores as an in-memory fallback. It does not
  export or transmit certificates, and TLS verification remains enabled.
- Added a regression guard that verifies the Windows root-store fallback is
  present and that the engine never disables certificate verification.

## 1.1.12 — 16 December 2026

### Clearer results and reports

- The single-page summary now shows the page score and Flesch/INFLESZ level
  immediately, rather than making users open a report to find it.
- Fragment cards now lead with the actual text. They explain the two score
  drivers—words per sentence and syllables per word—and identify which has the
  larger formula contribution. Long identifiers move to secondary metadata.
- Negative scores now explain that they are valid formula outputs indicating
  very high estimated linguistic difficulty, not calculation failures.
- The brief report explicitly labels shortened quotations and reduces method
  checks to a concise note. The full report groups fragments by color category
  in compact tables with the score drivers visible.
- Reports use **Page score** for a one-page review and US English wording and
  number formatting throughout the English edition.

### Independent syllable evidence

- The report now shows the dictionary-free syllable-rule diagnostic, not the
  circular dictionary-backed production check. It distinguishes fallback-rule
  evidence from normal calculations that use versioned dictionaries.

### Repository and onboarding

- Replaced the generic start-screen cards with three concrete steps: choose a
  source, analyze the text, then review and share the result.
- The connected local edition now says that the complete-domain engine is
  already running on this computer.
- Added `CITATION.cff`, an explicit unsigned-Windows/SmartScreen explanation,
  and a `docs/` folder for deployment, transparency, runtime, repository, and
  technical-method documentation.
- Moved the transparency statement after **Start here** so new users first see
  how to use the tool.

## 1.1.11 — 16 December 2026

### Shared sentence-boundary convention

- English now uses the same documented separators as Spanish: `.`, `;`, `:`,
  `?`, `!`, and the em dash (`—`). The en dash (`–`) remains non-separating.
- English semicolons and colons close only before whitespace, a closing mark,
  or the end of text. This keeps times, ratios, and URLs intact.
- Existing contextual English abbreviations, closing quotation/bracket marks,
  and a final unpunctuated segment remain unchanged.
- Spanish formulas and Spanish segmentation rules are unchanged.

### Validation and evidence

- Added automatic English checks for semicolons, colons, protected time/ratio/
  URL syntax, and em dashes with and without surrounding spaces.
- Refilled the Radar-count column in the 40-text punctuation corpus while
  leaving all external-program fields empty.
- Documented the shared convention, its automatic-boundary limitation, and the
  Flesch (1979) and Porras-Garzón and Estopà (2020, pp. 209–210) sources.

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
