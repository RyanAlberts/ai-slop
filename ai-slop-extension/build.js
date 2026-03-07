/**
 * Build script: syncs version from package.json to manifest.json, then bundles
 * background.js and sidepanel.js for Chrome with esbuild.
 */
const esbuild = require('esbuild');
const path = require('path');
const fs = require('fs');

const root = __dirname;

function syncVersion() {
  const pkgPath = path.join(root, 'package.json');
  const manifestPath = path.join(root, 'manifest.json');
  const pkg = JSON.parse(fs.readFileSync(pkgPath, 'utf8'));
  const manifest = JSON.parse(fs.readFileSync(manifestPath, 'utf8'));
  manifest.version = pkg.version;
  fs.writeFileSync(manifestPath, JSON.stringify(manifest, null, 2) + '\n');
  console.log('Synced version to manifest:', pkg.version);
}

async function build() {
  syncVersion();
  await esbuild.build({
    entryPoints: [
      path.join(root, 'background.js'),
      path.join(root, 'sidepanel.js'),
      path.join(root, 'popup.js'),
    ],
    bundle: true,
    format: 'iife',
    platform: 'browser',
    outdir: path.join(root, 'dist'),
    outbase: root,
  });
  console.log('Extension build done.');
}

build().catch((err) => {
  console.error(err);
  process.exit(1);
});
