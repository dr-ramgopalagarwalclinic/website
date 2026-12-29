/**
 * Dr. Pravin Kumar Agarwal & Dr. Ramgopal Agarwal Diagnostic Clinic
 * Public Website Worker + Contact/Appointment Email API (Resend)
 */

const MAX_BODY_BYTES = 16 * 1024;
const MAX_SYNC_BODY_BYTES = 256 * 1024;
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const KV_SERVICES_KEY = 'services:main';

const CLINIC_PRICE_ALIASES = {
  'ultrasound abdomen': ['abdomen', 'usg abdomen', 'ultrasound abdomen'],
  'pregnancy ultrasound': ['pregnancy', 'usg pregnancy', 'pregnancy ultrasound'],
  'abdomen + pregnancy scan': ['abdomen + pregnancy', 'abdomen + pregnancy scan'],
  'scrotal (testis) ultrasound': ['scrotal (testis)', 'scrotal ultrasound', 'scrotal (testis) ultrasound'],
  'thyroid ultrasound': ['thyroid ultrasound', 'thyroid'],
  'antenatal / nt-nb scan': ['anti n.b. scan', 'nt-nb scan', 'antenatal / nt-nb scan'],
  'x-ray chest': ['chest', 'chest pa', 'x-ray chest'],
  'x-ray shoulder / elbow / wrist / hand': ['soulder', 'shoulder', 'elbow', 'wrist', 'hand', 'x-ray shoulder / elbow / wrist / hand'],
  'x-ray hip / thigh / knee / ankle / foot': ['hip', 'thigh', 'knee', 'ankle', 'foot', 'x-ray hip / thigh / knee / ankle / foot'],
  'x-ray p.n.s. (sinuses)': ['p.n.s.', 'pns', 'x-ray p.n.s. (sinuses)'],
  'x-ray k.u.b. abdomen': ['k.u.b. abdomen', 'kub', 'x-ray k.u.b. abdomen'],
  'x-ray l.s. spine': ['l.s. spine', 'ls spine', 'x-ray l.s. spine'],
  'x-ray skull / cervical / d.l. spine': ['skull', 'cervical', 'd.l. spine', 'x-ray skull / cervical / d.l. spine'],
  'dental x-ray': ['dental', 'dental x-ray'],
  'cbc (hb%, tlc, dlc, platelets) 5-part': ['cbc (hb%, tlc, dlc, platelets) 5 part', 'cbc', 'cbc (hb%, tlc, dlc, platelets) 5-part'],
  'malaria (antigen & antibody)': ['malaria (antigen, antibody)', 'malaria', 'malaria (antigen & antibody)'],
  'dengue (ns1ag, igg & igm)': ['dengue (ns1ag, igg & igm)', 'dengue'],
  'widal test': ['widal', 'widal test'],
  'typhidot': ['typhidot'],
  'eosinophilia': ['eosinophilia'],
  'crp (c-reactive protein)': ['crp', 'crp (c-reactive protein)'],
  'esr': ['esr'],
  'afb / mantoux test': ['afb', 'afb / mantoux test'],
  'ecg (electrocardiogram)': ['ecg', 'ecg (electrocardiogram)'],
  'lipid profile': ['lipid profile'],
  'cholesterol': ['cholestrol', 'cholesterol'],
  'trop-t (troponin t)': ['tropt', 'trop t', 'trop-t', 'trop-t (troponin t)'],
  'trop-i (troponin i)': ['tropi', 'trop i', 'trop-i', 'trop-i (troponin i)'],
  'lft (liver function test)': ['lft', 'lft (liver function test)'],
  's-bilirubin / sgpt / sgot (each)': ['s-bilirubin', 'sgpt', 'sgot', 's-bilirubin / sgpt / sgot (each)'],
  'hbsag': ['hbsag'],
  'hcv': ['hcv'],
  'kft (kidney function test)': ['kft', 'kft (kidney function test)'],
  'serum creatinine / blood urea (each)': ['s.cretanine', 'serum creatinine', 'blood urea', 'serum creatinine / blood urea (each)'],
  'urine routine & microscopy (r/m)': ['urine - r/m', 'urine r/m', 'urine routine & microscopy (r/m)'],
  'hba1c (3-month sugar average)': ['hba1c', 'hba1c (3-month sugar average)'],
  'fbs / rbs / ppbs blood sugar (each)': ['fbs', 'rbs', 'ppbs', 'fbs / rbs / ppbs blood sugar (each)'],
  'thyroid profile (t3, t4, tsh)': ['t3, t4, tsh', 'thyroid profile (t3, t4, tsh)'],
  'tsh': ['tsh'],
  'free thyroid (ft3, ft4, tsh)': ['ft3, ft4, ftsh', 'ft3, ft4, tsh', 'free thyroid (ft3, ft4, tsh)'],
  'vitamin d3': ['vit d3', 'vitamin d3'],
  'ra factor (quantitative)': ['r.a. factor quantative', 'ra factor', 'ra factor (quantitative)'],
  'hla-b27': ['hlab-27', 'hla-b27'],
  'uric acid': ['uric acid'],
  'serum calcium': ['s.ca', 'serum calcium'],
  'complete health checkup package': ['complete health check up', 'complete health checkup package'],
  'mini health checkup package': ['mini health check up', 'mini health checkup package'],
  'pregnancy profile': ['pragnency profile', 'pregnancy profile'],
  'torch igg / igm (each)': ['torch igg', 'torch igm', 'torch igg / igm (each)'],
  'prolactin / lh / fsh (each)': ['serum prolaction', 'prolactin', 'lh', 'fsh', 'prolactin / lh / fsh (each)'],
  'psa (prostate specific antigen)': ['psa', 'psa (prostate specific antigen)'],
  'serum amylase / lipase (each)': ['s.amytlase', 's.amylase', 's.lipase', 'serum amylase / lipase (each)'],
  'blood group': ['b.group', 'blood group'],
};

