# WSH-009: Font Display Swap & WOFF2 Conversion

Category: Font
Estimated Impact: +15-40 pts
VRT Risk: Low-Medium
Affects: FCP, CLS
Related Skill: wsh-font-optimization

## Background Knowledge

Before starting, read the related skill for implementation details and pitfalls:
- Read `.claude/skills/wsh-font-optimization/SKILL.md`

## Problem

Two large OTF font files (6.5MB + 6.6MB = 13.2MB) use `font-display: block`, which makes text invisible until fonts are loaded. The fonts are in OTF format instead of WOFF2.

## Changes

### Step 1: Convert OTF to WOFF2
- Install conversion tool: `pip install fonttools brotli` or use woff2 CLI
- Convert both fonts:
  ```bash
  # Using fonttools
  cd application/public/fonts
  python3 -c "
  from fontTools.ttLib import TTFont
  for name in ['ReiNoAreMincho-Regular', 'ReiNoAreMincho-Heavy']:
      font = TTFont(f'{name}.otf')
      font.flavor = 'woff2'
      font.save(f'{name}.woff2')
  "
  ```

### Step 2: File: `application/client/src/index.css`
- Change `font-display: block` to `font-display: swap` (both @font-face rules)
- Change `src: url(/fonts/ReiNoAreMincho-Regular.otf) format("opentype")` to `src: url(/fonts/ReiNoAreMincho-Regular.woff2) format("woff2")`
- Same for Heavy variant

### Step 3: Add font preload (optional, in index.html or HtmlWebpackPlugin)
```html
<link rel="preload" href="/fonts/ReiNoAreMincho-Regular.woff2" as="font" type="font/woff2" crossorigin>
```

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

**Medium risk** — font-display: swap may cause FOUT (Flash of Unstyled Text) during rendering, but VRT waits for page load so fonts should be loaded by capture time.

```bash
cd application/e2e && E2E_BASE_URL=http://wsh.localhost:1355 pnpm exec playwright test
```

### If VRT Passes
Proceed to Commit & PR.

### If VRT Fails
1. Check if font is loading correctly (WOFF2 MIME type)
2. If FOUT visible in VRT: ensure VRT waits long enough for font load
3. If WOFF2 conversion failed: fall back to OTF with just font-display: swap
4. If unable to fix: `git checkout -- .`

## Commit & PR

### 1. Commit
```bash
git add -A
git commit -m "perf: convert fonts to WOFF2 and use font-display: swap

WSH-009: Font Optimization
Score delta: {score change}
VRT: PASS"
```

### 2. Push and Create PR
```bash
git push -u origin HEAD
gh pr create --title "perf: font-display swap and WOFF2 conversion" --body "$(cat <<'EOF'
## WSH-009: Font Display Swap & WOFF2 Conversion

**Category**: Font
**Estimated Impact**: +15-40 pts
**Affects**: FCP, CLS

## Changes
- Converted ReiNoAreMincho OTF fonts to WOFF2 format
- Changed font-display from block to swap
- Added font preload hints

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
