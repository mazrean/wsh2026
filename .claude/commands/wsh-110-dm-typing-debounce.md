# WSH-110: Debounce DM Typing API Calls

Category: Runtime
Estimated Impact: +3-5 pts (DM詳細TBT微改善)
VRT Risk: None
Affects: TBT (DM詳細ページ, DM送信フロー)

## Problem

`DirectMessagePage.tsx:47-53` で、テキストエリアのキーストローク毎に `onTyping()` が呼ばれる。これは `POST /api/v1/dm/:conversationId/typing` APIリクエストをデバウンスなしで発火する。

高速入力時に大量のPOSTリクエストがメインスレッドを圧迫する。

### 現在のコード

**`client/src/components/direct_message/DirectMessagePage.tsx:47-53`:**
```typescript
const handleChange = useCallback(
  (event: ChangeEvent<HTMLTextAreaElement>) => {
    setText(event.target.value);
    onTyping(); // キーストローク毎にAPIコール
  },
  [onTyping],
);
```

## Changes

### File: `client/src/components/direct_message/DirectMessagePage.tsx`

typingイベントにデバウンスを追加:

```typescript
const typingTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);

const handleChange = useCallback(
  (event: ChangeEvent<HTMLTextAreaElement>) => {
    setText(event.target.value);

    // 500ms デバウンスで typing イベントを送信
    if (typingTimeoutRef.current) clearTimeout(typingTimeoutRef.current);
    typingTimeoutRef.current = setTimeout(() => {
      onTyping();
    }, 500);
  },
  [onTyping],
);
```

`useRef` のimportを追加（既にimportされているか確認すること）。

## Build Verification

```bash
cd application && pnpm run build
```

## Commit & PR

```bash
git add application/client/src/components/direct_message/DirectMessagePage.tsx
git commit -m "$(cat <<'EOF'
perf(dm): debounce typing indicator API calls

WSH-110: Every keystroke was triggering POST /typing with no debounce.
Added 500ms debounce to reduce network requests during fast typing.
EOF
)"
```

## Rollback
```bash
git checkout -- application/client/src/components/direct_message/DirectMessagePage.tsx
```
