# WSH-024: Fix ReDoS Regex Patterns in Search

Category: Runtime
Estimated Impact: +50 pts (user flow test) + 10-30 pts (TBT/INP)
VRT Risk: Low
Affects: TBT, INP, Search user flow scoring

## Problem

`search/services.ts` の `parseSearchQuery()` が catastrophic backtracking を起こす正規表現を使用している。
この関数は `search/validation.ts` の `validate()` から呼ばれ、redux-form の設定で**キー入力のたびに**実行される。

scoring test は `アニメ since:2026-01-06${"0".repeat(20)}x` を入力する。
末尾の `x` がマッチ失敗を引き起こし、20桁の数字に対してネスト量指定子が指数的バックトラッキングを起こす → ブラウザがフリーズ。

### search/services.ts (13-14行目):
```typescript
const sincePattern = /since:((\d|\d\d|\d\d\d\d-\d\d-\d\d)+)+$/;
const untilPattern = /until:((\d|\d\d|\d\d\d\d-\d\d-\d\d)+)+$/;
```
`((\d|\d\d|\d\d\d\d-\d\d-\d\d)+)+` → ネスト `+` 量指定子 = ReDoS

### search/services.ts (41行目):
```typescript
const slowDateLike = /^(\d+)+-(\d+)+-(\d+)+$/;
```
`(\d+)+` → ネスト量指定子 = ReDoS

### 呼び出しチェーン:
```
SearchPage (redux-form validate, 毎キーストローク)
→ search/validation.ts validate()
→ parseSearchQuery() ← ReDoS here
→ isValidDate() ← ReDoS here
```

**注意**: `auth/validation.ts` の ReDoS は既に修正済み (現在のコードは安全な regex を使用)。

## Changes

### File: `application/client/src/search/services.ts`

**Line 13**: ネスト量指定子を除去。日付形式を厳密にマッチ:
```typescript
// Before:
const sincePattern = /since:((\d|\d\d|\d\d\d\d-\d\d-\d\d)+)+$/;
// After:
const sincePattern = /since:(\d{4}-\d{2}-\d{2})$/;
```

**Line 14**: 同様:
```typescript
// Before:
const untilPattern = /until:((\d|\d\d|\d\d\d\d-\d\d-\d\d)+)+$/;
// After:
const untilPattern = /until:(\d{4}-\d{2}-\d{2})$/;
```

**Line 41**: ネスト量指定子を除去:
```typescript
// Before:
const slowDateLike = /^(\d+)+-(\d+)+-(\d+)+$/;
// After:
const slowDateLike = /^\d{4}-\d{2}-\d{2}$/;
```

**Line 15-17**: sincePart/untilPart のキャプチャ regex もシンプルに:
```typescript
// Before:
const sincePart = query.match(/since:[^\s]*/)?.[0] || "";
const untilPart = query.match(/until:[^\s]*/)?.[0] || "";
// After (同じ - これらは安全):
const sincePart = query.match(/since:[^\s]*/)?.[0] || "";
const untilPart = query.match(/until:[^\s]*/)?.[0] || "";
```

**Line 19-20**: sinceMatch/untilMatch の実行を修正後のパターンに合わせて更新:
sincePattern は `since:(\d{4}-\d{2}-\d{2})$` なので、キャプチャグループが `(1)` のみになる。
元コードの `sinceMatch ? sinceMatch[1]! : null` (line 34) はそのまま動作する。

## Build Verification

```bash
cd application && pnpm run build
```

## Lighthouse Score Check

1. Build & start:
   ```bash
   cd application && pnpm run build && portless wsh pnpm run start &
   timeout 30 bash -c 'until curl -s http://wsh.localhost:1355 > /dev/null 2>&1; do sleep 1; done'
   ```
2. Run scoring tool for search flow:
   ```bash
   cd scoring-tool && pnpm start --applicationUrl http://wsh.localhost:1355 --targetName "検索"
   ```
3. 「検索クエリの入力に失敗しました」エラーが解消されていることを確認

## Quick Verification

1. curl check:
   ```bash
   curl -s -o /dev/null -w "%{http_code}" http://wsh.localhost:1355/search
   ```
2. Playwright screenshot:
   ```bash
   npx playwright screenshot --browser=chromium "http://wsh.localhost:1355/search?q=test" /tmp/wsh-024-check.png
   ```

## Commit & PR

```bash
git add application/client/src/search/services.ts
git commit -m "fix(search): replace ReDoS regex patterns with safe alternatives

WSH-024: sincePattern/untilPattern had nested quantifiers (X+)+
that caused catastrophic backtracking on malformed date input.
isValidDate had similar (\d+)+ pattern."
```

```bash
git push -u origin HEAD
gh pr create --title "fix: ReDoS regex in search query parsing" --body "$(cat <<'EOF'
## WSH-024: Fix ReDoS Regex Patterns

**Category**: Runtime
**Affects**: TBT, INP, Search user flow

## Changes
- `sincePattern`/`untilPattern`: `((\d|\d\d|\d\d\d\d-\d\d-\d\d)+)+$` → `(\d{4}-\d{2}-\d{2})$`
- `slowDateLike`: `(\d+)+-(\d+)+-(\d+)+$` → `\d{4}-\d{2}-\d{2}$`
- All nested quantifiers removed to prevent catastrophic backtracking

## Test
Search user flow scoring test should pass without "検索クエリの入力に失敗しました" error.

---
🤖 Generated with [Claude Code](https://claude.com/claude-code)
EOF
)"
```

## Rollback
```bash
git checkout -- application/client/src/search/services.ts
```
