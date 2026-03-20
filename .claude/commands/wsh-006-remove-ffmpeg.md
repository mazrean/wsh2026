# WSH-006: Remove FFmpeg WASM

Category: Bundle
Estimated Impact: +30-60 pts
VRT Risk: Medium
Affects: TBT, SI, FCP
Related Skill: wsh-dependency-cleanup

## Background Knowledge

Before starting, read the related skill for implementation details and pitfalls:
- Read `.claude/skills/wsh-dependency-cleanup/SKILL.md`

## Problem

`@ffmpeg/ffmpeg` and `@ffmpeg/core` are ~44MB WASM libraries used only for client-side GIF processing in `PausableMovie.tsx`. The GIF files are served as static assets and can be displayed directly with `<img>` tags or converted to video server-side.

## Changes

### Step 1: Analyze PausableMovie usage
- Read `application/client/src/components/foundation/PausableMovie.tsx`
- Identify all places it's used (likely in MovieArea or post components)
- Understand the current GIF rendering flow: fetch binary → GifReader → canvas rendering

### Step 2: Replace PausableMovie implementation
- Instead of: fetch → GifReader → omggif → canvas → animate
- Replace with: simple `<img src={src}>` for GIF display
- Or: `<video autoplay loop muted playsinline src={src}>` if converted to video
- Simplest approach: just use `<img>` tag — GIFs play natively in browsers

### Step 3: Remove dependencies
```bash
cd application/client && pnpm remove @ffmpeg/ffmpeg @ffmpeg/core gifler omggif
```

### Step 4: Clean up imports
- Remove `application/client/src/utils/load_ffmpeg.ts` if no longer needed
- Update any imports referencing these modules

## Build Verification

```bash
cd application && pnpm run build
```

Expected: Build succeeds. Bundle should shrink significantly.
If build fails: Check for remaining imports of removed packages.

## Score Check (Scoring Tool)

1. Start the server via portless:
   ```bash
   portless proxy start 2>/dev/null || true
   cd application && portless wsh pnpm run start &
   timeout 60 bash -c 'until curl -s http://wsh.localhost:1355 > /dev/null 2>&1; do sleep 1; done'
   ```

2. Run scoring tool (test pages with GIFs):
   ```bash
   cd scoring-tool && pnpm start --applicationUrl http://wsh.localhost:1355 --targetName "動画つき投稿詳細ページを開く"
   ```

3. Compare scores.

## VRT Verification

This step is **mandatory**. **VRT Risk is Medium** — GIF rendering must look the same.

```bash
cd application/e2e && E2E_BASE_URL=http://wsh.localhost:1355 pnpm exec playwright test
```

### If VRT Passes
Proceed to Commit & PR.

### If VRT Fails
1. Check if GIFs are displaying correctly
2. If `<img>` GIF rendering differs from canvas: adjust sizing/styling
3. Ensure GIF animation is playing (browsers auto-play GIFs in `<img>`)
4. Check aspect ratios and object-fit CSS
5. After fixing, re-run scoring then VRT
6. If unable to fix: `git checkout -- .`

## Commit & PR

### 1. Commit
```bash
git add -A
git commit -m "perf: remove FFmpeg WASM, use native GIF display

WSH-006: Remove FFmpeg WASM
Score delta: {score change}
VRT: PASS"
```

### 2. Push and Create PR
```bash
git push -u origin HEAD
gh pr create --title "perf: remove FFmpeg WASM dependency" --body "$(cat <<'EOF'
## WSH-006: Remove FFmpeg WASM

**Category**: Bundle
**Estimated Impact**: +30-60 pts
**Affects**: TBT, SI, FCP

## Changes
- Replaced canvas-based GIF rendering with native <img> tag
- Removed @ffmpeg/ffmpeg, @ffmpeg/core, gifler, omggif
- Removed load_ffmpeg.ts utility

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
