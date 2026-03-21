# WSH-117: Add fetchpriority for LCP Images

Category: Runtime
Estimated Impact: +10-20 pts
VRT Risk: Low
Affects: LCP (写真つき投稿詳細, 投稿詳細, 動画つき投稿詳細, 音声つき投稿詳細)
Related Skill: wsh-image-optimization

## Background Knowledge

Before starting, read the related skill:
- Read `.claude/skills/wsh-image-optimization/SKILL.md`

## Problem

Post detail pages score LCP from 7.75 to 13.50/25. The LCP element on these pages is likely the post's main content (image, video poster, or text area). Adding `fetchpriority="high"` to the LCP image and `loading="eager"` ensures the browser prioritizes loading it.

For the home page (LCP=0.75/25), the LCP element is likely the first post's content area or profile image.

## Changes

### Step 1: Identify LCP elements

Read these components to understand what renders as the largest content:
- `client/src/components/post/ImageArea.tsx` — post images
- `client/src/components/foundation/CoveredImage.tsx` — image component
- `client/src/components/foundation/PausableMovie.tsx` — video component
- `client/src/components/timeline/TimelineItem.tsx` — timeline items

### Step 2: Add fetchpriority to hero images

#### File: `application/client/src/components/foundation/CoveredImage.tsx`

Read this file. Add a `priority` prop that sets `fetchpriority="high"` and `loading="eager"`:

```typescript
interface Props {
  // ... existing props
  priority?: boolean;
}

export const CoveredImage = ({ priority, ...props }: Props) => {
  return (
    <img
      {...props}
      loading={priority ? "eager" : "lazy"}
      fetchPriority={priority ? "high" : "auto"}
    />
  );
};
```

#### File: `application/client/src/components/post/ImageArea.tsx`

For post detail pages, set `priority={true}` on the first image:

```typescript
{images.map((image, index) => (
  <CoveredImage
    key={image.id}
    src={...}
    priority={index === 0}
    // ... other props
  />
))}
```

#### File: `application/client/src/components/timeline/TimelineItem.tsx`

For timeline items, only the first item should have priority:

Add an `index` prop to TimelineItem and pass `priority={index === 0}` to the first image.

### Step 3: Add lazy loading to below-fold images

Ensure all other images (non-LCP) have `loading="lazy"`:
- Profile images in timeline items
- Images in posts below the fold
- Any other `<img>` tags without explicit loading attribute

## Build Verification

```bash
cd application && pnpm run build
```

## Score Check (Scoring Tool)

1. Start server:
   ```bash
   lsof -ti:3000 | xargs kill -9 2>/dev/null || true
   cd application && pnpm run start &
   timeout 60 bash -c 'until curl -s http://localhost:3000 > /dev/null 2>&1; do sleep 1; done'
   ```

2. Run scoring on affected pages:
   ```bash
   cd scoring-tool && pnpm start http://localhost:3000 --targetName "写真つき投稿詳細ページを開く"
   cd scoring-tool && pnpm start http://localhost:3000 --targetName "ホームを開く"
   ```

## VRT Verification

1. Run VRT:
   ```bash
   cd application/e2e && E2E_BASE_URL=http://wsh.localhost:1355 pnpm exec playwright test
   ```

### If VRT Fails
1. fetchpriority and loading attributes don't affect visual rendering.
2. If images are missing: check that lazy loading doesn't prevent VRT from capturing images (VRT utilities use waitForVisibleMedia).

## Commit & PR

```bash
git add -A
git commit -m "$(cat <<'EOF'
perf(images): add fetchpriority=high for LCP images and lazy loading

WSH-117: Add fetchpriority for LCP Images
- Set fetchpriority="high" on hero/first images
- Set loading="lazy" on below-fold images
Score delta: {score change}
VRT: PASS

Co-Authored-By: Claude Opus 4.6 (1M context) <noreply@anthropic.com>
EOF
)"
git push -u origin HEAD
gh pr create --repo mazrean/wsh2026 --title "perf(images): add fetchpriority for LCP images" --body "$(cat <<'EOF'
## WSH-117: Add fetchpriority for LCP Images

**Category**: Runtime
**Estimated Impact**: +10-20 pts
**Affects**: LCP (post detail pages, home)

## Changes
- Add `fetchpriority="high"` to hero images on post detail pages
- Add `loading="lazy"` to below-fold images
- Add priority prop to CoveredImage component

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
