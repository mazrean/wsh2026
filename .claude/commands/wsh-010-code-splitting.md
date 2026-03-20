# WSH-010: Route-Based Code Splitting

Category: Bundle
Estimated Impact: +30-80 pts
VRT Risk: Low-Medium
Affects: TBT, FCP, SI
Related Skill: wsh-code-splitting

## Background Knowledge

Before starting, read the related skill for implementation details and pitfalls:
- Read `.claude/skills/wsh-code-splitting/SKILL.md`

## Problem

All route containers are statically imported, producing a single monolithic bundle. Every page loads ALL code for ALL pages. Code splitting will create separate chunks per route.

## Changes

### File: `application/client/src/containers/AppContainer.tsx`
- Convert all container imports to `React.lazy()`:
  ```tsx
  const TimelineContainer = React.lazy(() => import("./TimelineContainer"));
  const PostContainer = React.lazy(() => import("./PostContainer"));
  const DirectMessageListContainer = React.lazy(() => import("./DirectMessageListContainer"));
  const DirectMessageContainer = React.lazy(() => import("./DirectMessageContainer"));
  const SearchContainer = React.lazy(() => import("./SearchContainer"));
  const UserProfileContainer = React.lazy(() => import("./UserProfileContainer"));
  const TermContainer = React.lazy(() => import("./TermContainer"));
  const CrokContainer = React.lazy(() => import("./CrokContainer"));
  const NotFoundContainer = React.lazy(() => import("./NotFoundContainer"));
  ```
- Wrap `<Routes>` with `<Suspense fallback={<div />}>`:
  ```tsx
  <Suspense fallback={<div />}>
    <Routes>
      ...
    </Routes>
  </Suspense>
  ```

### File: `application/client/webpack.config.js`
- Enable splitChunks: change `splitChunks: false` to:
  ```js
  splitChunks: {
    chunks: "all",
  },
  ```

### Check container exports
- Each container must have a `default` export for `React.lazy` to work
- If they use named exports, wrap: `React.lazy(() => import("./X").then(m => ({ default: m.XContainer })))`

## Build Verification

```bash
cd application && pnpm run build
```

Expected: Multiple chunk files in output directory instead of single main.js.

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

## VRT Verification

```bash
cd application/e2e && E2E_BASE_URL=http://wsh.localhost:1355 pnpm exec playwright test
```

### If VRT Passes
Proceed to Commit & PR.

### If VRT Fails
1. Check if Suspense fallback is causing a flash (use empty div)
2. Verify chunk loading works — check network tab
3. If named export issue: fix the lazy import wrapper
4. After fixing, re-run scoring then VRT
5. If unable to fix: `git checkout -- .`

## Commit & PR

### 1. Commit
```bash
git add -A
git commit -m "perf: add route-based code splitting with React.lazy

WSH-010: Route-Based Code Splitting
Score delta: {score change}
VRT: PASS"
```

### 2. Push and Create PR
```bash
git push -u origin HEAD
gh pr create --title "perf: route-based code splitting" --body "$(cat <<'EOF'
## WSH-010: Route-Based Code Splitting

**Category**: Bundle
**Estimated Impact**: +30-80 pts
**Affects**: TBT, FCP, SI

## Changes
- Converted all route containers to React.lazy()
- Added Suspense boundary around Routes
- Enabled webpack splitChunks
- Bundle split into route-specific chunks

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
