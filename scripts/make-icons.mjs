// Renders the Home Screen icons from src/assets/anvil.svg with headless Edge or Chrome.
import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';

const BROWSERS = [
  'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
  'C:/Program Files/Microsoft/Edge/Application/msedge.exe',
  'C:/Program Files/Google/Chrome/Application/chrome.exe',
  '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  '/usr/bin/google-chrome',
];
const browser = BROWSERS.find((path) => existsSync(path));
if (!browser) throw new Error('Needs Edge or Chrome installed to draw the icons.');

const art = readFileSync('src/assets/anvil.svg', 'utf8');
const inner = art.replace(/^[\s\S]*?<svg[^>]*>/, '').replace(/<\/svg>\s*$/, '');

// Square tile with the anvil inside the maskable safe circle (centre 80%).
const tile = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 200">
  <rect width="200" height="200" fill="#11100E"/>
  <svg x="22" y="38" width="156" height="117" viewBox="0 0 200 150">${inner}</svg>
</svg>
`;

mkdirSync('public/icons', { recursive: true });
writeFileSync('public/anvil.svg', tile);

const work = mkdtempSync(join(tmpdir(), 'forge-icons-'));
try {
  for (const size of [180, 192, 512]) {
    const page = join(work, `icon-${size}.html`);
    writeFileSync(
      page,
      `<!doctype html><style>html,body{margin:0;background:#11100E}img{display:block}</style>` +
        `<img src="${pathToFileURL(resolve('public/anvil.svg'))}" width="${size}" height="${size}">`,
    );
    execFileSync(browser, [
      '--headless=new',
      '--disable-gpu',
      '--hide-scrollbars',
      '--force-device-scale-factor=1',
      `--user-data-dir=${join(work, 'profile')}`,
      `--window-size=${size},${size}`,
      `--screenshot=${resolve(`public/icons/icon-${size}.png`)}`,
      pathToFileURL(page).href,
    ], { stdio: 'ignore' });
  }
} finally {
  rmSync(work, { recursive: true, force: true });
}
