# WSH 2026 Scoring Reference

## In-Repo Scoring Tool

This repository includes the official scoring tool at `scoring-tool/`. Use it for accurate measurement instead of standalone Lighthouse.

### Running the Scoring Tool

```bash
cd scoring-tool && pnpm install

# Full scoring (all 14 targets)
pnpm start http://localhost:3000

# Single target (partial match on name)
pnpm start http://localhost:3000 --targetName "ホームを開く"
pnpm start http://localhost:3000 --targetName "投稿詳細"
pnpm start http://localhost:3000 --targetName "ユーザーフロー"
```

The tool:
1. Calls `POST /api/v1/initialize` to reset DB before measurement
2. Runs Lighthouse via Puppeteer + Playwright for each target
3. Waits 10s between targets to let server load settle
4. Outputs a formatted score table to CLI

### Environment

- Uses `playwright-core@1.56.0` and `puppeteer-core@24.23.0`
- Lighthouse `12.8.2`
- Device: 1920x1080, deviceScaleFactor: 1, desktop (not mobile)

## WSH 2026 Scoring (1150 pts total)

### Page Display — 900 pts (9 pages × 100 pts)

Each page scored with Lighthouse Performance metrics:

| Metric | Weight | Max per page | Good Threshold | Poor Threshold |
|--------|--------|-------------|----------------|----------------|
| CLS (Cumulative Layout Shift) | x25 | 25 pts | ≤0.1 | >0.25 |
| FCP (First Contentful Paint) | x10 | 10 pts | ≤1.8s | >3.0s |
| LCP (Largest Contentful Paint) | x25 | 25 pts | ≤2.5s | >4.0s |
| SI (Speed Index) | x10 | 10 pts | ≤3.4s | >5.8s |
| TBT (Total Blocking Time) | x30 | 30 pts | ≤200ms | >600ms |

**TBT (30%) + LCP (25%) + CLS (25%) = 80%** of each page's score. Focus here.

#### Scored Pages (9)

| Target Name | Path |
|-------------|------|
| ホームを開く | `/` |
| 投稿詳細ページを開く | Post detail page |
| 写真つき投稿詳細ページを開く | Photo post detail |
| 動画つき投稿詳細ページを開く | Video post detail |
| 音声つき投稿詳細ページを開く | Audio post detail |
| 検索ページを開く | Search page |
| DM一覧ページを開く | DM list |
| DM詳細ページを開く | DM detail |
| 利用規約ページを開く | Terms page |

### Page Interaction — 250 pts (5 flows × 50 pts)

| Metric | Weight | Max per flow |
|--------|--------|-------------|
| INP (Interaction to Next Paint) | x25 | 25 pts |
| TBT (Total Blocking Time) | x25 | 25 pts |

**Condition**: Only measured if page display total ≥ 300 pts.

#### User Flow Targets (5)

| Target Name | What it measures |
|-------------|-----------------|
| ユーザーフロー: ユーザー登録 → サインアウト → サインイン | Auth flow (register → sign out → sign in) |
| ユーザーフロー: DM送信 | DM send/receive flow |
| ユーザーフロー: 検索 → 結果表示 | Search execution flow |
| ユーザーフロー: Crok AIチャット | Crok AI chat interaction |
| ユーザーフロー: 投稿 | Post creation (text, image, video, audio) |

### Score Calculation

From `scoring-tool/src/scoring/utils/calculate_hackathon_score.ts`:
- Metric values scaled by 100x (integer math to avoid float rounding)
- Per-metric earned = score (0-1) × 100 × weight coefficient
- Page/flow score = sum of metric earned / 100
- Total = sum of all page + flow scores

## Score Estimation Heuristic

Rough point gains from common optimizations (varies by app):

| Optimization | Estimated Gain | Affects |
|-------------|---------------|---------|
| Production mode + source map removal | +50-150 | TBT, SI, FCP |
| Remove bloated dependencies | +30-100 | TBT, SI |
| Image AVIF conversion + resize | +20-80 | LCP, SI |
| Code splitting | +20-60 | TBT, FCP |
| Compression (Brotli/gzip) | +10-40 | FCP, LCP, SI |
| Remove artificial delays | +10-30 | LCP, FCP, SI |
| Fix CLS (dimensions, font-display) | +10-50 | CLS |
| Critical CSS + defer rest | +10-30 | FCP, SI |
| Fix N+1 queries | +5-20 | LCP, SI |
| Runtime CSS-in-JS removal | +10-30 | TBT, FCP |
| SSR implementation | +20-80 | FCP, LCP, SI |
| Preact migration | +10-30 | TBT |

## Output Format

The scoring tool outputs a markdown table:

```
#### 通常テスト

|テスト項目|CLS (25点)|FCP (10点)|LCP (25点)|SI (10点)|TBT (30点)|合計 (100点)|
|:---|---:|---:|---:|---:|---:|---:|
| ホームを開く | 25.00 | 10.00 | 25.00 | 10.00 | 28.50 | 98.50 |

#### ユーザーフローテスト

|テスト項目|INP (25点)|TBT (25点)|合計 (50点)|
|:---|---:|---:|---:|
| ユーザーフロー: ユーザー登録... | 23.75 | 21.25 | 45.00 |

**合計 1145.50 / 1150.00**
```
