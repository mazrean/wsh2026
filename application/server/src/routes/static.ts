import { Router } from "express";
import serveStatic from "serve-static";

import {
  CLIENT_DIST_PATH,
  PUBLIC_PATH,
  UPLOAD_PATH,
} from "@web-speed-hackathon-2026/server/src/paths";
import { renderApp } from "@web-speed-hackathon-2026/server/src/ssr";

export const staticRouter = Router();

staticRouter.use(
  serveStatic(UPLOAD_PATH, {
    etag: true,
    lastModified: true,
    maxAge: "1y",
  }),
);

staticRouter.use(
  serveStatic(PUBLIC_PATH, {
    etag: true,
    lastModified: true,
    maxAge: "1y",
  }),
);

staticRouter.use(
  serveStatic(CLIENT_DIST_PATH, {
    etag: true,
    lastModified: true,
    maxAge: "1y",
    index: false,
  }),
);

// SSR: ファイルが見つからないリクエストはReact SSRで処理
staticRouter.use((req, res, next) => {
  // API リクエストや静的ファイルはスキップ
  if (req.method !== "GET" && req.method !== "HEAD") {
    return next();
  }
  const accept = req.headers.accept || "";
  if (!accept.includes("text/html")) {
    return next();
  }

  renderApp(req, res).catch(next);
});
