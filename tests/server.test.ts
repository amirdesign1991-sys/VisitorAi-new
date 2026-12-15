import test from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import { createApp, extractMobile, toEnDigits } from '../server.ts';

async function withServer(
  fn: (baseUrl: string) => Promise<void>,
): Promise<void> {
  const app = createApp();
  const server = http.createServer(app);
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
  const addr = server.address();
  if (!addr || typeof addr === 'string') {
    server.close();
    throw new Error('Failed to bind test server');
  }
  try {
    await fn(`http://127.0.0.1:${addr.port}`);
  } finally {
    await new Promise<void>((resolve) => server.close(() => resolve()));
  }
}

test('toEnDigits and extractMobile normalize Iranian mobile numbers', () => {
  assert.equal(toEnDigits('۰۹۱۲۳۴۵۶۷۸۹'), '09123456789');
  assert.equal(extractMobile('+98 912 333 4444'), '09123334444');
  assert.equal(extractMobile('00989121112233'), '09121112233');
  assert.equal(extractMobile('02188776655'), '');
});

test('API guards discovery city injection, approval requirement, and Kavenegar webhook opt-out', async () => {
  await withServer(async (baseUrl) => {
    const healthRes = await fetch(`${baseUrl}/api/health`);
    assert.equal(healthRes.status, 200);
    assert.deepEqual(await healthRes.json(), { ok: true });

    const badCityRes = await fetch(`${baseUrl}/api/discover`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ category: 'hotel', city: 'a"];' }),
    });
    assert.equal(badCityRes.status, 400);

    const smsUnapprovedRes = await fetch(`${baseUrl}/api/send`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ items: [{ id: 'L1', phone: '09121111111', text: 'hi' }] }),
    });
    assert.equal(smsUnapprovedRes.status, 400);

    const waUnapprovedRes = await fetch(`${baseUrl}/api/whatsapp/send`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ items: [{ id: 'L1', phone: '09121111111', text: 'hi' }] }),
    });
    assert.equal(waUnapprovedRes.status, 400);

    const webhookRes = await fetch(`${baseUrl}/api/webhooks/kavenegar`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ from: '۰۹۱۲۵۵۵۶۶۷۷', message: '۱۱' }),
    });
    assert.equal(webhookRes.status, 200);
    assert.deepEqual(await webhookRes.json(), {
      ok: true,
      optedOut: true,
      phone: '09125556677',
    });
  });
});