function normServiceKey(name) {
  return String(name || '')
    .toLowerCase()
    .replace(/\s+/g, ' ')
    .trim();
}

function normLooseKey(name) {
  return normServiceKey(name).replace(/[^a-z0-9]/g, '');
}

async function sha256Bytes(value) {
  const data = new TextEncoder().encode(String(value ?? ''));
  return new Uint8Array(await crypto.subtle.digest('SHA-256', data));
}

async function sameSecret(provided, expected) {
  if (!expected) return false;
  const [a, b] = await Promise.all([sha256Bytes(provided || ''), sha256Bytes(expected)]);
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a[i] ^ b[i];
  return diff === 0;
}

export function syncWebsiteCatalogFromClinic(baseCatalog, payload) {
  const cloned = JSON.parse(JSON.stringify(baseCatalog || {}));
  const updatedItems = [];

  if (payload && payload.consultancyFee !== undefined) {
    const nextFee = Math.round(Number(payload.consultancyFee));
    if (Number.isFinite(nextFee) && nextFee > 0 && cloned.consultancy) {
      const oldFee = Number(cloned.consultancy.fee) || 0;
      if (oldFee !== nextFee) {
        updatedItems.push({ name: cloned.consultancy.label || 'Physician Consultancy', oldPrice: oldFee, newPrice: nextFee });
      }
      cloned.consultancy.fee = nextFee;
    }
  }

  // Index clinic items by exact normalized name & loose alphanumeric key,
  // skipping malformed CSV split fragments or unpriced/placeholder items.
  const exactMap = new Map();
  const looseMap = new Map();
  const byCategoryAndName = new Map();
  const clinicCategories = Array.isArray(payload?.categories) ? payload.categories : [];
  for (const cat of clinicCategories) {
    const catLabel = normServiceKey(cat?.label || '');
    if (catLabel === 'new category') continue;
    const items = Array.isArray(cat?.items) ? cat.items : [];
    for (const entry of items) {
      const rawName = Array.isArray(entry) ? entry[0] : entry?.name;
      const rawPrice = Array.isArray(entry) ? entry[1] : entry?.price;
      const price = Math.round(Number(rawPrice));
      const cleanName = String(rawName || '').replace(/\s+/g, ' ').trim();
      if (!cleanName || /^new test$/i.test(cleanName)) continue;
      if (!Number.isFinite(price) || price <= 0) continue;
      // Ignore legacy clinic "Other" duplicates that conflict with specialized panels
      const isArtifactOther = catLabel === 'other' && ['cbc (hb%', 'tlc', 'dlc', 'platelets) 5 part', 'malaria (antigen', 'antibody)', 't3', 't4', 'dengue (ns1ag', 'igg & igm)'].includes(cleanName.toLowerCase());
      if (isArtifactOther) continue;

      const kExact = normServiceKey(cleanName);
      const kLoose = normLooseKey(cleanName);
      if (!exactMap.has(kExact)) exactMap.set(kExact, price);
      if (!looseMap.has(kLoose)) looseMap.set(kLoose, price);
      byCategoryAndName.set(`${catLabel}::${kExact}`, price);
    }
  }

  const lookupClinicPrice = (websiteCatId, websiteItemName) => {
    const key = normServiceKey(websiteItemName);
    const aliases = CLINIC_PRICE_ALIASES[key] || [key];
    // For Ultrasound "Thyroid Ultrasound", prefer Ultrasound->Thyroid before blood Thyroid
    if (websiteCatId === 'ultrasound' && key === 'thyroid ultrasound') {
      const u = byCategoryAndName.get('ultrasound::thyroid');
      if (Number.isFinite(u)) return u;
    }
    for (const alias of aliases) {
      if (websiteCatId === 'ultrasound' && alias === 'thyroid') {
        const u = byCategoryAndName.get('ultrasound::thyroid');
        if (Number.isFinite(u)) return u;
        continue;
      }
      if (exactMap.has(alias)) return exactMap.get(alias);
      const loose = normLooseKey(alias);
      if (looseMap.has(loose)) return looseMap.get(loose);
    }
    return null;
  };

  for (const cat of (cloned.categories || [])) {
    for (const item of (cat.items || [])) {
      const matched = lookupClinicPrice(cat.id, item.name);
      if (matched !== null && matched !== Number(item.price)) {
        updatedItems.push({ name: item.name, oldPrice: Number(item.price), newPrice: matched });
        item.price = matched;
      }
    }
  }

  cloned.syncedAt = new Date().toISOString();
  cloned.sourceUpdatedAt = payload?.updatedAt || cloned.syncedAt;
  return { catalog: cloned, updatedItems };
}

