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

  const tableRowsHtml = rows
    .map(
      ([label, val]) => `
        <tr>
          <td style="padding:10px 14px;border-bottom:1px solid #dce1e9;color:#626b6d;font-weight:600;width:36%;vertical-align:top;">${escapeHtml(label)}</td>
          <td style="padding:10px 14px;border-bottom:1px solid #dce1e9;color:#001a29;font-weight:500;">${escapeHtml(val)}</td>
        </tr>`
    )
    .join('');

  const messageHtml = data.message
    ? escapeHtml(data.message).replace(/\n/g, '<br>')
    : '<span style="color:#626b6d;">No additional notes provided.</span>';

  const html = `<!DOCTYPE html>
<html lang="en">
<body style="margin:0;padding:24px;background:#f4faff;font-family:'DM Sans',Arial,sans-serif;color:#001a29;">
  <div style="max-width:600px;margin:0 auto;background:#ffffff;border:1px solid #dce1e9;border-radius:16px;overflow:hidden;">
    <div style="background:#002134;color:#ffffff;padding:24px 28px;">
      <div style="font-size:12px;letter-spacing:1.2px;text-transform:uppercase;color:#8cc8ff;font-weight:700;">Dr. Ramgopal Agarwal Diagnostic Clinic (Est. 1965)</div>
      <h1 style="margin:8px 0 4px;font-size:22px;line-height:1.3;color:#ffffff;">New Appointment &amp; Inquiry</h1>
      <p style="margin:0;font-size:14px;color:#dce1e9;">Dr. Pravin Kumar Agarwal (M.D. Physician, PG in Ultrasonography)</p>
    </div>
    <div style="padding:24px 28px;">
      <table role="presentation" style="width:100%;border-collapse:collapse;font-size:15px;margin-bottom:20px;">
        ${tableRowsHtml}
      </table>
      <div style="background:#f4faff;border:1px solid #dce1e9;border-radius:12px;padding:16px;">
        <div style="font-size:12px;font-weight:700;text-transform:uppercase;letter-spacing:0.8px;color:#1082e3;margin-bottom:8px;">Patient Message / Symptoms</div>
        <div style="font-size:15px;line-height:1.6;color:#001a29;">${messageHtml}</div>
      </div>
    </div>
    <div style="padding:16px 28px;background:#f4faff;border-top:1px solid #dce1e9;font-size:12px;color:#626b6d;">
      Sent via <strong>drpravinagarwal.in</strong> (${escapeHtml(fromEmail)}) | Katra Bazar, 5 Manjila, 1919, Near Chote Halwai, Shikohabad, UP 283135
    </div>
  </div>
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

    if (url.pathname === '/privacy-policy') {
      const targetUrl = new URL('/privacy-policy.html', url.origin);
      if (env.ASSETS) return env.ASSETS.fetch(new Request(targetUrl, request));
    }

    if (url.pathname === '/terms-and-conditions') {
      const targetUrl = new URL('/terms-and-conditions.html', url.origin);
      if (env.ASSETS) return env.ASSETS.fetch(new Request(targetUrl, request));
    }

    if (env.ASSETS) {
      return env.ASSETS.fetch(request);
    }

    return new Response('Not found', { status: 404 });
  },
};
