# Scope and limitations of the Spanish index comparison

`index-comparison.csv` is a controlled regression dataset. It contains 100
synthetic Spanish texts paired with recorded Radar and external INFLESZ values.
It is retained because it makes score changes visible after a code change; it
is not a representative validation sample of real webpages.

## Known dataset limits

- 99 of the 100 texts do not contain accented characters.
- 61 texts are shorter than the tool's 30-word fragment default.
- Expected labels are split into 50 `easy` and 50 `difficult` records, with
  sparse coverage of the intermediate INFLESZ bands.
- The records do not retain source URLs or page-extraction metadata, so they
  cannot validate navigation, cookie-banner filtering, language selection, or
  other webpage-processing steps.

## Recorded outlier

`EASY-034` has a Radar score of `66.2233` and a recorded INFLESZ score of
`78.68` (difference `-12.4567`). Radar records 20 words, 3 sentences and 43
syllables. Holding the word and sentence counts fixed, the recorded INFLESZ
value would correspond to roughly 39 syllables. This strongly suggests a
syllable-count or reference-processing difference, but the exact external
INFLESZ run has not yet been reproduced. The record is therefore retained
unchanged and must not be silently corrected.

## Required replacement study

A future validation corpus should use licensed, correctly accented real web
content across the full difficulty range. For every item, retain the source,
retrieval date, extracted text, extraction configuration, exact INFLESZ
software/version/settings, and raw external output. Re-run the comparison only
after those materials are available.
