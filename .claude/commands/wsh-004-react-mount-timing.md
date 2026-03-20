# WSH-004: Fix React Mount Timing

Category: Runtime
Estimated Impact: +20-60 pts
VRT Risk: Low
Affects: FCP, LCP, SI
Related Skill: wsh-react-mount

## Background Knowledge

Before starting, read the related skill for implementation details and pitfalls:
- Read `.claude/skills/wsh-react-mount/SKILL.md`

## Problem

React is mounted on `window.load` event, which fires only after ALL resources (images, fonts, scripts, stylesheets) are fully loaded. This delays rendering by seconds. The script tag in index.html has no `defer` attribute.

## Changes

### File: `application/client/src/index.tsx`
- Change `window.addEventListener("load", () => { ... })` to `document.addEventListener("DOMContentLoaded", () => { ... })`

### File: `application/client/src/index.html` (HtmlWebpackPlugin template)
- Add `defer` attribute to the main script tag: `<script defer src="/scripts/main.js"></script>`
- Note: HtmlWebpackPlugin may inject scripts — check if the script tag is manually placed or auto-injected. If auto-injected, configure the plugin's `scriptLoading: "defer"` option.

## Build Verification

```bash
cd application && pnpm run build
```

Expected: Build succeeds.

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

3. Expect FCP/LCP improvement.

## VRT Verification

```bash
cd application/e2e && E2E_BASE_URL=http://wsh.localhost:1355 pnpm exec playwright test
```

### If VRT Passes
Proceed to Commit & PR.

### If VRT Fails
1. Earlier mount should not change visuals — content is the same
2. Check if `#app` div exists when DOMContentLoaded fires
3. If mount fails silently: use `requestAnimationFrame` as fallback
4. If unable to fix: `git checkout -- .`

## Commit & PR

### 1. Commit
```bash
git add -A
git commit -m "perf: mount React on DOMContentLoaded instead of window.load

WSH-004: Fix React Mount Timing
Score delta: {score change}
VRT: PASS"
```

### 2. Push and Create PR
```bash
git push -u origin HEAD
gh pr create --title "perf: mount React on DOMContentLoaded" --body "$(cat <<'EOF'
## WSH-004: Fix React Mount Timing

**Category**: Runtime
**Estimated Impact**: +20-60 pts
**Affects**: FCP, LCP, SI

## Changes
- Changed React mount from window.load to DOMContentLoaded
- Added defer to script tag for non-blocking load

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
