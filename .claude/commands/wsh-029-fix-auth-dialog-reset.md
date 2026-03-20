# WSH-029: Fix Auth Dialog Form Reset Race Condition

Category: Runtime
Estimated Impact: +50 pts (user flow test)
VRT Risk: Low
Affects: User auth flow scoring

## Problem

`AuthModalContainer.tsx` の toggle イベントハンドラが dialog の**開閉両方**で `setResetKey` を呼び出し、AuthModalPage を再マウントする。

dialog が開いた直後に form が再マウントされるため、scoring test の `pressSequentially` 操作とレースコンディションが発生する。特に「サインアウト → サインイン」フローで、dialog が開いた瞬間に form が再初期化され、入力が不安定になる。

```
1. ユーザーが「サインイン」ボタンをクリック
2. dialog.showModal() が呼ばれる → dialog が開く
3. toggle イベント発火 → setResetKey(key + 1) → AuthModalPage 再マウント
4. scoring test が pressSequentially で入力開始
5. React の再レンダリングが 4 と競合 → 入力が欠落または form が不安定に
```

## Changes

### File: `application/client/src/containers/AuthModalContainer.tsx`

toggle ハンドラを修正し、dialog が**閉じるとき**のみ form をリセットするようにする。

- Line 45-48: `handleToggle` 関数を以下に変更:

```typescript
const handleToggle = () => {
  // dialog が閉じたときのみリセット（開くときの再マウントを防ぐ）
  if (!element.open) {
    setResetKey((key) => key + 1);
  }
};
```

### File: `application/client/src/containers/NewPostModalContainer.tsx`

同じパターンが存在するため、こちらも修正:

- Line 42-44: `handleToggle` 関数を以下に変更:

```typescript
const handleToggle = () => {
  if (!element.open) {
    setResetKey((key) => key + 1);
  }
};
```

## Build Verification

```bash
cd application && pnpm run build
```

Expected: Build succeeds with no errors.

## Lighthouse Score Check

1. Build & start:
   ```bash
   cd application && pnpm run build && portless wsh pnpm run start &
   timeout 30 bash -c 'until curl -s http://wsh.localhost:1355 > /dev/null 2>&1; do sleep 1; done'
   ```
2. Run scoring tool for auth user flow:
   ```bash
   cd scoring-tool && pnpm start --applicationUrl http://wsh.localhost:1355 --targetName "ユーザー登録"
   ```
3. 「サインインに失敗しました」エラーが解消されていることを確認

## Quick Verification

1. curl check:
   ```bash
   curl -s -o /dev/null -w "%{http_code}" http://wsh.localhost:1355/
   ```
2. Playwright screenshot:
   ```bash
   npx playwright screenshot --browser=chromium http://wsh.localhost:1355/not-found /tmp/wsh-029-check.png
   ```

## Commit & PR

```bash
git add application/client/src/containers/AuthModalContainer.tsx application/client/src/containers/NewPostModalContainer.tsx
git commit -m "fix(auth): only reset dialog form on close, not on open

WSH-029: Fix race condition where dialog toggle on open causes form
re-mount during scoring test input sequence."
```

```bash
git push -u origin HEAD
gh pr create --title "fix: auth dialog form reset race condition" --body "$(cat <<'EOF'
## WSH-029: Fix Auth Dialog Form Reset Race Condition

**Category**: Runtime
**Affects**: User auth flow scoring

## Changes
- Modified toggle event handler in AuthModalContainer and NewPostModalContainer
- Form now resets only when dialog closes, not when it opens
- Prevents race condition between form re-mount and test automation input

## Test
Auth user flow scoring test should pass without "サインインに失敗しました" error.

---
🤖 Generated with [Claude Code](https://claude.com/claude-code)
EOF
)"
```

## Rollback
```bash
git checkout -- application/client/src/containers/AuthModalContainer.tsx application/client/src/containers/NewPostModalContainer.tsx
```
