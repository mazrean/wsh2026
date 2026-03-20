# WSH-001: Production Mode & Build Optimization

Category: Bundle
Estimated Impact: +100-300 pts
VRT Risk: Low
Affects: TBT, SI, FCP, LCP
Related Skill: wsh-production-build

## Background Knowledge

Before starting, read the related skill for implementation details and pitfalls:
- Read `.claude/skills/wsh-production-build/SKILL.md`

## Problem

The webpack build uses `mode: "none"`, `minimize: false`, `inline-source-map`, and all optimization flags disabled. Babel targets IE11 with CommonJS modules, preventing tree shaking. The build script uses `NODE_ENV=development`. This produces a 108MB bundle.

## Changes

### File: `application/client/webpack.config.js`
- Change `mode: "none"` to `mode: "production"`
- Change `devtool: "inline-source-map"` to `devtool: false`
- Change `minimize: false` to `minimize: true`
- Change `concatenateModules: false` to `concatenateModules: true`
- Change `usedExports: false` to `usedExports: true`
- Change `providedExports: false` to `providedExports: true`
- Change `sideEffects: false` to `sideEffects: true`
- Keep `splitChunks: false` for now (separate command)
- Remove `"core-js"` from entry array
- Remove `"regenerator-runtime/runtime"` from entry array
- Remove `"jquery-binarytransport"` from entry array (will be handled properly in jQuery removal command)
  - NOTE: Only remove core-js and regenerator-runtime in this step. Keep jquery-binarytransport until wsh-003.

### File: `application/client/babel.config.js`
- Change `targets: "ie 11"` to `targets: "last 2 Chrome versions, last 2 Firefox versions, last 2 Safari versions"`
- Change `modules: "commonjs"` to `modules: false`
- Change `development: true` to `development: false` in @babel/preset-react

### File: `application/client/package.json`
- Change `"build": "NODE_ENV=development webpack"` to `"build": "NODE_ENV=production webpack"`

## Build Verification

After making changes:
```bash
cd application && pnpm run build
```

Expected: Build succeeds. Bundle size should drop from 108MB to ~15-30MB.
If build fails: Check for syntax issues in webpack config. Ensure all JSON/JS is valid.

## Score Check (Scoring Tool)

After build verification passes, measure the score impact using the in-repo scoring tool.

1. Start the server via portless (kill any existing process first):
   ```bash
   portless proxy start 2>/dev/null || true
   cd application && portless wsh pnpm run start &
   timeout 60 bash -c 'until curl -s http://wsh.localhost:1355 > /dev/null 2>&1; do sleep 1; done'
   ```

2. Run scoring tool:
   ```bash
   cd scoring-tool && pnpm start --applicationUrl http://wsh.localhost:1355
   ```

3. Compare scores against baseline in `wsh-plan.md`. Expect significant improvement on all metrics.

## VRT Verification

This step is **mandatory**. Do not skip.

1. Run VRT (server should still be running):
   ```bash
   cd application/e2e && E2E_BASE_URL=http://wsh.localhost:1355 pnpm exec playwright test
   ```

### If VRT Passes
Proceed to Commit & PR.

### If VRT Fails
1. Analyze diffs — production mode should NOT cause visual changes
2. If failure is pre-existing/flaky: document and proceed
3. If caused by this change: investigate minification issues (unlikely)
4. After fixing, re-run scoring then VRT
5. If unable to fix: `git checkout -- .`

## Commit & PR

After both scoring and VRT pass:

### 1. Commit
```bash
git add -A
git commit -m "perf: enable production mode, minification, and modern babel targets

WSH-001: Production Mode & Build Optimization
Score delta: {score change}
VRT: PASS"
```

### 2. Push and Create PR
```bash
git push -u origin HEAD
gh pr create --title "perf: enable production mode and build optimization" --body "$(cat <<'EOF'
## WSH-001: Production Mode & Build Optimization

**Category**: Bundle
**Estimated Impact**: +100-300 pts
**Affects**: TBT, SI, FCP, LCP

## Changes
- Webpack mode: none → production
- Removed inline source maps
- Enabled minimize, concatenateModules, usedExports, providedExports, sideEffects
- Babel targets: ie 11 → modern browsers
- Babel modules: commonjs → false (enables tree shaking)
- React preset: development → production
- Build script: NODE_ENV=development → production
- Removed core-js and regenerator-runtime from entry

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

If this optimization causes unfixable issues:
```bash
git checkout -- .
```
