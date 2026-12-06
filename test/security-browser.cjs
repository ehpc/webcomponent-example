'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const http = require('node:http');
const path = require('node:path');
const { chromium } = require('playwright-core');

(async () => {
  const root = path.resolve(__dirname, '../src');
  const server = http.createServer((req, res) => {
    const files = { '/': ['index.html', 'text/html'], '/realtime-clock.js': ['realtime-clock.js', 'text/javascript'] };
    const file = files[req.url];
    if (!file) { res.writeHead(404).end(); return; }
    res.writeHead(200, { 'content-type': file[1] });
    fs.createReadStream(path.join(root, file[0])).pipe(res);
  });
  await new Promise((resolve, reject) => server.once('error', reject).listen(0, '127.0.0.1', resolve));
  let browser;
  try {
    browser = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox', '--disable-background-networking'] });
    const page = await browser.newPage();
    await page.goto(`http://127.0.0.1:${server.address().port}/`);
    const clock = page.locator('realtime-clock');
    assert.equal(await clock.count(), 1);
    assert.equal((await clock.textContent()).trim(), 'Current time:');
    const initial = await clock.evaluate(element => element.shadowRoot.querySelector('.time').textContent);
    assert.ok(initial);
    assert.equal(await clock.evaluate(element => element.shadowRoot.querySelector('slot').assignedNodes()[0].textContent.trim()), 'Current time:');
    await page.waitForFunction(previous => document.querySelector('realtime-clock').shadowRoot.querySelector('.time').textContent !== previous, initial, { timeout: 5000 });
    console.log('Real custom-element slot and live clock update passed in Chromium.');
  } finally {
    if (browser) await browser.close();
    await new Promise(resolve => server.close(resolve));
  }
})().catch(error => { console.error(error); process.exitCode = 1; });
