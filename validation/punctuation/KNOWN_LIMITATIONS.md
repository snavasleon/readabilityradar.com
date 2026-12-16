# Known boundary limitation

The English sentence segmenter uses a short, explicit list of common sentence
starters after selected abbreviations. This keeps the rule inspectable and
reproducible, but it cannot resolve every capitalized word without a broader
natural-language model.

For example, `They moved to the U.S. People were unhappy.` currently produces
one sentence because `People` is not in the documented starter list. This is a
known limitation, not a normal regression test or an external reference
result. It should be revisited only with an author-approved rule and a fresh
validation run.
