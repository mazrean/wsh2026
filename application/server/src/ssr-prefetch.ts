import { Op } from "sequelize";

import { Comment, Post, User } from "@web-speed-hackathon-2026/server/src/models";
import { parseSearchQuery } from "@web-speed-hackathon-2026/server/src/utils/parse_search_query.js";

type SSRData = Record<string, unknown>;

const LIMIT = 10;
const SSR_HOME_LIMIT = 5;

export async function prefetchSSRData(url: string): Promise<SSRData> {
  const data: SSRData = {};
  const [pathname, queryString] = url.split("?") as [string, string | undefined];
  const params = new URLSearchParams(queryString ?? "");

  try {
    if (pathname === "/") {
      const posts = await Post.findAll({ limit: SSR_HOME_LIMIT, offset: 0 });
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

    if (pathname === "/search") {
      const query = params.get("q");
      if (query && query.trim() !== "") {
        const { keywords, sinceDate, untilDate } = parseSearchQuery(query);
        if (keywords || sinceDate || untilDate) {
          const searchTerm = keywords ? `%${keywords}%` : null;
          const dateConditions: Record<symbol, Date>[] = [];
          if (sinceDate) {
            dateConditions.push({ [Op.gte]: sinceDate });
          }
          if (untilDate) {
            dateConditions.push({ [Op.lte]: untilDate });
          }
          const dateWhere =
            dateConditions.length > 0 ? { createdAt: Object.assign({}, ...dateConditions) } : {};

          const whereClause = searchTerm
            ? {
                [Op.and]: [
                  dateWhere,
                  {
                    [Op.or]: [
                      { text: { [Op.like]: searchTerm } },
                      { "$user.username$": { [Op.like]: searchTerm } },
                      { "$user.name$": { [Op.like]: searchTerm } },
                    ],
                  },
                ],
              }
            : dateWhere;

          const posts = await Post.findAll({
            where: whereClause,
            limit: LIMIT,
            offset: 0,
            subQuery: false,
          });

          const encodedQuery = encodeURIComponent(query);
          data[`/api/v1/search?q=${encodedQuery}&limit=${LIMIT}&offset=0`] = posts;
        }
      }
    }
  } catch (e) {
    console.error("SSR prefetch error:", e);
  }

  return data;
}
