# Blitzy Project Guide — `hello_world` HTTP Server Hardening

> **Brand legend:** 🟦 **Completed / AI Work** = Dark Blue `#5B39F3` · ⬜ **Remaining / Not Completed** = White `#FFFFFF` · Headings/Accents = Violet-Black `#B23AF2` · Highlight = Mint `#A8FDD9`

---

## 1. Executive Summary

### 1.1 Project Overview

This project hardens the single-file Node.js HTTP server (`server.js`) of the `hello_world` package against five defect classes named in the bug report: missing error handling, missing graceful shutdown, missing input validation, missing resource cleanup, and non-robust HTTP request processing. The original 14-line server returned `200 Hello, World!` for every request and crashed on a server-level error. The autonomous fix expands `server.js` to 141 lines using only Node core APIs (zero new dependencies), adding server- and process-level error nets, an idempotent graceful-shutdown routine, route/method validation (`404`/`405`), and explicit slow-client timeouts — while preserving the canonical `GET`/`HEAD /` → `200` happy path. Target users are the operators and integration consumers of this service.

### 1.2 Completion Status

```mermaid
%%{init: {'theme':'base', 'themeVariables': {'pie1':'#5B39F3','pie2':'#FFFFFF','pieStrokeColor':'#B23AF2','pieOuterStrokeColor':'#B23AF2','pieStrokeWidth':'2px','pieTitleTextColor':'#B23AF2','pieSectionTextColor':'#111111','pieLegendTextColor':'#111111'}}}%%
pie showData title Completion Status — 80.0% Complete
    "Completed (AI) — 16h" : 16
    "Remaining — 4h" : 4
```

| Metric | Hours | Notes |
|--------|------:|-------|
| **Total Project Hours** | **20.0** | AAP-scoped hardening + path-to-production |
| **Completed Hours (AI + Manual)** | **16.0** | AI = 16.0 · Manual = 0.0 |
| **Remaining Hours** | **4.0** | All path-to-production / human-gated |
| **Percent Complete** | **80.0%** | `16.0 / 20.0 × 100` (AAP-scoped, PA1 methodology) |

> **Calculation:** `Completion % = Completed ÷ (Completed + Remaining) = 16.0 ÷ (16.0 + 4.0) = 16.0 ÷ 20.0 = 80.0%`

### 1.3 Key Accomplishments

- ✅ **RC-1 — Server-level error handling:** `server.on('error', …)` logs and exits `1` instead of re-throwing; verified an `EADDRINUSE` collision no longer crashes with an unhandled `error` event.
- ✅ **RC-2 — Process-level safety nets:** `uncaughtException` and `unhandledRejection` handlers route through graceful shutdown.
- ✅ **RC-3 — Graceful shutdown & connection draining:** idempotent `gracefulShutdown()` bound to `SIGTERM`/`SIGINT`, `server.close()` drain, `closeIdleConnections()` (typeof-guarded), and an `.unref()`'d force-exit timer.
- ✅ **RC-4 — Robust request processing:** per-request `try/catch` + `req.on('error')` with `res.headersSent` guards (→ `400`/`500`, never a crash).
- ✅ **RC-5 — Input validation & routing:** unknown paths → `404`; disallowed methods → `405` with `Allow: GET, HEAD`; canonical `GET`/`HEAD /` → `200` preserved.
- ✅ **RC-6 — Resource limits:** explicit `requestTimeout=300000`, `headersTimeout=60000`, `keepAliveTimeout=5000`.
- ✅ **Non-breaking config enhancement:** `HOST`/`PORT` are environment-overridable with the original `127.0.0.1:3000` defaults.
- ✅ **User rule "04-june-rules":** every introduced/modified line carries an inline comment (61 comment lines).
- ✅ **Scope discipline:** only `server.js` changed (`+133/-6`); `package.json`, `package-lock.json`, `README.md` untouched.
- ✅ **Validation:** compiles on Node v20.20.2 **and** v22.22.2; `npm ci` reports 0 vulnerabilities; the full AAP §0.6 behavioral protocol passes 100%.

### 1.4 Critical Unresolved Issues

