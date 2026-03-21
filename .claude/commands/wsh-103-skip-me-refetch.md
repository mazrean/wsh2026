# WSH-103: Skip /api/v1/me Re-fetch When SSR Provides ActiveUser

Category: Runtime
Estimated Impact: +5-15 pts (ホームSI改善 + 全ページの不要re-render削減)
VRT Risk: Low
Affects: SI, TBT (全ページ)

## Problem

`AppContainer.tsx:38-46` で、SSR経由で `initialActiveUser` が渡されていても、クライアントハイドレーション後に `/api/v1/me` を再フェッチする。レスポンス受信後に `setActiveUser` が呼ばれ、**AppContainer配下の全コンポーネントが再レンダリングされる**。

ホームページではこの再レンダリングがTimeline全体のre-renderを引き起こし、SI（Speed Index）を悪化させる。

### 現在のコード

**`client/src/containers/AppContainer.tsx:37-46`:**
```typescript
const [activeUser, setActiveUser] = useState<Models.User | null>(initialActiveUser ?? null);
useEffect(() => {
  void fetchJSON<Models.User>("/api/v1/me")
    .then((user) => {
      setActiveUser(user);
    })
    .catch(() => {
      // 未認証 (401) — activeUser は null のまま
    });
}, [setActiveUser]);
```

**`server/src/ssr.ts:106-121`:** SSRでは `User.findByPk(req.session.userId)` でactiveUserを取得し、`__SSR_DATA__.__activeUser__` 経由でクライアントに渡している。つまり同じデータを2回取得している。

## Changes

### File: `client/src/containers/AppContainer.tsx`

`initialActiveUser` が提供されている場合は、 `/api/v1/me` の再フェッチをスキップ:

```typescript
const [activeUser, setActiveUser] = useState<Models.User | null>(initialActiveUser ?? null);

useEffect(() => {
  // SSRでactiveUserが提供されている場合はスキップ
  if (initialActiveUser !== undefined) return;

  void fetchJSON<Models.User>("/api/v1/me")
    .then((user) => {
      setActiveUser(user);
    })
    .catch(() => {});
}, [initialActiveUser, setActiveUser]);
```

**注意:** `initialActiveUser` が `undefined`（SSRなしのケース、例: クライアントサイドナビゲーション）の場合のみフェッチする。`null`（SSRで未認証が確定）の場合もフェッチ不要。

ただし、ログイン/ログアウト後にactiveUserを更新する既存の `handleLogout` や `AuthModalContainer` の `onUpdateActiveUser` は引き続き機能する。

## Build Verification

```bash
cd application && pnpm run build
```

## Manual Verification

1. ブラウザのDevTools → Networkタブを開く
2. ホームにアクセス
3. `/api/v1/me` へのXHRリクエストが**発生しない**ことを確認
4. ログイン後にページ遷移しても正常に動作することを確認

## Commit & PR

```bash
git add application/client/src/containers/AppContainer.tsx
git commit -m "$(cat <<'EOF'
perf(app): skip /api/v1/me re-fetch when SSR provides activeUser

WSH-103: SSR already fetches the active user and passes it via
__SSR_DATA__. The client-side re-fetch caused an unnecessary
full re-render of all child components including the Timeline.
EOF
)"
```

## Rollback
```bash
git checkout -- application/client/src/containers/AppContainer.tsx
```
