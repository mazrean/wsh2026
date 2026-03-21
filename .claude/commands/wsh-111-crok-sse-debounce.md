# WSH-111: Debounce Crok AI SSE State Updates

Category: Runtime
Estimated Impact: +15-25 pts
VRT Risk: Low
Affects: TBT (Crok AIチャット user flow)
Related Skill: wsh-crok-render-optimization

## Background Knowledge

Before starting, read the related skill for implementation details and pitfalls:
- Read `.claude/skills/wsh-crok-render-optimization/SKILL.md`

## Problem

The Crok AI chat user flow scores TBT=0.00/25. The server at `server/src/routes/api/crok.ts:37-44` sends ALL SSE chunks in a synchronous for loop with no delays. The client `useSSE` hook at `client/src/hooks/use_sse.ts:59` calls `setContent()` on every SSE message, causing a burst of React renders. Each render triggers `<Markdown>` full re-parse with rehypeKatex and remarkGfm plugins.

## Changes

### File: `application/client/src/hooks/use_sse.ts`

Debounce `setContent` using `requestAnimationFrame` so React only renders once per frame:

1. Add a `rafRef` to track the pending animation frame:
   ```typescript
   const rafRef = useRef<number | null>(null);
   ```

2. In the `start` callback, replace the direct `setContent(newContent)` call (around line 59) with rAF-debounced version:
   ```typescript
   eventSource.onmessage = (event) => {
     const data = JSON.parse(event.data) as T;

     const isDone = options.onDone?.(data) ?? false;
     if (isDone) {
       // Cancel pending rAF and flush final content
       if (rafRef.current !== null) {
         cancelAnimationFrame(rafRef.current);
         rafRef.current = null;
       }
       setContent(contentRef.current);
       options.onComplete?.(contentRef.current);
       stop();
       return;
     }

     const newContent = options.onMessage(data, contentRef.current);
     contentRef.current = newContent;

     // Debounce: only update React state once per animation frame
     if (rafRef.current === null) {
       rafRef.current = requestAnimationFrame(() => {
         rafRef.current = null;
         setContent(contentRef.current);
       });
     }
   };
   ```

3. In the `stop` callback, clean up the rAF:
   ```typescript
   const stop = useCallback(() => {
     if (rafRef.current !== null) {
       cancelAnimationFrame(rafRef.current);
       rafRef.current = null;
     }
     if (eventSourceRef.current) {
       eventSourceRef.current.close();
       eventSourceRef.current = null;
     }
     setIsStreaming(false);
   }, []);
   ```

4. In the `reset` callback, also clean up the rAF (stop already handles it since reset calls stop).

### File: `application/server/src/routes/api/crok.ts`

Add event loop yielding between chunk writes to spread SSE events over time:

1. Change the for loop (line 37-44) to yield between chunks:
   ```typescript
   for (let i = 0; i < lines.length; i += CHUNK_SIZE) {
     if (res.closed) break;

     const chunk = lines.slice(i, i + CHUNK_SIZE).join("\n");
     const text = i + CHUNK_SIZE < lines.length ? chunk + "\n" : chunk;
     const data = JSON.stringify({ text, done: false });
     res.write(`event: message\nid: ${messageId++}\ndata: ${data}\n\n`);

     // Yield event loop to spread chunks over time
     if (i + CHUNK_SIZE < lines.length) {
       await new Promise(resolve => setImmediate(resolve));
     }
   }
   ```

### File: `application/client/src/components/crok/ChatMessage.tsx`

Wrap ChatMessage with React.memo to prevent completed messages from re-rendering:

1. Add `React.memo` import (or use `memo` from react)
2. Wrap the export:
   ```typescript
   export const ChatMessage = memo(({ message }: Props) => {
     if (message.role === "user") {
       return <UserMessage content={message.content} />;
     }
     return <AssistantMessage content={message.content} />;
   });
   ```

## Build Verification

After making changes:
```bash
cd application && pnpm run build
```

Expected: Build succeeds with no errors.
If build fails: Check import of `memo` from react and ensure rAF ref type is correct.

## Score Check (Scoring Tool)

After build verification passes, measure the score impact using the in-repo scoring tool.

1. Start the server (kill any existing process first):
   ```bash
   lsof -ti:3000 | xargs kill -9 2>/dev/null || true
   cd application && pnpm run start &
   timeout 60 bash -c 'until curl -s http://localhost:3000 > /dev/null 2>&1; do sleep 1; done'
   ```

2. Run scoring tool on affected targets:
   ```bash
   cd scoring-tool && pnpm start http://localhost:3000 --targetName "ユーザーフロー: Crok AIチャット"
   ```

3. **Compare scores** against baseline (TBT=0.00/25). Expect significant improvement.

## VRT Verification

This step is **mandatory**. Do not skip.

1. Run VRT:
   ```bash
   cd application/e2e && E2E_BASE_URL=http://wsh.localhost:1355 pnpm exec playwright test src/crok-chat.test.ts
   ```

### If VRT Passes

Proceed to Commit & PR.

### If VRT Fails
1. Open the report: `cd application/e2e && pnpm exec playwright show-report`
2. The rAF debounce should not affect final rendered content. If VRT fails, check that the final `setContent` in the `isDone` handler properly flushes all content.
3. After fixing, re-run scoring then VRT.
4. If unable to fix: revert with `git checkout -- .`

## Commit & PR

After both scoring and VRT pass:

```bash
git add -A
git commit -m "$(cat <<'EOF'
perf(crok): debounce SSE state updates with requestAnimationFrame

WSH-111: Debounce Crok AI SSE State Updates
- Client: rAF-debounce setContent in useSSE to render once per frame
- Server: yield event loop between SSE chunks with setImmediate
- Memoize ChatMessage to prevent completed messages re-rendering
Score delta: {score change}
VRT: PASS

Co-Authored-By: Claude Opus 4.6 (1M context) <noreply@anthropic.com>
EOF
)"
git push -u origin HEAD
gh pr create --repo mazrean/wsh2026 --title "perf(crok): debounce SSE state updates with rAF" --body "$(cat <<'EOF'
## WSH-111: Debounce Crok AI SSE State Updates

**Category**: Runtime
**Estimated Impact**: +15-25 pts
**Affects**: TBT (Crok AIチャット user flow)

## Changes
- Client `useSSE`: debounce `setContent` with `requestAnimationFrame` to render once per frame instead of once per SSE event
- Server `crok.ts`: yield event loop between SSE chunk writes with `setImmediate`
- `ChatMessage`: wrap with `React.memo` to prevent completed messages from re-rendering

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

If this optimization causes unfixable issues:
```bash
git checkout -- .
```
