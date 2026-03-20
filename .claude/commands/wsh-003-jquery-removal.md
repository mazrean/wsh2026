# WSH-003: Replace jQuery with Native Fetch API

Category: Bundle / Runtime
Estimated Impact: +50-150 pts
VRT Risk: Low-Medium
Affects: TBT, FCP, SI, INP
Related Skill: wsh-jquery-removal

## Background Knowledge

Before starting, read the related skill for implementation details and pitfalls:
- Read `.claude/skills/wsh-jquery-removal/SKILL.md`

## Problem

All HTTP requests go through jQuery's `$.ajax()` with `async: false`, which performs synchronous XHR that blocks the main thread for hundreds of milliseconds per request. This is the single biggest TBT contributor in the client. jQuery itself adds ~90KB to the bundle.

## Changes

### File: `application/client/src/utils/fetchers.ts`
- Replace entire file with native fetch implementations:
  - `fetchBinary(url)` → `fetch(url).then(r => r.arrayBuffer())`
  - `fetchJSON<T>(url)` → `fetch(url, { credentials: "same-origin" }).then(r => r.json())`
  - `sendJSON<T>(url, body)` → `fetch(url, { method: "POST", headers: {"Content-Type": "application/json"}, credentials: "same-origin", body: JSON.stringify(body) }).then(r => r.json())`
  - `sendFile(url, file, mime)` → `fetch(url, { method: "PUT", headers: {"Content-Type": mime}, credentials: "same-origin", body: file })`
- Remove `import $ from "jquery"` and `import "jquery-binarytransport"`

### File: `application/client/webpack.config.js`
- Remove `"jquery-binarytransport"` from entry array (if not already done in wsh-001)
- Remove `new webpack.ProvidePlugin({ $: "jquery", jQuery: "jquery" })` from plugins

### Dependencies
```bash
cd application/client && pnpm remove jquery jquery-binarytransport
```

### Verify no other jQuery usages
- Search for `$` and `jQuery` references in client code (excluding node_modules)
- If found, replace those too

## Build Verification

```bash
cd application && pnpm run build
```

Expected: Build succeeds. Bundle should shrink by ~90KB+ (jQuery removal) and TBT should drop dramatically.
If build fails: Look for remaining jQuery imports or ProvidePlugin references.

## Score Check (Scoring Tool)

1. Start the server via portless:
   ```bash
   portless proxy start 2>/dev/null || true
   cd application && portless wsh pnpm run start &
   timeout 60 bash -c 'until curl -s http://wsh.localhost:1355 > /dev/null 2>&1; do sleep 1; done'
   ```

2. Run scoring tool:
   ```bash
   cd scoring-tool && pnpm start --applicationUrl http://wsh.localhost:1355
   ```

3. Expect major TBT improvement from removing sync XHR.

## VRT Verification

This step is **mandatory**. Do not skip.

```bash
cd application/e2e && E2E_BASE_URL=http://wsh.localhost:1355 pnpm exec playwright test
```

### If VRT Passes
Proceed to Commit & PR.

### If VRT Fails
1. Check if data is loading correctly — async fetch may change timing
2. If images/data not loading: check credentials, CORS, response format
3. VRT waits for media load, so async shouldn't cause issues if data loads correctly
4. After fixing, re-run scoring then VRT
5. If unable to fix: `git checkout -- .`

## Commit & PR

### 1. Commit
```bash
git add -A
git commit -m "perf: replace jQuery sync XHR with native async fetch

WSH-003: Replace jQuery with Native Fetch API
Score delta: {score change}
VRT: PASS"
```

### 2. Push and Create PR
```bash
git push -u origin HEAD
gh pr create --title "perf: replace jQuery with native fetch API" --body "$(cat <<'EOF'
## WSH-003: Replace jQuery with Native Fetch API

**Category**: Bundle / Runtime
**Estimated Impact**: +50-150 pts
**Affects**: TBT, FCP, SI, INP

## Changes
- Replaced jQuery $.ajax (async: false) with native fetch API
- Removed jQuery and jquery-binarytransport dependencies
- Removed webpack ProvidePlugin for jQuery
- All HTTP requests are now async, non-blocking

## Scoring Results
{paste scoring tool output}

## VRT
PASS — no visual regressions detected.

---
🤖 Generated with [Claude Code](https://claude.com/claude-code)
EOF
)"
```

## Rollback
```bash
git checkout -- .
```
