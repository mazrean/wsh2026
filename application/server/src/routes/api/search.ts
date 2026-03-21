import Bluebird from "bluebird";
import { Router } from "express";
import kuromoji, { type IpadicFeatures, type Tokenizer } from "kuromoji";
import analyze from "negaposi-analyzer-ja";
import path from "node:path";
import { Op } from "sequelize";

import { Post } from "@web-speed-hackathon-2026/server/src/models";
import { POST_LIST_INCLUDE, POST_LIST_ORDER } from "@web-speed-hackathon-2026/server/src/models/Post";
import { parseSearchQuery } from "@web-speed-hackathon-2026/server/src/utils/parse_search_query.js";

let cachedTokenizer: Tokenizer<IpadicFeatures> | null = null;

async function getTokenizer(): Promise<Tokenizer<IpadicFeatures>> {
  if (cachedTokenizer) {
    return cachedTokenizer;
  }
  const dicPath = path.resolve(import.meta.dirname, "../../../../server/node_modules/kuromoji/dict");
  const builder = Bluebird.promisifyAll(kuromoji.builder({ dicPath }));
  cachedTokenizer = await builder.buildAsync();
  return cachedTokenizer;
}

type SentimentLabel = "positive" | "negative" | "neutral";

async function analyzeSentiment(text: string): Promise<SentimentLabel> {
  const tokenizer = await getTokenizer();
  const tokens = tokenizer.tokenize(text);
  const score = analyze(tokens);

  if (score > 0.1) return "positive";
  if (score < -0.1) return "negative";
  return "neutral";
}

export const searchRouter = Router();

searchRouter.get("/search", async (req, res) => {
  const query = req.query["q"];

  if (typeof query !== "string" || query.trim() === "") {
    return res.status(200).type("application/json").send({ posts: [], sentiment: "neutral" });
  }

  const { keywords, sinceDate, untilDate } = parseSearchQuery(query);

  // キーワードも日付フィルターもない場合は空配列を返す
  if (!keywords && !sinceDate && !untilDate) {
    return res.status(200).type("application/json").send({ posts: [], sentiment: "neutral" });
  }

  const searchTerm = keywords ? `%${keywords}%` : null;
  const limit = req.query["limit"] != null ? Number(req.query["limit"]) : undefined;
  const offset = req.query["offset"] != null ? Number(req.query["offset"]) : undefined;

  // 日付条件を構築
  const dateConditions: Record<symbol, Date>[] = [];
  if (sinceDate) {
    dateConditions.push({ [Op.gte]: sinceDate });
  }
  if (untilDate) {
    dateConditions.push({ [Op.lte]: untilDate });
  }
  const dateWhere =
    dateConditions.length > 0 ? { createdAt: Object.assign({}, ...dateConditions) } : {};

  // テキスト + ユーザー名検索を単一クエリの OR で統合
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

  // ページング付き検索・総件数・センチメント分析を並行実行
  const [matchedIds, total, sentiment] = await Promise.all([
    Post.unscoped().findAll({
      attributes: ["id"],
      where: whereClause,
      limit,
      offset,
      subQuery: false,
      include: [{ association: "user", attributes: [] }],
      group: ["Post.id"],
    }),
    Post.unscoped().count({
      where: whereClause,
      include: [{ association: "user", attributes: [] }],
      distinct: true,
    }),
    keywords ? analyzeSentiment(keywords) : Promise.resolve("neutral" as SentimentLabel),
  ]);

  // IDでfull dataを取得
  const posts = matchedIds.length > 0
    ? await Post.unscoped().findAll({
        where: { id: matchedIds.map((p) => p.id) },
        attributes: { exclude: ["userId", "movieId", "soundId"] },
        include: POST_LIST_INCLUDE,
        order: POST_LIST_ORDER,
      })
    : [];

  res.header("Cache-Control", "public, s-maxage=60, stale-while-revalidate=120");
  return res.status(200).type("application/json").send({ posts, total, sentiment });
});
