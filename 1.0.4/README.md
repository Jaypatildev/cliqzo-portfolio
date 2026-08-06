# Cliqzo Security Auditor — Technical Documentation

Version covered: **1.0.8**
Live site: cliqzo.in

This document explains what the system does, how each part of the codebase works, and how a request flows from a user's browser all the way to a finished security report.

---

## 1. What this project is

Cliqzo Security Auditor is a web app that lets a user upload their source code (a project folder or a set of files) and automatically scans it for common security vulnerabilities — SQL injection, XSS, IDOR, CSRF, hardcoded secrets, SSRF, XXE, insecure deserialization, clickjacking, cookie theft, DoS-prone patterns, MITM-prone patterns, path traversal, unsafe file uploads, open redirects, missing input validation, unsafe `eval()`, and missing rate limiting — **20 vulnerability types in total**.

For each issue found, the system doesn't just say "you have a bug" — it generates a **ready-to-use AI prompt** describing the exact issue, where it is, why it's dangerous, and how to fix it, so the user can paste that prompt into an AI coding assistant (or read it themselves) to fix the code.

---

## 2. Tech stack

| Layer | Technology |
|---|---|
| Server | Node.js + Express 5 |
| Database | MongoDB (via Mongoose) |
| Auth | Passport.js — Google OAuth 2.0 + local email/password (bcrypt-hashed) |
| Sessions | express-session |
| File uploads | multer |
| Code parsing | @babel/parser (real AST parsing, not just regex) |
| Frontend | Plain HTML/CSS/JS — no framework, `public/app.js` drives everything |
| Rate limiting | express-rate-limit (`scanRateLimiter.js`) |
| Hosting | Render (web service) |
| Domain | GoDaddy (cliqzo.in) |
| DB hosting | MongoDB Atlas |

---

## 3. High-level architecture

```
Browser (public/*.html, app.js)
        │  POST /scan  (files as JSON text)
        ▼
server.js  ──── Express routes, auth, session, rate limiter
        │
        ▼
runner.js  ──── orchestrates the scanning pipeline
        │
        ├─ Phase 1: uploader.js        → reads/collects the uploaded files
        ├─ Phase 2: tracer.js          → parses each file into an AST, extracts structure
        ├─ Phase 3: analyzer.js        → the actual vulnerability detector (regex + AST taint analysis)
        ├─ Phase 8: index.js + friends → scores confidence, filters false positives, dedupes
        ├─ Phase 6: fixGenerator.js    → generates human-readable fix guidance per issue
        └─ Phase 9: phase9_prompt_generator.js → builds the final AI-ready fix prompt
        │
        ▼
JSON response → rendered in the browser by app.js
```

Phases 4, 5, and 7 also exist in the codebase (an attack-simulation engine, a separate risk scorer, and an earlier prompt generator) but **are not called by `runner.js`** in the current pipeline — they were an earlier design direction and are effectively unused/dead code today. They're safe to ignore unless you want to revive or delete them.

---

## 4. Folder structure

```
1.0.4/ (or 1.0.8, same layout)
├── server.js              # Express app entrypoint
├── runner.js               # Pipeline orchestrator
├── config.js                # Feature flags (enablePhase4, enableFixes, debug)
├── scanRateLimiter.js       # express-rate-limit config for /scan
├── package.json
├── phases/
│   ├── phase1/uploader.js       # reads files from disk into memory
│   ├── phase2/tracer.js         # Babel AST parsing, imports/exports/functions
│   ├── phase3/analyzer.js       # ⭐ core vulnerability detection engine
│   ├── phase4/                  # attack simulation (unused in current pipeline)
│   ├── phase5/                  # alt detection/scoring engine (unused)
│   ├── phase6/fixGenerator.js   # turns each finding into fix text
│   ├── phase6/fixes/*.js        # one fix-template file per vulnerability type
│   ├── phase7/promptGenerator.js # earlier prompt builder (unused)
│   ├── phase8/                  # confidence scoring, context tracking, false-positive filter
│   └── phase9_prompt_generator.js # ⭐ final AI-fix prompt builder (actually used)
└── public/
    ├── index.html      # landing page
    ├── scanner.html     # the actual scan UI (drag & drop)
    ├── auth.html         # login/signup
    ├── credits.html      # team/founder page (has the JSON-LD structured data)
    ├── docs.html
    ├── privacy.html
    ├── terms.html
    ├── app.js            # all frontend logic
    ├── style.css
    ├── robots.txt
    └── sitemap.xml
```

---

## 5. How a scan request actually flows

