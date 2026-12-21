// Checks that the files behind the installed app agree with each other.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const root = path.join(__dirname, '..');
const read = (file) => fs.readFileSync(path.join(root, file), 'utf8');
const pages = ['index.html', 'sgpa.html', 'cgpa.html', 'goal.html'];
const worker = read('sw.js');
const siteFiles = [...worker.match(/SITE_FILES = \[([^\]]*)\]/)[1].matchAll(/'([^']+)'/g)].map((match) => match[1]);

function fileFor(key) {
  if (key === '/') return 'index.html';
  return key.slice(1) + (key.includes('.') ? '' : '.html');
}

test('every file saved for offline use exists', () => {
  assert.ok(siteFiles.length > 0);
  siteFiles.forEach((key) => assert.ok(fs.existsSync(path.join(root, fileFor(key))), key));
});

test('each page is saved, along with the scripts, styles and images it shows', () => {
  const saved = siteFiles.map(fileFor);
  for (const page of pages) {
    assert.ok(saved.includes(page), page);
    for (const [, file] of read(page).matchAll(/(?:src=|rel="stylesheet" href=)"((?:js|css|assets)\/[^"]+)"/g)) {
      assert.ok(saved.includes(file), `${page} loads ${file}`);
    }
  }
});

test('the saved font and icon addresses match the ones the pages load', () => {
  for (const name of ['FONT_STYLES', 'ICON_STYLES']) {
    const url = worker.match(new RegExp(`${name} = '([^']+)'`))[1];
    pages.forEach((page) => assert.ok(read(page).includes(`href="${url}"`), `${name} in ${page}`));
  }
});

test('manifest images exist at the size they claim', () => {
  const manifest = JSON.parse(read('manifest.webmanifest'));
  for (const { src, sizes } of [...manifest.icons, ...manifest.screenshots]) {
    const png = fs.readFileSync(path.join(root, src));
    assert.equal(`${png.readUInt32BE(16)}x${png.readUInt32BE(20)}`, sizes, src);
  }
});
