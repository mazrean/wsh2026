# WSH-037: Optimize Webpack SplitChunks Configuration

Category: Bundle
Estimated Impact: +10-30 pts
VRT Risk: Low
Affects: TBT, FCP, SI (all pages)
Related Skill: wsh-code-splitting

## Background Knowledge

Before starting, read the related skill for implementation details and pitfalls:
- Read `.claude/skills/wsh-code-splitting/SKILL.md`

## Problem

`application/client/webpack.config.cjs:103-105` has minimal splitChunks config:

```js
splitChunks: {
  chunks: "all",
},
```

This produces one large vendor chunk (`880.js` = 273KB gzip) containing ALL vendor code. Pages that don't need heavy libraries (react-markdown, kuromoji, katex, etc.) still parse the entire chunk.

## Changes

### File: `application/client/webpack.config.cjs`

Replace the basic splitChunks with optimized cacheGroups:

```js
splitChunks: {
  chunks: "all",
  maxInitialRequests: 10,
  cacheGroups: {
    react: {
      test: /[\\/]node_modules[\\/](react|react-dom|react-router|scheduler)[\\/]/,
      name: "react",
      priority: 20,
      chunks: "all",
    },
    markdown: {
      test: /[\\/]node_modules[\\/](react-markdown|rehype-katex|remark-.*|rehype-.*|unified|unist-.*|hast-.*|mdast-.*|micromark.*|katex)[\\/]/,
      name: "markdown",
      priority: 15,
      chunks: "all",
    },
    syntaxHighlighter: {
      test: /[\\/]node_modules[\\/](react-syntax-highlighter|highlight\.js|refractor|prismjs)[\\/]/,
      name: "syntax",
      priority: 15,
      chunks: "all",
    },
    vendor: {
      test: /[\\/]node_modules[\\/]/,
      name: "vendor",
      priority: 10,
      chunks: "all",
    },
  },
},
```

This separates:
- **react** (~40KB): React core — needed on every page
- **markdown** (~large): react-markdown + katex — only needed on Crok page
- **syntax** (~large): syntax-highlighter — only needed on Crok page
- **vendor** (rest): Other vendor code

Combined with WSH-035 (lazy CrokContainer), the markdown and syntax chunks will only load when visiting `/crok`.

### Note on execution order

This command is most effective **after** WSH-035 (lazy load CrokContainer). Without lazy loading, all chunks still load on every page. With lazy loading, only `react` and `vendor` chunks load initially.

## Build Verification

```bash
cd application && pnpm run build
```

Expected: Multiple chunk files. Check sizes:
```bash
ls -la application/dist/scripts/ | sort -k5 -n -r | head -15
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

3. Expected: TBT improvement on non-Crok pages (smaller initial JS to parse).

## VRT Verification

```bash
cd application/e2e && E2E_BASE_URL=http://wsh.localhost:1355 pnpm exec playwright test
```

### If VRT Passes
Proceed to Commit & PR.

### If VRT Fails
1. Chunk splitting should not affect visuals
2. If module loading order causes issues: check for CSS ordering problems
3. If unable to fix: `git checkout -- .`

## Commit & PR

### 1. Commit
```bash
git add application/client/webpack.config.cjs
git commit -m "$(cat <<'EOF'
perf(webpack): optimize splitChunks with vendor separation

WSH-037: Split vendor chunk into react/markdown/syntax/vendor groups.
Heavy markdown and syntax highlighter code only loads on Crok page.
Score delta: {score change}
VRT: PASS
EOF
)"
```

### 2. Push and Create PR
```bash
git push -u origin HEAD
gh pr create --title "perf: optimize webpack splitChunks cacheGroups" --body "$(cat <<'EOF'
## WSH-037: Optimize Webpack SplitChunks Configuration

**Category**: Bundle
**Estimated Impact**: +10-30 pts
**Affects**: TBT, FCP, SI

## Changes
- Added cacheGroups to separate react, markdown, syntax-highlighter, and other vendor code
- markdown + syntax chunks only load on Crok page (with lazy loading from WSH-035)
- Reduced initial JS parse time for all non-Crok pages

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
git checkout -- application/client/webpack.config.cjs
```
