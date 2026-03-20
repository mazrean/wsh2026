# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Overview

Web Speed Hackathon 2026 — 「CaX」という架空SNSアプリのパフォーマンスチューニングコンテスト。Lighthouseスコア（1150点満点）を競う。**fly.toml の変更は禁止**。VRT（Visual Regression Test）と手動テストをパスする必要がある。

## Tech Stack

- **Runtime:** Node.js 24.14.0, pnpm 10.32.1 (mise で管理)
- **Client:** React 19 + Redux + React Router 7, Webpack 5, Babel 7 (IE11ターゲット), TypeScript 5.9, PostCSS
- **Server:** Express 5 + Sequelize 6 + SQLite, WebSocket (`ws`), express-session
- **Test:** Playwright (VRT, E2E), Vitest (unit)
- **Lint/Format:** oxlint + oxfmt (ESLint/Prettier は未使用)

## Commands

すべて `application/` ディレクトリで実行:

```bash
# セットアップ
mise trust && mise install
pnpm install --frozen-lockfile

# ビルド・起動 (portless 経由)
pnpm run build                    # webpack クライアントビルド
portless proxy start              # portless プロキシ起動 (初回のみ)
portless wsh pnpm run start       # サーバー起動 → http://wsh.localhost:1355
                                  # portless が PORT 環境変数を自動設定

# 型チェック・リント
pnpm run typecheck                # tsc (client + server)
pnpm run format                   # oxlint --fix + oxfmt
pnpm run format:oxlint            # oxlint のみ
pnpm run format:oxfmt             # oxfmt のみ

# テスト (portless URL を使用)
cd e2e && E2E_BASE_URL=http://wsh.localhost:1355 pnpm exec playwright test              # VRT 全実行
cd e2e && E2E_BASE_URL=http://wsh.localhost:1355 pnpm exec playwright test <test-file>  # 単一テスト
cd e2e && E2E_BASE_URL=http://wsh.localhost:1355 pnpm exec playwright test --update-snapshots  # スナップショット更新
```

## Architecture

```
application/
├── client/src/          # React SPA
│   ├── components/      # UIコンポーネント (foundation/, timeline/, post/, etc.)
│   ├── containers/      # ページコンテナ
│   ├── store/           # Redux ストア
│   ├── hooks/           # カスタムフック
│   ├── index.tsx        # エントリ (window.load でマウント)
│   └── index.css        # グローバルCSS
├── server/src/
│   ├── models/          # Sequelize モデル (User, Post, Comment, Image, etc.)
│   ├── routes/api/      # REST API (/api/v1/*)
│   ├── app.ts           # Express 設定
│   ├── sequelize.ts     # DB 初期化 (SQLite → tmpdir コピー)
│   └── index.ts         # サーバーエントリ (PORT 3000)
├── e2e/                 # Playwright VRT テスト
├── public/              # 静的ファイル
└── database.sqlite      # SQLite DB (~98MB)
```

## Intentional Performance Bottlenecks

このコードベースには意図的なボトルネックが仕込まれている:

- **Webpack:** minimize: false, splitChunks: false, concatenateModules: false, mode: "none", inline-source-map
- **Babel:** targets: "ie 11" → 不要なポリフィル・ダウンコンパイル
- **巨大な依存:** FFmpeg WASM, ImageMagick WASM, Web LLM (@mlc-ai/web-llm), jQuery
- **キャッシュなし:** `Cache-Control: max-age=0, no-transform`
- **クライアント:** window.load イベントでReactマウント (DOMContentLoaded ではない)

## Scoring

- **ページ表示 (900点):** 9ページ × 100点 (FCP×10, SI×10, LCP×25, TBT×30, CLS×25)
- **ページ操作 (250点):** 5シナリオ × 50点 (認証, DM, 検索, Crok AI, 投稿作成)
- ページ表示300点未満の場合、操作テストは0点

## Key Constraints

- VRT は maxDiffPixelRatio: 0.03 以内で合格 (見た目を壊さない)
- fly.toml 変更禁止
- 本番環境: CPU 1core shared, Memory 2048MB, Port 8080
- `POST /api/v1/initialize` でDB初期化可能
