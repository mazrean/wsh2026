import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

import { BM25 } from "bayesian-bm25";
import Bluebird from "bluebird";
import { Router } from "express";
import httpErrors from "http-errors";
import kuromoji, { type IpadicFeatures, type Tokenizer } from "kuromoji";

import { QaSuggestion } from "@web-speed-hackathon-2026/server/src/models";
import { PUBLIC_PATH } from "@web-speed-hackathon-2026/server/src/paths";

export const crokRouter = Router();

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const response = fs.readFileSync(path.join(__dirname, "crok-response.md"), "utf-8");

// サーバー側でkuromojiトークナイザーを初期化
const tokenizerPromise = (async () => {
  const builder = Bluebird.promisifyAll(kuromoji.builder({ dicPath: path.join(PUBLIC_PATH, "dicts") }));
  return await builder.buildAsync() as Tokenizer<IpadicFeatures>;
})();

const STOP_POS = new Set(["助詞", "助動詞", "記号"]);

function extractTokens(tokens: IpadicFeatures[]): string[] {
  return tokens
    .filter((t) => t.surface_form !== "" && t.pos !== "" && !STOP_POS.has(t.pos))
    .map((t) => t.surface_form.toLowerCase());
}

function filterSuggestionsBM25(
  tokenizer: Tokenizer<IpadicFeatures>,
  candidates: string[],
  queryTokens: string[],
): string[] {
  if (queryTokens.length === 0) return [];

  const bm25 = new BM25({ k1: 1.2, b: 0.75 });
  const tokenizedCandidates = candidates.map((c) => extractTokens(tokenizer.tokenize(c)));
  bm25.index(tokenizedCandidates);

  const scores = bm25.getScores(queryTokens) as number[];
  const results = candidates.map((text, i) => ({ text, score: scores[i]! }));

  return results
    .filter((s) => s.score > 0)
    .sort((a, b) => a.score - b.score)
    .slice(-10)
    .map((s) => s.text);
}

crokRouter.get("/crok/suggestions", async (req, res) => {
  const q = typeof req.query.q === "string" ? req.query.q.trim() : "";
  const suggestions = await QaSuggestion.findAll({ logging: false });
  const candidates = suggestions.map((s) => s.question);

  if (!q) {
    res.header("Cache-Control", "public, s-maxage=3600, stale-while-revalidate=86400");
    res.json({ suggestions: candidates });
    return;
  }

  const tokenizer = await tokenizerPromise;
  const queryTokens = extractTokens(tokenizer.tokenize(q));
  const filtered = filterSuggestionsBM25(tokenizer, candidates, queryTokens);

  res.header("Cache-Control", "public, s-maxage=60, stale-while-revalidate=300");
  res.json({ suggestions: filtered, queryTokens });
});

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
  const CHUNK_SIZE = 5;

  const BATCH_SIZE = 20;
  for (let i = 0; i < lines.length; i += CHUNK_SIZE) {
    if (res.closed) break;

    const chunk = lines.slice(i, i + CHUNK_SIZE).join("\n");
    const text = i + CHUNK_SIZE < lines.length ? chunk + "\n" : chunk;
    const data = JSON.stringify({ text, done: false });
    res.write(`event: message\nid: ${messageId++}\ndata: ${data}\n\n`);

    // Yield every BATCH_SIZE chunks to let event loop breathe
    if ((i / CHUNK_SIZE) % BATCH_SIZE === BATCH_SIZE - 1 && i + CHUNK_SIZE < lines.length) {
      await new Promise((resolve) => setImmediate(resolve));
    }
  }

  if (!res.closed) {
    const data = JSON.stringify({ text: "", done: true });
    res.write(`event: message\nid: ${messageId}\ndata: ${data}\n\n`);
  }

  res.end();
});
