import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import worker, { validateContactInput, buildEmailPayload, escapeHtml, syncWebsiteCatalogFromClinic } from '../src/worker.js';

test('escapeHtml neutralizes XSS characters', () => {
  const escaped = escapeHtml('<script>alert("x") & \'y\'</script>');
  assert.equal(escaped, '&lt;script&gt;alert(&quot;x&quot;) &amp; &#39;y&#39;&lt;/script&gt;');
});

test('validateContactInput rejects missing or invalid fields', () => {
  const res = validateContactInput({
    name: 'A',
    phone: '123',
    email: 'not-an-email',
    consent: false,
  });
  assert.equal(res.ok, false);
  assert.ok(res.fieldErrors.name);
  assert.ok(res.fieldErrors.phone);
  assert.ok(res.fieldErrors.email);
  assert.ok(res.fieldErrors.consent);
});

test('validateContactInput traps honeypot spam silently', () => {
  const res = validateContactInput({
    name: 'Spam Bot',
    phone: '9058985577',
    consent: true,
    website: 'https://spam.example.com',
  });
  assert.equal(res.ok, true);
  assert.equal(res.spam, true);
});

test('buildEmailPayload builds safe Resend payload from form@drpravinagarwal.in to agarwaldrpravin@gmail.com', () => {
  const payload = buildEmailPayload(
    {
      name: 'Ramesh <Kumar>',
      phone: '+91 9058985577',
      email: 'ramesh@example.com',
      service: 'Ultrasound Abdomen',
      preferredDate: '2026-12-30',
      message: 'Morning slot preferred\nFasting scan',
      sourceSection: 'Hero Quick Form',
    },
    {
      FROM_EMAIL: 'form@drpravinagarwal.in',
      TO_EMAIL: 'agarwaldrpravin@gmail.com',
    }
  );

  assert.equal(payload.from, 'Dr. Pravin Agarwal Clinic <form@drpravinagarwal.in>');
  assert.deepEqual(payload.to, ['agarwaldrpravin@gmail.com']);
  assert.equal(payload.reply_to, 'ramesh@example.com');
  assert.equal(payload.subject, 'Clinic Inquiry: Ramesh <Kumar> (Ultrasound Abdomen)');
  assert.match(payload.html, /Ramesh &lt;Kumar&gt;/);
  assert.doesNotMatch(payload.html, /<Kumar>/);
  assert.doesNotMatch(payload.html, /background(?:-color)?:\s*#00(?:2134|1a29|0000|0)/i);
  assert.match(payload.html, /name="viewport"/);
});

test('GET /api/health returns service status', async () => {
  const res = await worker.fetch(new Request('https://drpravinagarwal.in/api/health'), {});
  assert.equal(res.status, 200);
  const body = await res.json();
  assert.equal(body.ok, true);
  assert.equal(body.service, 'drpravinagarwal-website');
});

test('POST /api/contact validates and rejects non-POST methods', async () => {
  const badMethod = await worker.fetch(new Request('https://drpravinagarwal.in/api/contact', { method: 'GET' }), {});
  assert.equal(badMethod.status, 405);

  const badInput = await worker.fetch(
    new Request('https://drpravinagarwal.in/api/contact', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name: '', phone: '12', consent: false }),
    }),
    {}
  );
  assert.equal(badInput.status, 400);
  const data = await badInput.json();
  assert.equal(data.ok, false);
});

test('POST /api/sync-prices authenticates clinic request, updates KV prices and consultancy fee, and serves live /data/services.json', async () => {
  const staticCatalogText = readFileSync(new URL('../public/data/services.json', import.meta.url), 'utf8');
  const kvStore = new Map();
  const env = {
    CLINIC_WEBSITE_SYNC_SECRET: 'test-sync-secret',
    WEBSITE_KV: {
      async get(key, type) {
        const val = kvStore.get(key) ?? null;
        if (val === null) return null;
        return type === 'json' ? JSON.parse(val) : val;
      },
      async put(key, val) {
        kvStore.set(key, String(val));
      },
    },
    ASSETS: {
      async fetch() {
        return new Response(staticCatalogText, { headers: { 'Content-Type': 'application/json' } });
      },
    },
  };

  // Unauthorized request rejected
  const unauthRes = await worker.fetch(
    new Request('https://drpravinagarwal.in/api/sync-prices', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'X-Clinic-Sync-Key': 'wrong-key' },
      body: JSON.stringify({ consultancyFee: 450, categories: [] }),
    }),
    env,
  );
  assert.equal(unauthRes.status, 401);

  // Authorized request from clinic updates consultancy + test prices (including aliases & combo tests)
  const syncRes = await worker.fetch(
    new Request('https://drpravinagarwal.in/api/sync-prices', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'X-Clinic-Sync-Key': 'test-sync-secret' },
      body: JSON.stringify({
        consultancyFee: 450,
        categories: [
          { label: 'Ultrasound', items: [['Abdomen', 950], ['Thyroid', 1350]] },
          { label: 'Fever Related', items: [['Widal', 80], ['CBC (Hb%, TLC, DLC, Platelets) 5 Part', 250]] },
          { label: 'Heart Related', items: [['ECG', 500], ['TropT', 1100]] },
          { label: 'Thyroid Related', items: [['TSH', 250]] },
        ],
      }),
    }),
    env,
  );
  assert.equal(syncRes.status, 200);
  const syncJson = await syncRes.json();
  assert.equal(syncJson.ok, true);
  assert.equal(syncJson.consultancyFee, 450);
  assert.ok(syncJson.updatedCount >= 6);

  // Live /data/services.json serves KV-synced prices with no-store
  const svcRes = await worker.fetch(new Request('https://drpravinagarwal.in/data/services.json'), env);
  assert.equal(svcRes.status, 200);
  assert.match(svcRes.headers.get('cache-control') || '', /no-store/);
  const live = await svcRes.json();
  assert.equal(live.consultancy.fee, 450);
  const usg = live.categories.find((c) => c.id === 'ultrasound');
  assert.equal(usg.items.find((i) => i.name === 'Ultrasound Abdomen').price, 950);
  assert.equal(usg.items.find((i) => i.name === 'Thyroid Ultrasound').price, 1350);
  const fever = live.categories.find((c) => c.id === 'fever');
  assert.equal(fever.items.find((i) => i.name === 'Widal Test').price, 80);
  assert.equal(fever.items.find((i) => i.name === 'CBC (Hb%, TLC, DLC, Platelets) 5-Part').price, 250);
  const heart = live.categories.find((c) => c.id === 'heart');
  assert.equal(heart.items.find((i) => i.name === 'ECG (Electrocardiogram)').price, 500);
  assert.equal(heart.items.find((i) => i.name === 'Trop-T (Troponin T)').price, 1100);
});
