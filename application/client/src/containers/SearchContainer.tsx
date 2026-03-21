import { useCallback, useEffect, useRef, useState } from "react";
import { Helmet } from "react-helmet";

import { SearchPage } from "@web-speed-hackathon-2026/client/src/components/application/SearchPage";
import { InfiniteScroll } from "@web-speed-hackathon-2026/client/src/components/foundation/InfiniteScroll";
import { useInfiniteFetch } from "@web-speed-hackathon-2026/client/src/hooks/use_infinite_fetch";
import { useSearchParams } from "@web-speed-hackathon-2026/client/src/hooks/use_search_params";
import { fetchJSON } from "@web-speed-hackathon-2026/client/src/utils/fetchers";

export const SearchContainer = () => {
  const [searchParams] = useSearchParams();
  const query = searchParams.get("q") || "";
  const [sentiment, setSentiment] = useState<string>("neutral");

  const searchFetcher = useCallback(async (url: string): Promise<Models.Post[]> => {
    const res = await fetchJSON(url);
    if (Array.isArray(res)) {
      return res as Models.Post[];
    }
    const data = res as { posts: Models.Post[]; sentiment: string };
    setSentiment(data.sentiment);
    return data.posts;
  }, []);

  // SSRデータ使用時もsentimentを取得するため、別途fetchする
  useEffect(() => {
    if (!query) {
      setSentiment("neutral");
      return;
    }
    let cancelled = false;
    fetchJSON<{ posts: Models.Post[]; sentiment: string }>(
      `/api/v1/search?q=${encodeURIComponent(query)}&limit=1&offset=0`,
    ).then((res) => {
      if (!cancelled && !Array.isArray(res) && res.sentiment) {
        setSentiment(res.sentiment);
      }
    }).catch(() => {});
    return () => { cancelled = true; };
  }, [query]);

  const { data: posts, fetchMore, isLoading } = useInfiniteFetch<Models.Post>(
    query ? `/api/v1/search?q=${encodeURIComponent(query)}` : "",
    searchFetcher,
  );

  return (
    <InfiniteScroll fetchMore={fetchMore} items={posts} isLoading={isLoading}>
      <Helmet>
        <title>検索 - CaX</title>
      </Helmet>
      <SearchPage
        query={query}
        results={posts}
        isNegative={sentiment === "negative"}
        initialValues={{ searchText: query }}
      />
    </InfiniteScroll>
  );
};
