# WSH-014: Fix InfiniteScroll Performance Trap

Category: Runtime
Estimated Impact: +100-200 pts
VRT Risk: Low
Affects: TBT, SI (全ページに影響)

## Background Knowledge

InfiniteScrollコンポーネントに意図的なパフォーマンストラップが仕込まれている。

## Problem

`client/src/components/foundation/InfiniteScroll.tsx` の17行目:
```typescript
const hasReached = Array.from(Array(2 ** 18), () => {
  return window.innerHeight + Math.ceil(window.scrollY) >= document.body.offsetHeight;
}).every(Boolean);
```

- **2^18 = 262,144回** の同一計算をscroll/wheel/touchmove/resizeイベントごとに実行
- `passive: false` で全スクロールイベントをブロック（36-39行目）
- `document.body.offsetHeight` の読み取りが毎回reflow発生

## Changes

### File: `client/src/components/foundation/InfiniteScroll.tsx`

1. **Line 17-19**: `Array.from(Array(2 ** 18), ...)` を1回の判定に置き換え:
```typescript
const hasReached = window.innerHeight + Math.ceil(window.scrollY) >= document.body.offsetHeight;
```

2. **Line 36-39**: `passive: false` を `passive: true` に変更（または省略）:
```typescript
document.addEventListener("wheel", handler, { passive: true });
document.addEventListener("touchmove", handler, { passive: true });
document.addEventListener("resize", handler);
document.addEventListener("scroll", handler, { passive: true });
```
同様にremoveEventListener側も更新。

## Build Verification

```bash
cd application && pnpm run build
```
Expected: Build succeeds with no errors.

## Quick Verification

1. curl check:
```bash
curl -s -o /dev/null -w "%{http_code}" http://wsh.localhost:1355/
```
2. Playwright screenshot:
```bash
npx playwright screenshot --browser=chromium --wait-for-timeout=10000 http://wsh.localhost:1355/ /tmp/wsh-014-check.png
```

## Commit & PR

```bash
git add application/client/src/components/foundation/InfiniteScroll.tsx
git commit -m "perf: fix InfiniteScroll 2^18 array trap and passive event listeners

WSH-014: Remove Array.from(Array(2**18)) that created 262,144 element array
on every scroll event. Replace with single check. Set passive: true on
scroll/wheel/touchmove listeners."
```

## Rollback

```bash
git checkout -- application/client/src/components/foundation/InfiniteScroll.tsx
```
