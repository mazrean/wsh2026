# WSH-118: Add Controlled Delays to Crok SSE Streaming

Category: Server
Estimated Impact: +5-10 pts (complements WSH-111)
VRT Risk: Low
Affects: TBT (Crok AIチャット user flow)
Related Skill: wsh-crok-render-optimization

## Background Knowledge

Before starting, read the related skill:
- Read `.claude/skills/wsh-crok-render-optimization/SKILL.md`

## Problem

Even with client-side rAF debouncing (WSH-111), the server at `server/src/routes/api/crok.ts:37-44` sends ALL SSE chunks in one synchronous burst. This means the browser receives a massive data payload and must process all EventSource events in rapid succession, creating one long task.

By spreading chunks over time with small delays, we reduce the per-frame processing load.

## Changes

### File: `application/server/src/routes/api/crok.ts`

Replace the synchronous for loop with an async version that yields between batches:

```typescript
// Current:
for (let i = 0; i < lines.length; i += CHUNK_SIZE) {
  if (res.closed) break;
  const chunk = lines.slice(i, i + CHUNK_SIZE).join("\n");
  const text = i + CHUNK_SIZE < lines.length ? chunk + "\n" : chunk;
  const data = JSON.stringify({ text, done: false });
  res.write(`event: message\nid: ${messageId++}\ndata: ${data}\n\n`);
}

// Optimized: send in larger batches with setImmediate yields
const BATCH_SIZE = 20; // Send 20 chunks, then yield
for (let i = 0; i < lines.length; i += CHUNK_SIZE) {
  if (res.closed) break;

  const chunk = lines.slice(i, i + CHUNK_SIZE).join("\n");
  const text = i + CHUNK_SIZE < lines.length ? chunk + "\n" : chunk;
  const data = JSON.stringify({ text, done: false });
  res.write(`event: message\nid: ${messageId++}\ndata: ${data}\n\n`);

  // Yield every BATCH_SIZE chunks to let event loop breathe
  if ((i / CHUNK_SIZE) % BATCH_SIZE === BATCH_SIZE - 1 && i + CHUNK_SIZE < lines.length) {
    await new Promise(resolve => setImmediate(resolve));
  }
}
```

This sends data in bursts of 20 chunks (100 lines), then yields the event loop, then continues. Total response time increases negligibly but client-side TBT decreases.

## Build Verification

```bash
cd application && pnpm run build
```

## Score Check (Scoring Tool)

1. Start server:
   ```bash
   lsof -ti:3000 | xargs kill -9 2>/dev/null || true
   cd application && pnpm run start &
   timeout 60 bash -c 'until curl -s http://localhost:3000 > /dev/null 2>&1; do sleep 1; done'
   ```

2. Run scoring:
   ```bash
   cd scoring-tool && pnpm start http://localhost:3000 --targetName "ユーザーフロー: Crok AIチャット"
   ```

## VRT Verification

```bash
cd application/e2e && E2E_BASE_URL=http://wsh.localhost:1355 pnpm exec playwright test src/crok-chat.test.ts
```

### If VRT Fails
Server-only change, VRT failure unlikely. If it happens, the delay might cause test timeout — increase VRT test timeout or reduce BATCH_SIZE.

## Commit & PR

```bash
git add -A
git commit -m "$(cat <<'EOF'
perf(crok): add controlled delays to SSE streaming for reduced client TBT

WSH-118: Add Controlled Delays to Crok SSE Streaming
Score delta: {score change}
VRT: PASS

Co-Authored-By: Claude Opus 4.6 (1M context) <noreply@anthropic.com>
EOF
)"
git push -u origin HEAD
gh pr create --repo mazrean/wsh2026 --title "perf(crok): add controlled delays to SSE streaming" --body "$(cat <<'EOF'
## WSH-118: Add Controlled Delays to Crok SSE Streaming

**Category**: Server
**Estimated Impact**: +5-10 pts
**Affects**: TBT (Crok AIチャット)

## Changes
- Yield event loop every 20 chunks in Crok SSE endpoint
- Spreads client-side event processing over multiple frames

## Scoring Results
{paste scoring tool output here}

## VRT
PASS

---
🤖 Generated with [Claude Code](https://claude.com/claude-code)
EOF
)"
```

## Rollback
```bash
git checkout -- .
```