| Issue | Impact | Owner | ETA |
|-------|--------|-------|-----|
| Intended behavior change: non-canonical requests now return `404`/`405` instead of the prior `200`-for-everything | Any consumer/test harness depending on the old "200 for everything" contract will break; requires explicit human acceptance before merge | Reviewing Engineer / Product Owner | < 1 day |
| Graceful shutdown (RC-3) only engages if the runtime delivers `SIGTERM` (not `SIGKILL`) | Without orchestrator signal wiring, in-flight draining will not occur in production | DevOps / Platform | < 1 day |

> No code-level defects remain. Both items above are decision/configuration gates, not bugs.

### 1.5 Access Issues

| System/Resource | Type of Access | Issue Description | Resolution Status | Owner |
|-----------------|----------------|-------------------|-------------------|-------|
| Git repository (branch `blitzy-2be9a5f4-…`) | Read/Write | None — branch present, HEAD `98433ca`, working tree clean | ✅ No issue | Blitzy Agent |
| npm registry | Read | None — `npm ci` succeeds (zero dependencies to fetch) | ✅ No issue | — |
| Node.js runtimes | Execute | None — v20.20.2 and v22.22.2 both available and used | ✅ No issue | — |

> **No access issues identified.** All resources required to build, run, and validate the fix were available.

### 1.6 Recommended Next Steps

1. **[High]** Review the `server.js` diff and formally sign off on the intended `404`/`405` behavior change; coordinate with any Backprop integration consumers, then approve & merge the PR.
2. **[Medium]** Wire graceful shutdown into the runtime: set `STOPSIGNAL SIGTERM` (Docker) / `KillSignal=SIGTERM` (systemd) / `terminationGracePeriodSeconds ≥ 10` (Kubernetes); deploy on Linux for proper POSIX signal delivery.
3. **[Medium]** Add a minimal CI check that runs `node --check server.js` plus the behavioral smoke checks (the repo intentionally has no unit-test suite).
4. **[Medium]** Run a production-target smoke verification (200 / 405 / 404 responses + a real `SIGTERM` graceful drain).
5. **[Low]** Track out-of-scope follow-ups for a future, separately-scoped task: automated regression suite, `/healthz` endpoint, and the pre-existing `package.json` `main`/`start` inconsistency.

---

## 2. Project Hours Breakdown

### 2.1 Completed Work Detail

| Component | Hours | Description |
|-----------|------:|-------------|
| Root-cause diagnosis & fix design | 2.0 | Reproduced RC-1…RC-6 against the live runtime; designed the minimal whole-file hardening confined to `server.js` |
| RC-1 — Server-level error handling | 1.0 | `server.on('error')` handler that logs the code and exits `1` (no unhandled re-throw) |
| RC-2 — Process-level safety nets | 1.0 | `uncaughtException` + `unhandledRejection` handlers routed through graceful shutdown |
| RC-3 — Graceful shutdown & connection draining | 3.0 | Idempotent `gracefulShutdown()`, `SIGTERM`/`SIGINT` traps, `server.close()` drain, `closeIdleConnections()`/`closeAllConnections()` (typeof-guarded), `.unref()` force-exit timer |
| RC-4 — Per-request error containment | 2.0 | `try/catch` + `req.on('error')` with `res.headersSent` guards (→ `400`/`500`, never crash) |
| RC-5 — Input validation, routing & method handling | 2.0 | `404` for unknown routes, `405` + `Allow: GET, HEAD` for disallowed methods, `200` happy path preserved, route-before-method ordering |
| RC-6 — Explicit timeouts / resource limits | 1.0 | `requestTimeout=300000`, `headersTimeout=60000`, `keepAliveTimeout=5000` |
| Env-overridable `HOST`/`PORT` config enhancement | 0.5 | Non-breaking: original `127.0.0.1:3000` defaults preserved |
| Line-by-line comment-rule compliance ("04-june-rules") | 0.5 | 61 inline comments authored to the AAP's preceding-line style |
| Behavioral verification protocol execution (AAP §0.6) | 2.0 | Full behavioral suite across Node v20 & v22 (HTTP routing/methods, EADDRINUSE, shutdown, robustness, timeouts) |
| Independent QA re-validation (5 gates + exact-match) | 1.0 | `npm ci`, compile, behavioral re-run, `Compare-Object` 141/141 exact-match to AAP §0.4.1 |
| **Total** | **16.0** | **Matches Completed Hours in §1.2** |

