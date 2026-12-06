# Sprint 3 Security Analysis (McCumber's Cube)

**Git Good · ITSC 3155 · Group 7 · Sprint 3 (11/17 – 12/6/2026)** · Issue [#51](https://github.com/HRWool/GitGood/issues/51)

We reviewed our own code (the Node server in `server/`, the Prisma schema, and the browser scripts in `js/` and the HTML pages) and found six security concerns. We fixed the two most urgent ones this sprint (S1 and S3) and prioritized the rest on the board. For each one we say whether it is an **observed weakness** (we can point at the code that causes it) or a **potential risk** (it only matters if Git Good is used in a way it isn't yet, such as being hosted publicly).

McCumber's Cube dimensions used below:
- **Characteristic:** Confidentiality, Integrity, Availability
- **State:** Storage, Transmission, Processing
- **Safeguard:** Technology, Policies & Practices, Education & Awareness

## Summary

| # | Component | Security concern | Type | McCumber's Cube dimensions | Evidence / impact | Mitigation | Priority | Status |
|---|---|---|---|---|---|---|---|---|
| S1 | Sign-in (`POST /api/auth/login`) | Password guessing (brute force) | Observed weakness | Confidentiality · Processing · Technology | Before Sprint 3 there was no limit on failed sign-ins, so a script could try thousands of passwords per account. | Lock an email (and an address) for 15 min after 5 failed sign-ins; answer 429 with Retry-After | High | ✅ **Implemented** in Sprint 3 ([#52](https://github.com/HRWool/GitGood/issues/52)) |
| S2 | Profile API (`GET /api/students/:id`, `PUT /api/students/:id/skills`) | Missing authorization | Observed weakness | Confidentiality, Integrity · Storage, Processing · Technology | No session or token is checked. Anyone who has a student id can read that student's email and profile or replace their skills. | Session cookie (HttpOnly, SameSite) set at sign-in; routes check that the session owns the id | High | 📋 Backlog ([#54](https://github.com/HRWool/GitGood/issues/54)) |
| S3 | Pick skills and Profile screens | Stored cross-site scripting (XSS) through custom skill names | Observed weakness | Integrity, Confidentiality · Storage, Processing · Technology, Education | `skills.html` and `profile.html` put custom skill names into `innerHTML` without escaping. The server accepts any 24 characters, so `<svg onload=alert(1)>` is saved to the database and runs on every profile load. | Escape text before it goes into HTML; teach the team to use `textContent` or an escape helper | High | ✅ **Implemented** in Sprint 3 ([#53](https://github.com/HRWool/GitGood/issues/53)) |
| S4 | XP, streaks, badges, leaderboard | Progress can be edited by the user | Observed weakness | Integrity · Storage · Technology | Progress lives only in the browser's `localStorage` (`js/app.js`). Anyone can raise their XP or streak in the developer tools and climb the leaderboard. | Record quest completions and XP on the server (the `QuestAttempt` and `XpEvent` models already exist) | Medium | 📋 Backlog ([#55](https://github.com/HRWool/GitGood/issues/55)) |
| S5 | Node server | Passwords and profiles sent unencrypted | Potential risk | Confidentiality · Transmission · Technology, Policies | `server/index.js` uses plain HTTP. Today it only runs on `localhost`, but a hosted copy would send passwords in clear text. | Host only behind HTTPS (TLS), redirect HTTP, send HSTS, mark cookies Secure | Medium | 📋 Backlog ([#56](https://github.com/HRWool/GitGood/issues/56)) |
| S6 | Sign-up (`POST /api/students`) | Account enumeration | Observed weakness | Confidentiality · Processing · Technology | Sign-up answers "That email already has an account." so anyone can check whether a classmate uses Git Good. | Accepted for now: telling students their email is taken is a usability need. Revisit with email verification. | Low | ⏸ Accepted risk (documented) |

## Details

### S1. Password guessing on sign-in (implemented this sprint)
- **Affected:** `POST /api/auth/login` in `server/app.js`.
- **Evidence:** The route checked the password and answered 401 as many times as it was asked. Passwords only need 8 characters.
- **Consequence:** An attacker could take over an account and see the student's profile and progress. Severity: high (confidentiality of a student account).
- **Mitigation (done):** `server/login-limiter.js` counts failed sign-ins per email and per client address. After 5 failures in 15 minutes the server answers `429 Too Many Requests` with a `Retry-After` header and the message "Too many failed sign-in attempts." A correct password clears that email's count. It is in memory, which is fine for one local server; a hosted version with several servers would keep the counts in the database. Tests: `tests/login-limiter.test.js` (limit, reset after the window, case-insensitive email, one address guessing many accounts, and the 429 from the real HTTP server).

### S2. Anyone with a student id can read or change that profile
- **Affected:** `GET /api/students/:id` and `PUT /api/students/:id/skills`.
- **Evidence:** `handleApi` in `server/app.js` passes the id from the URL straight to `getStudent` / `setStudentSkills`. Ids are hard to guess (cuid), but they are kept in the browser and are not secrets.
- **Consequence:** Disclosure of a student's email (confidentiality) and unauthorized changes to their skills (integrity). Severity: high once more than one person uses the same server.
- **Mitigation (backlog #54):** Create a session at sign-in/sign-up, store it in an HttpOnly, SameSite=Strict cookie, and reject requests for a different student's id with 403.

### S3. Custom skill names could run script (stored XSS, fixed this sprint)
- **Affected:** `skills.html` (`render()`), `profile.html` (`drawSkills()` and the paths list), `validateSkills` in `server/students.js`.
- **Evidence:** Skill names are inserted with template strings into `innerHTML`. The server only checks length (1–24 characters), so `<svg onload=alert(1)>` (21 characters) is saved and comes back from the database on every load.
- **Consequence:** Today only the student who typed it sees it (self-XSS). As soon as classrooms or leaderboards show other students' skills, one student could run script in classmates' browsers and read their data. Severity: high.
- **Mitigation (done, #53):** `escapeHtml()` in `js/data.js` replaces `& < > " '` with HTML entities, and every place a skill name goes into HTML (`skills.html`, `profile.html`, the Home learning-path link, and the "skill added" toasts) now uses it. Verified in a real browser: before the fix, adding `<img src=x onerror=alert(1)>` on Pick skills popped an alert; after it, the chip shows the literal text and nothing runs. Tests: `tests/escape-html.test.js`. **Education:** team rule that user-typed text uses `textContent` or `escapeHtml`, never raw `innerHTML`.

### S4. Progress is stored where the user can edit it
- **Affected:** `GG.state` in `js/app.js` (localStorage), leaderboard and achievements pages.
- **Evidence:** XP, streak, badges and quest history are saved with `localStorage.setItem` and read back without any check.
- **Consequence:** Unfair leaderboards and badges that don't prove anything, which undercuts our "shareable proof of progress" goal (integrity). Severity: medium (no private data is exposed).
- **Mitigation (backlog #55):** Server records quest attempts and XP events and computes the leaderboard.

### S5. No encryption in transit
- **Affected:** `server/index.js` (`http.createServer`).
- **Evidence:** No TLS. We only run on `localhost` today, so this is a potential risk, not an observed one.
- **Consequence:** On a shared network, passwords and session cookies could be read. Severity: medium now, high if hosted.
- **Mitigation (backlog #56):** Deploy behind HTTPS with HSTS; Secure cookies. **Policy:** never host the API over plain HTTP.

### S6. Sign-up reveals whether an email has an account
- **Affected:** `createStudent` in `server/students.js`.
- **Evidence:** 409 with "That email already has an account."
- **Consequence:** Low; it confirms someone uses Git Good, nothing more. Sign-in already avoids this (same message for wrong email and wrong password, and a dummy hash keeps the timing the same).
- **Decision:** Accept for now and revisit when email verification is added.

## Safeguards already in place
| Safeguard | Cube dimensions | Where |
|---|---|---|
| Passwords stored as salted scrypt hashes, compared in constant time | Confidentiality · Storage · Technology | `server/students.js` (`hashPassword`, `verifyPassword`) |
| Same error and timing for unknown email and wrong password | Confidentiality · Processing · Technology | `authenticateStudent` uses a dummy hash |
| Database credentials only in `.env`, which is git-ignored; `.env.example` has placeholders. We searched the git history and found no real passwords committed. | Confidentiality · Storage · Policies | `.gitignore`, `.env.example`, `docs/database-setup.md` |
| Prisma builds parameterized queries (no SQL injection from user input) | Integrity · Processing · Technology | `server/students.js` |
| Server-side validation of email, username, password and skills | Integrity · Processing · Technology | `validateSignup`, `validateSkills` |
| 10 KB request limit, bad JSON is a 400, database outage is a clear 503 | Availability · Processing · Technology | `readJson`, `sendError` in `server/app.js` |
| Server, Prisma and test folders and dot-files are never served | Confidentiality · Storage · Technology | `PRIVATE_DIRS` in `server/app.js` |
| Feature branches, pull requests reviewed by a teammate, lint and tests before merge | Integrity · Policies & Practices | Team workflow, `npm run lint`, `npm test` |
| Setup guide explains how to keep credentials local | Education & Awareness | `docs/database-setup.md` |

## Use of AI
Claude (Anthropic) helped review the code for concerns and drafted this document and the S1 fix. We checked each concern against our actual code (file and function named for each one) and labeled which ones are observed weaknesses and which are potential risks. The team reviewed the analysis and can explain each concern and mitigation.
