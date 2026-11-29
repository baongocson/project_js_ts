import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import https from 'node:https';
import { chromium, expect } from '@playwright/test';

// Read-only local checks. Export the local certificate first (see docs).
const baseURL = 'https://localhost:8443';
const ca = readFileSync(new URL('../docker/local-nginx.crt', import.meta.url));
await new Promise((resolve, reject) => {
  https.get(`${baseURL}/api/v1/health`, { ca }, response => {
    response.resume();
    try {
      assert.equal(response.statusCode, 200);
      assert.equal(response.socket.authorized, true);
      resolve();
    } catch (error) { reject(error); }
  }).on('error', reject);
});
console.log('PASS: TLS chain and localhost hostname verified against exported local certificate.');

const browser = await chromium.launch({ channel: process.env.DOCKER_SMOKE_CHANNEL || undefined });
try {
  // Trust is checked above; this flag applies only to this isolated test context.
  const context = await browser.newContext({ baseURL, ignoreHTTPSErrors: true });
  const health = await context.request.get('/api/v1/health');
  assert.equal(health.status(), 200);
  assert.equal((await health.json()).database, 'connected');
  assert.match(health.headers().server, /nginx/);
  assert.equal((await context.request.get('/api/v1/projects')).status(), 401);
  assert.equal((await context.request.get('/api/v1/not-a-real-route')).status(), 404);
  const page = await context.newPage();
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  assert.equal((await page.goto('/login')).status(), 200);
  await expect(page.getByRole('button', { name: 'Đăng nhập', exact: true })).toBeVisible();
  assert.equal((await page.reload()).status(), 200);
  await expect(page.getByLabel('Email', { exact: true })).toBeVisible();
  const assetURLs = await page.locator('script[src],link[rel="stylesheet"]').evaluateAll(
    elements => elements.map(element => element.src || element.href),
  );
  assert.ok(assetURLs.length >= 2);
  for (const url of assetURLs) assert.equal((await context.request.get(url)).status(), 200);
  assert.deepEqual(errors, []);
  console.log('PASS: Nginx, database health, API 401/404, login rendering, JS/CSS assets and React Router reload. No data mutations.');
} finally {
  await browser.close();
}