### 2.2 Remaining Work Detail

| Category | Hours | Priority |
|----------|------:|----------|
| Code review & sign-off on intended `404`/`405` behavior change (review diff, accept contract change, coordinate consumers, approve & merge PR) | 1.0 | High |
| Process-manager/orchestrator graceful-shutdown wiring (`STOPSIGNAL`/`KillSignal=SIGTERM`, grace period ≥ 10s; Linux deploy) | 1.5 | Medium |
| Minimal CI check (`node --check` + behavioral smoke checks) | 0.5 | Medium |
| Production runtime smoke verification on target environment | 1.0 | Medium |
| **Total** | **4.0** | **Matches Remaining Hours in §1.2 and §7** |

> **Out of scope (0h, not counted):** automated regression test suite, `/healthz` endpoint + structured logging, `package.json` `main`/`start` fix, tuning `server.timeout`. These are explicitly excluded by the AAP and deliberately omitted from the remaining-hours total.

---

## 3. Test Results

All entries below originate from Blitzy's autonomous validation logs for this project (Final Validator run + project-guide re-verification on Node v22.22.2, with the compile gate also confirmed on v20.20.2). The project has **no automated unit-test framework** by design; the authoritative methodology mandated by AAP §0.6 is the behavioral Verification Protocol.

| Test Category | Framework / Method | Total | Passed | Failed | Coverage % | Notes |
|---------------|--------------------|------:|-------:|-------:|-----------:|-------|
| Syntax / Compilation gate | `node --check` (Node v22.22.2 & v20.20.2) | 2 | 2 | 0 | N/A | Authoritative compile gate; no transpile/build step |
| Dependency integrity & audit | `npm ci` (npm 10.8.2) | 1 | 1 | 0 | N/A | "audited 1 package, found 0 vulnerabilities"; no `node_modules` created |
| HTTP behavioral — routing & methods (RC-5 + happy path) | Node core `http` client | 6 | 6 | 0 | N/A | `GET`/`HEAD /`→200; `POST`/`DELETE /`→405+`Allow`; `/unknown`→404; `PUT /unknown`→404 |
| Server-level error handling (RC-1) | Process spawn + stderr capture | 1 | 1 | 0 | N/A | `EADDRINUSE` → exit 1, no "Unhandled 'error' event" signature; first instance unaffected |
| Graceful shutdown (RC-2 / RC-3) | In-process signal harness | 2 | 2 | 0 | N/A | `SIGINT` & `SIGTERM` → idempotent drain → clean exit 0 |
| Request robustness (RC-4) | Raw-socket client | 2 | 2 | 0 | N/A | Malformed request → `400`; abort-mid-body → no crash; post-abuse `GET /`→200 |
| Timeout configuration (RC-6) | Runtime property readback | 1 | 1 | 0 | N/A | `requestTimeout`/`headersTimeout`/`keepAliveTimeout` = `300000`/`60000`/`5000` |
| **Total** | | **15** | **15** | **0** | **N/A** | **100% pass rate** |

> **Coverage note:** No line/branch coverage instrumentation exists (no unit-test framework, per AAP scope). Verification is behavioral and root-cause-mapped. The `package.json` `npm test` placeholder (`echo "Error: no test specified" && exit 1`) is **excluded** — it is a by-design non-test that the AAP forbids modifying, not a genuine failure.

---

## 4. Runtime Validation & UI Verification

**Runtime health** — server starts, serves, and shuts down cleanly:

- ✅ **Process startup & bind** — logs `Server running at http://127.0.0.1:3000/` (host/port env-overridable).
- ✅ **`GET /`** → `200 OK`, `Content-Type: text/plain`, body `Hello, World!\n` (happy path preserved).
- ✅ **`HEAD /`** → `200 OK`, headers only, no body.
- ✅ **`POST /` / `DELETE /`** → `405 Method Not Allowed`, header `Allow: GET, HEAD`.
- ✅ **`GET /unknown`** → `404 Not Found`.
- ✅ **`EADDRINUSE` collision** → `Server error: EADDRINUSE`, exit `1`, no stack dump; first instance unaffected.
- ✅ **`SIGTERM`/`SIGINT`** → `Received <signal>, shutting down gracefully…` → `All connections closed. Exiting.` → exit `0` (idempotent).
- ✅ **Timeouts** → `Keep-Alive: timeout=5` header confirms `keepAliveTimeout=5000`.

