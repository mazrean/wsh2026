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
  const [total, setTotal] = useState<number | null>(null);

  const searchFetcher = useCallback(async (url: string): Promise<Models.Post[]> => {
    const res = await fetchJSON(url);
    if (Array.isArray(res)) {
      return res as Models.Post[];
    }
    const data = res as { posts: Models.Post[]; total?: number; sentiment: string };
    setSentiment(data.sentiment);
    if (data.total != null) setTotal(data.total);
    return data.posts;
  }, []);

  // SSRデータ使用時もsentiment/totalを取得するため、別途fetchする
  useEffect(() => {
    if (!query) {
      setSentiment("neutral");
      setTotal(null);
      return;
    }
    let cancelled = false;
    fetchJSON<{ posts: Models.Post[]; total?: number; sentiment: string }>(
      `/api/v1/search?q=${encodeURIComponent(query)}&limit=1&offset=0`,
    ).then((res) => {
      if (!cancelled && !Array.isArray(res)) {
        if (res.sentiment) setSentiment(res.sentiment);
        if (res.total != null) setTotal(res.total);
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
        total={total}
        isNegative={sentiment === "negative"}
        initialValues={{ searchText: query }}
      />
    </InfiniteScroll>
  );
};
