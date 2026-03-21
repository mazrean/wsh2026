# WSH-116: Reduce SSR Data Size for Home Page

Category: SSR
Estimated Impact: +10-20 pts
VRT Risk: Low
Affects: FCP, LCP, SI (ホームを開く, 利用規約ページを開く)
Related Skill: wsh-home-optimization

## Background Knowledge

Before starting, read the related skill:
- Read `.claude/skills/wsh-home-optimization/SKILL.md`

## Problem

The SSR at `server/src/ssr.ts:131` serializes all prefetched data as inline `<script>window.__SSR_DATA__={...}</script>`. For the home page with 10 posts and all associations, this creates a massive inline script that:
- Increases HTML document size significantly
- Delays HTML parsing and FCP
- Increases DOMContentLoaded time

利用規約ページ (FCP=4.70/10) also suffers because all pages go through the same SSR pipeline.

## Changes

### File: `application/server/src/ssr.ts`

Read this file first to understand the full SSR pipeline.

1. **Minimize JSON serialization** — Strip null/undefined fields and unnecessary data:
   ```typescript
   // Before JSON.stringify, clean up the data
   function stripNulls(obj: unknown): unknown {
     if (obj === null || obj === undefined) return undefined;
     if (Array.isArray(obj)) return obj.map(stripNulls);
     if (typeof obj === "object") {
       const result: Record<string, unknown> = {};
       for (const [key, value] of Object.entries(obj as Record<string, unknown>)) {
         const stripped = stripNulls(value);
         if (stripped !== undefined) {
           result[key] = stripped;
         }
       }
       return result;
     }
     return obj;
   }

   const ssrDataJson = Object.keys(clientSSRData).length > 0
     ? JSON.stringify(stripNulls(clientSSRData)).replace(/</g, "\\u003c")
     : "";
   ```

2. **Reduce SSR prefetch limit for home** — In `ssr-prefetch.ts`, reduce from 10 to 5 posts for the initial SSR:
   ```typescript
   // In ssr-prefetch.ts
   const SSR_LIMIT = 5; // Reduce from 10 to 5 for faster initial load

   if (pathname === "/") {
     const posts = await Post.findAll({ limit: SSR_LIMIT, offset: 0 });
     data[`/api/v1/posts?limit=${LIMIT}&offset=0`] = posts;
   }
   ```

   Note: The client will still fetch the full page via InfiniteScroll, so users won't miss content.

3. **Ensure terms page is fast** — Check if 利用規約ページ does any SSR prefetch. If not, the issue is the CSS/JS loading. Ensure the terms page SSR path is quick.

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

2. Run scoring:
   ```bash
   cd scoring-tool && pnpm start http://localhost:3000 --targetName "ホームを開く"
   cd scoring-tool && pnpm start http://localhost:3000 --targetName "利用規約ページを開く"
   ```

## VRT Verification

1. Run VRT:
   ```bash
   cd application/e2e && E2E_BASE_URL=http://wsh.localhost:1355 pnpm exec playwright test src/home.test.ts
   cd application/e2e && E2E_BASE_URL=http://wsh.localhost:1355 pnpm exec playwright test src/terms.test.ts
   ```

### If VRT Fails
1. If home page shows fewer posts: the VRT may scroll to check all posts. With SSR_LIMIT=5, the first 5 are SSR-rendered and the rest load via client-side fetch. Ensure InfiniteScroll still works.
2. If content is missing: some field was incorrectly stripped by stripNulls.

## Commit & PR

```bash
git add -A
git commit -m "$(cat <<'EOF'
perf(ssr): reduce SSR data size for faster initial page load

WSH-116: Reduce SSR Data Size for Home Page
- Strip null/undefined fields from SSR JSON
- Reduce SSR prefetch count for home page
Score delta: {score change}
VRT: PASS

Co-Authored-By: Claude Opus 4.6 (1M context) <noreply@anthropic.com>
EOF
)"
git push -u origin HEAD
gh pr create --repo mazrean/wsh2026 --title "perf(ssr): reduce SSR data size for faster page load" --body "$(cat <<'EOF'
## WSH-116: Reduce SSR Data Size for Home Page

**Category**: SSR
**Estimated Impact**: +10-20 pts
**Affects**: FCP, LCP, SI

## Changes
- Strip null/undefined fields from SSR JSON serialization
- Reduce home page SSR prefetch from 10 to 5 posts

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
