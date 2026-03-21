import { ReactNode, useEffect, useRef } from "react";

interface Props {
  children: ReactNode;
  items: any[];
  fetchMore: () => void;
  isLoading?: boolean;
}

export const InfiniteScroll = ({ children, fetchMore, items, isLoading }: Props) => {
  const sentinelRef = useRef<HTMLDivElement>(null);
  const fetchMoreRef = useRef(fetchMore);
  fetchMoreRef.current = fetchMore;

  const isLoadingRef = useRef(isLoading);
  isLoadingRef.current = isLoading;

  const hasItemsRef = useRef(items.length > 0);
  hasItemsRef.current = items.length > 0;

  useEffect(() => {
    const sentinel = sentinelRef.current;
    if (!sentinel) return;

    const observer = new IntersectionObserver(
      (entries) => {
        const entry = entries[0];
        if (entry?.isIntersecting && !isLoadingRef.current && hasItemsRef.current) {
          fetchMoreRef.current();
        }
      },
      { rootMargin: "200px" },
    );

    observer.observe(sentinel);
    return () => observer.disconnect();
  }, []);

  return (
    <>
      {children}
      <div ref={sentinelRef} aria-hidden="true" />
    </>
  );
};
