interface SkeletonProps {
  className?: string;
}

export const Skeleton = ({ className = "" }: SkeletonProps) => {
  return <div className={`animate-pulse rounded bg-cax-surface-subtle ${className}`} />;
};

export const TimelineItemSkeleton = () => {
  return (
    <article className="px-1 sm:px-4">
      <div className="border-cax-border flex border-b px-2 pt-2 pb-4 sm:px-4">
        <div className="shrink-0 grow-0 pr-2 sm:pr-4">
          <div className="h-12 w-12 animate-pulse rounded-full bg-cax-surface-subtle sm:h-16 sm:w-16" />
        </div>
        <div className="min-w-0 shrink grow">
          <div className="flex gap-2">
            <Skeleton className="h-4 w-20" />
            <Skeleton className="h-4 w-16" />
            <Skeleton className="h-4 w-24" />
          </div>
          <div className="mt-2 space-y-2">
            <Skeleton className="h-4 w-full" />
            <Skeleton className="h-4 w-3/4" />
          </div>
        </div>
      </div>
    </article>
  );
};

export const TimelineSkeleton = ({ count = 3 }: { count?: number }) => {
  return (
    <section>
      {Array.from({ length: count }, (_, i) => (
        <TimelineItemSkeleton key={i} />
      ))}
    </section>
  );
};

export const PostItemSkeleton = () => {
  return (
    <article className="px-1 sm:px-4">
      <div className="border-cax-border border-b px-4 pt-4 pb-4">
        <div className="flex items-center justify-center">
          <div className="shrink-0 grow-0 pr-2">
            <div className="h-14 w-14 animate-pulse rounded-full bg-cax-surface-subtle sm:h-16 sm:w-16" />
          </div>
          <div className="min-w-0 shrink grow">
            <Skeleton className="h-5 w-32" />
            <Skeleton className="mt-1 h-4 w-24" />
          </div>
        </div>
        <div className="pt-2 sm:pt-4">
          <div className="space-y-2">
            <Skeleton className="h-5 w-full" />
            <Skeleton className="h-5 w-full" />
            <Skeleton className="h-5 w-2/3" />
          </div>
          <Skeleton className="mt-2 h-4 w-32" />
        </div>
      </div>
    </article>
  );
};

export const CommentItemSkeleton = () => {
  return (
    <article className="px-1 sm:px-4">
      <div className="border-cax-border flex border-b px-2 pt-2 pb-4 sm:px-4">
        <div className="shrink-0 grow-0 pr-2 sm:pr-4">
          <div className="h-8 w-8 animate-pulse rounded-full bg-cax-surface-subtle sm:h-12 sm:w-12" />
        </div>
        <div className="min-w-0 shrink grow">
          <div className="flex gap-2">
            <Skeleton className="h-3 w-16" />
            <Skeleton className="h-3 w-14" />
          </div>
          <Skeleton className="mt-2 h-4 w-full" />
          <Skeleton className="mt-1 h-3 w-24" />
        </div>
      </div>
    </article>
  );
};

export const PostPageSkeleton = () => {
  return (
    <>
      <PostItemSkeleton />
      {Array.from({ length: 3 }, (_, i) => (
        <CommentItemSkeleton key={i} />
      ))}
    </>
  );
};

export const UserProfileSkeleton = () => {
  return (
    <>
      <header className="relative">
        <div className="h-32 animate-pulse bg-cax-surface-subtle" />
        <div className="absolute left-2/4 m-0 h-28 w-28 -translate-x-1/2 -translate-y-1/2 animate-pulse rounded-full bg-cax-surface-subtle sm:h-32 sm:w-32" />
        <div className="px-4 pt-20">
          <Skeleton className="h-7 w-40" />
          <Skeleton className="mt-1 h-4 w-24" />
          <Skeleton className="mt-2 h-4 w-full" />
          <Skeleton className="mt-2 h-4 w-48" />
        </div>
      </header>
      <div className="border-cax-border mt-6 border-t">
        <TimelineSkeleton count={3} />
      </div>
    </>
  );
};

export const DirectMessageListSkeleton = () => {
  return (
    <section>
      <header className="border-cax-border flex flex-col gap-4 border-b px-4 pt-6 pb-4">
        <Skeleton className="h-8 w-56" />
        <Skeleton className="h-10 w-48" />
      </header>
      {Array.from({ length: 3 }, (_, i) => (
        <div key={i} className="border-cax-border flex gap-4 border-b px-8 pt-2 pb-4">
          <div className="h-12 w-12 shrink-0 animate-pulse rounded-full bg-cax-surface-subtle" />
          <div className="flex flex-1 flex-col gap-2">
            <Skeleton className="h-5 w-24" />
            <Skeleton className="h-3 w-16" />
            <Skeleton className="h-4 w-full" />
          </div>
        </div>
      ))}
    </section>
  );
};

export const DirectMessageDetailSkeleton = () => {
  return (
    <section className="bg-cax-surface flex min-h-[calc(100vh-(--spacing(12)))] flex-col lg:min-h-screen">
      <header className="border-cax-border bg-cax-surface sticky top-0 z-10 flex items-center gap-2 border-b px-4 py-3">
        <div className="h-12 w-12 animate-pulse rounded-full bg-cax-surface-subtle" />
        <div className="min-w-0">
          <Skeleton className="h-6 w-32" />
          <Skeleton className="mt-1 h-3 w-20" />
        </div>
      </header>
      <div className="bg-cax-surface-subtle flex-1 space-y-4 px-4 pt-4 pb-8">
        {Array.from({ length: 4 }, (_, i) => (
          <div key={i} className={`flex ${i % 2 === 0 ? "justify-start" : "justify-end"}`}>
            <Skeleton className={`h-10 w-48 rounded-xl ${i % 2 === 0 ? "rounded-bl-sm" : "rounded-br-sm"}`} />
          </div>
        ))}
      </div>
    </section>
  );
};