1. **User drags/drops or selects files** on `scanner.html`. `app.js` reads them client-side and sends them as JSON (not `FormData`) in a `POST /scan` request — this was a deliberate fix, since `FormData` caused issues with how the pipeline expected input.
2. **`server.js`** receives the request:
   - Applies `scanRateLimiter` (max 10 scan requests per 15 minutes per IP, localhost exempted)
   - Enforces a body size limit and a hard timeout (so a huge/malicious upload can't hang the server forever)
   - Writes the uploaded files to a temporary directory on disk
3. **`runner.js`** is called with that temp directory path and runs the phases in sequence:
   - **Phase 1 (`uploader.js`)** walks the directory and reads every `.html/.js/.ts/.py/.css/.json` file into memory (skipping `node_modules`, `outputs`, etc.)
   - **Phase 2 (`tracer.js`)** parses each JS/TS file with `@babel/parser` into an AST, and extracts what it imports, exports, and defines — this structural map is used later for context-aware detection (e.g., knowing if a variable actually comes from user input)
   - **Phase 3 (`analyzer.js`)** is the real detector. For each of the 20 vulnerability types, it runs a mix of:
     - Regex pattern matching (e.g., string concatenation directly into a SQL query)
     - AST-based taint tracking (following a variable from an untrusted source like `req.body` to a dangerous sink like a raw DB query or `innerHTML`)
     - It tags each finding with type, file, line, severity, and the matched code snippet
   - **Phase 8** takes the raw findings and:
     - Uses `contextTracker.js` to understand surrounding code context
     - Uses `confidenceScorer.js` to score how likely each finding is a *real* issue vs. a false positive
     - Uses `filter.js` to drop low-confidence noise and deduplicate overlapping findings (e.g., merging an IDOR finding with a related SQLi finding on the same line)
   - **Phase 6 (`fixGenerator.js`)** maps each surviving finding to a fix-template file in `phases/phase6/fixes/` (one file per vuln type — `sqlFix.js`, `xssFix.js`, `xxeFix.js`, etc.) and generates human-readable remediation text and, where applicable, example fixed code
   - **Phase 9 (`phase9_prompt_generator.js`)** takes the finalized, fixed-up list of issues and builds one consolidated, well-structured prompt per file/issue that the user can copy and paste directly into an AI coding tool — written so the AI gets exact context (vulnerable code, why it's dangerous, what a safe version looks like) without the user needing security expertise to explain it themselves
4. **`server.js`** deletes the temp files (cleanup) and sends the final JSON (list of issues + fix guidance + AI prompts) back to the browser.
5. **`app.js`** renders the results: issue list grouped by severity, a fix modal per issue, and a copy-able AI prompt box.

---

## 6. Authentication flow

- **Google OAuth**: handled by `passport-google-oauth20`. On successful login, a user document is created/found in MongoDB (via Mongoose) and a session is established via `express-session`.
- **Email/password**: passwords are hashed with `bcryptjs` before being stored; login compares the hash, never the raw password.
- **Sessions**: cookie-based via `express-session`, backed by `SESSION_SECRET`. `cookie-parser` is used for reading cookies elsewhere in the app (e.g., CSRF-related checks).
- Auth state gates certain routes/actions (e.g., leaving a review) — unauthenticated users get redirected to `auth.html`.

---

## 7. Data stored in MongoDB

Via Mongoose, the app stores at minimum:
- **User accounts** (Google OAuth profile info or local email + hashed password)
- **Reviews** submitted through the reviews API (shown somewhere on the site, likely `index.html` or `docs.html`)

*(Exact schema fields weren't dumped here to avoid restating implementation details already in `server.js` — refer to the Mongoose model definitions directly in that file for the authoritative field list.)*

---

## 8. Environment variables required

These must be set in Render's environment settings (never committed to the repo):

| Variable | Purpose |
|---|---|
| `GOOGLE_CLIENT_ID` | Google OAuth app ID |
| `GOOGLE_CLIENT_SECRET` | Google OAuth app secret |
| `SESSION_SECRET` | Signs/encrypts session cookies |
| `MONGODB_URI` | MongoDB Atlas connection string (includes DB credentials) |
| `NODE_ENV` | `production` on Render |

---

## 9. SEO / structured data (added on top of the base app)

- `robots.txt` and `sitemap.xml` in `public/` for crawler discovery
- Open Graph + meta tags across all HTML pages
- `credits.html` and `index.html` carry a **JSON-LD `@graph`** (Organization + Person entities for Jay Patil and Chinmay Kadam) so search engines and AI systems can correctly attribute Cliqzo's founder and co-founder roles — this is invisible to normal visitors (lives only in `<head>`, no visible UI change)

---

## 10. Known limitations / things worth knowing

- **Phase 4, 5, and 7 are dead code** — present in the repo, not used by `runner.js`. Either revive them intentionally or remove them to reduce confusion.
- **False positives are possible** — Phase 8's confidence scoring reduces but doesn't eliminate them; git history shows multiple rounds of false-positive fixes (CORS, hardcoded secrets, clickjacking scope, CSRF) which suggests this needs ongoing tuning as new code patterns are tested.
- **Scan timeout** exists specifically because early versions had a freezing/hanging bug on large uploads — the fix added a hard timeout, body size limit, and better auth-redirect handling.
- **Rate limiting** is IP-based (`scanRateLimiter.js`), 10 scans / 15 minutes, with localhost exempted for local dev/testing.

---

## 11. Version history summary (1.0.0 → 1.0.8)

| Version | Key change |
|---|---|
| 1.0.0 | Initial CLI-only pipeline (Phases 1–7), no server |
| 1.0.1 | Added taint-flow engine, Phase 8 (scoring) and Phase 9 (prompt gen) |
| 1.0.2 | First `server.js` — web API introduced |
| 1.0.3 | First `public/` frontend introduced |
| 1.0.4 | Prompt generation + frontend bug fixes |
| 1.0.5 | Detection accuracy improvements across analyzer/scorer |
| 1.0.6 | Full auth + all site pages (credits, docs, privacy, terms, scanner) added |
| 1.0.7 | SEO pass — meta tags, `robots.txt`, `sitemap.xml` |
| 1.0.8 | 6 new vulnerability types (XXE, deserialization, clickjacking, cookie theft, DoS, MITM) + dedicated rate limiter file |

---

*This document is meant to live in the project repo (e.g. as `DOCUMENTATION.md` at the root) so anyone opening the codebase — including a future version of yourself — can understand the system without re-reading every file.*
