# WSH-033: Optimize Sequelize DefaultScope for Post Queries

Category: Server
Estimated Impact: +10-20 pts
VRT Risk: Low
Affects: LCP, SI, TBT (ホーム, 検索, ユーザープロフィール)

## Problem

`Post` モデルの `defaultScope` が全クエリで user + profileImage + images + movie + sound を eager loading する:

```typescript
// server/src/models/Post.ts:45-66
defaultScope: {
  attributes: { exclude: ["userId", "movieId", "soundId"] },
  include: [
    {
      association: "user",
      attributes: { exclude: ["profileImageId"] },
      include: [{ association: "profileImage" }],
    },
    { association: "images", through: { attributes: [] } },
    { association: "movie" },
    { association: "sound" },
  ],
  order: [["id", "DESC"], ["images", "createdAt", "ASC"]],
},
```

### 影響:
1. **API レスポンスサイズ**: 各ポストに user (+ profileImage) + images + movie + sound のデータが含まれる
2. **クエリ複雑度**: 毎回 5 テーブル JOIN → SQLite で重い
3. **検索 API**: `search.ts` で `postsByText` と `postsByUser` の 2 回 findAll。どちらも full scope で実行

### 検索 API の二重クエリ問題:
```typescript
// server/src/routes/api/search.ts:41-74
const postsByText = await Post.findAll({ /* text search with full scope */ });
const postsByUser = await Post.findAll({ /* user search with full scope */ });
// → merge → sort → slice
```

## Changes

### File: `application/server/src/routes/api/search.ts`

**二重クエリを単一クエリに統合:**

```typescript
searchRouter.get("/search", async (req, res) => {
  const query = req.query["q"];
  if (typeof query !== "string" || query.trim() === "") {
    return res.status(200).type("application/json").send([]);
  }

  const { keywords, sinceDate, untilDate } = parseSearchQuery(query);
  if (!keywords && !sinceDate && !untilDate) {
    return res.status(200).type("application/json").send([]);
  }

  const limit = req.query["limit"] != null ? Number(req.query["limit"]) : undefined;
  const offset = req.query["offset"] != null ? Number(req.query["offset"]) : undefined;

  // 日付条件
  const dateConditions: Record<symbol, Date>[] = [];
  if (sinceDate) dateConditions.push({ [Op.gte]: sinceDate });
  if (untilDate) dateConditions.push({ [Op.lte]: untilDate });
  const dateWhere = dateConditions.length > 0
    ? { createdAt: Object.assign({}, ...dateConditions) }
    : {};

  // テキスト + ユーザー名検索を単一クエリの OR で統合
  const searchTerm = keywords ? `%${keywords}%` : null;

  const whereClause = searchTerm
    ? {
        [Op.or]: [
          { text: { [Op.like]: searchTerm }, ...dateWhere },
          { "$user.username$": { [Op.like]: searchTerm }, ...dateWhere },
          { "$user.name$": { [Op.like]: searchTerm }, ...dateWhere },
        ],
      }
    : dateWhere;

  const posts = await Post.findAll({
    where: whereClause,
    limit,
    offset,
    subQuery: false,
  });

  return res.status(200).type("application/json").send(posts);
});
```

**注意**: `$user.username$` 構文は Sequelize の nested column reference。defaultScope が user を include しているため動作する。`subQuery: false` は limit/offset を外部クエリに適用する。

### File: `application/server/src/routes/api/post.ts` (Optional)

`GET /api/v1/posts` にインデックスヒントを追加:

```typescript
postRouter.get("/posts", async (req, res) => {
  const posts = await Post.findAll({
    limit: req.query["limit"] != null ? Number(req.query["limit"]) : undefined,
    offset: req.query["offset"] != null ? Number(req.query["offset"]) : undefined,
    order: [["createdAt", "DESC"]],
  });
  return res.status(200).type("application/json").send(posts);
});
```

## Build Verification

```bash
cd application && pnpm run build
```

## Quick Verification

1. API response check:
   ```bash
   curl -s http://wsh.localhost:1355/api/v1/posts?limit=5 | node -e "
     const data = JSON.parse(require('fs').readFileSync(0, 'utf8'));
     console.log('posts:', data.length);
     console.log('first post has user:', !!data[0]?.user);
     console.log('first post has images:', Array.isArray(data[0]?.images));
   "
   ```

2. Search API check:
   ```bash
   curl -s "http://wsh.localhost:1355/api/v1/search?q=test&limit=5" | node -e "
     const data = JSON.parse(require('fs').readFileSync(0, 'utf8'));
     console.log('search results:', data.length);
   "
   ```

3. Playwright screenshot:
   ```bash
   npx playwright screenshot --browser=chromium http://wsh.localhost:1355/ /tmp/wsh-033-home.png
   npx playwright screenshot --browser=chromium "http://wsh.localhost:1355/search?q=test" /tmp/wsh-033-search.png
   ```

## Commit & PR

```bash
git add application/server/src/routes/api/search.ts application/server/src/routes/api/post.ts
git commit -m "perf(api): merge search double query into single OR query

WSH-033: Combine postsByText and postsByUser findAll calls into
a single query using Sequelize nested column reference (\$user.username\$).
Eliminates duplicate full-scope queries and client-side merge/sort."
```

```bash
git push -u origin HEAD
gh pr create --title "perf: optimize search API double query" --body "$(cat <<'EOF'
## WSH-033: Optimize Sequelize Search Query

**Category**: Server
**Affects**: LCP, SI, TBT (検索ページ)

## Changes
- Merged two separate `Post.findAll` calls into a single query with `Op.or`
- Uses `$user.username$` nested column reference instead of separate user search
- Eliminates client-side merge/sort/slice of duplicate results

---
🤖 Generated with [Claude Code](https://claude.com/claude-code)
EOF
)"
```

## Rollback
```bash
git checkout -- application/server/src/routes/api/search.ts application/server/src/routes/api/post.ts
```
