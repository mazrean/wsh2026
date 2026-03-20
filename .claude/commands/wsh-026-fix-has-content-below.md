# WSH-026: Fix useHasContentBelow Infinite Polling Loop

Category: Runtime
Estimated Impact: +5-15 pts
VRT Risk: Low
Affects: TBT, INP

## Problem

`client/src/hooks/use_has_content_below.ts` の27行目:
```typescript
scheduler.postTask(check, { priority: "user-blocking", delay: 1 });
```

`getBoundingClientRect()` を含む `check` 関数が `scheduler.postTask` で1ms遅延の無限再帰ループ。
`user-blocking` priorityで他タスクをブロック。CrokPageでのみ使用。

## Changes

### File: `client/src/hooks/use_has_content_below.ts`

IntersectionObserverに置き換え、またはdelayを増やす (例: 500ms)。

## Rollback
```bash
git checkout -- application/client/src/hooks/use_has_content_below.ts
```
