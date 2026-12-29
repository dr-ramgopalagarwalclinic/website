/**
 * Dr. Pravin Kumar Agarwal & Dr. Ramgopal Agarwal Diagnostic Clinic
 * Public Website Worker + Contact/Appointment Email API (Resend)
 */

const MAX_BODY_BYTES = 16 * 1024;
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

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
  const fromEmail = env.FROM_EMAIL || 'appointments@form.drpravinagarwal.in';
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

export default {
  async fetch(request, env) {
    const url = new URL(request.url);

    if (url.pathname === '/api/health') {
      return jsonResponse({
        ok: true,
        service: 'drpravinagarwal-website',
        emailConfigured: Boolean(env.RESEND_API_KEY),
      });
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
