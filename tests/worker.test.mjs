import test from 'node:test';
import assert from 'node:assert/strict';
import worker, { validateContactInput, buildEmailPayload, escapeHtml } from '../src/worker.js';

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

test('buildEmailPayload builds safe Resend payload from form.drpravinagarwal.in to agarwaldrpravin@gmail.com', () => {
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
      FROM_EMAIL: 'appointments@form.drpravinagarwal.in',
      TO_EMAIL: 'agarwaldrpravin@gmail.com',
    }
  );

  assert.equal(payload.from, 'Dr. Pravin Agarwal Clinic <appointments@form.drpravinagarwal.in>');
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
