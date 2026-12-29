# Dr. Pravin Kumar Agarwal — Official Clinic Website (`drpravinagarwal.in`)

Public patient-facing website for **Dr. Ramgopal Agarwal Diagnostic Clinic (ESTD. 1965)** and **Dr. Pravin Kumar Agarwal (M.D. Physician, PG in Ultrasonography)** in Shikohabad, Uttar Pradesh.

This repository is intentionally separate from the internal clinic operations portal (`clinic.drpravinagarwal.in`).

## Architecture
- **Frontend**: Static HTML/CSS/JS in `public/` styled with DM Sans and semantic design tokens (WCAG 2.2 AA).
- **Backend**: Cloudflare Worker (`src/worker.js`) serving static assets and `POST /api/contact` via the Resend API.
- **Email Delivery**: Inquiries are sent from `appointments@form.drpravinagarwal.in` to `agarwaldrpravin@gmail.com`.

## Development & Deployment
```bash
npm test
npx wrangler secret put RESEND_API_KEY
npx wrangler deploy
```
