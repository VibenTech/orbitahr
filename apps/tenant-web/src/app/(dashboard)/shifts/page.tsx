"use client";

import dynamic from "next/dynamic";

// Client-only render: the schedules module trips an SSR module-eval edge case
// (previously worked around with React.lazy). It's a fully interactive client
// module, so opting out of prerender is the correct, stable fix.
const SchedulesModule = dynamic(
  () => import("@/features/schedules/schedules").then((m) => m.SchedulesModule),
  {
    ssr: false,
    loading: () => (
      <div className="flex items-center justify-center py-24">
        <span className="h-8 w-8 animate-spin rounded-full border-2 border-primary/30 border-t-primary" />
      </div>
    ),
  },
);

export default function Page() {
  return <SchedulesModule />;
}
