# WSH-109: Add Resource Preload Hints to SSR Output

Category: Network
Estimated Impact: +5-15 pts (FCP/LCP改善、全ページ)
VRT Risk: None
Affects: FCP, LCP (全ページ)

## Problem

SSR出力の `<head>` に `<link rel="preload">` が一切ない。クリティカルなJS（react.js, vendor.js, main.js）やフォントの発見がHTML解析後になるため、FCP/LCPが遅い。

特に利用規約ページ（FCP 4.40/10）や写真つき投稿（LCP 8.75/25）で影響が大きい。

### 現在のSSR出力

**`server/src/ssr.ts:155-156`:**
```typescript
res.write(
  `<!doctype html><html lang="ja"><head>${headContent}</head><body class="bg-cax-canvas text-cax-text"><div id="app">`,
);
```

`headContent` はwebpackが生成した `index.html` の `<head>` 内容をそのまま使用（CSSはインライン化済み）。`<script defer>` タグはbody末尾に配置されるため、ブラウザがスクリプトを発見するのが遅い。

## Changes

### File: `server/src/ssr.ts`

`loadAssets()` でスクリプトファイル名を抽出し、preloadヒントを生成:

```typescript
let preloadHints = "";

function loadAssets(): void {
  // ... (既存コード)

  // スクリプトタグからsrcを抽出してpreloadヒントを生成
  const scriptSrcs = scriptTags.match(/src="([^"]+)"/g) || [];
  preloadHints = scriptSrcs
    .map((match) => {
      const src = match.replace(/^src="/, "").replace(/"$/, "");
      return `<link rel="preload" href="${src}" as="script">`;
    })
    .join("");
}
```

SSR出力の `<head>` にpreloadヒントを挿入:

```typescript
res.write(
  `<!doctype html><html lang="ja"><head>${preloadHints}${headContent}</head><body class="bg-cax-canvas text-cax-text"><div id="app">`,
);
```

### Optional: フォントのpreload

重要フォントがあれば追加:

```typescript
// 使用頻度の高いFont Awesome SVGスプライトをprefetch
preloadHints += `<link rel="prefetch" href="/sprites/font-awesome/solid.svg" as="image" type="image/svg+xml">`;
```

**注意:** KaTeXフォントはCrokページ限定なのでpreloadしない。ホームに必要なリソースのみ対象にする。

## Build Verification

```bash
cd application && pnpm run build
```

## Manual Verification

1. `curl -s https://wsh2026.mazrean.com/ | head -20` でHTMLの `<head>` を確認
2. `<link rel="preload" ...>` タグが含まれていることを確認
3. DevTools Network → Timing で主要スクリプトの発見タイミングが早まっていることを確認

## Commit & PR

```bash
git add application/server/src/ssr.ts
git commit -m "$(cat <<'EOF'
perf(ssr): add preload hints for critical scripts in SSR output

WSH-109: Script tags were only in body, so browsers discovered them
late. Added <link rel="preload" as="script"> in <head> for earlier
resource fetching, improving FCP/LCP across all pages.
EOF
)"
```

## Rollback
```bash
git checkout -- application/server/src/ssr.ts
```
