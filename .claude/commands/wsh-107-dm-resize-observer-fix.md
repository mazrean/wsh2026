# WSH-107: Fix DM Detail ResizeObserver Loop

Category: Runtime
Estimated Impact: +10-15 pts (DM詳細TBT 12.60→25+)
VRT Risk: Low
Affects: TBT (DM詳細ページ)

## Problem

`DirectMessagePage.tsx:75-88` で `document.body` 全体に `ResizeObserver` を設定し、高さが変わるたびに `window.scrollTo(0, height)` を呼んでいる。

### 問題のメカニズム:
1. `ResizeObserver` が `document.body` の高さ変化を検知
2. `window.scrollTo(0, height)` を呼ぶ
3. スクロールによりブラウザがレイアウトを再計算
4. body高さが微妙に変わる → 1に戻る（ループリスク）

さらに、メッセージ受信のたびにReactがDOMを更新 → body高さ変化 → scrollTo → reflow、の繰り返しでメインスレッドを占有。

### 現在のコード

**`client/src/components/direct_message/DirectMessagePage.tsx:75-88`:**
```typescript
useEffect(() => {
  const observer = new ResizeObserver((entries) => {
    for (const entry of entries) {
      const height = entry.contentRect.height;
      if (height !== scrollHeightRef.current) {
        scrollHeightRef.current = height;
        window.scrollTo(0, height);
      }
    }
  });
  observer.observe(document.body);
  return () => observer.disconnect();
}, []);
```

## Changes

### File: `client/src/components/direct_message/DirectMessagePage.tsx`

#### Option A: rAF で throttle + メッセージリストのみ監視

```typescript
useEffect(() => {
  const messageList = document.querySelector('[data-testid="dm-message-list"]');
  if (!messageList) return;

  let rafId: number | null = null;

  const observer = new ResizeObserver(() => {
    if (rafId !== null) return;
    rafId = requestAnimationFrame(() => {
      rafId = null;
      window.scrollTo(0, document.body.scrollHeight);
    });
  });

  observer.observe(messageList);
  return () => {
    observer.disconnect();
    if (rafId !== null) cancelAnimationFrame(rafId);
  };
}, []);
```

#### Option B (よりシンプル): conversation.messages の変更時のみスクロール

`ResizeObserver` を完全に削除し、メッセージ変更時にスクロール:

```typescript
useEffect(() => {
  // メッセージが更新されたら最下部にスクロール
  requestAnimationFrame(() => {
    window.scrollTo(0, document.body.scrollHeight);
  });
}, [conversation.messages.length]);
```

**推奨: Option B**。ResizeObserverを完全に排除でき、ループリスクがゼロになる。

## Build Verification

```bash
cd application && pnpm run build
```

## Manual Verification

1. DMページを開く
2. メッセージが最下部に表示されていることを確認
3. メッセージ送信後、自動スクロールされることを確認
4. DevToolsのPerformanceタブで不要なreflowが走っていないことを確認

## VRT Verification

```bash
cd application/e2e && E2E_BASE_URL=http://wsh.localhost:1355 pnpm exec playwright test src/dm.test.ts
```

## Commit & PR

```bash
git add application/client/src/components/direct_message/DirectMessagePage.tsx
git commit -m "$(cat <<'EOF'
perf(dm): replace ResizeObserver with message-driven scroll

WSH-107: ResizeObserver on document.body was causing scroll/reflow
loops. Replaced with a simple useEffect that scrolls to bottom
when message count changes.
EOF
)"
```

## Rollback
```bash
git checkout -- application/client/src/components/direct_message/DirectMessagePage.tsx
```
