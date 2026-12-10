// Renders the SVG icons to the PNGs the app needs. Needs Playwright. public/icon.svg is the rounded tile, icon-maskable.svg is full bleed.
const { chromium } = require('playwright');
const fs = require('node:fs');
const path = require('node:path');

const pub = path.join(__dirname, '..', 'public');
const jobs = [['icon.svg', 'icon-192.png', 192], ['icon.svg', 'icon-512.png', 512], ['icon-maskable.svg', 'icon-maskable-512.png', 512], ['icon-maskable.svg', 'apple-touch-icon.png', 180]];
(async () => {
  const browser = await chromium.launch();
  for (const [src, out, size] of jobs) {
    const svg = fs.readFileSync(path.join(pub, src), 'utf8').replace(/<svg ([^>]*?)width="\d+" height="\d+"/, `<svg $1width="${size}" height="${size}"`);
    const page = await browser.newPage({ viewport: { width: size, height: size } });
    await page.setContent(`<body style="margin:0;background:transparent">${svg}</body>`);
    await page.screenshot({ path: path.join(pub, out), omitBackground: true });
  }
  await browser.close();
})();
