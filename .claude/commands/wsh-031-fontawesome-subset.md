# WSH-031: Font Awesome SVG Sprite Subset

Category: Network
Estimated Impact: +15-30 pts
VRT Risk: Medium (アイコン欠落の可能性)
Affects: LCP, FCP, SI (全ページ)

## Background Knowledge

Font Awesome の SVG sprite (`solid.svg` 639KB, `regular.svg` 141KB, `brands.svg` 700KB) が全ページで読み込まれる。
実際に使われるアイコンは solid 17個 + regular 1個のみ。

## Problem

`FontAwesomeIcon` コンポーネントが `/sprites/font-awesome/{styleType}.svg#{iconType}` を参照:

```tsx
// client/src/components/foundation/FontAwesomeIcon.tsx
<svg className="font-awesome inline-block fill-current leading-none">
  <use xlinkHref={`/sprites/font-awesome/${styleType}.svg#${iconType}`} />
</svg>
```

sprite ファイルは `application/public/sprites/font-awesome/` に配置。
ブラウザは `<use>` 要素の参照先として **SVG ファイル全体** をダウンロードする。

### 使用アイコン一覧

**solid** (17個):
`home`, `search`, `envelope`, `edit`, `user`, `sign-in-alt`, `balance-scale`,
`images`, `music`, `video`, `pause`, `play`, `exclamation-circle`,
`circle-notch`, `arrow-down`, `arrow-right`, `paper-plane`

**regular** (1個):
`calendar-alt`

**brands**: 未使用

## Changes

### Step 1: 使用アイコンの SVG を抽出

`application/public/sprites/font-awesome/solid.svg` から使用する17個の `<symbol>` 要素だけを抽出し、新しい subset SVG を作成する。

```bash
# 抽出スクリプト (Node.js)
cd application && node -e "
const fs = require('fs');
const ids = ['home','search','envelope','edit','user','sign-in-alt','balance-scale','images','music','video','pause','play','exclamation-circle','circle-notch','arrow-down','arrow-right','paper-plane'];

const svg = fs.readFileSync('public/sprites/font-awesome/solid.svg', 'utf8');
const symbols = ids.map(id => {
  const re = new RegExp('<symbol[^>]*id=\"' + id + '\"[^>]*>[\\s\\S]*?</symbol>');
  const match = svg.match(re);
  return match ? match[0] : '';
}).filter(Boolean);

const subset = '<svg xmlns=\"http://www.w3.org/2000/svg\">' + symbols.join('') + '</svg>';
fs.writeFileSync('public/sprites/font-awesome/solid.svg', subset);
console.log('solid.svg: ' + Buffer.byteLength(subset) + ' bytes (' + ids.length + ' icons)');
"
```

### Step 2: regular.svg のサブセット

```bash
cd application && node -e "
const fs = require('fs');
const ids = ['calendar-alt'];
const svg = fs.readFileSync('public/sprites/font-awesome/regular.svg', 'utf8');
const symbols = ids.map(id => {
  const re = new RegExp('<symbol[^>]*id=\"' + id + '\"[^>]*>[\\s\\S]*?</symbol>');
  const match = svg.match(re);
  return match ? match[0] : '';
}).filter(Boolean);
const subset = '<svg xmlns=\"http://www.w3.org/2000/svg\">' + symbols.join('') + '</svg>';
fs.writeFileSync('public/sprites/font-awesome/regular.svg', subset);
console.log('regular.svg: ' + Buffer.byteLength(subset) + ' bytes');
"
```

### Step 3: brands.svg の削除

未使用のため削除 (または空ファイルに):
```bash
echo '<svg xmlns="http://www.w3.org/2000/svg"></svg>' > application/public/sprites/font-awesome/brands.svg
```

### 期待されるサイズ削減

| ファイル | Before | After | 削減 |
|---------|--------|-------|------|
| solid.svg | 639 KB | ~8 KB | -631 KB |
| regular.svg | 141 KB | ~1 KB | -140 KB |
| brands.svg | 700 KB | ~0.1 KB | -700 KB |
| **合計** | **1,480 KB** | **~9 KB** | **-1,471 KB** |

## Build Verification

```bash
cd application && pnpm run build
```

## Quick Verification

1. curl check - ファイルサイズ確認:
   ```bash
   wc -c application/public/sprites/font-awesome/solid.svg
   wc -c application/public/sprites/font-awesome/regular.svg
   ```
   solid.svg < 20KB, regular.svg < 2KB であること。

2. Playwright screenshot - アイコンが正しく表示されるか:
   ```bash
   portless wsh pnpm run start &
   timeout 30 bash -c 'until curl -s http://wsh.localhost:1355 > /dev/null 2>&1; do sleep 1; done'
   npx playwright screenshot --browser=chromium http://wsh.localhost:1355/ /tmp/wsh-031-home.png
   npx playwright screenshot --browser=chromium http://wsh.localhost:1355/terms /tmp/wsh-031-terms.png
   ```
   ナビゲーションのアイコン (ホーム, 検索, 利用規約等) が表示されていることを確認。

## Commit & PR

```bash
git add application/public/sprites/font-awesome/
git commit -m "perf(fonts): subset Font Awesome SVG sprites to used icons only

WSH-031: Reduce solid.svg from 639KB to ~8KB (17 icons),
regular.svg from 141KB to ~1KB (1 icon),
remove unused brands.svg. Total savings: ~1.5MB."
```

```bash
git push -u origin HEAD
gh pr create --title "perf: subset Font Awesome SVG sprites (-1.5MB)" --body "$(cat <<'EOF'
## WSH-031: Font Awesome SVG Sprite Subset

**Category**: Network
**Affects**: LCP, FCP, SI (全ページ)

## Changes
- `solid.svg`: 639KB → ~8KB (17 icons only)
- `regular.svg`: 141KB → ~1KB (1 icon only)
- `brands.svg`: emptied (0 icons used)
- Total reduction: ~1.5MB

## Used Icons
solid: home, search, envelope, edit, user, sign-in-alt, balance-scale, images, music, video, pause, play, exclamation-circle, circle-notch, arrow-down, arrow-right, paper-plane
regular: calendar-alt

---
🤖 Generated with [Claude Code](https://claude.com/claude-code)
EOF
)"
```

## Rollback
```bash
git checkout -- application/public/sprites/font-awesome/
```
