# WSH-015: Fix API Pagination (Server-Side Limit/Offset)

Category: Network
Estimated Impact: +50-100 pts
VRT Risk: Low
Affects: LCP, SI, TBT

## Problem

`client/src/hooks/use_infinite_fetch.ts` の39行目:
- `fetcher(apiPath)` がサーバーに limit/offset パラメータを渡さない
- サーバーは3000件全てを返却 (2.5MB JSON → 148KB compressed)
- クライアントで `allData.slice(offset, offset + LIMIT)` で30件に切り詰め
- **fetchMoreのたびに全3000件を再取得**

サーバー側は `req.query["limit"]` / `req.query["offset"]` を既にサポート済み (`server/src/routes/api/post.ts:10-11`)。

## Changes

### File: `client/src/hooks/use_infinite_fetch.ts`

`fetcher(apiPath)` の呼び出しを、limit/offsetパラメータ付きに変更:

```typescript
// Line 39: 変更前
void fetcher(apiPath).then(

// 変更後: apiPathにlimit/offsetを付与
const separator = apiPath.includes('?') ? '&' : '?';
const url = `${apiPath}${separator}limit=${LIMIT}&offset=${offset}`;
void fetcher(url).then(
```

`allData.slice(offset, offset + LIMIT)` を `allData` に変更（サーバーが既にslice済み）:
```typescript
// Line 43: 変更前
data: [...cur.data, ...allData.slice(offset, offset + LIMIT)],

// 変更後
data: [...cur.data, ...allData],
```

## Build Verification

```bash
cd application && pnpm run build
```

## Quick Verification

1. curl check:
```bash
curl -s -o /dev/null -w "%{http_code}" http://wsh.localhost:1355/
```
2. Playwright screenshot:
```bash
npx playwright screenshot --browser=chromium --wait-for-timeout=10000 http://wsh.localhost:1355/ /tmp/wsh-015-check.png
```
3. API response check:
```bash
curl -s http://wsh.localhost:1355/api/v1/posts?limit=30 | python3 -c "import sys,json; d=json.load(sys.stdin); print(f'Posts: {len(d)}')"
```

## Commit & PR

```bash
git add application/client/src/hooks/use_infinite_fetch.ts
git commit -m "perf: pass limit/offset to API instead of fetching all 3000 posts

WSH-015: useInfiniteFetch now sends limit/offset query parameters.
Reduces /api/v1/posts response from 2.5MB (3000 posts) to ~25KB (30 posts)."
```

## Rollback

```bash
git checkout -- application/client/src/hooks/use_infinite_fetch.ts
```
