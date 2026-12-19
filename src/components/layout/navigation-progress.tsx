"use client";

import * as React from "react";
import { usePathname } from "next/navigation";

export function NavigationProgress() {
  const pathname = usePathname();
  const [navigatingFromPath, setNavigatingFromPath] = React.useState<
    string | null
  >(null);

  const navigating =
    navigatingFromPath !== null && navigatingFromPath === pathname;

  // Show top progress bar immediately on internal link clicks
  React.useEffect(() => {
    function handleClick(e: MouseEvent) {
      if (
        e.defaultPrevented ||
        e.metaKey ||
        e.ctrlKey ||
        e.shiftKey ||
        e.altKey ||
        e.button !== 0
      ) {
        return;
      }

      const target = (e.target as HTMLElement | null)?.closest("a");
      if (!target) return;
      const href = target.getAttribute("href");
      if (!href || !href.startsWith("/") || target.target === "_blank") return;
      if (href === pathname) return;

      setNavigatingFromPath(pathname);
    }

    document.addEventListener("click", handleClick, true);
    return () => document.removeEventListener("click", handleClick, true);
  }, [pathname]);

  // Next.js hides this page instead of unmounting it, so stop the bar on the way
  // out or it would still be running when the page is shown again
  React.useLayoutEffect(() => () => setNavigatingFromPath(null), [pathname]);

  // Safety timeout in case navigation is aborted
  React.useEffect(() => {
    if (!navigating) return;
    const timer = setTimeout(() => setNavigatingFromPath(null), 8000);
    return () => clearTimeout(timer);
  }, [navigating]);

  if (!navigating) return null;

  return (
    <div
      aria-hidden="true"
      className="fixed inset-x-0 top-[env(safe-area-inset-top)] z-50 h-1 bg-road overflow-hidden pointer-events-none"
    >
      <div className="h-full w-1/2 bg-primary animate-nav-progress rounded-full" />
    </div>
  );
}
