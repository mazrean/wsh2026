# WSH-035: Lazy Load CrokContainer & NewPostModalContainer

Category: Bundle
Estimated Impact: +20-40 pts
VRT Risk: Low
Affects: TBT, FCP, SI (all pages)
Related Skill: wsh-lazy-modal

## Background Knowledge

Before starting, read the related skill for implementation details and pitfalls:
- Read `.claude/skills/wsh-lazy-modal/SKILL.md`

## Problem

`application/client/src/containers/AppContainer.tsx` has two heavy eager imports:

1. **Line 17**: `import { CrokContainer } from "./CrokContainer"` — pulls in react-markdown, rehype-katex, react-syntax-highlighter, KaTeX CSS. Only needed on `/crok` route.
2. **Line 7**: `import { NewPostModalContainer } from "./NewPostModalContainer"` — pulls in convert_movie.ts (canvas/MediaRecorder), convert_image.ts. Only needed when creating a post.

These inflate the main `880.js` chunk (273KB gzip), hurting TBT on every page.

## Changes

### File: `application/client/src/containers/AppContainer.tsx`

#### Change 1: Lazy load CrokContainer (line 17)
```tsx
// Before:
import { CrokContainer } from "./CrokContainer";

// After:
const CrokContainer = React.lazy(() =>
  import("./CrokContainer").then((m) => ({ default: m.CrokContainer }))
);
```

#### Change 2: Lazy load NewPostModalContainer (line 7)
```tsx
// Before:
import { NewPostModalContainer } from "@web-speed-hackathon-2026/client/src/containers/NewPostModalContainer";

// After:
const NewPostModalContainer = React.lazy(() =>
  import("@web-speed-hackathon-2026/client/src/containers/NewPostModalContainer").then((m) => ({
    default: m.NewPostModalContainer,
  }))
);
```

#### Change 3: Wrap NewPostModalContainer with Suspense (around line 85)
The existing `<Suspense>` wraps only `<Routes>`. NewPostModalContainer is rendered outside Routes, so it needs its own Suspense boundary:

```tsx
// Before:
<NewPostModalContainer id={newPostModalId} />

// After:
<Suspense fallback={null}>
  <NewPostModalContainer id={newPostModalId} />
</Suspense>
```

CrokContainer is inside `<Routes>` which already has a `<Suspense>` wrapper, so no additional Suspense needed.

## Build Verification

```bash
cd application && pnpm run build
```

Expected: New chunk files appear in output. Main chunk should be significantly smaller.

Check chunk sizes:
```bash
ls -la application/dist/scripts/ | sort -k5 -n -r | head -10
```

## Score Check (Scoring Tool)

1. Start the server via portless:
   ```bash
   portless proxy start 2>/dev/null || true
   cd application && portless wsh pnpm run start &
   timeout 60 bash -c 'until curl -s http://wsh.localhost:1355 > /dev/null 2>&1; do sleep 1; done'
   ```

2. Run scoring tool (full):
   ```bash
   cd scoring-tool && pnpm start --applicationUrl http://wsh.localhost:1355
   ```

3. Expected: TBT improvement across all pages, especially Home (currently TBT=0).

## VRT Verification

```bash
cd application/e2e && E2E_BASE_URL=http://wsh.localhost:1355 pnpm exec playwright test
```

### If VRT Passes
Proceed to Commit & PR.

### If VRT Fails
1. Check if chunk loading timing causes issues — the modal should only load when triggered
2. Verify Crok page still renders correctly after lazy load
3. Check for hydration mismatches if SSR renders CrokContainer content
4. After fixing, re-run scoring then VRT
5. If unable to fix: `git checkout -- .`

## Commit & PR

### 1. Commit
```bash
git add application/client/src/containers/AppContainer.tsx
git commit -m "$(cat <<'EOF'
perf(bundle): lazy load CrokContainer and NewPostModalContainer

WSH-035: Move heavy components (react-markdown, syntax-highlighter,
katex, convert_movie) to separate chunks via React.lazy.
Reduces main bundle size significantly.
Score delta: {score change}
VRT: PASS
EOF
)"
```

### 2. Push and Create PR
```bash
git push -u origin HEAD
gh pr create --title "perf: lazy load Crok and NewPost containers" --body "$(cat <<'EOF'
## WSH-035: Lazy Load CrokContainer & NewPostModalContainer

**Category**: Bundle
**Estimated Impact**: +20-40 pts
**Affects**: TBT, FCP, SI (all pages)

## Changes
- CrokContainer → React.lazy (removes react-markdown, katex, syntax-highlighter from main chunk)
- NewPostModalContainer → React.lazy (removes convert_movie, convert_image from main chunk)
- Added Suspense boundary for NewPostModalContainer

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
git checkout -- application/client/src/containers/AppContainer.tsx
```