**API integration outcomes**

- ✅ Canonical contract (`GET`/`HEAD /` → `200 Hello, World!\n`) is byte-for-byte preserved.
- ⚠ **Partial:** Non-canonical requests now return `404`/`405` (intended change) — downstream consumers expecting the prior `200` must be reconciled (see §1.4).

**UI verification**

- ⬜ **Not applicable** — this is a headless HTTP service with no front-end/UI. No Figma designs were provided (AAP §0.8). No screenshots or screencasts are warranted.

**Platform note**

- ⚠ Graceful shutdown was exercised via an in-process signal harness because the Windows validation host cannot deliver kill-signals to Node JS handlers. The real `process.on → gracefulShutdown → server.close` code path is fully executed; production POSIX (Linux) signal delivery should be confirmed during the smoke test (HT-4).

---

## 5. Compliance & Quality Review

| AAP Deliverable / Rule | Quality Benchmark | Status | Progress | Notes |
|------------------------|-------------------|--------|---------|-------|
| RC-1 … RC-6 resolved | All six root causes fixed & verified | ✅ Pass | 100% | Live-verified on Node v22.22.2 |
| Comment-on-every-line ("04-june-rules") | 100% of new/modified lines commented | ✅ Pass | 100% | 61 comments; only the `} catch` boundary is uncommented (matches the AAP template) |
| Scope confinement | Only `server.js` modified | ✅ Pass | 100% | `git diff` = `M server.js` only; out-of-scope files untouched |
| Preserve conventions | CommonJS, single-quote, 2-space, template literals | ✅ Pass | 100% | Confirmed by source inspection |
| Zero new dependencies | Node core APIs only | ✅ Pass | 100% | `npm audit` 0 vulnerabilities; no `node_modules` |
| Happy path preserved | `GET`/`HEAD /` → `200 Hello, World!\n` | ✅ Pass | 100% | Live-verified |
| Compile gate | `node --check` exit 0 | ✅ Pass | 100% | Passes on Node v20 **and** v22 |
| Zero-placeholder policy | No stubs/TODOs/dead code | ✅ Pass | 100% | Production-grade, complete implementation |
| Exact-match to AAP §0.4.1 reference | Faithful transcription | ✅ Pass | 100% | `Compare-Object` 141/141 lines, zero diffs |
| Behavior-change documentation | `404`/`405` change flagged | ✅ Pass | 100% | Documented (AAP §0.5); **pending human sign-off** |
| Fixes applied during autonomous validation | — | ✅ N/A | — | Zero in-scope defects found; no fixes required |

**Outstanding compliance items:** none at the code level. The only open item is the human acceptance of the documented behavior change.

---

## 6. Risk Assessment

| Risk | Category | Severity | Probability | Mitigation | Status |
|------|----------|----------|-------------|------------|--------|
| Behavior change (`404`/`405` vs prior `200`-for-everything) breaks consumers of the old contract | Technical | Medium | Medium | Documented in AAP §0.5; require human sign-off & consumer coordination before merge | Open |
| No automated regression suite (AAP forbids adding one) — future edits unguarded | Technical | Low–Med | Medium | AAP §0.6 behavioral protocol documented; add tests in a future scoped task | Accepted |
| `server.timeout` left at `0` (socket-inactivity timeout disabled) | Technical | Low | Low | AAP intentionally sets only the 3 documented timeouts; set later if needed | Accepted |
| Slow-client / slowloris exposure | Security | Low | Low | `requestTimeout`/`headersTimeout` in place (RC-6); tune for public traffic | Mitigated |
| No TLS/HTTPS (plain HTTP, loopback default) | Security | Low | Low | AAP excludes TLS; terminate at a reverse proxy/LB in production | Accepted |
| Zero-dependency posture (supply chain) | Security | Negligible | — | No external deps; `npm audit` = 0 vulnerabilities | Mitigated (strength) |
| Graceful shutdown depends on orchestrator delivering `SIGTERM` | Operational | Medium | Medium | Configure process manager (`STOPSIGNAL`/`KillSignal`, grace period) | Open |
| Windows cannot deliver kill-signals to Node JS handlers | Operational | Low–Med | Low | Deploy on Linux (typical for Node); validate during smoke test | Monitoring |
| Console-only logging; no dedicated `/health` endpoint | Operational | Low | Low | `GET /`→200 is a de-facto probe; add `/healthz` + log aggregation later | Accepted |
| `package.json` `main`/`index.js` inconsistency; no `start` script | Operational | Low | Low | AAP §0.5.2 forbids touching `package.json`; run `node server.js` | Accepted |
| No CI/CD pipeline; manual build/deploy | Integration | Low | Medium | Add pipeline running `node --check` + behavioral checks | Open |
| Non-numeric `PORT` silently falls back to `3000` | Integration | Low | Low | Validate env vars at deploy time | Accepted |

