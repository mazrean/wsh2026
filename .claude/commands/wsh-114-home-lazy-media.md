# WSH-114: Lazy Load Media Components on Home Timeline

Category: Runtime
Estimated Impact: +15-25 pts
VRT Risk: Medium
Affects: TBT (ホームを開く)
Related Skill: wsh-home-optimization

## Background Knowledge

Before starting, read the related skill for implementation details and pitfalls:
- Read `.claude/skills/wsh-home-optimization/SKILL.md`

## Problem

ホームを開く scores TBT=0.00/30. During hydration, all 10 timeline items initialize their media components simultaneously:
- `SoundPlayer` (useFetch for peaks, SVG waveform rendering)
- `PausableMovie` (IntersectionObserver, video element setup)

These block the main thread during initial hydration.

## Changes

### File: `application/client/src/components/timeline/TimelineItem.tsx`

Read this file first. Then wrap the media area components (SoundArea, MovieArea) with `React.lazy` and `Suspense`:

1. Replace static imports with lazy imports:
   ```typescript
   import { lazy, Suspense } from "react";

   const SoundArea = lazy(() => import("@web-speed-hackathon-2026/client/src/components/post/SoundArea"));
   const MovieArea = lazy(() => import("@web-speed-hackathon-2026/client/src/components/post/MovieArea"));
   ```

2. Wrap the SoundArea and MovieArea renderings with Suspense:
   ```typescript
   {post.sound && (
     <Suspense fallback={<div className="h-20" />}>
       <SoundArea sound={post.sound} />
     </Suspense>
   )}
   {post.movie && (
     <Suspense fallback={<div className="aspect-video" />}>
       <MovieArea movie={post.movie} />
     </Suspense>
   )}
   ```

### File: `application/client/src/components/post/SoundArea.tsx`

Ensure this file has a **default export** (React.lazy requires default exports):

```typescript
// If currently: export const SoundArea = ...
// Change to:
const SoundArea = ...;
export default SoundArea;
```

Or add a default export alongside the named export:
```typescript
export { SoundArea };
export default SoundArea;
```

### File: `application/client/src/components/post/MovieArea.tsx`

Same — ensure default export exists.

### Important: SSR Hydration Compatibility

Since the home page is SSR-rendered, lazy components may cause hydration mismatches. To handle this:

Option A: Use `React.lazy` only on the client side by checking `typeof window !== 'undefined'`
Option B: Keep synchronous imports for SSR but lazy on client — use a wrapper component that conditionally lazy-loads

The simplest approach is Option A — conditionally import:
```typescript
// At the top of TimelineItem.tsx
const isClient = typeof window !== "undefined";

const SoundAreaLazy = isClient
  ? lazy(() => import("...SoundArea"))
  : require("...SoundArea").default;
```

However, this is complex. A simpler alternative: wrap media in `startTransition` to tell React it's non-urgent:

```typescript
import { startTransition, useEffect, useState } from "react";

// In TimelineItem:
const [showMedia, setShowMedia] = useState(false);
useEffect(() => {
  startTransition(() => setShowMedia(true));
}, []);

// Render media only after transition:
{showMedia && post.sound && <SoundArea sound={post.sound} />}
{showMedia && post.movie && <MovieArea movie={post.movie} />}
```

Choose the approach that works best with the existing SSR setup. Test both if needed.

## Build Verification

```bash
cd application && pnpm run build
```

If build fails with "Cannot find default export": add default exports to SoundArea/MovieArea.

## Score Check (Scoring Tool)

1. Start server:
   ```bash
   lsof -ti:3000 | xargs kill -9 2>/dev/null || true
   cd application && pnpm run start &
   timeout 60 bash -c 'until curl -s http://localhost:3000 > /dev/null 2>&1; do sleep 1; done'
   ```

2. Run scoring:
   ```bash
   cd scoring-tool && pnpm start http://localhost:3000 --targetName "ホームを開く"
   ```

3. Expect TBT improvement. FCP/LCP should not regress.

## VRT Verification

**Medium risk** — lazy loading may cause timing differences in screenshots.

1. Run VRT:
   ```bash
   cd application/e2e && E2E_BASE_URL=http://wsh.localhost:1355 pnpm exec playwright test src/home.test.ts
   ```

2. Also run post detail VRT to ensure media still works on detail pages:
   ```bash
   cd application/e2e && E2E_BASE_URL=http://wsh.localhost:1355 pnpm exec playwright test src/post-detail.test.ts
   ```

### If VRT Fails
1. If media components are missing in screenshots: the lazy load or startTransition delayed too long. VRT waitForVisibleMedia might not wait for lazy components.
2. Fix: ensure the Suspense fallback dimensions match the actual component, or increase VRT wait times.
3. If hydration mismatch: switch to the startTransition approach instead of React.lazy.

## Commit & PR

```bash
git add -A
git commit -m "$(cat <<'EOF'
perf(timeline): lazy load media components on home timeline

WSH-114: Lazy Load Media Components on Home Timeline
- Defer SoundArea/MovieArea initialization to reduce hydration TBT
- Media loads after initial paint via React.lazy/startTransition
Score delta: {score change}
VRT: PASS

Co-Authored-By: Claude Opus 4.6 (1M context) <noreply@anthropic.com>
EOF
)"
git push -u origin HEAD
gh pr create --repo mazrean/wsh2026 --title "perf(timeline): lazy load media components on home timeline" --body "$(cat <<'EOF'
## WSH-114: Lazy Load Media Components on Home Timeline

**Category**: Runtime
**Estimated Impact**: +15-25 pts
**Affects**: TBT (ホームを開く)

## Changes
- Lazy load SoundArea and MovieArea on timeline to reduce hydration blocking
- Media initializes after first paint

## Scoring Results
{paste scoring tool output here}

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
