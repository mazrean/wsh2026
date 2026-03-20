# WSH-007: Remove ImageMagick WASM

Category: Bundle
Estimated Impact: +20-40 pts
VRT Risk: Low
Affects: TBT, SI
Related Skill: wsh-dependency-cleanup

## Background Knowledge

Before starting, read the related skill for implementation details and pitfalls:
- Read `.claude/skills/wsh-dependency-cleanup/SKILL.md`

## Problem

`@imagemagick/magick-wasm` (~8MB WASM) is used only for client-side image conversion during post creation (not for display). This can be moved server-side or simplified.

## Changes

### Step 1: Analyze usage
- Read `application/client/src/utils/convert_image.ts`
- Find all callers of `convertImage()` — likely in post creation components
- Understand: what format conversion is happening?

### Step 2: Replace with server-side processing or simpler client approach
- Option A: Send raw image to server, let server convert with Sharp
- Option B: Use Canvas API for simple format conversion
- Option C: Just send the original file without conversion (simplest)

### Step 3: Remove dependency
```bash
cd application/client && pnpm remove @imagemagick/magick-wasm
```

### Step 4: Clean up
- Remove or simplify `application/client/src/utils/convert_image.ts`
- Update callers

## Build Verification

```bash
cd application && pnpm run build
```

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
1. ImageMagick is used in post creation, not display — VRT failures unlikely
2. If user flow test for posting fails: ensure image upload still works
3. If unable to fix: `git checkout -- .`

## Commit & PR

### 1. Commit
```bash
git add -A
git commit -m "perf: remove ImageMagick WASM, simplify image handling

WSH-007: Remove ImageMagick WASM
Score delta: {score change}
VRT: PASS"
```

### 2. Push and Create PR
```bash
git push -u origin HEAD
gh pr create --title "perf: remove ImageMagick WASM" --body "$(cat <<'EOF'
## WSH-007: Remove ImageMagick WASM

**Category**: Bundle
**Estimated Impact**: +20-40 pts
**Affects**: TBT, SI

## Changes
- Removed @imagemagick/magick-wasm dependency
- Simplified image handling to avoid client-side WASM conversion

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
