# WSH-036: Add Font Preload to SSR Output

Category: Network
Estimated Impact: +10-20 pts
VRT Risk: Low
Affects: FCP, LCP, SI (all pages)
Related Skill: wsh-font-optimization

## Background Knowledge

Before starting, read the related skill for implementation details and pitfalls:
- Read `.claude/skills/wsh-font-optimization/SKILL.md`

## Problem

Font files (`ReiNoAreMincho-Regular.woff2`, `ReiNoAreMincho-Heavy.woff2`) are declared in CSS with `font-display: swap` but are NOT preloaded. The browser discovers them only after parsing CSS → downloading fonts → rendering text. This delays FCP/LCP.

The SSR output at `application/server/src/ssr.ts:137` writes `<head>` content from webpack's `index.html` output, which has no `<link rel="preload">` for fonts.

## Changes

### File: `application/server/src/ssr.ts`

Add font preload links to the SSR `<head>` output. Modify line 137:

```typescript
// Before:
res.write(
  `<!doctype html><html lang="ja"><head>${headContent}</head><body class="bg-cax-canvas text-cax-text"><div id="app">`,
);

// After:
const fontPreloads = [
  '<link rel="preload" href="/fonts/ReiNoAreMincho-Regular.woff2" as="font" type="font/woff2" crossorigin>',
  '<link rel="preload" href="/fonts/ReiNoAreMincho-Heavy.woff2" as="font" type="font/woff2" crossorigin>',
].join("");
res.write(
  `<!doctype html><html lang="ja"><head>${fontPreloads}${headContent}</head><body class="bg-cax-canvas text-cax-text"><div id="app">`,
);
```

**Important**: `crossorigin` attribute is required for font preloads (CORS). Without it, the browser will download the font twice.

### Verify fonts exist

```bash
ls -la application/public/fonts/ReiNoAreMincho-*.woff2
```

If fonts are in a different location, adjust the paths accordingly.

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

3. Expected: FCP improvement across pages using the custom font.

## VRT Verification

```bash
cd application/e2e && E2E_BASE_URL=http://wsh.localhost:1355 pnpm exec playwright test
```

### If VRT Passes
Proceed to Commit & PR.

### If VRT Fails
1. Font preloading should not change visuals — it only changes loading order
2. If fonts render differently: check `crossorigin` attribute
3. If unable to fix: `git checkout -- .`

## Commit & PR

### 1. Commit
```bash
git add application/server/src/ssr.ts
git commit -m "$(cat <<'EOF'
perf(fonts): add preload links for ReiNoAreMincho fonts in SSR output

WSH-036: Preloading font files eliminates the CSS-parse-then-download
waterfall, improving FCP and LCP.
Score delta: {score change}
VRT: PASS
EOF
)"
```

### 2. Push and Create PR
```bash
git push -u origin HEAD
gh pr create --title "perf: preload custom fonts in SSR output" --body "$(cat <<'EOF'
## WSH-036: Add Font Preload to SSR Output

**Category**: Network
**Estimated Impact**: +10-20 pts
**Affects**: FCP, LCP, SI

## Changes
- Added `<link rel="preload">` for ReiNoAreMincho Regular and Heavy woff2 fonts
- Injected into SSR `<head>` before other CSS/scripts
- Includes `crossorigin` attribute for CORS compliance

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
git checkout -- application/server/src/ssr.ts
```
