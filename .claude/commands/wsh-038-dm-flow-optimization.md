# WSH-038: Optimize DM Send User Flow TBT

Category: Runtime
Estimated Impact: +15-25 pts
VRT Risk: Low
Affects: TBT (ユーザーフロー: DM送信)

## Background Knowledge

The DM send user flow scores TBT=0/25. After sending a message, `DirectMessageContainer` calls `loadConversation()` which re-fetches the entire conversation via API. This triggers a large React re-render with the full message list.

## Problem

`application/client/src/containers/DirectMessageContainer.tsx:64-77`:

```typescript
const handleSubmit = useCallback(
  async (params: DirectMessageFormData) => {
    setIsSubmitting(true);
    try {
      await sendJSON(`/api/v1/dm/${conversationId}/messages`, {
        body: params.body,
      });
      loadConversation(); // ← Full conversation re-fetch and re-render
    } finally {
      setIsSubmitting(false);
    }
  },
  [conversationId, loadConversation],
);
```

Also `line 83-104`: WebSocket message events trigger another `loadConversation()`. The combination means:
1. User sends message → `sendJSON` → server processes → `loadConversation()` → full re-fetch
2. WebSocket fires `dm:conversation:message` → another `loadConversation()` → another full re-fetch

Two full conversation re-fetches + re-renders for a single message send.

## Changes

### File: `application/client/src/containers/DirectMessageContainer.tsx`

#### Change 1: Optimistic message append on send

```typescript
const handleSubmit = useCallback(
  async (params: DirectMessageFormData) => {
    if (!activeUser || !conversation) return;
    setIsSubmitting(true);
    try {
      // Optimistic update: add message to UI immediately
      const optimisticMessage = {
        id: `temp-${Date.now()}`,
        body: params.body,
        sender: activeUser,
        createdAt: new Date().toISOString(),
      };
      setConversation((prev) => {
        if (!prev) return prev;
        return {
          ...prev,
          messages: [...prev.messages, optimisticMessage],
        };
      });

      await sendJSON(`/api/v1/dm/${conversationId}/messages`, {
        body: params.body,
      });
      // Don't call loadConversation here — WebSocket event will handle the sync
    } finally {
      setIsSubmitting(false);
    }
  },
  [conversationId, activeUser, conversation],
);
```

#### Change 2: Debounce WebSocket-triggered re-fetch

Add a debounce ref to prevent rapid successive re-fetches:

```typescript
const loadDebounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);

const debouncedLoadConversation = useCallback(() => {
  if (loadDebounceRef.current) {
    clearTimeout(loadDebounceRef.current);
  }
  loadDebounceRef.current = setTimeout(() => {
    loadConversation();
  }, 300);
}, [loadConversation]);
```

Use `debouncedLoadConversation` in the WebSocket handler instead of `loadConversation`:

```typescript
// line 84-93:
if (event.type === "dm:conversation:message") {
  void debouncedLoadConversation().then(() => { ... });
```

Wait — we should keep it simpler. The core issue is the double fetch. Just remove the `loadConversation()` from `handleSubmit` since the WebSocket event will trigger it:

#### Simpler approach: Remove redundant loadConversation from handleSubmit

```typescript
const handleSubmit = useCallback(
  async (params: DirectMessageFormData) => {
    setIsSubmitting(true);
    try {
      await sendJSON(`/api/v1/dm/${conversationId}/messages`, {
        body: params.body,
      });
      // WebSocket dm:conversation:message event will trigger loadConversation
    } finally {
      setIsSubmitting(false);
    }
  },
  [conversationId],
);
```

This eliminates one full re-fetch + re-render cycle. The WebSocket event handler at line 83-93 will still call `loadConversation()` once.

**Choose the simpler approach first**. If TBT is still 0, add the optimistic update.

## Build Verification

```bash
cd application && pnpm run build
```

## Score Check (Scoring Tool)

1. Start the server via portless:
   ```bash
   portless proxy start 2>/dev/null || true
   cd application && portless wsh pnpm run start &
   timeout 60 bash -c 'until curl -s http://wsh.localhost:1355 > /dev/null 2>&1; do sleep 1; done'
   ```

2. Run scoring tool for DM flow:
   ```bash
   cd scoring-tool && pnpm start --applicationUrl http://wsh.localhost:1355 --targetName "ユーザーフロー: DM送信"
   ```

## VRT Verification

```bash
cd application/e2e && E2E_BASE_URL=http://wsh.localhost:1355 pnpm exec playwright test src/dm.test.ts
```

### If VRT Passes
Proceed to Commit & PR.

### If VRT Fails
1. Ensure message still appears after send (WebSocket event triggers re-fetch)
2. If message doesn't appear: the WebSocket might not fire in test environment. Re-add `loadConversation()` as fallback
3. If unable to fix: `git checkout -- .`

## Commit & PR

### 1. Commit
```bash
git add application/client/src/containers/DirectMessageContainer.tsx
git commit -m "$(cat <<'EOF'
perf(dm): remove redundant conversation re-fetch on message send

WSH-038: handleSubmit was calling loadConversation() which duplicated
the WebSocket-triggered re-fetch. Removing it eliminates one full
conversation re-render cycle.
Score delta: {score change}
VRT: PASS
EOF
)"
```

### 2. Push and Create PR
```bash
git push -u origin HEAD
gh pr create --title "perf: optimize DM send flow" --body "$(cat <<'EOF'
## WSH-038: Optimize DM Send User Flow TBT

**Category**: Runtime
**Estimated Impact**: +15-25 pts
**Affects**: TBT (DM送信 user flow)

## Changes
- Removed redundant `loadConversation()` from handleSubmit
- WebSocket event handler already triggers conversation reload
- Eliminates one full re-render cycle per message send

## Scoring Results
{paste scoring tool output}

## VRT
PASS — no visual regressions detected.

---
🤖 Generated with [Claude Code](https://claude.com/claude-code)
EOF
)"
```

## Rollback
```bash
git checkout -- application/client/src/containers/DirectMessageContainer.tsx
```
