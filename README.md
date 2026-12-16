# Copy Jira Issue Id and the Title with one click!

<p align="center">
  <img src="./icons/logo_banner.png">
</p>

Makes it possible to copy the jira issue id + title with one button

Jira Snippet is a browser extension that streamlines your Jira experience by allowing you to quickly copy issue information in a customizable format. It's easy to configure and enables you to choose what data you want to include when copying, such as issue title, ID, status, and more. The add-on integrates seamlessly with both Jira Cloud and Server and is compatible with Chrome, Firefox, Edge and Opera browsers.

## Features

- **Copy button** directly in the Jira issue view (next to the issue key)
- **Preset dropdown** on the button: copy with different formats with one click
- **Custom presets**: define name + format in the settings, mark one as default
- **Placeholders**: `{key}`, `{title}`, `{description}`, `{type}`, `{priority}`, `{status}`, `{reporter}`, `{assignee}`, `{url}`
- **Context menu**: right-click a Jira issue link to copy its data
- Issue descriptions (ADF) are converted to plain text automatically

## Settings

Open the extension popup (toolbar icon) → ⚙ to manage:

- **Default Output Format**: used by the main button when no preset is active
- **Presets**: one row per preset (name + format). The radio button marks the
  default preset used by the main button click. The dropdown on the Jira page
  always contains a shortcut to this settings page.

## Development

Load unpacked in the browser:

- Chrome/Edge: `chrome://extensions` → Developer mode → „Load unpacked" → repo root
- Firefox: `about:debugging` → „This Firefox" → „Load Temporary Add-on" → `manifest.json`

Or run with auto-reload during development:

```bash
npx web-ext run --source-dir . --start-url "https://your-site.atlassian.net/browse/PROJ-1"
```

Tests (mock DOM, no browser needed):

```bash
# jsdom-basierte Tests liegen unter test/ (selftest.html) bzw. extern via jsdom
```

## Release / Publish

Releases run via GitHub Actions, **manually triggered** (Actions → Release → „Run workflow“).
The build step generates a **per-store manifest** (`scripts/ci/build-store-manifests.js`):
Chrome/Edge get an MV3 `service_worker` background, Firefox keeps `background.scripts`
plus the `gecko` ID for AMO signing. Each store variant is zipped separately and published per store in its own job:
Chrome via service account (`scripts/ci/publish-chrome.js`), Firefox via
`web-ext sign` (AMO), Edge via `PlasmoHQ/bpp`.

Setup once:

1. Create a GitHub **environment** named `release` with required reviewers (manual approval).
2. Store the store credentials as secrets in that environment (see the header
   comment in `.github/workflows/release.yml`):
   - Chrome: **Service Account** (Google Cloud Console → Service Account anlegen, JSON-Key
     generieren, Chrome Web Store API aktivieren, SA-E-Mail im Web Store Developer Dashboard
     als Developer hinzufügen) + Extension-ID → Secrets: `CHROME_EXTENSION_ID`,
     `GCP_SERVICE_ACCOUNT_KEY` (Inhalt der Key-JSON)
   - Firefox: AMO API key/secret (`browser_specific_settings.gecko.id` in `manifest.json`)
   - Edge (Add-ons API v1.1, no Azure AD app needed): `EDGE_PRODUCT_ID`, `EDGE_CLIENT_ID`,
     `EDGE_API_KEY` – all generated in Partner Center under the product's Publish API page
3. Run the workflow, optionally with an explicit `version` input (otherwise the
   version from `manifest.json` is used). The manifest version must be **higher**
   than the currently published version, otherwise the stores reject the upload.

Note: store reviews (especially Firefox/Edge) happen server-side, so a release may
sit in review before going live.
