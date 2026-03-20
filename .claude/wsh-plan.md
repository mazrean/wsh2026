# WSH Improvement Plan

Generated: 2026-03-20
Baseline VRT: NOT YET RUN (run after first optimization to establish baseline)
Estimated Total Impact: +500-1000 pts

## Scoring Baseline (via scoring-tool)

Run: `cd scoring-tool && pnpm start --applicationUrl http://localhost:3000`

**Note**: 108MB bundle causes most pages to PROTOCOL_TIMEOUT. Baseline is effectively unmeasurable for most pages.

| テスト項目 | CLS (25点) | FCP (10点) | LCP (25点) | SI (10点) | TBT (30点) | 合計 (100点) |
|------------|-----------|-----------|-----------|----------|-----------|-------------|
| ホームを開く | 24.25 | 0.00 | 0.00 | 0.00 | 0.00 | 24.25 |
| 投稿詳細ページを開く | - | - | - | - | - | PROTOCOL_TIMEOUT |
| 写真つき投稿詳細ページを開く | - | - | - | - | - | NO_FCP |
| 動画つき投稿詳細ページを開く | - | - | - | - | - | NO_FCP |
| 音声つき投稿詳細ページを開く | - | - | - | - | - | (not measured) |
| 検索ページを開く | - | - | - | - | - | (not measured) |
| DM一覧ページを開く | - | - | - | - | - | (not measured) |
| DM詳細ページを開く | - | - | - | - | - | (not measured) |
| 利用規約ページを開く | - | - | - | - | - | (not measured) |

**Total baseline: ~24.25 / 1150 pts** (scoring tool crashes before completing all pages)

## Improvements (Priority Order)

| # | Command | Skill | Category | Est. Impact | Risk | Effort |
|---|---------|-------|----------|-------------|------|--------|
| 1 | /wsh-001-production-mode | wsh-production-build | Bundle | +100-300 pts | Low | Small |
| 2 | /wsh-002-server-tuning | wsh-server-tuning | Network | +30-80 pts | Low | Small |
| 3 | /wsh-003-jquery-removal | wsh-jquery-removal | Bundle/Runtime | +50-150 pts | Low-Med | Medium |
| 4 | /wsh-004-react-mount-timing | wsh-react-mount | Runtime | +20-60 pts | Low | Small |
| 5 | /wsh-005-tailwind-static | wsh-tailwind-static | CSS/Bundle | +30-80 pts | Medium | Medium |
| 6 | /wsh-006-remove-ffmpeg | wsh-dependency-cleanup | Bundle | +30-60 pts | Medium | Medium |
| 7 | /wsh-007-remove-imagemagick | wsh-dependency-cleanup | Bundle | +20-40 pts | Low | Small |
| 8 | /wsh-008-remove-webllm | wsh-dependency-cleanup | Bundle | +20-50 pts | Low | Small |
| 9 | /wsh-009-font-optimization | wsh-font-optimization | Font | +15-40 pts | Low-Med | Medium |
| 10 | /wsh-010-code-splitting | wsh-code-splitting | Bundle | +30-80 pts | Low-Med | Medium |
| 11 | /wsh-011-crok-delay | wsh-crok-optimization | Server | +20-50 pts | Low | Small |
| 12 | /wsh-012-simplify-image-component | wsh-image-optimization | Runtime/Bundle | +20-40 pts | Medium | Medium |
| 13 | /wsh-013-remove-moment-lodash | wsh-dependency-cleanup | Bundle | +10-25 pts | Low | Small |

## Generated Skills

| Skill | Location | Covers |
|-------|----------|--------|
| wsh-production-build | .claude/skills/wsh-production-build/ | Webpack production mode, source maps, minification, Babel targets |
| wsh-server-tuning | .claude/skills/wsh-server-tuning/ | Compression, cache headers, etag, delay removal |
| wsh-jquery-removal | .claude/skills/wsh-jquery-removal/ | jQuery → native fetch, async:false removal |
| wsh-react-mount | .claude/skills/wsh-react-mount/ | window.load → DOMContentLoaded |
| wsh-tailwind-static | .claude/skills/wsh-tailwind-static/ | Tailwind CDN → build-time CSS |
| wsh-dependency-cleanup | .claude/skills/wsh-dependency-cleanup/ | FFmpeg, ImageMagick, Web LLM, moment, lodash removal |
| wsh-font-optimization | .claude/skills/wsh-font-optimization/ | font-display, WOFF2, subsetting |
| wsh-code-splitting | .claude/skills/wsh-code-splitting/ | React.lazy, Suspense, splitChunks |
| wsh-crok-optimization | .claude/skills/wsh-crok-optimization/ | Crok AI SSE delay removal |
| wsh-image-optimization | .claude/skills/wsh-image-optimization/ | AVIF, lazy load, CoveredImage simplification |

## Execution Notes

- Run commands in order (highest impact first)
- Each command references its skill for implementation knowledge
- Flow per command: Changes → Build → Scoring Tool → VRT → Commit → PR
- Use `cd scoring-tool && pnpm start --applicationUrl http://localhost:3000` for scoring (NOT standalone Lighthouse)
- Use `cd application/e2e && pnpm exec playwright test` for VRT
- Assumes a dedicated improvement branch is already checked out
- If VRT fails, the command will guide you through resolution
- Each successful command produces a PR with scoring results
- **WSH-001 is critical**: until production mode is enabled, scoring tool will timeout on most pages
