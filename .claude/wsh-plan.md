# WSH Improvement Plan

Generated: 2026-03-20 (Updated with real measurements)

## Scoring Baseline (via scoring-tool @ https://wsh2026.mazrean.com)

### 通常テスト

| テスト項目 | CLS (25点) | FCP (10点) | LCP (25点) | SI (10点) | TBT (30点) | 合計 (100点) |
|---|---|---|---|---|---|---|
| ホームを開く | 21.00 | 7.00 | 0.00 | 0.00 | 0.00 | 28.00 |
| 投稿詳細ページを開く | 25.00 | 6.90 | 0.00 | 5.70 | 0.60 | 38.20 |
| 写真つき投稿詳細ページを開く | 24.75 | 6.60 | 0.00 | 0.00 | 0.00 | 31.35 |
| 動画つき投稿詳細ページを開く | 23.50 | 5.80 | 0.00 | 0.40 | 3.90 | 33.60 |
| 音声つき投稿詳細ページを開く | 25.00 | 6.60 | 2.00 | 4.20 | 0.30 | 38.10 |
| 検索ページを開く | 25.00 | 6.20 | 0.00 | 5.00 | 0.90 | 37.10 |
| DM一覧ページを開く | 25.00 | 4.30 | 8.25 | 7.50 | 30.00 | 75.05 |
| (残りのページ) | TBD | TBD | TBD | TBD | TBD | TBD |

部分合計 (7ページ): **291.40** / 700

### Network Analysis (Playwright実測)

Homepage 1回の表示: **124.8MB** ダウンロード
- 画像 (GIF+JPG): **101MB** (GIF 5本=74MB, JPG 8枚=27MB)
- fetch (MP3+API): **16MB** (MP3 4本=16MB, API 148KB compressed)
- フォント (WOFF2): **7.3MB** (3.7MB × 2)
- JS/CSS: **0.14MB** (gzip圧縮済み — code splitting OK)

API `/api/v1/posts` (limit なし): **3000件**, 2.5MB decoded → 148KB compressed
API `/api/v1/posts?limit=30`: 30件, 25KB decoded → 6.7KB compressed
→ クライアントはlimit/offsetを渡さず、毎回全3000件を取得してslice

## Root Cause Analysis

### LCP 全ページ 0点の原因
- `AspectRatioBox.tsx:22` — `setTimeout(() => calcStyle(), 500)` で子要素のレンダリングを500ms遅延。`clientHeight !== 0` まで非表示
- 巨大メディア — GIF 10-26MB、JPG 1-7MB が表示完了まで大幅に遅延
- `/api/v1/posts` が3000件返却 → 2.5MB JSONパースがメインスレッドブロック

### TBT ほぼ全ページ 0点の原因
- `InfiniteScroll.tsx:17` — `Array.from(Array(2**18))` を scroll/wheel/touchmove/resize **毎イベント** で生成 (262,144回の同一計算)
- `InfiniteScroll.tsx:36-39` — passive: false で全スクロールイベントをブロック
- `useInfiniteFetch.ts:39` — 毎回全3000件をfetch → 2.5MB JSONパース

### SI 0点の原因
- `AppContainer.tsx:47-55` — `/api/v1/me` 完了まで全画面を「読込中」で空白表示
- 上記LCP/TBT要因の複合

### DM一覧が75点と高い理由
- DM一覧はInfiniteScrollを使わない → 2^18配列問題なし
- メディア表示なし → AspectRatioBox遅延なし
- TBT 30点満点 → JSブロッキングが少ない

## Improvements (Priority Order)

| # | Command | Category | Est. Impact | Risk | Effort | Affects |
|---|---------|----------|-------------|------|--------|---------|
| 1 | /wsh-014-fix-infinite-scroll | Runtime | +100-200 pts | Low | Small | TBT, SI |
| 2 | /wsh-015-fix-api-pagination | Network | +50-100 pts | Low | Small | LCP, SI, TBT |
| 3 | /wsh-016-fix-aspect-ratio-box | Runtime | +50-100 pts | Medium | Small | LCP, SI, CLS |
| 4 | /wsh-017-fix-node-env | Bundle | +20-50 pts | Low | Small | TBT |
| 5 | /wsh-018-fix-dm-polling | Runtime | +10-30 pts | Low | Small | TBT, INP |
| 6 | /wsh-019-gif-to-video | Image | +50-100 pts | Medium | Medium | LCP, SI |
| 7 | /wsh-020-image-optimization | Image | +30-60 pts | Medium | Medium | LCP, SI |
| 8 | /wsh-021-font-subsetting | Font | +20-40 pts | Medium | Medium | FCP, LCP |
| 9 | /wsh-022-lazy-sound-loading | Network | +20-40 pts | Low | Small | LCP, SI |
| 10 | /wsh-023-remove-unused-deps | Bundle | +10-20 pts | Low | Small | TBT |
| 11 | /wsh-024-fix-redos-regex | Runtime | +10-30 pts | Low | Small | TBT, INP |
| 12 | /wsh-025-optimize-syntax-highlighter | Bundle | +10-20 pts | Low | Medium | TBT |
| 13 | /wsh-026-fix-has-content-below | Runtime | +5-15 pts | Low | Small | TBT, INP |
| 14 | /wsh-027-non-blocking-auth | Runtime | +10-30 pts | Medium | Small | FCP, SI |
| 15 | /wsh-028-optimize-sound-wave | Runtime | +5-10 pts | Low | Small | TBT |

## Execution Notes

- Run commands in order (highest impact first)
- Flow per command: Changes → Build → Score → VRT → Commit → PR
- Use `cd scoring-tool && pnpm start --applicationUrl http://wsh.localhost:1355` for scoring
- Use `cd application/e2e && E2E_BASE_URL=http://wsh.localhost:1355 pnpm exec playwright test` for VRT
- Each successful command produces a PR with scoring results
