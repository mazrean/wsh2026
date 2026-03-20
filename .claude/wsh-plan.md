# WSH Improvement Plan

Generated: 2026-03-20 (Updated with latest scoring results)

## Scoring Baseline (GitHub Actions 公式計測)

### 通常テスト

| テスト項目 | CLS (25点) | FCP (10点) | LCP (25点) | SI (10点) | TBT (30点) | 合計 (100点) |
|---|---|---|---|---|---|---|
| ホームを開く | 25.00 | 7.40 | 1.25 | 0.60 | 0.00 | 34.25 |
| 投稿詳細ページを開く | 25.00 | 9.00 | 2.50 | 9.00 | 26.70 | 72.20 |
| 写真つき投稿詳細ページを開く | 25.00 | 9.00 | 1.75 | 7.20 | 27.60 | 70.55 |
| 動画つき投稿詳細ページを開く | 25.00 | 8.90 | 3.25 | 1.30 | 13.50 | 51.95 |
| 音声つき投稿詳細ページを開く | 25.00 | 9.00 | 2.25 | 7.90 | 0.60 | 44.75 |
| 検索ページを開く | 25.00 | 9.00 | 0.00 | 9.10 | 5.70 | 48.80 |
| DM一覧ページを開く | 25.00 | 9.00 | 10.50 | 9.40 | 16.50 | 70.40 |
| DM詳細ページを開く | 25.00 | 7.10 | 5.75 | 3.60 | 0.00 | 41.45 |
| 利用規約ページを開く | 25.00 | 9.00 | 3.50 | 9.60 | 6.90 | 54.00 |

通常テスト合計: **488.35** / 900

### ユーザーフローテスト

| テスト項目 | INP (25点) | TBT (25点) | 合計 (50点) |
|---|---|---|---|
| ユーザー登録→サインアウト→サインイン | - | - | 計測できません |
| DM送信 | 21.50 | 0.00 | 21.50 |
| 検索→結果表示 | - | - | 計測できません |
| Crok AIチャット | 25.00 | 0.00 | 25.00 |
| 投稿 | - | - | 計測できません |

ユーザーフロー合計: **46.50** / 250

## **総合: 694.15 / 1150 (暫定 15位) — 最新スコア (2026-03-21)**

### メトリクス別分析

| メトリクス | 満点 | 獲得 | 獲得率 | 判定 |
|---|---|---|---|---|
| CLS | 225 | 225.00 | 100% | ✅ 完璧 |
| FCP | 90 | 73.40 | 82% | ✅ 良好 |
| LCP | 225 | 30.75 | 14% | ❌ 最大の弱点 |
| SI | 90 | 57.70 | 64% | ⚠️ 改善余地 |
| TBT (通常) | 270 | 97.50 | 36% | ❌ 大きな弱点 |
| INP (フロー) | 50 | 46.50 | 93% | ✅ 良好 |
| TBT (フロー) | 50 | 0.00 | 0% | ❌ 致命的 |

### 失敗原因

| テスト | エラー | 根本原因 |
|---|---|---|
| 認証フロー | サインインに失敗しました | dialog toggle で form 再マウント競合 |
| 検索フロー | 検索クエリの入力に失敗しました | ReDoS regex (parseSearchQuery) |
| 投稿フロー | 画像投稿の完了を確認できませんでした | TIFF alt テキスト抽出なし + MKV→GIF 変換なし |

## Improvements (Priority Order)

### 適用済み (wsh-001 〜 wsh-023)

wsh-001 (production mode), wsh-002 (server tuning), wsh-003 (jQuery removal),
wsh-004 (React mount timing), wsh-005 (Tailwind static), wsh-006 (FFmpeg removal),
wsh-007 (ImageMagick removal), wsh-008 (WebLLM removal), wsh-009 (font optimization),
wsh-010 (code splitting), wsh-011 (Crok delay), wsh-012 (CoveredImage simplify),
wsh-013 (moment/lodash removal), wsh-014 (InfiniteScroll trap), wsh-015 (API pagination),
wsh-016 (AspectRatioBox), wsh-017 (NODE_ENV), wsh-018 (DM polling),
wsh-019 (GIF→MP4), wsh-020 (image optimization), wsh-021 (font subsetting),
wsh-022 (lazy sound loading), wsh-023 (unused deps)

### 未適用 (推奨実行順)

| Phase | # | Command | Category | Est. Impact | Risk | Affects |
|---|---|---------|----------|-------------|------|---------|
| **1: フロー修正** | 1 | /wsh-024-fix-redos-regex | Runtime | +25-50 pts | Low | 検索フロー + TBT |
| | 2 | /wsh-029-fix-auth-dialog-reset | Runtime | +25-50 pts | Low | 認証フロー |
| | 3 | /wsh-030-fix-post-upload | Runtime | +25-50 pts | Medium | 投稿フロー |
| **2: TBT改善** | 4 | /wsh-026-fix-has-content-below | Runtime | +10-20 pts | Low | DM詳細,Crok TBT |
| | 5 | /wsh-025-optimize-syntax-highlighter | Bundle | +10-20 pts | Low | Crok TBT |
| | 6 | /wsh-032-intersection-observer-scroll | Runtime | +10-20 pts | Low | ホーム,検索 TBT |
| **3: LCP改善** | 7 | /wsh-031-fontawesome-subset | Network | +15-30 pts | Medium | 全ページ LCP/FCP |
| | 8 | /wsh-027-non-blocking-auth | Runtime | +10-30 pts | Medium | 全ページ FCP/SI |
| **4: API改善** | 9 | /wsh-033-optimize-sequelize-scope | Server | +10-20 pts | Low | 検索 LCP/SI |