**Overall risk posture: LOW.** No High or Critical risks. The three **Open** items (behavior-change sign-off, signal wiring, CI) map exactly to the remaining-work tasks in §2.2.

---

## 7. Visual Project Status

**Project hours breakdown** (🟦 Completed `#5B39F3` · ⬜ Remaining `#FFFFFF`):

```mermaid
%%{init: {'theme':'base', 'themeVariables': {'pie1':'#5B39F3','pie2':'#FFFFFF','pieStrokeColor':'#B23AF2','pieOuterStrokeColor':'#B23AF2','pieStrokeWidth':'2px','pieTitleTextColor':'#B23AF2','pieSectionTextColor':'#111111','pieLegendTextColor':'#111111'}}}%%
pie showData title Project Hours — Completed vs Remaining
    "Completed Work" : 16
    "Remaining Work" : 4
```

**Remaining work by priority** (hours):

```mermaid
%%{init: {'theme':'base', 'themeVariables': {'pie1':'#5B39F3','pie2':'#A8FDD9','pieStrokeColor':'#B23AF2','pieOuterStrokeColor':'#B23AF2','pieStrokeWidth':'2px','pieTitleTextColor':'#B23AF2','pieSectionTextColor':'#111111','pieLegendTextColor':'#111111'}}}%%
pie showData title Remaining Hours by Priority
    "High" : 1
    "Medium" : 3
```

**Remaining hours per category** (from §2.2):

| Category | Hours | Bar |
|----------|------:|-----|
| Behavior-change review & sign-off (High) | 1.0 | █████████ |
| Process-manager / shutdown wiring (Medium) | 1.5 | █████████████ |
| Minimal CI check (Medium) | 0.5 | ████ |
| Production smoke verification (Medium) | 1.0 | █████████ |
| **Total** | **4.0** | |

> **Integrity check:** Pie "Remaining Work" = `4` = §1.2 Remaining (`4.0`) = §2.2 total (`4.0`). Pie "Completed Work" = `16` = §1.2 Completed (`16.0`).

---

## 8. Summary & Recommendations

**Achievements.** The autonomous run delivered the complete, AAP-scoped hardening of `server.js` across all six root causes (RC-1…RC-6), preserved the canonical happy-path response, honored the "comment-every-line" user rule, and stayed strictly within scope (only `server.js` changed, `+133/-6`). The committed file is an exact 141-line match to the AAP §0.4.1 reference implementation, compiles on Node v20 and v22, carries zero dependency vulnerabilities, and passes the full AAP §0.6 behavioral protocol (15/15 checks, 100%).

**Remaining gaps.** The project is **80.0% complete** (`16.0h ÷ 20.0h`). The remaining **4.0 hours** are entirely path-to-production, human-gated work: (1) review and sign-off on the intended `404`/`405` behavior change, (2) wiring graceful shutdown into the runtime via a process manager, (3) a minimal CI check, and (4) a production-target smoke verification. None of these are code defects.

**Critical path to production.** Sign off on the behavior change → merge the PR → wire `SIGTERM` delivery on a Linux target → add the CI compile+behavioral check → run the production smoke test.

