# WSH-018: Fix DirectMessage 1ms setInterval Polling

Category: Runtime
Estimated Impact: +10-30 pts
VRT Risk: Low
Affects: TBT, INP

## Problem

`client/src/components/direct_message/DirectMessagePage.tsx` の75-85行目:
```typescript
useEffect(() => {
  const id = setInterval(() => {
    const height = Number(window.getComputedStyle(document.body).height.replace("px", ""));
    if (height !== scrollHeightRef.current) {
      scrollHeightRef.current = height;
      window.scrollTo(0, height);
    }
  }, 1); // 1ms ごと = 秒1000回
```

- `getComputedStyle()` は毎回reflow発生
- 秒1000回の強制レイアウト計算 → TBT増大

## Changes

### File: `client/src/components/direct_message/DirectMessagePage.tsx`

`setInterval(fn, 1)` をResizeObserverまたはMutationObserverに置き換え。
最低限の修正: intervalを `200` ms程度に変更してreflow頻度を大幅削減。
理想: `ResizeObserver` で body の高さ変更を監視して `scrollTo` を実行。

## Rollback
```bash
git checkout -- application/client/src/components/direct_message/DirectMessagePage.tsx
```
