# WSH-106: Remove DM Double Fetch on Message Send

Category: Runtime
Estimated Impact: +5-10 pts (DM送信TBT改善)
VRT Risk: Low
Affects: TBT (ユーザーフロー: DM送信)

## Problem

DM送信時に `loadConversation()` が2回呼ばれる:
1. `handleSubmit` (line 71) → 送信後に即座に呼ぶ
2. WebSocket `dm:conversation:message` イベント (line 85) → サーバーの `afterSave` フックが発火

2回のフルフェッチ + 2回のフルre-renderが走る。

加えて、`useEffect` (line 59-62) でマウント時に `sendRead()` が呼ばれ、これが WSH-105 の `individualHooks` 問題を即座にトリガーする。

### 現在のコード

**`client/src/containers/DirectMessageContainer.tsx:64-77`:**
```typescript
const handleSubmit = useCallback(
  async (params: DirectMessageFormData) => {
    setIsSubmitting(true);
    try {
      await sendJSON(`/api/v1/dm/${conversationId}/messages`, { body: params.body });
      loadConversation(); // ← 1回目のフェッチ
    } finally {
      setIsSubmitting(false);
    }
  },
  [conversationId, loadConversation],
);
```

**`client/src/containers/DirectMessageContainer.tsx:83-94`:**
```typescript
useWs(`/api/v1/dm/${conversationId}`, (event) => {
  if (event.type === "dm:conversation:message") {
    void loadConversation()... // ← 2回目のフェッチ
    void sendRead();           // ← これも重い（WSH-105と連動）
  }
});
```

## Changes

### File: `client/src/containers/DirectMessageContainer.tsx`

#### Change 1: handleSubmit から loadConversation を削除

```typescript
const handleSubmit = useCallback(
  async (params: DirectMessageFormData) => {
    setIsSubmitting(true);
    try {
      await sendJSON(`/api/v1/dm/${conversationId}/messages`, { body: params.body });
      // WebSocket イベントが loadConversation をトリガーするので、ここでは呼ばない
    } finally {
      setIsSubmitting(false);
    }
  },
  [conversationId],
);
```

#### Change 2: WebSocket の loadConversation にデバウンスを追加

```typescript
const loadTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);

useWs(`/api/v1/dm/${conversationId}`, (event: DmUpdateEvent | DmTypingEvent) => {
  if (event.type === "dm:conversation:message") {
    // デバウンスで連続イベントの再フェッチを防ぐ
    if (loadTimeoutRef.current) clearTimeout(loadTimeoutRef.current);
    loadTimeoutRef.current = setTimeout(() => {
      void loadConversation().then(() => {
        if (event.payload.sender.id !== activeUser?.id) {
          setIsPeerTyping(false);
          if (peerTypingTimeoutRef.current !== null) {
            clearTimeout(peerTypingTimeoutRef.current);
          }
          peerTypingTimeoutRef.current = null;
        }
      });
    }, 100);
    void sendRead();
  }
  // ... typing handling unchanged
});
```

## Build Verification

```bash
cd application && pnpm run build
```

## Commit & PR

```bash
git add application/client/src/containers/DirectMessageContainer.tsx
git commit -m "$(cat <<'EOF'
perf(dm): remove redundant loadConversation from handleSubmit

WSH-106: Message send triggered loadConversation twice — once in
handleSubmit, once via WebSocket event. Removed the first call and
added debounce to the WebSocket handler to prevent rapid re-fetches.
EOF
)"
```

## Rollback
```bash
git checkout -- application/client/src/containers/DirectMessageContainer.tsx
```