**Success metrics (achieved):** compile exit 0 on two Node majors; 0 dependency vulnerabilities; 100% behavioral pass; canonical contract byte-for-byte preserved; zero out-of-scope edits.

**Production readiness assessment.** The code is **production-grade and merge-ready** pending human acceptance of the one documented, intended behavior change and the deployment-side signal wiring. Recommendation: **approve and proceed**, then complete the four remaining path-to-production tasks.

| Metric | Value |
|--------|-------|
| AAP-scoped completion | 80.0% |
| Completed hours (AI) | 16.0 |
| Remaining hours | 4.0 |
| Total hours | 20.0 |
| Behavioral test pass rate | 100% (15/15) |
| Open risks (all Low/Medium) | 3 |
| Confidence | High |

---

## 9. Development Guide

### 9.1 System Prerequisites

- **Node.js ≥ 18** (validated on **v20.20.2** and **v22.22.2**). Node ≥ 18.2 enables `closeIdleConnections()`/`closeAllConnections()`; both are `typeof`-guarded so the server still runs on older majors.
- **npm 10.x** (validated on 10.8.2) — only needed for the install/audit step.
- **Git** (validated on 2.54.0).
- **OS:** any OS that runs Node. **Linux recommended for production** so POSIX `SIGTERM`/`SIGINT` reach the graceful-shutdown handlers.
- **External services:** none — the server has **zero dependencies** (no database, cache, or message queue).

### 9.2 Environment Setup

No `.env` file or external services are required. Two optional environment variables override the bind target (defaults preserve the original behavior):

| Variable | Default | Purpose |
|----------|---------|---------|
| `HOST` | `127.0.0.1` | Bind host/interface |
| `PORT` | `3000` | Listen port (non-numeric values silently fall back to `3000`) |

```bash
# Linux/macOS (bash)
export PORT=8080
export HOST=0.0.0.0
```

```powershell
# Windows (PowerShell)
$env:PORT = "8080"
$env:HOST = "0.0.0.0"
```

### 9.3 Dependency Installation

```bash
npm ci
```

Expected output (the project has zero dependencies, so nothing is downloaded):

```
up to date, audited 1 package in <time>
found 0 vulnerabilities
```

> `npm install` works equivalently. No `node_modules` directory is created.

### 9.4 Application Startup

```bash
# Foreground (default 127.0.0.1:3000)
node server.js

# Background (Linux/macOS)
node server.js &

# With an overridden port
PORT=8080 node server.js          # bash
```

```powershell
# Windows background start, capturing the PID for a clean stop
$p = Start-Process node -ArgumentList 'server.js' -PassThru -NoNewWindow
```

Expected startup log:

```
Server running at http://127.0.0.1:3000/
```

### 9.5 Verification Steps

```bash
# 1) Compile / syntax gate (no output, exit 0)
node --check server.js

# 2) Happy path — expect: HTTP/1.1 200 OK, body "Hello, World!"
curl -s -i http://127.0.0.1:3000/            | head -n 1

# 3) Disallowed method — expect: HTTP/1.1 405 Method Not Allowed, Allow: GET, HEAD
curl -s -i -X POST http://127.0.0.1:3000/    | head -n 1

# 4) Unknown route — expect: HTTP/1.1 404 Not Found
curl -s -i http://127.0.0.1:3000/unknown     | head -n 1
```

```powershell
# PowerShell equivalent of the happy-path check
(Invoke-WebRequest http://127.0.0.1:3000/ -UseBasicParsing).StatusCode   # -> 200
```

**Graceful shutdown:** press `Ctrl+C` (SIGINT) or send `SIGTERM`. Expect:

```
Received SIGINT, shutting down gracefully...
All connections closed. Exiting.
```

### 9.6 Example Usage

| Request | Expected Status | Notes |
|---------|-----------------|-------|
| `GET /` | `200` | Body `Hello, World!\n`, `Content-Type: text/plain` |
| `HEAD /` | `200` | Headers only, no body |
| `POST /` | `405` | `Allow: GET, HEAD` |
| `DELETE /` | `405` | `Allow: GET, HEAD` |
| `GET /unknown` | `404` | Body `Not Found\n` |

### 9.7 Troubleshooting

