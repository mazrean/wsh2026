import { Comment, Post, User } from "@web-speed-hackathon-2026/server/src/models";

type SSRData = Record<string, unknown>;

const LIMIT = 10;

export async function prefetchSSRData(url: string): Promise<SSRData> {
  const data: SSRData = {};
  const pathname = url.split("?")[0]!;

  try {
    if (pathname === "/") {
      const posts = await Post.findAll({ limit: LIMIT, offset: 0 });
      data[`/api/v1/posts?limit=${LIMIT}&offset=0`] = posts;
    }

    const postMatch = pathname.match(/^\/posts\/([^/]+)$/);
    if (postMatch) {
      const postId = postMatch[1]!;
      const post = await Post.findByPk(postId);
      if (post) {
        data[`/api/v1/posts/${postId}`] = post;
        const comments = await Comment.findAll({
          where: { postId },
          limit: LIMIT,
          offset: 0,
        });
        data[`/api/v1/posts/${postId}/comments?limit=${LIMIT}&offset=0`] = comments;
      }
    }

    const userMatch = pathname.match(/^\/users\/([^/]+)$/);
    if (userMatch) {
      const username = userMatch[1]!;
      const user = await User.findOne({ where: { username } });
      if (user) {
        data[`/api/v1/users/${username}`] = user;
        const posts = await Post.findAll({
          where: { userId: user.get("id") as string },
          limit: LIMIT,
          offset: 0,
        });
        data[`/api/v1/users/${username}/posts?limit=${LIMIT}&offset=0`] = posts;
      }
    }
  } catch (e) {
    console.error("SSR prefetch error:", e);
  }

  return data;
}
