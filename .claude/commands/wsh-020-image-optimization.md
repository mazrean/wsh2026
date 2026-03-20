# WSH-020: Optimize Images (AVIF/WebP Conversion + Resize)

Category: Image
Estimated Impact: +30-60 pts
VRT Risk: Medium
Affects: LCP, SI

## Background Knowledge

Read `.claude/skills/wsh-image-optimization/SKILL.md`

## Problem

`public/images/` に28枚のJPG (合計86MB、最大7MB/ファイル)。
ホームページで8枚以上がダウンロードされる (27MB)。
プロフィール画像 `profiles/` も最大180KB。

## Changes

1. Sharp CLIで全画像をAVIFに変換 + リサイズ:
```bash
npx sharp-cli --input "public/images/*.jpg" --output public/images/ --format avif --quality 50 --resize 1200
npx sharp-cli --input "public/images/profiles/*.jpg" --output public/images/profiles/ --format avif --quality 50 --resize 200
```

2. `get_path.ts`: 拡張子を `.jpg` → `.avif` に変更

3. サーバー `image.ts`: アップロード時のバリデーション更新は不要（既存投稿のみ対象）

## VRT Risk Notes
- AVIF変換で色味が微妙に変わる可能性 (maxDiffPixelRatio: 0.03以内を目指す)
- quality パラメータの調整が必要になる場合あり

## Rollback
```bash
git checkout -- application/client/src/utils/get_path.ts application/public/images/
```
