import { createFileRoute, ClientOnly } from "@tanstack/react-router";
import { lazy, Suspense } from "react";
import { Coffee } from "lucide-react";

const BrewingBuddy = lazy(() => import("@/components/brewing/BrewingBuddy"));

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "Brewing Buddy — Voice barista for coffee & gongfu tea" },
      { name: "description", content: "Real-time bilingual voice assistant for specialty coffee and gongfu tea, with brew timers and a label scanner." },
      { property: "og:title", content: "Brewing Buddy — Voice barista for coffee & gongfu tea" },
      { property: "og:description", content: "Real-time bilingual voice assistant for specialty coffee and gongfu tea." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Index,
});

function Loading() {
  return (
    <div className="grid min-h-screen place-items-center">
      <Coffee className="size-10 animate-pulse text-primary" />
    </div>
  );
}

function Index() {
  return (
    <ClientOnly fallback={<Loading />}>
      <Suspense fallback={<Loading />}>
        <BrewingBuddy />
      </Suspense>
    </ClientOnly>
  );
}
