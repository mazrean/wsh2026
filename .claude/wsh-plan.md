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

## **総合: 534.85 / 1150 (暫定 3位)**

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

### 推定効果

| Phase | 対象 | 推定追加点 | 累積推定スコア |
|---|---|---|---|
| Phase 1 | フロー修正 3件 | +75〜150 pts | 610〜685 |
| Phase 2 | TBT改善 3件 | +30〜60 pts | 640〜745 |
| Phase 3 | LCP改善 2件 | +25〜60 pts | 665〜805 |
| Phase 4 | API改善 1件 | +10〜20 pts | 675〜825 |

## Execution Notes

- Run commands in order (Phase 1 → 2 → 3 → 4)
- Flow per command: Changes → Build → Score → VRT → Commit → PR
- Use `cd scoring-tool && pnpm start --applicationUrl http://wsh.localhost:1355` for scoring
- Use `cd application/e2e && E2E_BASE_URL=http://wsh.localhost:1355 pnpm exec playwright test` for VRT
- Each successful command produces a PR with scoring results