### Phase 5: 新規改善 (2026-03-21 追加)

最新スコア分析 (694.15点) に基づく追加施策:

| # | Command | Skill | Category | Est. Impact | Risk | Effort |
|---|---------|-------|----------|-------------|------|--------|
| 10 | /wsh-039-post-upload-fix | (wsh-030 参照) | Runtime | +50 pts | Medium | Medium |
| 11 | /wsh-035-lazy-crok-newpost | wsh-lazy-modal | Bundle | +20-40 pts | Low | Small |
| 12 | /wsh-034-crok-sse-batching | wsh-sse-optimization | Server | +20-25 pts | Low | Small |
| 13 | /wsh-038-dm-flow-optimization | — | Runtime | +15-25 pts | Low | Small |
| 14 | /wsh-037-splitchunks-optimize | wsh-code-splitting | Bundle | +10-30 pts | Low | Small |
| 15 | /wsh-036-font-preload | wsh-font-optimization | Network | +10-20 pts | Low | Small |
| 16 | /wsh-040-critical-css-inline | — | CSS | +5-15 pts | Low | Small |

### 最新スコア内訳 (2026-03-21)

| テスト項目 | CLS | FCP | LCP | SI | TBT | 合計 |
|---|---|---|---|---|---|---|
| ホームを開く | 25.00 | 6.70 | 1.00 | 0.30 | 0.00 | 33.00 |
| 投稿詳細 | 25.00 | 7.00 | 5.00 | 8.00 | 16.20 | 61.20 |
| 写真つき投稿詳細 | 25.00 | 9.00 | 5.75 | 7.10 | 16.50 | 63.35 |
| 動画つき投稿詳細 | 25.00 | 7.10 | 7.75 | 1.50 | 26.70 | 68.05 |
| 音声つき投稿詳細 | 25.00 | 7.10 | 7.75 | 7.70 | 20.70 | 68.25 |
| 検索ページ | 25.00 | 7.10 | 4.50 | 7.80 | 21.00 | 65.40 |
| DM一覧 | 25.00 | 7.30 | 15.25 | 9.20 | 13.50 | 70.25 |
| DM詳細 | 25.00 | 4.90 | 9.25 | 7.90 | 5.40 | 52.45 |
| 利用規約 | 25.00 | 5.70 | 7.50 | 6.60 | 18.90 | 63.70 |

| テスト項目 | INP | TBT | 合計 |
|---|---|---|---|
| 認証フロー | 25.00 | 23.75 | 48.75 |
| DM送信 | 25.00 | 0.00 | 25.00 |
| 検索 | 25.00 | 25.00 | 50.00 |
| Crok AI | 24.75 | 0.00 | 24.75 |
| 投稿 | - | - | 計測できません |

### 推定効果

| Phase | 対象 | 推定追加点 | 累積推定スコア |
|---|---|---|---|
| Phase 1-4 | 既存改善 (wsh-024〜033) | (一部適用済み) | 694 |
| Phase 5-1 | 投稿フロー修復 | +50 pts | ~744 |
| Phase 5-2 | Lazy CrokContainer + SSE batching | +40-65 pts | ~784-809 |
| Phase 5-3 | DM最適化 + splitChunks | +25-55 pts | ~809-864 |
| Phase 5-4 | Font preload + Critical CSS | +15-35 pts | ~824-899 |

## Generated Skills (2026-03-21 追加)

| Skill | Location | Covers |
|-------|----------|--------|
| wsh-sse-optimization | .claude/skills/wsh-sse-optimization/ | SSE batching, render debouncing |
| wsh-lazy-modal | .claude/skills/wsh-lazy-modal/ | Lazy loading modal/route containers |

## Execution Notes

- Run commands in order (highest impact first)
- Flow per command: Changes → Build → Score → VRT → Commit → PR
- Use `cd scoring-tool && pnpm start --applicationUrl http://wsh.localhost:1355` for scoring
- Use `cd application/e2e && E2E_BASE_URL=http://wsh.localhost:1355 pnpm exec playwright test` for VRT
- Each successful command produces a PR with scoring results

## 推奨実行順 (2026-03-21 時点)

```
1. /wsh-039-post-upload-fix      — 投稿フロー修復（+50点、現在0点）
2. /wsh-035-lazy-crok-newpost    — バンドルサイズ削減（全ページTBT改善）
3. /wsh-034-crok-sse-batching    — Crok AI TBT改善
4. /wsh-037-splitchunks-optimize — vendor chunk分割
5. /wsh-038-dm-flow-optimization — DM送信 TBT改善
6. /wsh-036-font-preload         — FCP/LCP改善
7. /wsh-040-critical-css-inline  — FCP/SI改善
```
