# WSH-016: Fix AspectRatioBox 500ms Rendering Delay

Category: Runtime
Estimated Impact: +50-100 pts
VRT Risk: Medium (レイアウト変更の可能性)
Affects: LCP, SI, CLS

## Problem

`client/src/components/foundation/AspectRatioBox.tsx` の22行目:
```typescript
setTimeout(() => calcStyle(), 500);
```

- 子要素のレンダリングが**500ms遅延**される
- `clientHeight !== 0` になるまで子要素は非表示 (34行目)
- ImageArea, MovieArea, SoundArea の全メディアがこの遅延の影響を受ける
- LCPが全ページ0点の主因の一つ

## Changes

### File: `client/src/components/foundation/AspectRatioBox.tsx`

CSSの `aspect-ratio` プロパティを使用してJSによるサイズ計算を排除:

```tsx
export const AspectRatioBox = ({ aspectHeight, aspectWidth, children }: Props) => {
  return (
    <div className="relative w-full" style={{ aspectRatio: `${aspectWidth} / ${aspectHeight}` }}>
      <div className="absolute inset-0">{children}</div>
    </div>
  );
};
```

- `setTimeout` 削除
- `useState` / `useEffect` / `useRef` 不要
- `resize` イベントリスナー削除
- CSS `aspect-ratio` はモダンブラウザで完全サポート (Babel targets: last 2 Chrome/Firefox/Safari)

### VRT Risk Notes

- アスペクト比の計算方法が変わるため、微妙なピクセル差が出る可能性
- 特にImageArea (16:9), MovieArea (1:1), SoundArea (10:1) に影響
- 500ms遅延がなくなるため、VRTスナップショットのタイミングが変わる可能性

## Build Verification

```bash
cd application && pnpm run build
```

## Quick Verification

```bash
npx playwright screenshot --browser=chromium --wait-for-timeout=10000 http://wsh.localhost:1355/ /tmp/wsh-016-check.png
npx playwright screenshot --browser=chromium --wait-for-timeout=10000 "http://wsh.localhost:1355/posts/$(curl -s http://wsh.localhost:1355/api/v1/posts?limit=1 | python3 -c 'import sys,json;print(json.load(sys.stdin)[0]["id"])')" /tmp/wsh-016-post.png
```

## Commit & PR

```bash
git add application/client/src/components/foundation/AspectRatioBox.tsx
git commit -m "perf: replace JS-based aspect ratio calculation with CSS aspect-ratio

WSH-016: Remove 500ms setTimeout delay and JS-based clientWidth calculation.
Use CSS aspect-ratio property for immediate layout. Children now render
without waiting for JS calculation."
```

## Rollback

```bash
git checkout -- application/client/src/components/foundation/AspectRatioBox.tsx
```
