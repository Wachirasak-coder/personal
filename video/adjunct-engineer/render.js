// Usage: node render.js stills 0,4.9,12 | node render.js frames <from> <to> | node render.js info
const { chromium } = require('playwright');
const fs = require('fs'), path = require('path');
const FPS = 30, root = __dirname;
const types = { '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.html': 'text/html', '.woff2': 'font/woff2', '.woff': 'font/woff' };

async function open() {
  const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--font-render-hinting=none'] });
  const page = await browser.newPage({ viewport: { width: 1080, height: 1920 } });
  const errors = [];
  page.on('console', m => { if (m.type() === 'error' || m.type() === 'warning') errors.push(m.text()); });
  page.on('pageerror', e => errors.push(e.message));
  await page.route('http://app/**', r => {
    const f = path.join(root, decodeURIComponent(new URL(r.request().url()).pathname));
    if (!fs.existsSync(f)) return r.fulfill({ status: 404, body: 'missing ' + f });
    r.fulfill({ body: fs.readFileSync(f), contentType: types[path.extname(f)] || 'application/octet-stream' });
  });
  await page.goto('http://app/src/index.html');
  try { await page.waitForFunction('window.ready', null, { timeout: 90000 }); }
  catch (e) { console.error(errors.join('\n')); throw e; }
  return { browser, page, errors };
}

(async () => {
  const [mode, a, b] = process.argv.slice(2);
  const { browser, page, errors } = await open();
  const duration = await page.evaluate('window.info.duration');
  fs.mkdirSync(path.join(root, 'out/stills'), { recursive: true });
  fs.mkdirSync(path.join(root, 'out/frames'), { recursive: true });
  if (mode === 'stills') {
    for (const s of a.split(',')) {
      await page.evaluate(`renderFrame(${+s})`);
      await page.screenshot({ type: 'jpeg', quality: 90, path: `${root}/out/stills/t${(+s).toFixed(2).padStart(6, '0')}.jpg` });
    }
  } else if (mode === 'frames') {
    const from = +a, to = Math.min(+b, Math.round(duration * FPS));
    for (let i = from; i < to; i++) {
      await page.evaluate(`renderFrame(${i / FPS})`);
      await page.screenshot({ type: 'jpeg', quality: 95, path: `${root}/out/frames/${String(i).padStart(5, '0')}.jpg` });
    }
    console.log('done', from, to);
  } else console.log({ duration, frames: Math.round(duration * FPS) });
  if (errors.length) console.log('PAGE MESSAGES:\n' + [...new Set(errors)].slice(0, 12).join('\n'));
  await browser.close();
})();