const SECURITY_HEADERS = {
  'X-Content-Type-Options': 'nosniff',
  'X-Frame-Options': 'SAMEORIGIN',
  'Referrer-Policy': 'same-origin',
};

function jsonResponse(payload, status = 200, extraHeaders = {}) {
  return new Response(JSON.stringify(payload), {
    status,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': 'no-store',
      ...SECURITY_HEADERS,
      ...extraHeaders,
    },
  });
}

export function escapeHtml(value) {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function cleanText(value, maxLen = 500) {
  return String(value ?? '')
    .replace(/[\r\n\t]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, maxLen);
}

function cleanMultiline(value, maxLen = 2000) {
  return String(value ?? '')
    .replace(/\r\n/g, '\n')
    .trim()
    .slice(0, maxLen);
}

export function validateContactInput(raw) {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    return { ok: false, error: 'Invalid request body.' };
  }

  // Honeypot trap for automated spam bots
  if (cleanText(raw.website || raw.company || '', 100)) {
    return { ok: true, spam: true };
  }

  const name = cleanText(raw.name, 100);
  const phoneRaw = cleanText(raw.phone, 30);
  const phoneDigits = phoneRaw.replace(/\D/g, '');
  const email = cleanText(raw.email, 160);
  const service = cleanText(raw.service, 120) || 'General Consultation / Diagnostic Inquiry';
  const preferredDate = cleanText(raw.preferredDate, 40);
  const message = cleanMultiline(raw.message, 2000);
  const sourceSection = cleanText(raw.source, 60) || 'Website Form';
  const consent = Boolean(raw.consent);

  const fieldErrors = {};
  if (name.length < 2) {
    fieldErrors.name = 'Please enter your full name (at least 2 characters).';
  }
  if (phoneDigits.length < 10 || phoneDigits.length > 15) {
    fieldErrors.phone = 'Please enter a valid 10-digit mobile or contact number.';
  }
  if (email && !EMAIL_RE.test(email)) {
    fieldErrors.email = 'Please enter a valid email address or leave it blank.';
  }
  if (!consent) {
    fieldErrors.consent = 'Please confirm permission to contact you regarding your inquiry.';
  }

  if (Object.keys(fieldErrors).length > 0) {
    const firstError = Object.values(fieldErrors)[0];
    return { ok: false, error: firstError, fieldErrors };
  }

  return {
    ok: true,
    spam: false,
    data: {
      name,
      phone: phoneRaw,
      email,
      service,
      preferredDate,
      message,
      sourceSection,
    },
  };
}

