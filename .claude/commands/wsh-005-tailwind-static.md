# WSH-005: Replace Tailwind CSS Browser Runtime with Build-Time CSS

Category: CSS / Bundle
Estimated Impact: +30-80 pts
VRT Risk: Medium
Affects: TBT, FCP, SI, CLS
Related Skill: wsh-tailwind-static

## Background Knowledge

Before starting, read the related skill for implementation details and pitfalls:
- Read `.claude/skills/wsh-tailwind-static/SKILL.md`

## Problem

The app loads `@tailwindcss/browser@4.2.1` from CDN, which compiles all Tailwind CSS at runtime in the browser. This blocks rendering while the script downloads and processes all DOM elements to generate CSS. This is a massive TBT and FCP hit.

## Changes

### Step 1: Install Tailwind CSS v4 for build
```bash
cd application/client && pnpm add -D tailwindcss @tailwindcss/postcss
```

### Step 2: File: `application/client/postcss.config.js`
- Add `@tailwindcss/postcss` plugin:
```js
const postcssImport = require("postcss-import");
const tailwindcss = require("@tailwindcss/postcss");
const postcssPresetEnv = require("postcss-preset-env");

module.exports = {
  plugins: [
    postcssImport(),
    tailwindcss(),
    postcssPresetEnv({ stage: 3 }),
  ],
};
```

### Step 3: File: `application/client/src/index.css`
- Add at the top: `@import "tailwindcss";`
- Copy the `@theme { ... }` block from the inline `<style type="text/tailwindcss">` in index.html into this CSS file

### Step 4: File: `application/client/src/index.html`
- Remove: `<script src="https://cdn.jsdelivr.net/npm/@tailwindcss/browser@4.2.1"></script>`
- Remove: The entire `<style type="text/tailwindcss">...</style>` block

## Build Verification

```bash
cd application && pnpm run build
```

Expected: Build succeeds. CSS now includes Tailwind utilities.
If build fails: Check PostCSS plugin order. Ensure @tailwindcss/postcss is compatible with postcss-import.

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

3. Expect TBT and FCP improvement from removing runtime CSS compilation.

## VRT Verification

This step is **mandatory**. Do not skip. **VRT Risk is Medium** — carefully verify.

```bash
cd application/e2e && E2E_BASE_URL=http://wsh.localhost:1355 pnpm exec playwright test
```

### If VRT Passes
Proceed to Commit & PR.

### If VRT Fails
1. Check if Tailwind classes are being generated correctly
2. Verify theme colors match — compare hex values between old inline style and new CSS
3. Check if any custom utilities or variants are missing
4. Look at the VRT diff to identify which elements changed
5. Common fix: ensure all @theme values are correctly copied
6. After fixing, re-run scoring then VRT
7. If unable to fix: `git checkout -- .`

## Commit & PR

### 1. Commit
```bash
git add -A
git commit -m "perf: replace Tailwind CSS browser runtime with build-time generation

WSH-005: Tailwind Static CSS
Score delta: {score change}
VRT: PASS"
```

### 2. Push and Create PR
```bash
git push -u origin HEAD
gh pr create --title "perf: replace Tailwind browser runtime with build-time CSS" --body "$(cat <<'EOF'
## WSH-005: Replace Tailwind CSS Browser Runtime

**Category**: CSS / Bundle
**Estimated Impact**: +30-80 pts
**Affects**: TBT, FCP, SI, CLS

## Changes
- Removed @tailwindcss/browser CDN script
- Installed tailwindcss v4 and @tailwindcss/postcss
- Moved Tailwind theme config from inline HTML to CSS
- CSS now generated at build time via PostCSS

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