| Symptom | Cause | Resolution |
|---------|-------|------------|
| `Server error: EADDRINUSE` then exit `1` | Port already bound | Stop the other process or set a free `PORT` (e.g., `PORT=8080 node server.js`) |
| `npm test` fails with "no test specified" | `package.json` placeholder script (`exit 1`) — by design; AAP forbids changing it | Use the behavioral checks in §9.5 instead |
| `node .` errors / cannot find `index.js` | `package.json` `"main": "index.js"` but the entry file is `server.js` (pre-existing, out of scope) | Always run `node server.js` |
| `Ctrl+C` on Windows doesn't show the graceful-shutdown log | Windows cannot deliver kill-signals to Node JS handlers | Deploy/verify on Linux for true POSIX signal handling |

---

## 10. Appendices

### A. Command Reference

| Command | Purpose |
|---------|---------|
| `npm ci` | Verify dependency integrity (0 deps; runs `audit`) |
| `node --check server.js` | Syntax/compile gate (exit 0 = OK) |
| `node server.js` | Start the server (foreground) |
| `PORT=8080 node server.js` | Start on an overridden port (bash) |
| `$env:PORT="8080"; node server.js` | Start on an overridden port (PowerShell) |
| `curl -s -i http://127.0.0.1:3000/` | Probe the happy path |
| `git diff 5a7570f HEAD --stat` | Review the change footprint |

### B. Port Reference

| Port | Service | Notes |
|------|---------|-------|
| `3000` | HTTP server (default) | Override with `PORT` |
| `8080` | Example override | Used in this guide's examples |

### C. Key File Locations

| File | Role | Status |
|------|------|--------|
| `server.js` | Hardened HTTP server — sole in-scope file | Modified (`+133/-6`), 141 lines |
| `package.json` | Manifest — zero deps, placeholder `test`, `main: index.js` | Unchanged (out of scope) |
| `package-lock.json` | Lockfile — `lockfileVersion 3`, zero deps | Unchanged (out of scope) |
| `README.md` | "Do not touch!" historical note | Unchanged (out of scope) |

### D. Technology Versions

| Component | Version(s) Validated |
|-----------|----------------------|
| Node.js | v20.20.2, v22.22.2 |
| npm | 10.8.2 |
| Git | 2.54.0 |
| Module system | CommonJS (`require`) |
| Runtime APIs | Node core `http` + `process` only |

### E. Environment Variable Reference

| Variable | Default | Required | Description |
|----------|---------|----------|-------------|
| `HOST` | `127.0.0.1` | No | Bind host/interface |
| `PORT` | `3000` | No | Listen port (non-numeric → fallback `3000`) |

### F. Developer Tools Guide

| Concern | Configured Value | Source |
|---------|------------------|--------|
| `requestTimeout` | `300000` ms | `server.js` (RC-6) |
| `headersTimeout` | `60000` ms | `server.js` (RC-6) |
| `keepAliveTimeout` | `5000` ms | `server.js` (RC-6) |
| Force-exit grace period | `10000` ms (`.unref()`'d) | `gracefulShutdown()` (RC-3) |
| Shutdown signals | `SIGTERM`, `SIGINT` | `process.on(...)` (RC-3) |
| Process safety nets | `uncaughtException`, `unhandledRejection` | `process.on(...)` (RC-2) |

### G. Glossary

| Term | Definition |
|------|------------|
| **AAP** | Agent Action Plan — the authoritative task directive driving this change |
| **RC-1…RC-6** | The six root causes localized in `server.js` and resolved by the fix |
| **Graceful shutdown** | Stop accepting new connections, drain in-flight requests, then exit cleanly |
| **EADDRINUSE** | OS error when binding to a port already in use |
| **Slowloris** | A slow-client attack that holds connections open; mitigated by header/request timeouts |
| **Happy path** | The canonical `GET`/`HEAD /` → `200 Hello, World!\n` response |
| **Path-to-production** | Standard activities (review, deployment wiring, CI, smoke test) needed to ship the AAP deliverables |

---

*Generated by the Blitzy Platform · AAP-scoped completion: **80.0%** · Completed **16.0h** / Remaining **4.0h** / Total **20.0h** · Branch `blitzy-2be9a5f4-7452-4378-96be-0bd00612f8c6` @ `98433ca`.*