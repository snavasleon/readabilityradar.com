# Repository guide

This is the public, inspectable source repository for **Web Readability Radar**. If you are new to the project, start with the [README](../README.md): it explains which edition to use, what the scores mean, what happens to data, and how the Windows companion relates to the website.

## Development transparency

The codebase, interface, tests, deployment configuration, and documentation were developed with substantial assistance from OpenAI Codex (GPT-5), under the direction and review of Sergio Navas León and Jon Andoni Duñabeitia. The authors remain responsible for the project's research claims and published versions. Read the full [transparency statement](TRANSPARENCY.md).

## What is in this repository

| Location | Purpose |
| --- | --- |
| `public/` | Browser user interface, browser-side calculations, reports, and static resources. |
| `cloudflare/` | Cloudflare Worker source for the public single-page/HTML edition. |
| `server.mjs` | Local Windows companion and complete-domain crawler. |
| `resources/` | Spanish and English syllable resources used by the shared core. |
| `validation/` | Tests, validation outputs, fixtures, and reproducibility instructions. |
| `docs/Web_Readability_Radar_technical_documentation.pdf` | Technical method, validation evidence, limitations, and references. |
| `CITATION.cff` | Machine-readable software citation metadata for GitHub's Cite this repository feature. |

## Before you run or deploy anything

- Do not commit credentials, API tokens, Cloudflare account data, user inputs, or reports containing personal data.
- The public fetch route requires a Turnstile token. Its public site key is expected in browser code; the validation secret is an encrypted Cloudflare Worker secret named `TURNSTILE_SECRET_KEY`, never a repository file.
- A push to `main` updates source code in GitHub; it does **not** deploy the production website automatically. Production deployment is described in [DEPLOYMENT.md](DEPLOYMENT.md).
- A version tag (`v*`) triggers the GitHub Actions workflow that builds and publishes the Windows download.
- The Windows application is not code-signed. SmartScreen or organization policy may block it; the repository does not ask users to disable those protections. Each release includes `SHA256SUMS.txt` for technical verification.
- The Windows local engine uses Node's bundled certificate authorities plus the trusted Windows root stores when a packaged Node runtime does not expose a complete system trust list. If that packaged runtime still cannot validate a certificate accepted by Windows, it retries only that local request through Windows Schannel with the resolved address pinned. TLS verification remains enabled; roots are read only in memory and are never exported or transmitted.

## Common paths

- **Use the product:** [readabilityradar.com](https://readabilityradar.com)
- **Download the Windows companion:** [latest GitHub release](https://github.com/snavasleon/readabilityradar.com/releases/latest)
- **Run from source:** install Node.js 18+, then `npm install` and `npm start`.
- **Run checks:** `npm test`.
- **Build a Windows executable:** `npm run build:windows`.
- **Deploy the public Worker:** follow [cloudflare/README.md](../cloudflare/README.md).
