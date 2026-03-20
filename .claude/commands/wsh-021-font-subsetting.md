# WSH-021: Font Subsetting (ReiNoAreMincho)

Category: Font
Estimated Impact: +20-40 pts
VRT Risk: Medium (サブセットで漏れたグリフがあると表示崩れ)
Affects: FCP, LCP

## Background Knowledge

Read `.claude/skills/wsh-font-optimization/SKILL.md`

## Problem

`public/fonts/ReiNoAreMincho-Regular.woff2` (3.7MB) と `Heavy.woff2` (3.7MB) で合計7.4MB。
これらは preload されておりFCPをブロック。

## Changes

1. ページ上で実際に使用される文字を収集:
```bash
# DBとソースコードから使用文字を抽出
sqlite3 application/database.sqlite "SELECT text FROM Posts" | sort -u | tr -d '\n' > /tmp/chars.txt
# 利用規約ページのテキストも追加
```

2. pyftsubset でサブセット化:
```bash
pip install fonttools brotli
pyftsubset public/fonts/ReiNoAreMincho-Regular.otf --text-file=/tmp/chars.txt --flavor=woff2 --output-file=public/fonts/ReiNoAreMincho-Regular.woff2
pyftsubset public/fonts/ReiNoAreMincho-Heavy.otf --text-file=/tmp/chars.txt --flavor=woff2 --output-file=public/fonts/ReiNoAreMincho-Heavy.woff2
```

## VRT Risk Notes
- サブセットで漏れた文字は fallback フォントで表示 → CLS/VRT失敗の可能性
- 網羅的に文字を収集すること

## Rollback
```bash
git checkout -- application/public/fonts/
```
