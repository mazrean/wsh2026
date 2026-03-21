# WSH-104: Memoize Timeline Components

Category: Runtime
Estimated Impact: +5-10 pts (ホームTBT改善)
VRT Risk: None
Affects: TBT (ホーム、ユーザープロフィール)

## Problem

`Timeline` と `TimelineItem` が `React.memo` で囲まれていない。`posts` 配列が更新されるたびに**全件の TimelineItem が再レンダリング**される。10件→20件のとき、古い10件も再描画。

加えて `TimelineItem` 内で `new Intl.DateTimeFormat(...)` を**毎レンダリング新規生成**している。

### 現在のコード

**`client/src/components/timeline/Timeline.tsx`:**
```typescript
export const Timeline = ({ timeline }: Props) => {
  return (
    <section>
      {timeline.map((post) => {
        return <TimelineItem key={post.id} post={post} />;
      })}
    </section>
  );
};
```

**`client/src/components/timeline/TimelineItem.tsx:80`:**
```typescript
{new Intl.DateTimeFormat("ja-JP", { year: "numeric", month: "long", day: "numeric" }).format(new Date(post.createdAt))}
```

## Changes

### File 1: `client/src/components/timeline/TimelineItem.tsx`

1. コンポーネントを `React.memo` で囲む
2. `Intl.DateTimeFormat` をモジュールスコープで1回だけ生成

```typescript
import React, { MouseEventHandler, useCallback } from "react";
// ... (他のimport)

const dateFormatter = new Intl.DateTimeFormat("ja-JP", { year: "numeric", month: "long", day: "numeric" });

// ... (isClickedAnchorOrButton は変更なし)

export const TimelineItem = React.memo(({ post }: Props) => {
  // ... (handleClick は変更なし)

  return (
    <article ...>
      {/* ... */}
      <time dateTime={new Date(post.createdAt).toISOString()}>
        {dateFormatter.format(new Date(post.createdAt))}
      </time>
      {/* ... */}
    </article>
  );
});
```

### File 2: `client/src/components/timeline/Timeline.tsx`

```typescript
import React from "react";
// ...

export const Timeline = React.memo(({ timeline }: Props) => {
  return (
    <section>
      {timeline.map((post) => {
        return <TimelineItem key={post.id} post={post} />;
      })}
    </section>
  );
});
```

## Build Verification

```bash
cd application && pnpm run build
```

## Commit & PR

```bash
git add application/client/src/components/timeline/Timeline.tsx application/client/src/components/timeline/TimelineItem.tsx
git commit -m "$(cat <<'EOF'
perf(timeline): memoize Timeline and TimelineItem components

WSH-104: Wrap Timeline/TimelineItem in React.memo to prevent
full list re-render on data append. Move Intl.DateTimeFormat to
module scope to avoid per-render allocation.
EOF
)"
```

## Rollback
```bash
git checkout -- application/client/src/components/timeline/Timeline.tsx application/client/src/components/timeline/TimelineItem.tsx
```