export function buildEmailPayload(data, env = {}) {
  const fromEmail = env.FROM_EMAIL || 'form@drpravinagarwal.in';
  const toEmail = env.TO_EMAIL || 'agarwaldrpravin@gmail.com';
  const istNow = new Date().toLocaleString('en-IN', {
    timeZone: 'Asia/Kolkata',
    dateStyle: 'medium',
    timeStyle: 'short',
    hour12: true,
  });

  const subject = `Clinic Inquiry: ${data.name} (${data.service})`;

  const rows = [
    ['Patient / Visitor Name', data.name],
    ['Phone / WhatsApp', data.phone],
    ['Email', data.email || 'Not provided'],
    ['Service / Test', data.service],
    ['Preferred Date', data.preferredDate || 'Flexible / Next available'],
    ['Source', data.sourceSection],
    ['Submitted (IST)', istNow],
  ];

  const stackedRowsHtml = rows
    .map(
      ([label, val]) => `
        <tr>
          <td style="padding:12px 0;border-bottom:1px solid #e6eef7;">
            <div style="font-size:11px;font-weight:700;text-transform:uppercase;letter-spacing:0.6px;color:#5a6b7c;margin-bottom:4px;">${escapeHtml(label)}</div>
            <div style="font-size:15px;line-height:1.5;font-weight:600;color:#001a29;word-break:break-word;">${escapeHtml(val)}</div>
          </td>
        </tr>`
    )
    .join('');

  const messageHtml = data.message
    ? escapeHtml(data.message).replace(/\n/g, '<br>')
    : '<span style="color:#626b6d;">No additional notes provided.</span>';

  const html = `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>${escapeHtml(subject)}</title>
</head>
<body style="margin:0;padding:12px;background-color:#f4faff;font-family:'DM Sans',Arial,sans-serif;color:#001a29;">
  <table role="presentation" cellpadding="0" cellspacing="0" width="100%" style="max-width:580px;margin:0 auto;background-color:#ffffff;border:1px solid #d5e4f3;border-radius:12px;overflow:hidden;">
    <tr>
      <td style="background-color:#eaf4fe;padding:20px 20px 18px;border-bottom:1px solid #cfe3f7;">
        <div style="font-size:11px;letter-spacing:0.9px;text-transform:uppercase;color:#1082e3;font-weight:700;margin-bottom:6px;">Dr. Ramgopal Agarwal Diagnostic Clinic (Est. 1965)</div>
        <h1 style="margin:0 0 4px;font-size:20px;line-height:1.3;color:#001a29;">New Appointment &amp; Inquiry</h1>
        <p style="margin:0;font-size:13.5px;line-height:1.45;color:#465a6b;">Dr. Pravin Kumar Agarwal (M.D. Physician, PG in Ultrasonography)</p>
      </td>
    </tr>
    <tr>
      <td style="padding:8px 20px 18px;background-color:#ffffff;">
        <table role="presentation" cellpadding="0" cellspacing="0" width="100%" style="border-collapse:collapse;">
          ${stackedRowsHtml}
        </table>
      </td>
    </tr>
    <tr>
      <td style="padding:0 20px 20px;background-color:#ffffff;">
        <div style="background-color:#f4faff;border:1px solid #d8e7f6;border-radius:10px;padding:14px 16px;">
          <div style="font-size:11px;font-weight:700;text-transform:uppercase;letter-spacing:0.7px;color:#1082e3;margin-bottom:6px;">Patient Message / Symptoms</div>
          <div style="font-size:14.5px;line-height:1.6;color:#001a29;word-break:break-word;">${messageHtml}</div>
        </div>
      </td>
    </tr>
    <tr>
      <td style="padding:14px 20px;background-color:#f4faff;border-top:1px solid #e1ecf7;font-size:12px;line-height:1.5;color:#5a6b7c;">
        Sent via <strong>drpravinagarwal.in</strong> (${escapeHtml(fromEmail)})<br />
        Katra Bazar, 5 Manjila, 1919, Near Chote Halwai, Shikohabad, UP 283135
      </td>
    </tr>
  </table>
</body>
</html>`;

  const text = [
    'New Appointment & Inquiry: Dr. Ramgopal Agarwal Diagnostic Clinic (Est. 1965)',
    '----------------------------------------------------------------------',
    ...rows.map(([label, val]) => `${label}: ${val}`),
    '',
    'Patient Message / Symptoms:',
    data.message || 'No additional notes provided.',
  ].join('\n');

  const payload = {
    from: `Dr. Pravin Agarwal Clinic <${fromEmail}>`,
    to: [toEmail],
    subject,
    html,
    text,
  };

  if (data.email) {
    payload.reply_to = data.email;
  }

  return payload;
}

