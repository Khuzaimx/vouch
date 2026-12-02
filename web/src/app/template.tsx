"use client";

import { ViewTransition } from "react";
import { usePathname } from "next/navigation";

/** Re-mounts on every navigation, so each page slides in (see ::view-transition rules in globals.css).
 *  Full-bleed pages lay out their own sections; every other page sits in the standard container. */
export default function Template({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  // These pages draw their own full-width sections (dark hero bands etc.).
  const fullBleed = pathname === "/" || pathname === "/contracts" || pathname === "/app/new" || pathname === "/docs";
  return (
    <ViewTransition enter="page-enter" exit="page-exit" default="none">
      <div className={fullBleed ? "" : "container-x py-12 md:py-16"}>{children}</div>
    </ViewTransition>
  );
}
