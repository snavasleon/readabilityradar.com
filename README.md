# Web Readability Radar

**A transparent, reproducible readability review tool for Spanish and English web content.**

[Open the web tool](https://readabilityradar.com) · [Download the Windows full-domain edition](https://github.com/snavasleon/readabilityradar.com/releases/latest/download/Web-Readability-Radar.exe) · [Read the technical documentation](Web_Readability_Radar_technical_documentation.pdf) · [Cite this software](CITATION.cff)

## Transparency statement

This repository was developed with substantial assistance from **OpenAI Codex (GPT-5)**. Codex authored or revised the source code, interface, tests, deployment configuration, and documentation in response to the project requirements and feedback supplied by the named authors.

**Sergio Navas León** and **Jon Andoni Duñabeitia** defined the project aims, provided the domain expertise and materials, reviewed decisions and outputs, decide what is published, and remain responsible for the research claims, validation interpretation, dissemination, and use of this software. This is a plain declaration of development assistance; it is not a quality certificate or a substitute for independent review. See [TRANSPARENCY.md](TRANSPARENCY.md) for the full statement.

**Authors:** Sergio Navas León and Jon Andoni Duñabeitia — CINC, Universidad Nebrija.

---

## Start here

Choose the option that matches what you want to review. The visible reports always appear in your browser.

| If you want to… | Choose… | What happens |
| --- | --- | --- |
| Review one public URL | **One web page** on [readabilityradar.com](https://readabilityradar.com) | The browser retrieves and analyses that single page. Nothing is installed. |
| Review an HTML file you already have | **HTML file** on the website | The file is analysed in your browser and is not uploaded. |
| Review a whole site | **Complete domain** and download the Windows application | The small Windows companion does the crawl on your computer; you continue using the same browser page to see the results. |

The public website is for **one page or one local HTML file**. It does not silently crawl a domain. A complete-domain audit uses the Windows companion so that crawling happens on the visitor's computer, not on a paid remote server. When the companion is connected from the public website, it analyses the public static HTML returned by each URL. Optional browser rendering of JavaScript-only content is available only in the directly opened local edition.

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
3. Select **Analyse now**, review the results, and download a report if useful.

The site checks whether the content is Spanish or English before scoring it. If the page is in another language, or contains a material paragraph whose language cannot be confidently classified, it does not create a misleading Spanish or English score. Isolated interface microcopy of fewer than four words, such as “Read more”, “Share”, or “Compartir”, is ignored for this language decision and does not create a fragment. A Spanish-English page can be analysed only when the selected language clearly predominates; only paragraphs in that language are included.

## Use the Windows full-domain edition

The Windows download is optional. It adds capacity; it does not open a second version of the product that you need to learn.

1. Download [Web Readability Radar for Windows](https://github.com/snavasleon/readabilityradar.com/releases/latest/download/Web-Readability-Radar.exe).
2. Open `Web-Readability-Radar.exe` and leave its small launcher window open.
3. Return to [readabilityradar.com](https://readabilityradar.com), select **Complete domain**, and enter the site address.
4. Approve the browser's one-time request to connect to the local application on the same computer, if shown.

The companion can work through sitemaps, internal links, `robots.txt`, and up to **10,000 candidate pages**. When you use it through this public website, it uses static HTML only. To render JavaScript-heavy pages, use the local edition that opens directly at `http://127.0.0.1:<port>/`; the reports still remain in your browser and the intensive work remains on your Windows computer.

No Node.js installation is needed for the download. Windows may show a first-launch warning because the application is not code-signed. Download it only from this repository's [latest release](https://github.com/snavasleon/readabilityradar.com/releases/latest), and use the included `SHA256SUMS.txt` if you need to verify the file.

## Privacy and security, in plain language

### Website edition

- The browser creates the score, charts, and report locally.
- Submitted URLs, page text, reports, and results are not stored in a project database.
- Local HTML files remain in the browser; they are not uploaded.
- A Cloudflare Worker retrieves only public HTTP(S) pages. Cloudflare Turnstile protects that route against automated abuse.

### Windows full-domain edition

- Crawling happens on the user's own computer. Optional browser rendering is available in the directly opened local edition.
- The local bridge only accepts requests from the public product page to public HTTP(S) addresses.
- It rejects loopback, private, link-local, metadata, reserved, credentialed, and sensitive network destinations; it checks redirects and protects against DNS rebinding.
- It never uses the local browser renderer for requests arriving through that bridge, preventing a public web page from making the local browser retrieve subresources or redirects on the visitor's behalf.

The Turnstile secret exists only as an encrypted Cloudflare Worker secret. It is not included in this repository, the Windows download, or browser code.

## How readings are made reproducible

Both editions use the same browser-safe calculation core for HTML extraction, language checking, tokenisation, syllable counts, readability scores, and stable report identifiers. Validation records include a SHA-256 fingerprint of the calculation core and the exact syllable resource used. The interface marks validation evidence as out of date if those fingerprints no longer match the installed edition.

The extractor:

- respects paragraph closures browsers infer from malformed HTML;
- removes navigation, footers, hidden regions, and common cookie/menu containers before scoring;
- keeps recognised languages separate, declines material unconfirmed content, and ignores isolated microcopy of fewer than four words when deciding the page language;
- treats Spanish opening punctuation, times, URLs, decimals, and common abbreviations carefully when counting sentences; and
- applies the same English threshold in the screen, CSV, and report outputs.

For the full technical method, validation material, limitations, and sources, read [Web_Readability_Radar_technical_documentation.pdf](Web_Readability_Radar_technical_documentation.pdf) and the [validation guide](validation/README.md).

### Scope of the current validation corpus

The Spanish index-comparison corpus contains 100 controlled, synthetic texts. It is useful for regression checks, but it is **not** a representative sample of real webpages: 99 texts omit accented characters, 61 texts are below the tool's 30-word fragment default, and the reference values are concentrated at the easy and difficult ends of the scale. It must not be presented as validation of the whole webpage workflow. A replacement corpus should use licensed, correctly accented real web content across all difficulty bands and retain exact external INFLESZ measurements. The existing row `EASY-034` is an unresolved 12.46-point Radar/INFLESZ discrepancy, documented in the validation materials rather than silently adjusted.

## Responsible crawling in the Windows edition

The complete-domain crawler follows the applicable `robots.txt` policy, including grouped `User-agent` lines, wildcards, and end anchors. If a policy cannot be safely retrieved because of a server error or timeout, it pauses that host rather than assuming permission. It sends one top-level request at a time and waits at least 750 ms between requests to a host, or a longer applicable `Crawl-delay` when that fits the remaining run budget.

This does not make the software a substitute for website-owner permission, legal review, or responsible research practice.

## Repository map

- [`public/`](public/): the browser interface and browser-side analysis.
- [`cloudflare/`](cloudflare/): the public Worker and deployment configuration.
- [`server.mjs`](server.mjs): the Windows companion and complete-domain engine.
- [`resources/`](resources/): Spanish and English syllable resources.
- [`validation/`](validation/): test pages, comparison data, scripts, and reproducibility materials.
- [`DEPLOYMENT.md`](DEPLOYMENT.md): production architecture and deployment status.
- [`REPOSITORY.md`](REPOSITORY.md): a guide for readers and contributors.
- [`CITATION.cff`](CITATION.cff): machine-readable citation metadata.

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

## Cite this software

Use a tagged release and the access date. If Zenodo has archived the release, use its DOI in preference to the repository URL. See [CITATION.md](CITATION.md) and [CITATION.cff](CITATION.cff).

## License

MIT. See [LICENSE](LICENSE).
