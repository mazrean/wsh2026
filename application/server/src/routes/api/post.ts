import { Router } from "express";
import httpErrors from "http-errors";

import { Comment, Post } from "@web-speed-hackathon-2026/server/src/models";
import { POST_LIST_INCLUDE, POST_LIST_ORDER } from "@web-speed-hackathon-2026/server/src/models/Post";

export const postRouter = Router();

postRouter.get("/posts", async (req, res) => {
  const posts = await Post.unscoped().findAll({
    limit: req.query["limit"] != null ? Number(req.query["limit"]) : undefined,
    offset: req.query["offset"] != null ? Number(req.query["offset"]) : undefined,
    attributes: { exclude: ["userId", "movieId", "soundId"] },
    include: POST_LIST_INCLUDE,
    order: POST_LIST_ORDER,
  });

  res.header("Cache-Control", "public, s-maxage=60, stale-while-revalidate=120");
  return res.status(200).type("application/json").send(posts);
});

postRouter.get("/posts/:postId", async (req, res) => {
  const post = await Post.findByPk(req.params.postId);

  if (post === null) {
    throw new httpErrors.NotFound();
  }

  res.header("Cache-Control", "public, s-maxage=300, stale-while-revalidate=600");
  return res.status(200).type("application/json").send(post);
});

postRouter.get("/posts/:postId/comments", async (req, res) => {
  const posts = await Comment.findAll({
    limit: req.query["limit"] != null ? Number(req.query["limit"]) : undefined,
    offset: req.query["offset"] != null ? Number(req.query["offset"]) : undefined,
    where: {
      postId: req.params.postId,
    },
  });

  res.header("Cache-Control", "public, s-maxage=60, stale-while-revalidate=120");
  return res.status(200).type("application/json").send(posts);
});

postRouter.post("/posts", async (req, res) => {
  if (req.session.userId === undefined) {
    throw new httpErrors.Unauthorized();
  }

  const post = await Post.create(
    {
      ...req.body,
      userId: req.session.userId,
    },
    {
      include: [
        {
          association: "images",
          through: { attributes: [] },
        },
        { association: "movie" },
      ],
    },
  );

  return res.status(200).type("application/json").send(post);
});
