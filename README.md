# Web Readability Radar

**A transparent, reproducible readability review tool for Spanish and English web content.**

[Open the web tool](https://readabilityradar.com) · [Download the Windows full-domain edition](https://github.com/snavasleon/readabilityradar.com/releases/latest/download/Web-Readability-Radar.exe) · [Read the technical documentation](docs/Web_Readability_Radar_technical_documentation.pdf) · [Cite this software](CITATION.cff)

Current changes are recorded in [CHANGELOG.md](CHANGELOG.md).

## Start here

Choose the option that matches what you want to review. The visible reports always appear in your browser.

| If you want to… | Choose… | What happens |
| --- | --- | --- |
| Review one public URL | **One web page** on [readabilityradar.com](https://readabilityradar.com) | The browser retrieves and analyzes that single page. Nothing is installed. |
| Review an HTML file you already have | **HTML file** on the website | The file is analyzed in your browser and is not uploaded. |
| Review a whole site | **Complete domain** and download the Windows application | The Windows application opens the complete local edition in your browser. The crawl and results stay on your computer. |

The public website is for **one page or one local HTML file**. It does not silently crawl a domain. A complete-domain audit uses the Windows application so that crawling happens on the visitor's computer, not on a paid remote server. The public page hands the user to the directly opened local edition before the crawl starts. That edition can optionally render JavaScript-only content.

## Transparency statement

This repository was developed with substantial assistance from **OpenAI Codex (GPT-5)**. Codex authored or revised the source code, interface, tests, deployment configuration, and documentation in response to requirements and feedback from the named authors.

**Authors:** **Sergio Navas León** and **Jon Andoni Duñabeitia** — CINC, Universidad Nebrija. They defined the project aims, provided domain expertise and materials, reviewed decisions and outputs, decide what is published, and remain responsible for research claims, validation interpretation, dissemination, and use of this software. This is a declaration of development assistance, not a quality certificate or a substitute for independent review. Read the [full transparency statement](docs/TRANSPARENCY.md).

## What the tool does — and does not do

Web Readability Radar identifies meaningful text blocks, calculates a readability score, and highlights text that may deserve editorial review.

- **Spanish:** Szigriszt-Pazos / INFLESZ.
- **English:** Flesch Reading Ease.
- **Supported content languages:** Spanish and English only.
- **Output:** an on-screen result plus a printable brief or full report.

A score is a reproducible linguistic indicator, **not** a percentage of reader comprehension. It does not certify accessibility, legal compliance, plain language, or suitability for every reader. Use it to decide what to inspect, then apply editorial and accessibility judgement.

## Use the website in three steps

1. Open [readabilityradar.com](https://readabilityradar.com).
2. Select **One web page** or **HTML file**, then provide the URL or file.
3. Select **Analyze now**, review the results, and download a report if useful.

The site scores only text confirmed as Spanish or English. Text declared in any other language is not scored, and text for which neither supported language can be confirmed is excluded from the score and fragment list. French, Portuguese, Catalan, and Galician are named in the checks because their proximity to Spanish makes false positives more likely; they are not the only excluded languages. Italian, Malay, Japanese, or any other unsupported or unconfirmed language is also left out. A page with no confirmed Spanish or English text remains unscored. Isolated interface microcopy of fewer than four words, such as “Read more,” “Share,” or “Compartir,” is ignored for this language decision and does not create a fragment. A Spanish-English page can be analyzed only when the selected language clearly predominates; only paragraphs in that language are included. As with any automatic screen, an incorrect <code>lang</code> declaration or text that closely resembles Spanish or English can require human review.

## Use the Windows full-domain edition

The Windows download is optional. It adds capacity; it does not open a second version of the product that you need to learn.

1. Download [Web Readability Radar for Windows](https://github.com/snavasleon/readabilityradar.com/releases/latest/download/Web-Readability-Radar.exe).
2. Open `Web-Readability-Radar.exe`. It opens the complete local edition in a browser tab.
3. Enter the site address and run the complete-domain analysis in that tab.
4. If you instead start from [readabilityradar.com](https://readabilityradar.com), select **Complete domain**. The page asks the local application to open that same local edition; approve Chrome's one-time request if it is shown.

The companion can work through sitemaps, internal links, `robots.txt`, and up to **10,000 candidate pages**. Its complete local edition runs directly at `http://127.0.0.1:<port>/` in your browser, so the reports and intensive work remain on your Windows computer. It can optionally render JavaScript-heavy pages.

No Node.js installation is needed for the download. Because the application is not code-signed, Windows SmartScreen may show a first-launch warning or an organization may block it. The project does not ask users to disable system protection or bypass a security policy. Download only from the [latest release](https://github.com/snavasleon/readabilityradar.com/releases/latest); each release publishes `SHA256SUMS.txt` so that a technical user can verify the exact file received.

## Privacy and security, in plain language

### Website edition

- The browser creates the score, charts, and report locally.
- Submitted URLs, page text, reports, and results are not stored in a project database.
- Local HTML files remain in the browser; they are not uploaded.
- A Cloudflare Worker retrieves only public HTTP(S) pages. Cloudflare Turnstile protects that route against automated abuse.

### Windows full-domain edition

- Crawling and optional browser rendering happen in the directly opened local edition on the user's own computer.
- The public page can only request a user-initiated handoff to that local edition; it does not submit a complete-domain crawl across the public-to-local connection.
- The local service continues to reject loopback, private, link-local, metadata, reserved, credentialed, and sensitive network destinations when applying public-web restrictions, and checks redirects to protect against DNS rebinding.
- On Windows, the local edition keeps Node's bundled certificate authorities and also reads trusted roots from the current user's and computer's Windows certificate stores when needed. If a packaged Node runtime still cannot validate a site that Windows trusts, the local-only engine retries that request through Windows Schannel with the resolved address pinned and redirects handled separately. It does not export certificates, follow an unverified redirect, or disable TLS certificate verification.

The Turnstile secret exists only as an encrypted Cloudflare Worker secret. It is not included in this repository, the Windows download, or browser code.

## How readings are made reproducible

Both editions use the same browser-safe calculation core for HTML extraction, language checking, tokenisation, syllable counts, readability scores, and stable report identifiers. Validation records include a SHA-256 fingerprint of the calculation core and the exact syllable resource used. The interface marks validation evidence as out of date if those fingerprints no longer match the installed edition.

The extractor:

- decodes typographic quotation marks, apostrophes, Latin characters, spaces, punctuation, and valid numeric HTML character references before language and readability calculations;
- excludes purely numeric tokens and standalone symbols from word and syllable totals, because their spoken form depends on context; textual content containing letters remains in scope;
- respects paragraph closures browsers infer from malformed HTML;
- removes navigation, footers, hidden regions, and common cookie/menu containers before scoring;
- keeps recognised languages separate, excludes unconfirmed text from scoring, and ignores isolated microcopy of fewer than four words when deciding the page language;
- uses the same documented sentence separators in Spanish and English—period, semicolon, colon, question mark, exclamation mark, and em dash—following Flesch (1979) and the INFLESZ conventions described by Porras-Garzón and Estopà (2020, pp. 209–210). English semicolons and colons close only before whitespace, a closing mark, or the end of text, preserving times, ratios, and URLs; and
- treats Spanish opening punctuation, times, URLs, decimals, and common abbreviations carefully; retains English contextual abbreviation handling, closing quotation marks or brackets, and a final unpunctuated segment; and
- applies the same English threshold in the screen, CSV, and report outputs.

**Sentence-boundary sources.** Flesch, R. (1979). *How to Write Plain
English: A Book for Lawyers and Consumers*. Harper & Row. Porras-Garzón, J. M.,
and Estopà, R. (2020). “Escalas de legibilidad aplicadas a informes médicos:
límites de un análisis cuantitativo formal.” *Círculo de Lingüística Aplicada a
la Comunicación*, 83, 205–216. https://doi.org/10.5209/clac.70574

For the full technical method, validation material, limitations, and sources, read [Web_Readability_Radar_technical_documentation.pdf](docs/Web_Readability_Radar_technical_documentation.pdf) and the [validation guide](validation/README.md).

### Scope of the current validation corpus

The Spanish index-comparison corpus contains 100 controlled, synthetic texts. It is useful for regression checks, but it is **not** a representative sample of real webpages: 98 texts omit accented characters, 60 texts are below the tool's 30-word fragment default, and the reference values are concentrated at the easy and difficult ends of the scale. It must not be presented as validation of the whole webpage workflow. A replacement corpus should use licensed, correctly accented real web content across all difficulty bands and retain exact external INFLESZ measurements.

## High-coverage crawling in the Windows edition

At the authors' request, the Windows complete-domain edition uses the same broad discovery behaviour shipped through **23 November 2026**. It discovers URLs through standard and declared sitemaps and through internal links, with a technical ceiling of 10,000 candidates. It uses up to eight page requests in parallel and continues when `robots.txt` is unavailable because of a server, network, or timeout error.

For compatibility with that earlier edition, a retrieved `robots.txt` file is interpreted only through simple `Allow` and `Disallow` path prefixes. It does not apply adjacent `User-agent` grouping, wildcard (`*`) or end-anchor (`$`) rules, or `Crawl-delay`. This maximises candidate discovery but is less restrictive than the current RFC 9309-oriented parser retained in the source and technical tests. The local interface records the source of each candidate so a reviewer can see whether it came from a sitemap or an internal link.

This does not make the software a substitute for website-owner permission, legal review, or responsible research practice.

## Repository map

- [`public/`](public/): the browser interface and browser-side analysis.
- [`cloudflare/`](cloudflare/): the public Worker and deployment configuration.
- [`server.mjs`](server.mjs): the Windows companion and complete-domain engine.
- [`resources/`](resources/): Spanish and English syllable resources.
- [`validation/`](validation/): test pages, comparison data, scripts, and reproducibility materials.
- [`docs/`](docs/): deployment, repository, runtime, transparency, and technical-method documentation.
- [`docs/REPOSITORY.md`](docs/REPOSITORY.md): a guide for readers and contributors.

## Run and inspect the source

For development or independent inspection, install Node.js 18 or later and run:

```text
npm install
npm start
```

To run the technical checks:

```text
npm test
```

To build the portable Windows companion:

```text
npm run build:windows
```

The build is written to `dist/Web-Readability-Radar.exe`.

## License

MIT. See [LICENSE](LICENSE).
