# WSH-012: Simplify CoveredImage Component

Category: Runtime / Bundle
Estimated Impact: +20-40 pts
VRT Risk: Medium
Affects: TBT, LCP, INP
Related Skill: wsh-image-optimization

## Background Knowledge

Before starting, read the related skill for implementation details and pitfalls:
- Read `.claude/skills/wsh-image-optimization/SKILL.md`

## Problem

`CoveredImage` fetches every image as binary ArrayBuffer (via sync XHR before wsh-003, or async fetch after), then parses it with `image-size` and `piexifjs` to get dimensions and EXIF orientation, and creates a blob URL. This is extremely wasteful — browsers can load images directly with `<img>` tags.

## Changes

### File: `application/client/src/components/foundation/CoveredImage.tsx`
- Replace the entire component with a simple `<img>` tag
- Remove binary fetching, image-size parsing, piexifjs EXIF reading, blob URL creation
- Use CSS `object-fit: cover` for proper display
- Pass through alt, width, height, className props

```tsx
// Simplified CoveredImage
export const CoveredImage = ({ src, alt, ...props }) => {
  return <img src={src} alt={alt || ""} loading="lazy" style={{ objectFit: "cover", width: "100%", height: "100%" }} {...props} />;
};
```

### Dependencies to remove (if no longer used elsewhere)
```bash
cd application/client && pnpm remove image-size piexifjs buffer
```

Note: `buffer` is a Node.js polyfill used by image-size — check if other code uses it.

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

**Medium risk** — image display may differ (aspect ratio, sizing, orientation).

```bash
cd application/e2e && E2E_BASE_URL=http://wsh.localhost:1355 pnpm exec playwright test
```

### If VRT Passes
Proceed to Commit & PR.

### If VRT Fails
1. Check image dimensions and aspect ratios
2. Ensure object-fit: cover matches previous behavior
3. Check EXIF orientation — modern browsers auto-rotate, so piexifjs was probably redundant
4. Adjust width/height/style props to match original layout
5. After fixing, re-run scoring then VRT
6. If unable to fix: `git checkout -- .`

## Commit & PR

### 1. Commit
```bash
git add -A
git commit -m "perf: simplify CoveredImage to native img tag

WSH-012: Simplify CoveredImage Component
Score delta: {score change}
VRT: PASS"
```

### 2. Push and Create PR
```bash
git push -u origin HEAD
gh pr create --title "perf: simplify CoveredImage component" --body "$(cat <<'EOF'
## WSH-012: Simplify CoveredImage Component

**Category**: Runtime / Bundle
**Estimated Impact**: +20-40 pts
**Affects**: TBT, LCP, INP

## Changes
- Replaced binary fetch + image-size + piexifjs with simple <img> tag
- Removed image-size, piexifjs, buffer dependencies
- Images now load natively via browser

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
