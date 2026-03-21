import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

import { Router } from "express";
import httpErrors from "http-errors";

import { QaSuggestion } from "@web-speed-hackathon-2026/server/src/models";

export const crokRouter = Router();

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const response = fs.readFileSync(path.join(__dirname, "crok-response.md"), "utf-8");

crokRouter.get("/crok/suggestions", async (_req, res) => {
  const suggestions = await QaSuggestion.findAll({ logging: false });
  res.header("Cache-Control", "public, s-maxage=3600, stale-while-revalidate=86400");
  res.json({ suggestions: suggestions.map((s) => s.question) });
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
