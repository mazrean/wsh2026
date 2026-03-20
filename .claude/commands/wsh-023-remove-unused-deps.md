# WSH-023: Remove Unused Dependencies from Bundle

Category: Bundle
Estimated Impact: +10-20 pts
VRT Risk: Low
Affects: TBT

## Problem

`client/package.json` に以下の未使用パッケージが残存:
- `@ffmpeg/core` (0.12.10) — import なし
- `@ffmpeg/ffmpeg` (0.12.15) — import なし
- `@imagemagick/magick-wasm` (0.0.37) — import なし
- `gifler` (GitHub) — import なし
- `omggif` (1.0.10) — import なし
- `core-js` (3.45.1) — useBuiltIns: false で未使用
- `regenerator-runtime` (0.14.1) — モダンブラウザターゲットで不要
- `encoding-japanese` (2.2.0) — import なし
- `langs` (2.0.0) — import なし
- `json-repair-js` (1.0.0) — import なし

## Changes

### File: `client/package.json`

上記パッケージをdependenciesから削除。

```bash
cd application/client && pnpm remove @ffmpeg/core @ffmpeg/ffmpeg @imagemagick/magick-wasm gifler omggif core-js regenerator-runtime encoding-japanese langs json-repair-js
```

### File: `client/package.json` (devDependencies)
- `@types/lodash` — lodash削除済みなので不要

## Rollback
```bash
git checkout -- application/client/package.json application/pnpm-lock.yaml
pnpm install --frozen-lockfile
```
