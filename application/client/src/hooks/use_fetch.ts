import { useEffect, useRef, useState } from "react";

import { useSSRData } from "@web-speed-hackathon-2026/client/src/context/SSRDataContext";

interface ReturnValues<T> {
  data: T | null;
  error: Error | null;
  isLoading: boolean;
}

export function useFetch<T>(
  apiPath: string | null,
  fetcher: (apiPath: string) => Promise<T>,
): ReturnValues<T> {
  const ssrData = useSSRData<T>(apiPath ?? "");

  const [result, setResult] = useState<ReturnValues<T>>({
    data: ssrData ?? null,
    error: null,
    isLoading: apiPath != null && !ssrData,
  });

  const ssrDataConsumed = useRef(!!ssrData);
  useEffect(() => {
    if (apiPath == null) return;

    if (ssrDataConsumed.current) {
      ssrDataConsumed.current = false;
      return;
    }

    setResult(() => ({
      data: null,
      error: null,
      isLoading: true,
    }));

    void fetcher(apiPath).then(
      (data) => {
        setResult((cur) => ({
          ...cur,
          data,
          isLoading: false,
        }));
      },
      (error) => {
        setResult((cur) => ({
          ...cur,
          error,
          isLoading: false,
        }));
      },
    );
  }, [apiPath, fetcher]);

  return result;
}
