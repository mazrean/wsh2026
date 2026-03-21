# WSH Improvement Plan

Generated: 2026-03-21 (Phase 6: スコア808.85時点の追加分析)
Current Score: **808.85 / 1150.00 (暫定 10位)**
Estimated Total Potential: +200-280 pts → 目標 1000-1090 pts

## Current Scoring Baseline (2026-03-21 最新)

### 通常テスト

| テスト項目 | CLS (25点) | FCP (10点) | LCP (25点) | SI (10点) | TBT (30点) | 合計 (100点) | Gap |
|---|---|---|---|---|---|---|---|
| ホームを開く | 23.50 | 3.90 | 0.75 | 1.20 | 0.00 | **29.35** | **70.65** |
| 投稿詳細ページを開く | 25.00 | 8.00 | 12.00 | 9.30 | 25.80 | 80.10 | 19.90 |
| 写真つき投稿詳細ページを開く | 25.00 | 8.20 | 7.75 | 8.90 | 29.70 | 79.55 | 20.45 |
| 動画つき投稿詳細ページを開く | 25.00 | 8.00 | 11.25 | 8.70 | 29.70 | 82.65 | 17.35 |
| 音声つき投稿詳細ページを開く | 25.00 | 8.90 | 13.50 | 9.50 | 29.70 | 86.60 | 13.40 |
| 検索ページを開く | 25.00 | 8.80 | 14.25 | 9.20 | 27.90 | 85.15 | 14.85 |
| DM一覧ページを開く | 25.00 | 9.50 | 16.00 | 9.70 | 13.80 | 74.00 | 26.00 |
| DM詳細ページを開く | 25.00 | 8.70 | 10.25 | 8.40 | 10.80 | 63.15 | 36.85 |
| 利用規約ページを開く | 25.00 | 4.70 | 13.00 | 7.40 | 29.70 | 79.80 | 20.20 |

通常テスト合計: **660.35** / 900

### ユーザーフローテスト

| テスト項目 | INP (25点) | TBT (25点) | 合計 (50点) | Gap |
|---|---|---|---|---|
| ユーザー登録→サインアウト→サインイン | 25.00 | 23.50 | 48.50 | 1.50 |
| DM送信 | 25.00 | 0.00 | 25.00 | **25.00** |
| 検索→結果表示 | 25.00 | 25.00 | 50.00 | 0.00 |
| Crok AIチャット | 25.00 | 0.00 | 25.00 | **25.00** |
| 投稿 | - | - | 0.00 | **50.00** |

ユーザーフロー合計: **148.50** / 250

## Root Cause Analysis (Phase 6)

### 1. ホームページ (29.35/100) — 最大のボトルネック (Gap: 70.65)

- **TBT=0.00 (30pt lost)**: Post defaultScope が全association (user/images/movie/sound) をeager load → SSR prefetch 10件 → 巨大JSON `<script>` インライン → hydration 10個の TimelineItem 同時初期化
- **LCP=0.75 (24.25pt lost)**: SSR DB クエリ重い（複数JOIN on SQLite）→ サーバーレスポンス遅延
- **FCP=3.90 (6.10pt lost)**: 巨大インラインJSON の HTML パースコスト
- **SI=1.20 (8.80pt lost)**: 上記全ての複合効果

### 2. 投稿フロー (計測不可, Gap: 50.00)

音声投稿の完了を検知できない。`server/src/routes/api/sound.ts` で `extractMetadataFromSound()` と `computeSoundPeaks()` が直列実行、大きい音声ファイルでタイムアウト。

### 3. DM詳細 (63.15/100, Gap: 36.85) & DM送信フロー (TBT=0.00, Gap: 25.00)

`DirectMessage.afterSave` フック (`server/src/models/DirectMessage.ts:75-107`) が重い:
1. `findByPk()` で保存済みメッセージ再取得（不要）
2. `DirectMessageConversation.findByPk()` で会話取得（defaultScope全メッセージ含む）
3. `DirectMessage.count()` with JOIN で全未読数算出（重いクエリ）

### 4. Crok AIチャット (TBT=0.00, Gap: 25.00)

`crok.ts:37-44` で全SSEチャンクを同期一括送信。`useSSE` が各イベントで `setContent()` → burst React re-renders。ChatMessage に React.memo なし。`<Markdown>` が毎回フルパース。

