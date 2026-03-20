# WSH-032: Replace InfiniteScroll Event Listeners with IntersectionObserver

Category: Runtime
Estimated Impact: +10-20 pts
VRT Risk: Low
Affects: TBT, INP (ホーム, 検索, ユーザープロフィール)

## Problem

`InfiniteScroll.tsx` が `wheel`, `touchmove`, `resize`, `scroll` の4つのイベントリスナーを document に登録。
スクロール中に毎フレーム `handler` が4重に実行される (wheel + scroll は同時発火)。

```typescript
// client/src/components/foundation/InfiniteScroll.tsx:33-36
document.addEventListener("wheel", handler, { passive: true });
document.addEventListener("touchmove", handler, { passive: true });
document.addEventListener("resize", handler);
document.addEventListener("scroll", handler, { passive: true });
```

handler 内の `window.innerHeight + Math.ceil(window.scrollY) >= document.body.offsetHeight` は
forced reflow を引き起こす (`offsetHeight` の読み取り)。スクロール中に毎イベントで reflow が走る。

## Changes

### File: `application/client/src/components/foundation/InfiniteScroll.tsx`

全体を IntersectionObserver に置き換え:

```typescript
import { ReactNode, useEffect, useRef } from "react";

interface Props {
  children: ReactNode;
  items: any[];
  fetchMore: () => void;
}

export const InfiniteScroll = ({ children, fetchMore, items }: Props) => {
  const sentinelRef = useRef<HTMLDivElement>(null);
  const latestItem = items[items.length - 1];

  useEffect(() => {
    const sentinel = sentinelRef.current;
    if (!sentinel) return;

    const observer = new IntersectionObserver(
      (entries) => {
        const entry = entries[0];
        if (entry?.isIntersecting && latestItem !== undefined) {
          fetchMore();
        }
      },
      {
        rootMargin: "200px", // 200px 手前で発火
      },
    );

    observer.observe(sentinel);
    return () => observer.disconnect();
  }, [latestItem, fetchMore]);

  return (
    <>
      {children}
      <div ref={sentinelRef} aria-hidden="true" />
    </>
  );
};
```

**変更点:**
- 4つのイベントリスナー → 1つの IntersectionObserver
- forced reflow (offsetHeight) → なし
- sentinel 要素がビューポートに入ったら fetchMore 発火
- `rootMargin: "200px"` で 200px 手前から先読み

## Build Verification

```bash
cd application && pnpm run build
```

## Quick Verification

1. curl check:
   ```bash
   curl -s -o /dev/null -w "%{http_code}" http://wsh.localhost:1355/
   ```

2. Playwright - スクロールで投稿が追加読み込みされることを確認:
   ```bash
   npx playwright screenshot --browser=chromium --full-page http://wsh.localhost:1355/ /tmp/wsh-032-home.png
   ```

3. VRT Risk: Low - DOM 構造は変わらない。sentinel の `<div>` が末尾に追加されるのみ。

## Commit & PR

```bash
git add application/client/src/components/foundation/InfiniteScroll.tsx
git commit -m "perf(scroll): replace 4 event listeners with IntersectionObserver

WSH-032: Remove wheel/touchmove/resize/scroll listeners that caused
forced reflow on every scroll event. IntersectionObserver fires only
when sentinel element approaches viewport."
```

```bash
git push -u origin HEAD
gh pr create --title "perf: InfiniteScroll IntersectionObserver" --body "$(cat <<'EOF'
## WSH-032: InfiniteScroll → IntersectionObserver

**Category**: Runtime
**Affects**: TBT, INP (ホーム, 検索, ユーザープロフィール)

## Changes
- Removed 4 event listeners (wheel, touchmove, resize, scroll)
- Replaced with single IntersectionObserver
- No more forced reflow (document.body.offsetHeight) on every scroll event
- Sentinel element with 200px rootMargin for pre-fetching

---
🤖 Generated with [Claude Code](https://claude.com/claude-code)
EOF
)"
```

## Rollback
```bash
git checkout -- application/client/src/components/foundation/InfiniteScroll.tsx
```
