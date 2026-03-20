# WSH-034: Batch Crok AI SSE Streaming

Category: Server + Runtime
Estimated Impact: +20-25 pts
VRT Risk: Low
Affects: TBT, INP (ユーザーフロー: Crok AIチャット)
Related Skill: wsh-sse-optimization

## Background Knowledge

Before starting, read the related skill for implementation details and pitfalls:
- Read `.claude/skills/wsh-sse-optimization/SKILL.md`

## Problem

`application/server/src/routes/api/crok.ts:33-38` — Crok AI SSE endpoint streams the response **1 character at a time**. The response (`crok-response.md`) is ~5000+ characters, producing ~5000+ SSE events. Each event triggers:
1. EventSource `onmessage` callback
2. JSON.parse
3. React `setContent()` → full re-render
4. react-markdown + rehype-katex + syntax-highlighter re-parse

This causes TBT=0 in the Crok AI user flow scoring.

## Changes

### File: `application/server/src/routes/api/crok.ts`

Replace the character-by-character loop with chunk-based streaming:

```typescript
// Before (line 33-38):
for (const char of response) {
  if (res.closed) break;
  const data = JSON.stringify({ text: char, done: false });
  res.write(`event: message\nid: ${messageId++}\ndata: ${data}\n\n`);
}

// After:
const CHUNK_SIZE = 50;
const chars = Array.from(response); // handle multi-byte chars correctly
for (let i = 0; i < chars.length; i += CHUNK_SIZE) {
  if (res.closed) break;
  const chunk = chars.slice(i, i + CHUNK_SIZE).join("");
  const data = JSON.stringify({ text: chunk, done: false });
  res.write(`event: message\nid: ${messageId++}\ndata: ${data}\n\n`);
}
```

**Important**: Use `Array.from(response)` to iterate by Unicode codepoints, not bytes. This prevents breaking multi-byte characters (Japanese text, emoji, math symbols).

No client-side changes needed — `useSSE` already concatenates `data.text` to `prevContent`.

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

2. Run scoring tool for Crok AI:
   ```bash
   cd scoring-tool && pnpm start --applicationUrl http://wsh.localhost:1355 --targetName "ユーザーフロー: Crok AIチャット"
   ```

3. Expected: TBT should improve from 0 to 15+ points.

## VRT Verification

```bash
cd application/e2e && E2E_BASE_URL=http://wsh.localhost:1355 pnpm exec playwright test src/crok-chat.test.ts
```

### If VRT Passes
Proceed to Commit & PR.

### If VRT Fails
1. Verify the final rendered content is identical — only delivery speed changed
2. If timing-related: the test may capture an intermediate state. Check if test waits for completion
3. If unable to fix: `git checkout -- .`

## Commit & PR

### 1. Commit
```bash
git add application/server/src/routes/api/crok.ts
git commit -m "$(cat <<'EOF'
perf(crok): batch SSE streaming to 50-char chunks

WSH-034: Reduces ~5000 SSE events to ~100 by batching characters.
Each event was triggering a full React re-render with markdown parsing.
Score delta: {score change}
VRT: PASS
EOF
)"
```

### 2. Push and Create PR
```bash
git push -u origin HEAD
gh pr create --title "perf: batch Crok AI SSE streaming" --body "$(cat <<'EOF'
## WSH-034: Batch Crok AI SSE Streaming

**Category**: Server + Runtime
**Estimated Impact**: +20-25 pts
**Affects**: TBT, INP (Crok AI user flow)

## Changes
- Replaced char-by-char SSE emission with 50-character chunks
- Reduces ~5000 events to ~100, cutting React re-renders by 50x
- No client-side changes needed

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
git checkout -- application/server/src/routes/api/crok.ts
```
