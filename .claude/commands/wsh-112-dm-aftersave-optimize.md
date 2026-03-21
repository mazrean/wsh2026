# WSH-112: Optimize DirectMessage afterSave Hook

Category: Server
Estimated Impact: +20-35 pts
VRT Risk: Low
Affects: TBT (DM送信 flow, DM一覧, DM詳細)
Related Skill: wsh-dm-optimization

## Background Knowledge

Before starting, read the related skill for implementation details and pitfalls:
- Read `.claude/skills/wsh-dm-optimization/SKILL.md`

## Problem

DM送信 user flow scores TBT=0.00/25. The DirectMessage `afterSave` hook at `server/src/models/DirectMessage.ts:75-107` performs three heavy sequential DB operations on every message save:
1. `DirectMessage.findByPk()` — re-fetches the just-saved message (unnecessary)
2. `DirectMessageConversation.findByPk()` — uses defaultScope with full includes
3. `DirectMessage.count()` with JOIN — counts ALL unread messages across ALL conversations

This blocks the HTTP response for `/dm/:conversationId/messages` POST endpoint and also fires during `DirectMessage.update()` in the read endpoint.

## Changes

### File: `application/server/src/models/DirectMessage.ts`

Replace the afterSave hook (lines 75-107) with an optimized version:

```typescript
DirectMessage.addHook("afterSave", "onDmSaved", async (message) => {
  const data = message.get();

  // Use unscoped to avoid loading all messages via defaultScope
  const conversation = await DirectMessageConversation.unscoped().findByPk(data.conversationId);
  if (conversation == null) {
    return;
  }

  const receiverId =
    conversation.initiatorId === data.senderId
      ? conversation.memberId
      : conversation.initiatorId;

  // Emit message event immediately (don't block on count)
  eventhub.emit(`dm:conversation/${conversation.id}:message`, message);

  // Compute unread count with optimized query (no JOIN)
  // First get all conversation IDs for the receiver
  const receiverConversations = await DirectMessageConversation.unscoped().findAll({
    attributes: ["id"],
    where: {
      [Op.or]: [{ initiatorId: receiverId }, { memberId: receiverId }],
    },
    raw: true,
  });
  const conversationIds = receiverConversations.map((c: { id: string }) => c.id);

  const unreadCount = await DirectMessage.unscoped().count({
    where: {
      conversationId: { [Op.in]: conversationIds },
      senderId: { [Op.ne]: receiverId },
      isRead: false,
    },
  });

  eventhub.emit(`dm:unread/${receiverId}`, { unreadCount });
});
```

Key changes:
- **Remove `DirectMessage.findByPk()`** — use `message.get()` directly
- **Use `unscoped()` for conversation lookup** — avoids loading all messages
- **Emit message event before count** — unblocks the WebSocket notification
- **Replace JOIN-based count with two-step query** — first get conversation IDs, then count with WHERE IN (faster in SQLite)

### File: `application/server/src/routes/api/direct_message.ts`

Also optimize the same count pattern in the `/dm/:conversationId/read` endpoint (lines 267-282) and the `/dm/unread` WebSocket endpoint (lines 110-125):

For both occurrences, replace the `DirectMessage.count()` with JOIN pattern:

```typescript
// Replace this pattern wherever it appears:
const unreadCount = await DirectMessage.count({
  distinct: true,
  where: { senderId: { [Op.ne]: userId }, isRead: false },
  include: [{ association: "conversation", where: {...}, required: true }],
});

// With this optimized version:
const receiverConversations = await DirectMessageConversation.unscoped().findAll({
  attributes: ["id"],
  where: {
    [Op.or]: [{ initiatorId: userId }, { memberId: userId }],
  },
  raw: true,
});
const conversationIds = receiverConversations.map((c: { id: string }) => c.id);

const unreadCount = await DirectMessage.unscoped().count({
  where: {
    conversationId: { [Op.in]: conversationIds },
    senderId: { [Op.ne]: userId },
    isRead: false,
  },
});
```

## Build Verification

After making changes:
```bash
cd application && pnpm run build
```

Expected: Build succeeds with no errors.
If build fails: Ensure all imports (Op, DirectMessageConversation) are available in each file.

## Score Check (Scoring Tool)

1. Start the server:
   ```bash
   lsof -ti:3000 | xargs kill -9 2>/dev/null || true
   cd application && pnpm run start &
   timeout 60 bash -c 'until curl -s http://localhost:3000 > /dev/null 2>&1; do sleep 1; done'
   ```

2. Run scoring on DM targets:
   ```bash
   cd scoring-tool && pnpm start http://localhost:3000 --targetName "ユーザーフロー: DM送信"
   cd scoring-tool && pnpm start http://localhost:3000 --targetName "DM一覧ページを開く"
   cd scoring-tool && pnpm start http://localhost:3000 --targetName "DM詳細ページを開く"
   ```

3. Expect DM送信 TBT improvement from 0.00 to 15+. DM一覧/DM詳細 TBT should also improve.

## VRT Verification

This step is **mandatory**.

1. Run VRT:
   ```bash
   cd application/e2e && E2E_BASE_URL=http://wsh.localhost:1355 pnpm exec playwright test src/dm.test.ts
   ```

### If VRT Passes
Proceed to Commit & PR.

### If VRT Fails
1. This is a server-only change, VRT failure would indicate a logic error in the optimized queries.
2. Verify unread count calculation matches original behavior.
3. If unable to fix: `git checkout -- .`

## Commit & PR

```bash
git add -A
git commit -m "$(cat <<'EOF'
perf(dm): optimize DirectMessage afterSave hook and unread count queries

WSH-112: Optimize DirectMessage afterSave Hook
- Remove redundant findByPk re-fetch of just-saved message
- Use unscoped() for conversation lookup to avoid loading all messages
- Replace JOIN-based count with two-step query (conversation IDs + WHERE IN)
- Apply same optimization to /read endpoint and /unread WebSocket
Score delta: {score change}
VRT: PASS

Co-Authored-By: Claude Opus 4.6 (1M context) <noreply@anthropic.com>
EOF
)"
git push -u origin HEAD
gh pr create --repo mazrean/wsh2026 --title "perf(dm): optimize afterSave hook and unread count queries" --body "$(cat <<'EOF'
## WSH-112: Optimize DirectMessage afterSave Hook

**Category**: Server
**Estimated Impact**: +20-35 pts
**Affects**: TBT (DM送信, DM一覧, DM詳細)

## Changes
- Remove redundant `findByPk` re-fetch in afterSave hook
- Use `unscoped()` for conversation lookup
- Replace JOIN-based `DirectMessage.count()` with two-step query (faster in SQLite)
- Apply same optimization to `/read` endpoint and `/unread` WebSocket

## Scoring Results
{paste scoring tool output here}

## VRT
PASS — no visual regressions detected.

---
🤖 Generated with [Claude Code](https://claude.com/claude-code)
EOF
)"
```

## Rollback
```bash
git checkout -- .
```
