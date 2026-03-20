# WSH-002: Server Compression & Cache Headers

Category: Network
Estimated Impact: +30-80 pts
VRT Risk: Low
Affects: FCP, LCP, SI
Related Skill: wsh-server-tuning

## Background Knowledge

Before starting, read the related skill for implementation details and pitfalls:
- Read `.claude/skills/wsh-server-tuning/SKILL.md`

## Problem

The server disables all caching (`Cache-Control: max-age=0`), forces `Connection: close` (no keep-alive), disables etag/lastModified on static files, and has no compression. Every request is a full round-trip with uncompressed data.

## Changes

### File: `application/server/src/app.ts`
- Remove or modify the global middleware that sets `Cache-Control: max-age=0, no-transform` and `Connection: close`
- For API routes, keep no-cache behavior
- Add compression middleware:
  ```bash
  cd application && pnpm add compression
  cd application && pnpm add -D @types/compression
  ```
  Then add `app.use(compression())` BEFORE routes

### File: `application/server/src/routes/static.ts`
- Change `etag: false` to `etag: true` for all serveStatic calls
- Change `lastModified: false` to `lastModified: true` for all serveStatic calls
- Add `maxAge: "1y"` for static assets (scripts, styles, images, fonts)
- Keep short cache for HTML (served via fallback route)

## Build Verification

After making changes:
```bash
cd application && pnpm run build
```

Expected: Build succeeds with no errors.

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

3. Compare scores against baseline. Expect improvement from compression.

## VRT Verification

This step is **mandatory**. Do not skip.

1. Run VRT:
   ```bash
   cd application/e2e && E2E_BASE_URL=http://wsh.localhost:1355 pnpm exec playwright test
   ```

### If VRT Passes
Proceed to Commit & PR.

### If VRT Fails
1. Compression and cache headers should NOT affect visuals
2. If failure is pre-existing/flaky: document and proceed
3. If unable to fix: `git checkout -- .`

## Commit & PR

### 1. Commit
```bash
git add -A
git commit -m "perf: add compression and fix cache headers

WSH-002: Server Compression & Cache Headers
Score delta: {score change}
VRT: PASS"
```

### 2. Push and Create PR
```bash
git push -u origin HEAD
gh pr create --title "perf: add compression and fix cache headers" --body "$(cat <<'EOF'
## WSH-002: Server Compression & Cache Headers

**Category**: Network
**Estimated Impact**: +30-80 pts
**Affects**: FCP, LCP, SI

## Changes
- Added compression middleware (gzip)
- Removed global Cache-Control: max-age=0 header
- Removed Connection: close header
- Enabled etag and lastModified on static files
- Set long cache (1y) for static assets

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
