# WSH-113: Optimize Post Queries for Home Timeline

Category: Server / SSR
Estimated Impact: +30-50 pts
VRT Risk: Medium
Affects: FCP, LCP, SI, TBT (ホームを開く)
Related Skill: wsh-home-optimization

## Background Knowledge

Before starting, read the related skill for implementation details and pitfalls:
- Read `.claude/skills/wsh-home-optimization/SKILL.md`

## Problem

ホームを開く scores 29.35/100 — the worst page. The Post model's `defaultScope` at `server/src/models/Post.ts:45-66` eagerly loads ALL associations (user, profileImage, images, movie, sound) for every query. The home SSR prefetch at `server/src/ssr-prefetch.ts:17` loads 10 posts with all associations, creating:
- Heavy JOIN queries on SQLite (slow server response → slow FCP)
- Massive SSR JSON inlined as `<script>` (slow HTML parsing → slow FCP/LCP)
- Heavy hydration of 10 timeline items with all media (TBT=0.00)

## Changes

### Strategy

Use `Post.unscoped()` with explicit minimal includes in list endpoints and SSR prefetch. Keep the full defaultScope for single post detail endpoints.

### File: `application/server/src/ssr-prefetch.ts`

Replace the home page prefetch (line 16-18) with optimized query:

```typescript
if (pathname === "/") {
  const posts = await Post.unscoped().findAll({
    limit: LIMIT,
    offset: 0,
    attributes: { exclude: ["userId", "movieId", "soundId"] },
    include: [
      {
        association: "user",
        attributes: { exclude: ["profileImageId"] },
        include: [{ association: "profileImage" }],
      },
      {
        association: "images",
        through: { attributes: [] },
      },
      { association: "movie", attributes: ["id"] },
      { association: "sound", attributes: ["id", "title", "artist"] },
    ],
    order: [
      ["id", "DESC"],
      ["images", "createdAt", "ASC"],
    ],
  });
  data[`/api/v1/posts?limit=${LIMIT}&offset=0`] = posts;
}
```

Key: Only include `id` for movie, and `id/title/artist` for sound — no heavy binary/peaks data. The client will load full data on-demand for individual post detail pages.

Apply the same pattern for the search prefetch (around line 82) and user profile prefetch (around line 42).

### File: `application/server/src/routes/api/post.ts`

Read this file first to understand the current implementation. In the list endpoints (GET /posts, GET /users/:username/posts, GET /search), use `Post.unscoped()` with the same lightweight includes as above.

For the single post endpoint (GET /posts/:postId), keep using the full defaultScope to ensure detail pages have all data.

### File: `application/server/src/models/Post.ts`

**DO NOT modify the defaultScope** — it's used by single post endpoints and post creation. Instead, create a static method or helper for the lightweight query:

```typescript
// Add after the initPost function, or as a helper in ssr-prefetch.ts
export const POST_LIST_INCLUDE = [
  {
    association: "user",
    attributes: { exclude: ["profileImageId"] },
    include: [{ association: "profileImage" }],
  },
  {
    association: "images",
    through: { attributes: [] },
  },
  { association: "movie", attributes: ["id"] },
  { association: "sound", attributes: ["id", "title", "artist"] },
];
```

### Client-side consideration

The timeline components render movie/sound areas based on `post.movie` and `post.sound` existence. With lightweight includes, these will still be present (just with fewer fields). The SoundPlayer needs `sound.id` to fetch peaks, and PausableMovie needs `movie.id` for the video URL. Verify that:
- `SoundPlayer` works with only `id, title, artist` fields
- `PausableMovie` works with only `id` field
- Image rendering is unchanged

If SoundPlayer or MovieArea requires additional fields from the API, you may need to adjust the lightweight include or ensure the component fetches missing data lazily.

## Build Verification

```bash
cd application && pnpm run build
```

Expected: Build succeeds. If typecheck fails, ensure the lightweight include objects match Sequelize types.

## Score Check (Scoring Tool)

1. Start server:
   ```bash
   lsof -ti:3000 | xargs kill -9 2>/dev/null || true
   cd application && pnpm run start &
   timeout 60 bash -c 'until curl -s http://localhost:3000 > /dev/null 2>&1; do sleep 1; done'
   ```

2. Run scoring on home and post pages:
   ```bash
   cd scoring-tool && pnpm start http://localhost:3000 --targetName "ホームを開く"
   cd scoring-tool && pnpm start http://localhost:3000 --targetName "投稿詳細ページを開く"
   ```

3. Home should improve significantly. Post detail should remain unchanged (still using full scope).

## VRT Verification

**This is HIGH priority VRT check** — changing query includes can affect what data is available for rendering.

1. Run full VRT:
   ```bash
   cd application/e2e && E2E_BASE_URL=http://wsh.localhost:1355 pnpm exec playwright test
   ```

### If VRT Passes
Proceed to Commit & PR.

### If VRT Fails
1. Most likely cause: a component depends on a field that was excluded from the lightweight include.
2. Check which page failed — if it's a post detail page, the detail endpoint is unchanged so investigate other causes.
3. If home timeline items look different, add the missing fields back to the lightweight include.
4. After fixing, re-run scoring then VRT.
5. If unable to fix: `git checkout -- .`

## Commit & PR

```bash
git add -A
git commit -m "$(cat <<'EOF'
perf(ssr): optimize Post queries for home timeline with lightweight includes

WSH-113: Optimize Post Queries for Home Timeline
- Use Post.unscoped() with minimal includes for list views (home, search, user profile)
- Only load movie/sound IDs instead of full association data
- Keep full defaultScope for single post detail endpoints
Score delta: {score change}
VRT: PASS

Co-Authored-By: Claude Opus 4.6 (1M context) <noreply@anthropic.com>
EOF
)"
git push -u origin HEAD
gh pr create --repo mazrean/wsh2026 --title "perf(ssr): optimize Post queries for home timeline" --body "$(cat <<'EOF'
## WSH-113: Optimize Post Queries for Home Timeline

**Category**: Server / SSR
**Estimated Impact**: +30-50 pts
**Affects**: FCP, LCP, SI, TBT (ホームを開く)

## Changes
- Use `Post.unscoped()` with lightweight includes for list endpoints and SSR prefetch
- Only include movie/sound ID fields (not full data) in list views
- Single post detail endpoints unchanged (full defaultScope preserved)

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
