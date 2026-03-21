# WSH-108: Chunk Crok AI SSE Response

Category: Server + Client
Estimated Impact: +15-25 pts (Crok AI TBT 0→15+)
VRT Risk: Low
Affects: TBT (ユーザーフロー: Crok AIチャット)

## Problem

`crok.ts` で306行のMarkdownレスポンスを**1つのSSEチャンクとして丸ごと送信**している。クライアントはこの巨大な文字列を受信すると、`react-markdown` + `rehype-katex` + `remark-math` + `remark-gfm` で**メインスレッドで一気にパース・レンダリング**する。

`useDeferredValue` は使われているが、1チャンクで全文が来るため、遅延効果がない。

### 現在のコード

**`server/src/routes/api/crok.ts:21-44`:**
```typescript
crokRouter.get("/crok", async (req, res) => {
  // ...
  res.flushHeaders();

  if (!res.closed) {
    const data = JSON.stringify({ text: response, done: false });
    res.write(`event: message\nid: ${messageId++}\ndata: ${data}\n\n`);
  }

  if (!res.closed) {
    const data = JSON.stringify({ text: "", done: true });
    res.write(`event: message\nid: ${messageId}\ndata: ${data}\n\n`);
  }

  res.end();
});
```

**`client/src/hooks/use_sse.ts:57-59`:**
```typescript
const newContent = options.onMessage(data, contentRef.current);
contentRef.current = newContent;
setContent(newContent); // 全文受信時に巨大なMarkdownを一気にsetState
```

## Changes

### File: `server/src/routes/api/crok.ts`

レスポンスを行単位で小チャンクに分割して送信:

```typescript
crokRouter.get("/crok", async (req, res) => {
  if (req.session.userId === undefined) {
    throw new httpErrors.Unauthorized();
  }

  res.setHeader("Content-Type", "text/event-stream");
  res.setHeader("Cache-Control", "no-cache");
  res.setHeader("Connection", "keep-alive");
  res.flushHeaders();

  let messageId = 0;

  // 行単位で分割して送信
  const lines = response.split("\n");
  const CHUNK_SIZE = 5; // 5行ずつ送信

  for (let i = 0; i < lines.length; i += CHUNK_SIZE) {
    if (res.closed) break;

    const chunk = lines.slice(i, i + CHUNK_SIZE).join("\n");
    // 最後のチャンク以外は改行を付加
    const text = i + CHUNK_SIZE < lines.length ? chunk + "\n" : chunk;
    const data = JSON.stringify({ text, done: false });
    res.write(`event: message\nid: ${messageId++}\ndata: ${data}\n\n`);
  }

  if (!res.closed) {
    const data = JSON.stringify({ text: "", done: true });
    res.write(`event: message\nid: ${messageId}\ndata: ${data}\n\n`);
  }

  res.end();
});
```

**注意:** `CHUNK_SIZE` は調整可能。大きすぎるとTBTが悪化、小さすぎるとSSEオーバーヘッドが増える。5行は良いバランス。

### Client side: 変更不要

クライアント側の `useSSE` は既にチャンクを `prevContent + data.text` で蓄積する設計になっている（`CrokContainer.tsx:18-19`）。`useDeferredValue` がチャンク単位で描画を遅延させるので、チャンク分割するだけでTBTが大幅改善する。

## Build Verification

```bash
cd application && pnpm run build
```

## Manual Verification

1. ログインして Crok AI ページを開く
2. メッセージを送信
3. レスポンスが**段階的に表示される**ことを確認（一気に全文ではなく、少しずつ増える）
4. DevTools Network → EventStream タブで複数のSSEイベントが確認できること

## Commit & PR

```bash
git add application/server/src/routes/api/crok.ts
git commit -m "$(cat <<'EOF'
perf(crok): split SSE response into line-based chunks

WSH-108: Full 306-line markdown response was sent as a single SSE
event, causing react-markdown + rehype-katex to block the main
thread. Now sends 5 lines per chunk, allowing useDeferredValue to
spread rendering across frames.
EOF
)"
```

## Rollback
```bash
git checkout -- application/server/src/routes/api/crok.ts
```
