Tarang Learning Collective — Full-Stack Internship Board & Secure Application Portal

A full-stack web application combining a responsive frontend internship board with a hardened Node.js, Express, and SQLite (node:sqlite) REST API.

Setup & Run Locally

bash
npm install
npm run seed
npm start
Use code with caution.
Open http://localhost:3000 in your browser to browse internships and submit applications.

Automated Tests (22/22 Passing)

bash
npm test
Use code with caution.

Key Features & Security Hardening

• Shared Client & Server Validation: shared/validate-application.js (copied to public/validate-application.js) enforces identical rules on both browser and server—blocking invalid emails, oversized fields, and non-http(s) protocols (javascript:, data:).
• Security Headers: Sets Content-Security-Policy, X-Content-Type-Options: nosniff, Referrer-Policy: no-referrer, X-Frame-Options: DENY, and Permissions-Policy.
• Rate Limiting: Fixed-window IP rate limiter on POST /api/internships/:id/applications returning 429 RATE_LIMITED with Retry-After.
• SQL Injection Protection & PII-Safe Logging: All database queries use parameterized ? placeholders, and server logs omit applicant names, emails, URLs, and messages.
• Resilient Frontend Fetching: public/fetch-json.js retries network errors and 5xx responses with backoff without retrying 4xx client errors.
