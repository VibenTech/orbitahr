"use client";

import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { ReactQueryDevtools } from "@tanstack/react-query-devtools";
import { MotionConfig } from "framer-motion";
import { useEffect, useState } from "react";
import { setQueryClient } from "@/services/crud-dispatcher";

export function QueryProvider({ children }: { children: React.ReactNode }) {
  const [queryClient] = useState(
    () =>
      new QueryClient({
        defaultOptions: {
          queries: {
            // Non-zero staleTime avoids an immediate refetch on the client after SSR.
            staleTime: 60 * 1000, // 1 minute
            retry: (failureCount, error: any) => {
              // Don't retry client errors (4xx)
              if (error?.status >= 400 && error?.status < 500) return false;
              return failureCount < 3;
            },
          },
          mutations: {
            retry: (failureCount, error: any) => {
              if (error?.status >= 400 && error?.status < 500) return false;
              return failureCount < 2;
            },
          },
        },
      }),
  );

  // Expose the client to the imperative CRUD dispatcher, which runs cache
  // invalidation from non-React contexts (row actions, modal host).
  useEffect(() => {
    setQueryClient(queryClient);
  }, [queryClient]);

  return (
    <QueryClientProvider client={queryClient}>
      {/* reducedMotion="user" honors the OS "Reduce motion" setting. */}
      <MotionConfig reducedMotion="user">
        {children}
        <ReactQueryDevtools initialIsOpen={false} />
      </MotionConfig>
    </QueryClientProvider>
  );
}
