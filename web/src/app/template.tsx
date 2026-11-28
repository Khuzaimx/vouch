"use client";

import { ViewTransition } from "react";
import { usePathname } from "next/navigation";

/** Re-mounts on every navigation, so each page slides in (see ::view-transition rules in globals.css).
 *  The landing page is full-bleed; every other page sits in the standard container. */
export default function Template({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const fullBleed = pathname === "/";
  return (
    <ViewTransition enter="page-enter" exit="page-exit" default="none">
      <div className={fullBleed ? "" : "container-x py-12 md:py-16"}>{children}</div>
    </ViewTransition>
  );
}