async function handleContact(request, env) {
  const contentLength = Number(request.headers.get('content-length') || 0);
  if (contentLength > MAX_BODY_BYTES) {
    return jsonResponse({ ok: false, error: 'Request payload is too large.' }, 413);
  }

  let bodyText;
  try {
    bodyText = await request.text();
  } catch {
    return jsonResponse({ ok: false, error: 'Unable to read request body.' }, 400);
  }

  if (bodyText.length > MAX_BODY_BYTES) {
    return jsonResponse({ ok: false, error: 'Request payload is too large.' }, 413);
  }

  let parsed;
  try {
    parsed = JSON.parse(bodyText);
  } catch {
    return jsonResponse({ ok: false, error: 'Invalid JSON payload.' }, 400);
  }

  const validation = validateContactInput(parsed);
  if (!validation.ok) {
    return jsonResponse(
      { ok: false, error: validation.error, fieldErrors: validation.fieldErrors },
      400
    );
  }

  if (validation.spam) {
    return jsonResponse({ ok: true, id: 'accepted' }, 200);
  }

  if (!env.RESEND_API_KEY) {
    console.error(JSON.stringify({ level: 'error', message: 'Missing RESEND_API_KEY secret' }));
    return jsonResponse(
      {
        ok: false,
        error: 'Email service is temporarily unconfigured. Please call +91 90589 85577 directly.',
      },
      503
    );
  }

  const emailPayload = buildEmailPayload(validation.data, env);

  try {
    const resendResponse = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${env.RESEND_API_KEY}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(emailPayload),
    });

    const resendData = await resendResponse.json().catch(() => ({}));
    if (!resendResponse.ok) {
      console.error(
        JSON.stringify({
          level: 'error',
          message: 'Resend API failed',
          status: resendResponse.status,
          detail: resendData?.message || 'unknown',
        })
      );
      return jsonResponse(
        {
          ok: false,
          error: 'Could not send inquiry right now. Please call +91 90589 85577 or +91 89238 35003.',
        },
        502
      );
    }

    console.log(
      JSON.stringify({
        level: 'info',
        message: 'Inquiry email sent',
        id: resendData.id || null,
        service: validation.data.service,
      })
    );

    return jsonResponse(
      {
        ok: true,
        id: resendData.id || null,
        message: 'Thank you! Your appointment request has been sent to Dr. Pravin Agarwal’s clinic.',
      },
      200
    );
  } catch (err) {
    console.error(
      JSON.stringify({
        level: 'error',
        message: 'Network error calling Resend API',
        error: err instanceof Error ? err.message : String(err),
      })
    );
    return jsonResponse(
      {
        ok: false,
        error: 'Network error while submitting form. Please call +91 90589 85577 directly.',
      },
      502
    );
  }
}

async function loadStaticCatalog(request, env) {
  if (!env.ASSETS) return null;
  const assetReq = new Request(new URL('/data/services.json', request.url), { method: 'GET' });
  const assetRes = await env.ASSETS.fetch(assetReq);
  if (!assetRes.ok) return null;
  return assetRes.json().catch(() => null);
}

