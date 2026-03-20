# WSH-027: Non-Blocking Auth Check

Category: Runtime
Estimated Impact: +10-30 pts
VRT Risk: Medium
Affects: FCP, SI

## Problem

`client/src/containers/AppContainer.tsx` の47-55行目:
```typescript
if (isLoadingActiveUser) {
  return (
    <HelmetProvider>
      <Helmet><title>読込中 - CaX</title></Helmet>
    </HelmetProvider>
  );
}
```

`/api/v1/me` のレスポンスが返るまでアプリ全体が空白。未認証ユーザー (401) でもこの待ちが発生。

## Changes

### File: `client/src/containers/AppContainer.tsx`

`isLoadingActiveUser` のガード条件を削除し、認証状態に関わらずページを表示。
activeUser が null の場合は未認証UIを表示。

## VRT Risk Notes
- 認証済みユーザーUIの表示タイミングが変わる
- VRTスナップショットで未認証→認証済みのフラッシュが映る可能性

## Rollback
```bash
git checkout -- application/client/src/containers/AppContainer.tsx
```
