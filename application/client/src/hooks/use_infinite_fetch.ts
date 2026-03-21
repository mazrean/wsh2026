import { useCallback, useEffect, useRef, useState } from "react";

import { useSSRData } from "@web-speed-hackathon-2026/client/src/context/SSRDataContext";

const LIMIT = 30;

interface ReturnValues<T> {
  data: Array<T>;
  error: Error | null;
  isLoading: boolean;
  fetchMore: () => void;
}

export function useInfiniteFetch<T>(
  apiPath: string,
  fetcher: (apiPath: string) => Promise<T[]>,
): ReturnValues<T> {
  const separator = apiPath.includes('?') ? '&' : '?';
  const ssrKey = `${apiPath}${separator}limit=${LIMIT}&offset=0`;
  const ssrData = useSSRData<T[]>(ssrKey);

  const internalRef = useRef({ isLoading: false, offset: ssrData ? LIMIT : 0 });

  const [result, setResult] = useState<Omit<ReturnValues<T>, "fetchMore">>({
    data: ssrData ?? [],
    error: null,
    isLoading: !ssrData,
  });

  const apiPathRef = useRef(apiPath);
  apiPathRef.current = apiPath;

  const fetchMore = useCallback(() => {
    const { isLoading, offset } = internalRef.current;
    if (isLoading) {
      return;
    }

    setResult((cur) => ({
      ...cur,
      isLoading: true,
    }));
    internalRef.current = {
      isLoading: true,
      offset,
    };

    const currentApiPath = apiPathRef.current;
    const sep = currentApiPath.includes('?') ? '&' : '?';
    const url = `${currentApiPath}${sep}limit=${LIMIT}&offset=${offset}`;
    void fetcher(url).then(
      (allData) => {
        setResult((cur) => ({
          ...cur,
          data: [...cur.data, ...allData],
          isLoading: false,
        }));
        internalRef.current = {
          isLoading: false,
          offset: offset + LIMIT,
        };
      },
      (error) => {
        setResult((cur) => ({
          ...cur,
          error,
          isLoading: false,
        }));
        internalRef.current = {
          isLoading: false,
          offset,
        };
      },
    );
  }, [fetcher]);

  const ssrDataConsumed = useRef(!!ssrData);
  useEffect(() => {
    if (ssrDataConsumed.current) {
      ssrDataConsumed.current = false;
      return;
    }
    setResult(() => ({
      data: [],
      error: null,
      isLoading: true,
    }));
    internalRef.current = {
      isLoading: false,
      offset: 0,
    };

    fetchMore();
  }, [apiPath, fetchMore]);

  return {
    ...result,
    fetchMore,
  };
}
