# Group 7 (Git Good) · Sprint 3 Documentation

**Sprint:** Sprint 3 (final sprint) · **Dates:** 11/17/2026 – 12/6/2026 · **Release:** R4
**Sprint goal:** Keep building Git Good's practice loop, analyze its security with McCumber's Cube, fix the most urgent concern, and get the app and team ready for the final demo.

Related: [Security analysis](../docs/security-analysis.md) · [Sprint 3 standup](Group%207%20Sprint%203%20Standup.md) · [Burndown chart](../docs/sprint3-burndown.png) · [Project board](https://github.com/users/HRWool/projects/4) · [Sprint 3 issues](https://github.com/HRWool/GitGood/issues?q=label%3Asprint-3)

## 1. Implementation progress

### Completed
| Work | Issue / PR | Owner | Evidence |
|---|---|---|---|
| 56 new beginner quests across all 8 skills (strings, operators, numbers, conditionals, loops, arrays, I/O); daily quests are random and never repeat the one just finished | #50 / PR #49 | Idol | `js/data.js`, `js/app.js`; pool coverage tests in `tests/daily-quests.test.js` |
| Security analysis of our own code with McCumber's Cube (6 concerns, 5 observed, 1 potential) | #51 | Heidi | [`docs/security-analysis.md`](../docs/security-analysis.md) |
| Lock out repeated failed sign-ins (security fix S1): 5 failures in 15 min → 429 + Retry-After | #52 | Heidi | `server/login-limiter.js`, `tests/login-limiter.test.js` |
| Show custom skill names as text, not HTML (security fix S3, stored XSS) | #53 | AJ | `escapeHtml()` in `js/data.js`, used in `skills.html`, `profile.html`, `home.html`; `tests/escape-html.test.js` |
| Security issues added to the backlog and prioritized (S2, S4, S5) | #54, #55, #56 | Team | `security` and `priority:*` labels on the board |
| Sprint 3 reflection and next steps (this document) | #57 | Athena | Sections 4 and 5 below |

### In progress at the end of the sprint
| Work | Issue | Owner |
|---|---|---|
| Final demo and process presentation videos | #60 | Everyone |
| R4 tag and release | #59 | Heidi |

### Planned but moved to the backlog
At sprint planning we planned to move quests/XP, streaks/badges and sign-in sessions into the database. After the security review we re-prioritized: sessions are now part of security fix S2 (#54) and server-side XP is security fix S4 (#55), so they stay in the backlog with security labels and priorities instead of being rushed into the final week.

### Quality evidence
- `npm run lint`: 0 errors, 0 warnings.
- `npm test`: 120 tests pass with the local `gitgood_test` database (`TEST_DATABASE_URL` set); without a database the database tests skip and the other 113 pass. Sprint 2 ended with 52 tests. `npm test` also works when run from inside the `tests/` folder.

## 2. Technical challenges and how we handled them
1. **Keeping daily quests fresh without breaking existing tests.** Randomizing quest selection could make tests flaky. Idol kept the selection rules testable (one quest per selected skill, never the quest just completed) and added pool coverage tests that check every skill instead of a fixed order.
2. **Finding real security problems instead of generic ones.** The assignment warns against AI-suggested risks that don't apply. We traced each concern to a file and function, labeled each as observed or potential, and checked the git history for committed credentials (none found).
3. **Testing a lockout without waiting 15 minutes or needing a database.** The limiter takes a clock function, so tests move time forward instantly, and the HTTP test uses a fake Prisma client that returns "no student," so the test runs on every machine.
4. **Team availability over Thanksgiving.** The planned database stories were bigger than the time we had. We cut scope to what we could finish and test, and moved the rest to a prioritized backlog.
5. **Local databases differ per machine.** Each member has their own PostgreSQL. Database tests skip cleanly when `TEST_DATABASE_URL` isn't set, so `npm test` passes everywhere and the database tests run where a test database exists.

## 3. Engineering decisions
| Decision | Why |
|---|---|
| Lock by email **and** by client address | Email-only lets one attacker try many accounts; address-only lets an attacker rotate addresses on one account. Both together cover both. |
| Keep the limiter in memory | Git Good runs as one local server. A database-backed limiter is noted for a hosted version. |
| Answer 429 with `Retry-After` and a clear message | Standard HTTP, and the existing sign-in screen already shows the server's message. |
| Accept the sign-up "email already has an account" message (S6) | Students need to know why sign-up failed; the risk is low. Documented as an accepted risk. |
| Escape text instead of banning characters for S3 | Students may legitimately type `C#` or `<html>` as a skill; escaping keeps the name and removes the danger. |
| Keep the GitHub Pages demo (localStorage) alongside the database version | The public link keeps working for feedback, while `npm start` shows the real database flow. |

## 4. Sprint reflection
**What went well**
- The quest pool tripled, so the core daily loop feels much less repetitive.
- The security review found real problems in our own code, and we fixed the two most urgent ones (sign-in lockout and XSS) with tests.
- Every change still goes through a branch and a reviewed pull request, with lint and tests passing.

**What needs improvement**
- Our planned database stories were too large for a sprint that included Thanksgiving; we should have split them into smaller issues.
- Work bunched up at the end of the sprint instead of being committed steadily.
- The board and burndown were updated late instead of during the sprint.

**What we learned**
- Writing user text into `innerHTML` is an easy way to create XSS; use `textContent` or escape it.
- Security is a backlog item like any other: it gets an issue, a priority and acceptance criteria.
- Smaller issues give a more honest burndown and are easier to review.

## 5. Next steps (prioritized backlog)
| Priority | Work | Issue |
|---|---|---|
| High | Sessions and ownership checks on the profile API (S2) | #54 |
| Medium | Record quest completions, XP, streaks and badges on the server (S4) | #55 |
| Medium | HTTPS for any hosted version (S5) | #56 |
| Medium | Real classrooms and leaderboards from the database (now prototype data) | future |
| Low | Email verification for UNCC accounts (also addresses S6) | future |
