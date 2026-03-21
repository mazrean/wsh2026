# WSH-102: Fix InfiniteScroll Cascade Fetch

Category: Runtime
Estimated Impact: +20-30 pts (ホームTBT 0.30→15+, SI 1.30→5+)
VRT Risk: Low
Affects: TBT, SI (ホーム、検索、ユーザープロフィール)

## Problem

`InfiniteScroll.tsx` の `IntersectionObserver` に `rootMargin: "200px"` を設定しているため、ページ末尾の sentinel が初期表示でビューポート+200px以内に入り、**即座に `fetchMore()` が呼ばれる**。

### 連鎖メカニズム:
1. SSRで10件のpostsがレンダリングされる
2. sentinel が200px以内に入る → `fetchMore()` 発火
3. 10件追加 → `items` 更新 → `useEffect` 再実行 → observer再設定
4. 新しいデータがまだレンダリング中にsentinelが再び交差 → `fetchMore()` 再発火
5. これが繰り返され、全件フェッチされるまで止まらない

### 現在のコード

**`client/src/components/foundation/InfiniteScroll.tsx`:**
```typescript
useEffect(() => {
  const observer = new IntersectionObserver(
    (entries) => {
      const entry = entries[0];
      if (entry?.isIntersecting && latestItem !== undefined) {
        fetchMore();
      }
    },
    { rootMargin: "200px" },
  );
  observer.observe(sentinel);
  return () => observer.disconnect();
}, [latestItem, fetchMore]);
```

**`client/src/hooks/use_infinite_fetch.ts`:**
- `fetchMore` は `useCallback` だが `apiPath` と `fetcher` に依存
- `isLoading` ガードはあるが、`fetchMore` 参照が変わると `useEffect` が再実行されうる

## Changes

### File: `client/src/components/foundation/InfiniteScroll.tsx`

#### Change 1: fetchMore の呼び出しにガードを追加

`fetchMore` を ref に格納し、observer のコールバック内で `isLoading` 状態をチェック:

```typescript
import { ReactNode, useEffect, useRef, useCallback } from "react";

interface Props {
  children: ReactNode;
  items: any[];
  fetchMore: () => void;
  isLoading?: boolean;
}

export const InfiniteScroll = ({ children, fetchMore, items, isLoading }: Props) => {
  const sentinelRef = useRef<HTMLDivElement>(null);
  const fetchMoreRef = useRef(fetchMore);
  fetchMoreRef.current = fetchMore;

  const isLoadingRef = useRef(isLoading);
  isLoadingRef.current = isLoading;

  useEffect(() => {
    const sentinel = sentinelRef.current;
    if (!sentinel) return;

    const observer = new IntersectionObserver(
      (entries) => {
        const entry = entries[0];
        if (entry?.isIntersecting && !isLoadingRef.current) {
          fetchMoreRef.current();
        }
      },
      { rootMargin: "200px" },
    );

    observer.observe(sentinel);
    return () => observer.disconnect();
  }, []); // 依存配列を空にして再設定を防ぐ

  return (
    <>
      {children}
      <div ref={sentinelRef} aria-hidden="true" />
    </>
  );
};
```

#### Change 2: `isLoading` prop を渡す

InfiniteScroll を使用している全てのコンテナで `isLoading` を渡す。`useInfiniteFetch` から返る `isLoading` をそのまま渡す。

使用箇所を検索して、全て更新すること:
```bash
grep -rn "InfiniteScroll" application/client/src/ --include="*.tsx"
```

### File: `client/src/hooks/use_infinite_fetch.ts`

`fetchMore` の `useCallback` 依存から `apiPath` を外し、ref に格納:

```typescript
const apiPathRef = useRef(apiPath);
apiPathRef.current = apiPath;

const fetchMore = useCallback(() => {
  const { isLoading, offset } = internalRef.current;
  if (isLoading) return;
  // ... (apiPathRef.current を使用)
}, [fetcher]); // apiPath を依存から除外
```

これにより `fetchMore` の参照が安定し、`useEffect` の不要な再実行が防がれる。

## Build Verification

```bash
cd application && pnpm run build
```

## Quick Verification

ホームページを開き、スクロールしなくても次々にpostsがロードされない（ネットワークタブで確認）ことを確認。

## Commit & PR

```bash
git add application/client/src/components/foundation/InfiniteScroll.tsx application/client/src/hooks/use_infinite_fetch.ts
git commit -m "$(cat <<'EOF'
perf(scroll): fix InfiniteScroll cascade fetch on initial render

WSH-102: Sentinel with rootMargin 200px was immediately intersecting
on page load, triggering continuous fetchMore() calls. Fixed by:
- Using refs to avoid observer re-creation on every render
- Adding isLoading guard to prevent fetch during pending requests
- Stabilizing fetchMore callback reference
EOF
)"
```

## Rollback
```bash
git checkout -- application/client/src/components/foundation/InfiniteScroll.tsx application/client/src/hooks/use_infinite_fetch.ts
```