async function handleGetServicesJson(request, env) {
  if (env.WEBSITE_KV) {
    const stored = await env.WEBSITE_KV.get(KV_SERVICES_KEY, 'json').catch(() => null);
    if (stored && Array.isArray(stored.categories)) {
      return jsonResponse(stored, 200);
    }
  }
  const fallback = await loadStaticCatalog(request, env);
  if (fallback) {
    return jsonResponse(fallback, 200);
  }
  return jsonResponse({ ok: false, error: 'Service catalog unavailable' }, 404);
}

async function handleSyncPrices(request, env) {
  if (!env.CLINIC_WEBSITE_SYNC_SECRET) {
    return jsonResponse({ ok: false, error: 'Website sync secret is not configured.' }, 503);
  }
  const provided = request.headers.get('x-clinic-sync-key') || '';
  if (!(await sameSecret(provided, env.CLINIC_WEBSITE_SYNC_SECRET))) {
    return jsonResponse({ ok: false, error: 'Unauthorized price sync request.' }, 401);
  }

  const contentLength = Number(request.headers.get('content-length') || 0);
  if (contentLength > MAX_SYNC_BODY_BYTES) {
    return jsonResponse({ ok: false, error: 'Sync payload too large.' }, 413);
  }

  let body;
  try {
    const rawText = await request.text();
    if (rawText.length > MAX_SYNC_BODY_BYTES) {
      return jsonResponse({ ok: false, error: 'Sync payload too large.' }, 413);
    }
    body = JSON.parse(rawText);
  } catch {
    return jsonResponse({ ok: false, error: 'Invalid JSON payload.' }, 400);
  }

  let baseCatalog = env.WEBSITE_KV ? await env.WEBSITE_KV.get(KV_SERVICES_KEY, 'json').catch(() => null) : null;
  if (!baseCatalog) baseCatalog = await loadStaticCatalog(request, env);
  if (!baseCatalog) {
    return jsonResponse({ ok: false, error: 'Base catalog not found.' }, 500);
  }

  const { catalog, updatedItems } = syncWebsiteCatalogFromClinic(baseCatalog, body);
  if (env.WEBSITE_KV) {
    await env.WEBSITE_KV.put(KV_SERVICES_KEY, JSON.stringify(catalog));
  }

  console.log(JSON.stringify({
    level: 'info',
    message: 'Synced website prices from clinic',
    updatedCount: updatedItems.length,
    consultancyFee: catalog?.consultancy?.fee || null,
  }));

  return jsonResponse({
    ok: true,
    consultancyFee: catalog?.consultancy?.fee || null,
    updatedCount: updatedItems.length,
    updatedItems,
    syncedAt: catalog.syncedAt,
  }, 200);
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);

    if (url.pathname === '/api/health') {
      return jsonResponse({
        ok: true,
        service: 'drpravinagarwal-website',
        emailConfigured: Boolean(env.RESEND_API_KEY),
        syncConfigured: Boolean(env.CLINIC_WEBSITE_SYNC_SECRET && env.WEBSITE_KV),
      });
    }

    if (url.pathname === '/data/services.json') {
      if (request.method !== 'GET' && request.method !== 'HEAD') {
        return jsonResponse({ ok: false, error: 'Method not allowed.' }, 405);
      }
      return handleGetServicesJson(request, env);
    }

    if (url.pathname === '/api/sync-prices') {
      if (request.method !== 'POST') {
        return jsonResponse({ ok: false, error: 'Method not allowed.' }, 405);
      }
      return handleSyncPrices(request, env);
    }

    if (url.pathname === '/api/contact') {
      if (request.method === 'OPTIONS') {
        return new Response(null, {
          status: 204,
          headers: {
            'Access-Control-Allow-Origin': url.origin,
            'Access-Control-Allow-Methods': 'POST, OPTIONS',
            'Access-Control-Allow-Headers': 'Content-Type',
            ...SECURITY_HEADERS,
          },
        });
      }
      if (request.method !== 'POST') {
        return jsonResponse({ ok: false, error: 'Method not allowed.' }, 405);
      }
      return handleContact(request, env);
    }

    if (env.ASSETS) {
      return env.ASSETS.fetch(request);
    }

    return new Response('Not found', { status: 404 });
  },
};