### 5. DM一覧 (74.00/100, Gap: 26.00)

afterSave フック影響 + Intl.RelativeTimeFormat を map 内で毎回初期化。

## Phase 6: New Improvements (Priority Order)

| # | Command | Skill | Category | Est. Impact | Risk | Effort | Target |
|---|---------|-------|----------|-------------|------|--------|--------|
| 1 | `/wsh-115-fix-post-sound-scoring` | wsh-home-optimization | Server | **+40-50 pts** | Low | Small | 投稿フロー |
| 2 | `/wsh-113-home-post-scope` | wsh-home-optimization | Server/SSR | **+30-50 pts** | Medium | Medium | ホーム |
| 3 | `/wsh-112-dm-aftersave-optimize` | wsh-dm-optimization | Server | **+20-35 pts** | Low | Small | DM送信,DM一覧,DM詳細 |
| 4 | `/wsh-111-crok-sse-debounce` | wsh-crok-render-optimization | Runtime | **+15-25 pts** | Low | Small | Crok AI |
| 5 | `/wsh-114-home-lazy-media` | wsh-home-optimization | Runtime | **+15-25 pts** | Medium | Medium | ホーム |
| 6 | `/wsh-116-home-ssr-slim` | wsh-home-optimization | SSR | **+10-20 pts** | Low | Small | ホーム,利用規約 |
| 7 | `/wsh-117-lcp-fetchpriority` | wsh-image-optimization | Runtime | **+10-20 pts** | Low | Small | 写真投稿,投稿詳細 |
| 8 | `/wsh-118-crok-server-delay` | wsh-crok-render-optimization | Server | **+5-10 pts** | Low | Small | Crok AI |

**理論上の合計改善量: +145-235 pts → 954-1044 pts**

## Generated Skills

| Skill | Location | Covers |
|-------|----------|--------|
| wsh-home-optimization | `.claude/skills/wsh-home-optimization/` | Post defaultScope、SSRデータ削減、メディアlazy hydration |
| wsh-dm-optimization | `.claude/skills/wsh-dm-optimization/` | afterSaveフック、メッセージ描画、unreadカウントクエリ |
| wsh-crok-render-optimization | `.claude/skills/wsh-crok-render-optimization/` | SSEデバウンス、ChatMessageメモ化、Markdown再レンダ防止 |
| wsh-sse-optimization | `.claude/skills/wsh-sse-optimization/` | SSE batching, render debouncing |
| wsh-lazy-modal | `.claude/skills/wsh-lazy-modal/` | Lazy loading modal/route containers |

## 推奨実行順

```
1. /wsh-115-fix-post-sound-scoring    — 投稿フロー修復 (+40-50点、現在0点)
2. /wsh-113-home-post-scope           — ホームPost軽量クエリ (+30-50点)
3. /wsh-112-dm-aftersave-optimize     — DM afterSaveフック最適化 (+20-35点)
4. /wsh-111-crok-sse-debounce         — Crok SSEデバウンス (+15-25点)
5. /wsh-114-home-lazy-media           — ホームメディアlazy化 (+15-25点)
6. /wsh-116-home-ssr-slim             — SSRデータ削減 (+10-20点)
7. /wsh-117-lcp-fetchpriority         — LCP画像優先度 (+10-20点)
8. /wsh-118-crok-server-delay         — Crokサーバー側分散 (+5-10点)
```

## Execution Notes

- **実行順序**: 上の番号順（インパクト順）
- **各コマンドのフロー**: 変更 → ビルド → スコアリング → VRT → コミット → PR
- **スコアリング**: `cd scoring-tool && pnpm start http://localhost:3000`
- **VRT**: `cd application/e2e && E2E_BASE_URL=http://wsh.localhost:1355 pnpm exec playwright test`
- **VRT失敗時**: コマンド内のガイダンスに従って修正 or `git checkout -- .`
- 各コマンドは独立（前のコマンドが失敗しても次を実行可能）
- WSH-113 + WSH-114 は相互補完（クエリ軽量化 + hydration軽量化）
- WSH-111 + WSH-118 も相互補完（クライアント側デバウンス + サーバー側分散）
