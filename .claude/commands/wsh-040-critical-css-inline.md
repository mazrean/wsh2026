# WSH-040: Inline Critical CSS in SSR Output

Category: CSS
Estimated Impact: +5-15 pts
VRT Risk: Low
Affects: FCP, SI (all pages)

## Problem

SSR output includes external CSS via `<link rel="stylesheet" href="/styles/main.css">` in the `<head>`. This is render-blocking — the browser must download and parse the CSS before painting. The CSS file is ~8KB gzip, but the network round-trip adds latency.

`application/server/src/ssr.ts:137` writes `headContent` which contains the webpack-generated `<link>` tag.

## Changes

### File: `application/server/src/ssr.ts`

Read the main CSS file at startup and inline it as a `<style>` tag, replacing the external `<link>`:

```typescript
// At module top, after loadAssets():
let inlinedHeadContent = "";

function prepareInlinedHead(): void {
  if (!headContent) return;

  // Find main CSS link tag and replace with inline style
  const cssLinkMatch = headContent.match(/<link[^>]+href="(\/styles\/main\.css)"[^>]*>/);
  if (cssLinkMatch) {
    const cssPath = path.join(CLIENT_DIST_PATH, "styles", "main.css");
    if (fs.existsSync(cssPath)) {
      const cssContent = fs.readFileSync(cssPath, "utf-8");
      inlinedHeadContent = headContent.replace(
        cssLinkMatch[0],
        `<style>${cssContent}</style>`
      );
      return;
    }
  }
  inlinedHeadContent = headContent;
}

prepareInlinedHead();
```

Then in `renderApp`, use `inlinedHeadContent` instead of `headContent`:

```typescript
// line 137:
res.write(
  `<!doctype html><html lang="ja"><head>${fontPreloads}${inlinedHeadContent}</head>...`,
);
```

**Note**: Only inline main.css. Other chunk CSS (like `880.css`) should remain as external links since they correspond to lazy-loaded chunks.

### Alternative: Simpler approach

If the CSS is small enough, just inline ALL CSS:

```typescript
function inlineCss(head: string): string {
  return head.replace(
    /<link[^>]+rel="stylesheet"[^>]+href="(\/styles\/[^"]+)"[^>]*>/g,
    (_match, href) => {
      const cssPath = path.join(CLIENT_DIST_PATH, href);
      if (fs.existsSync(cssPath)) {
        const css = fs.readFileSync(cssPath, "utf-8");
        return `<style>${css}</style>`;
      }
      return _match;
    }
  );
}
```

Choose the simpler approach if total CSS is under 50KB.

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
1. Inlined CSS should render identically to external CSS
2. If CSS specificity changes: check for CSS-in-JS order issues
3. If chunk CSS not loading: ensure only main.css was inlined, not chunk CSS
4. If unable to fix: `git checkout -- .`

## Commit & PR

### 1. Commit
```bash
git add application/server/src/ssr.ts
git commit -m "$(cat <<'EOF'
perf(css): inline critical CSS in SSR output

WSH-040: Inlines main.css as <style> tag in SSR head, eliminating
the render-blocking CSS download.
Score delta: {score change}
VRT: PASS
EOF
)"
```

### 2. Push and Create PR
```bash
git push -u origin HEAD
gh pr create --title "perf: inline critical CSS in SSR output" --body "$(cat <<'EOF'
## WSH-040: Inline Critical CSS in SSR Output

**Category**: CSS
**Estimated Impact**: +5-15 pts
**Affects**: FCP, SI

## Changes
- Read main.css at server startup
- Replace external `<link>` with inline `<style>` in SSR head
- Eliminates render-blocking CSS download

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
