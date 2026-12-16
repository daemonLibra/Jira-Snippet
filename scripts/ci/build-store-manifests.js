// Erzeugt pro Store eine Manifest-Variante aus manifest.json:
//   dist/chrome/manifest.json  - MV3 mit service_worker (Chrome)
//   dist/edge/manifest.json    - MV3 mit service_worker (Edge)
//   dist/firefox/manifest.json - background.scripts + gecko-Einstellungen (Firefox)
// Aufruf: node scripts/ci/build-store-manifests.js <version>
const fs = require('fs');
const path = require('path');

const version = process.argv[2];
const root = path.join(__dirname, '..', '..');
const manifest = JSON.parse(fs.readFileSync(path.join(root, 'manifest.json'), 'utf8'));

if (version) {
  manifest.version = version;
}

function writeVariant(store, mutate) {
  const m = JSON.parse(JSON.stringify(manifest));
  mutate(m);
  const dir = path.join(root, 'dist', store);
  fs.mkdirSync(dir, { recursive: true });
  fs.writeFileSync(path.join(dir, 'manifest.json'), JSON.stringify(m, null, 2) + '\n');
  console.log('manifest written: dist/' + store + '/manifest.json (v' + m.version + ')');
}

// Chrome & Edge: MV3 mit Service Worker, ohne Firefox-spezifische Settings
for (const store of ['chrome', 'edge']) {
  writeVariant(store, (m) => {
    m.background = { service_worker: 'scripts/contextMenu.js' };
    delete m.browser_specific_settings;
  });
}

// Firefox: behaelt background.scripts und browser_specific_settings.gecko
writeVariant('firefox', (m) => {
  if (!m.browser_specific_settings || !m.browser_specific_settings.gecko) {
    throw new Error('manifest.json fehlt browser_specific_settings.gecko.id - AMO-Signing braucht eine feste ID');
  }
});
