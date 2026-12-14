# Scope and limitations of the Spanish index comparison

`index-comparison.csv` is a controlled regression dataset. It contains 100
synthetic Spanish texts paired with recorded Radar and external INFLESZ values.
It is retained because it makes score changes visible after a code change; it
is not a representative validation sample of real webpages.

## Known dataset limits

- 98 of the 100 texts do not contain accented characters.
- 60 texts are shorter than the tool's 30-word fragment default.
- Source groups are split into 50 `easy` and 50 `difficult` records. Those
  labels identify the two constructed text sets; they are not an external
  category assigned to each individual text. Coverage of the intermediate
  INFLESZ bands remains sparse.
- The records do not retain source URLs or page-extraction metadata, so they
  cannot validate navigation, cookie-banner filtering, language selection, or
  other webpage-processing steps.

## Required replacement study

A future validation corpus should use licensed, correctly accented real web
content across the full difficulty range. For every item, retain the source,
retrieval date, extracted text, extraction configuration, exact INFLESZ
software/version/settings, and raw external output. Re-run the comparison only
after those materials are available.
