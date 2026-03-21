import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { Transform } from "node:stream";

import type { Request, Response } from "express";

import { User } from "@web-speed-hackathon-2026/server/src/models";
import { CLIENT_DIST_PATH } from "./paths";
import { prefetchSSRData } from "./ssr-prefetch";

let headContent = "";
let scriptTags = "";
let preloadHints = "";

function inlineCss(head: string): string {
  return head.replace(
    /<link[^>]+href="([^"]+\.css)"[^>]*>/g,
    (_match, href: string) => {
      const cssPath = path.join(CLIENT_DIST_PATH, href.replace(/^\//, ""));
      if (fs.existsSync(cssPath)) {
        let css = fs.readFileSync(cssPath, "utf-8");
        // Rewrite relative URLs to absolute based on the CSS file's directory
        const cssDir = href.substring(0, href.lastIndexOf("/") + 1);
        css = css.replace(/url\((?!['"]?(?:data:|https?:|\/))(['"]?)([^'")]+)\1\)/g, (_m, quote: string, url: string) => {
          return `url(${quote}${cssDir}${url}${quote})`;
        });
        return `<style>${css}</style>`;
      }
      return _match;
    },
  );
}

function loadAssets(): void {
  const indexHtmlPath = path.join(CLIENT_DIST_PATH, "index.html");
  if (!fs.existsSync(indexHtmlPath)) {
    return;
  }

  const html = fs.readFileSync(indexHtmlPath, "utf-8");

  const headMatch = html.match(/<head>([\s\S]*?)<\/head>/);
  headContent = inlineCss(headMatch?.[1] ?? "");

  const bodyMatch = html.match(/<body[^>]*>([\s\S]*?)<\/body>/);
  if (bodyMatch) {
    const bodyContent = bodyMatch[1] ?? "";
    const scripts = bodyContent.match(/<script[\s\S]*?<\/script>/g);
    scriptTags = scripts ? scripts.join("") : "";
  }

  // スクリプトタグからsrcを抽出してpreloadヒントを生成
  const scriptSrcs = scriptTags.match(/src="([^"]+)"/g) || [];
  preloadHints = scriptSrcs
    .map((match) => {
      const src = match.replace(/^src="/, "").replace(/"$/, "");
      return `<link rel="preload" href="${src}" as="script">`;
    })
    .join("");
}

loadAssets();

type SSRData = Record<string, unknown>;

type RenderAppFn = (
  url: string,
  ssrData: SSRData,
  onShellReady: (result: { pipe: (dest: NodeJS.WritableStream) => void; abort: () => void }) => void,
  onShellError: (error: unknown) => void,
  onError: (error: unknown) => void,
  options?: { activeUser?: unknown },
) => { abort: () => void };

let renderAppFn: RenderAppFn | null = null;

async function loadSSRBundle() {
  try {
    const ssrBundlePath = path.join(CLIENT_DIST_PATH, "ssr", "entry-ssr.mjs");
    if (!fs.existsSync(ssrBundlePath)) {
      return;
    }
    const ssrModule = await import(ssrBundlePath);
    renderAppFn = ssrModule.renderApp;
    console.log("SSR: bundle loaded");
  } catch (e) {
    console.error("SSR: failed to load bundle:", e);
  }
}

const ssrReady = loadSSRBundle();

function sendFallback(res: Response): void {
  const fallbackPath = path.join(CLIENT_DIST_PATH, "index.html");
  if (fs.existsSync(fallbackPath)) {
    res.setHeader("Content-Type", "text/html; charset=utf-8");
    fs.createReadStream(fallbackPath).pipe(res);
  } else {
    res.status(500).send("SSR assets not found");
  }
}

export async function renderApp(req: Request, res: Response): Promise<void> {
  await ssrReady;

  if (!headContent) {
    loadAssets();
  }

  if (!headContent || !renderAppFn) {
    sendFallback(res);
    return;
  }

  let activeUser = null;
  if (req.session.userId) {
    try {
      const user = await User.findByPk(req.session.userId);
      if (user) {
        activeUser = user.toJSON();
      }
    } catch {
      // ignore — render without user
    }
  }

  const ssrData = await prefetchSSRData(req.url);

  const clientSSRData = { ...ssrData, ...(activeUser ? { __activeUser__: activeUser } : {}) };
  const ssrDataJson = Object.keys(clientSSRData).length > 0 ? JSON.stringify(clientSSRData).replace(/</g, "\\u003c") : "";
  const ssrDataScript = ssrDataJson ? `<script>window.__SSR_DATA__=${ssrDataJson}</script>` : "";

  const isAuthenticated = !!req.session.userId;

  // ETag: hash of URL + SSR data (weak, since streaming may vary slightly)
  const etagSource = `${req.url}:${ssrDataJson}:${isAuthenticated ? req.session.userId : "anon"}`;
  const etag = `W/"${crypto.createHash("md5").update(etagSource).digest("hex")}"`;

  // Conditional request: return 304 if ETag matches
  const ifNoneMatch = req.headers["if-none-match"];
  if (ifNoneMatch === etag) {
    res.status(304).end();
    return;
  }

  const timeoutId = setTimeout(() => {
    handle.abort();
  }, 5000);

  const handle = renderAppFn(
    req.url,
    ssrData,
    ({ pipe }) => {
      clearTimeout(timeoutId);
      res.setHeader("Content-Type", "text/html; charset=utf-8");
      res.setHeader("ETag", etag);
      res.setHeader("Vary", "Cookie");

      if (isAuthenticated) {
        res.setHeader("Cache-Control", "private, no-cache");
      } else {
        res.setHeader("Cache-Control", "public, s-maxage=60, stale-while-revalidate=120");
      }
      res.write(
        `<!doctype html><html lang="ja"><head>${preloadHints}${headContent}</head><body class="bg-cax-canvas text-cax-text"><div id="app">`,
      );

      const transform = new Transform({
        transform(chunk, _encoding, callback) {
          callback(null, chunk);
        },
        flush(callback) {
          this.push(`</div>${ssrDataScript}${scriptTags}</body></html>`);
          callback();
        },
      });

      pipe(transform);
      transform.pipe(res);
    },
    () => {
      clearTimeout(timeoutId);
      sendFallback(res);
    },
    (error) => {
      console.error("SSR render error:", error);
    },
    { activeUser },
  );
}
