# WSH-105: Remove individualHooks from DM Read Endpoint

Category: Server
Estimated Impact: +15-25 pts (DM送信TBT 0→15+, DM詳細TBT改善)
VRT Risk: None
Affects: TBT (ユーザーフロー: DM送信, DM詳細ページ)

## Problem

`POST /dm/:conversationId/read` で `DirectMessage.update()` に `individualHooks: true` を指定している。これにより未読メッセージN件それぞれに `afterSave` フックが個別実行される。

### afterSave フックの中身（`DirectMessage.ts:75-107`）:
1. `DirectMessage.findByPk(message.id)` — 1クエリ
2. `DirectMessageConversation.findByPk(conversationId)` — 1クエリ
3. `DirectMessage.count({ ... include: [conversation] })` — 重い集約クエリ
4. `eventhub.emit()` × 2

**未読50件 → 50 × 3 = 150クエリ + 100イベント発行**。これがDM送信フローのTBTを0にしている。

### 現在のコード

**`server/src/routes/api/direct_message.ts:260-266`:**
```typescript
await DirectMessage.update(
  { isRead: true },
  {
    where: { conversationId: conversation.id, senderId: peerId, isRead: false },
    individualHooks: true,  // ← これが問題
  },
);
```

**`server/src/models/DirectMessage.ts:75-107`:**
```typescript
DirectMessage.addHook("afterSave", "onDmSaved", async (message) => {
  const directMessage = await DirectMessage.findByPk(message.get().id);
  const conversation = await DirectMessageConversation.findByPk(directMessage?.conversationId);
  // ...
  const unreadCount = await DirectMessage.count({ ... }); // 重い！
  eventhub.emit(`dm:conversation/${conversation.id}:message`, directMessage);
  eventhub.emit(`dm:unread/${receiverId}`, { unreadCount });
});
```

## Changes

### File: `server/src/routes/api/direct_message.ts`

`individualHooks: true` を削除し、一括更新後に1回だけイベントを発行:

```typescript
directMessageRouter.post("/dm/:conversationId/read", async (req, res) => {
  if (req.session.userId === undefined) {
    throw new httpErrors.Unauthorized();
  }

  const conversation = await DirectMessageConversation.findOne({
    where: {
      id: req.params.conversationId,
      [Op.or]: [{ initiatorId: req.session.userId }, { memberId: req.session.userId }],
    },
  });
  if (conversation === null) {
    throw new httpErrors.NotFound();
  }

  const peerId =
    conversation.initiatorId !== req.session.userId
      ? conversation.initiatorId
      : conversation.memberId;

  // individualHooks を削除して一括更新
  await DirectMessage.update(
    { isRead: true },
    {
      where: { conversationId: conversation.id, senderId: peerId, isRead: false },
    },
  );

  // 一括更新後に1回だけ未読数を計算してイベント発行
  const unreadCount = await DirectMessage.count({
    distinct: true,
    where: {
      senderId: { [Op.ne]: req.session.userId },
      isRead: false,
    },
    include: [
      {
        association: "conversation",
        where: {
          [Op.or]: [{ initiatorId: req.session.userId }, { memberId: req.session.userId }],
        },
        required: true,
      },
    ],
  });

  eventhub.emit(`dm:unread/${req.session.userId}`, { unreadCount });

  return res.status(200).type("application/json").send({});
});
```

**注意:** `afterSave` フック自体は新規メッセージ作成時にも使われるので、フック自体は削除しない。`/read` エンドポイントからの呼び出しだけを `individualHooks: false`（デフォルト）にする。

## Build Verification

```bash
cd application && pnpm run build
```

## Manual Verification

1. ログインしてDMページを開く
2. 相手からのメッセージを読む（既読にする）
3. サーバーログで大量のクエリが走っていないことを確認
4. メッセージ送信後、相手側の未読カウントが正しく更新されることを確認

## Commit & PR

```bash
git add application/server/src/routes/api/direct_message.ts
git commit -m "$(cat <<'EOF'
perf(dm): remove individualHooks from read endpoint

WSH-105: DirectMessage.update with individualHooks:true was firing
afterSave hook (with 3 queries each) for every unread message.
50 unreads = 150 queries. Changed to bulk update with a single
unread count query afterward.
EOF
)"
```

## Rollback
```bash
git checkout -- application/server/src/routes/api/direct_message.ts
```
