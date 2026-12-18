# Known boundary limitations

## Figures and standalone symbols

Purely numeric tokens and standalone symbols are excluded from the word and
syllable totals in both languages. A number may be a date, range, fraction,
law/article reference, code, amount, or unit; automatic verbalisation would
introduce arbitrary choices. Text containing letters remains available for
scoring. This is a reproducible convention, not a claim that figures have no
meaning for readers.

## Shared punctuation rule

The Spanish and English segmenters use the same explicit separators: a period,
semicolon, colon, question mark, exclamation mark, and em dash. An automatic
rule cannot decide whether one of these signs truly closes a complete unit of
meaning. For reproducibility, a colon introducing a list and a parenthetical
aside between em dashes therefore count as separate sentences.

For example, `Please bring these items: the form, an ID card, and proof of
address.` is counted as two English sentences, and `Trae estos documentos: el
formulario, el DNI y el justificante.` is counted as two Spanish sentences.
This is a documented counting convention, not a claim that the list item is an
independent syntactic sentence.

## English abbreviation context

The English sentence segmenter uses a short, explicit list of common sentence
starters after selected abbreviations. This keeps the rule inspectable and
reproducible, but it cannot resolve every capitalized word without a broader
natural-language model.

For example, `They moved to the U.S. People were unhappy.` currently produces
one sentence because `People` is not in the documented starter list. This is a
known limitation, not a normal regression test or an external reference
result. It should be revisited only with an author-approved rule and a fresh
validation run.
