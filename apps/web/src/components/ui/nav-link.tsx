"use client";

import type * as React from "react";
import Link from "next/link";
import { Button as ButtonPrimitive } from "@ui-sdk/react/button";
import { LinkReport } from "@/components/ui/nav-progress";

/**
 * A Next.js link that UI SDK knows: UI SDK's Button rendered as the link
 * (`render`), unstyled, so it stays an `<a>` for people, search and the
 * keyboard, and the agent bridge (lib/agent-bridge.ts) lists it with its
 * words and can press it. Every dashboard link goes through it, marked
 * `nav.link` (lib/agent-policy.ts) unless it says otherwise. While the
 * page it opens is on its way, it tells the pane's progress line
 * (ui/nav-progress.tsx) and marks itself (`data-slot="link-pending"`).
 */
function NavLink({
  href,
  prefetch,
  target,
  rel,
  download,
  replace,
  scroll,
  onClick,
  children,
  ...props
}: Omit<React.ComponentProps<typeof ButtonPrimitive>, "onClick" | "render" | "children"> &
  Pick<React.ComponentProps<typeof Link>, "href" | "prefetch" | "replace" | "scroll"> & {
    target?: string;
    rel?: string;
    download?: boolean | string;
    onClick?: (e: React.MouseEvent<HTMLAnchorElement>) => void;
    children?: React.ReactNode;
  }) {
  return (
    <ButtonPrimitive
      data-control="nav.link"
      {...props}
      onClick={onClick as React.ComponentProps<typeof ButtonPrimitive>["onClick"]}
      render={
        <Link
          href={href}
          prefetch={prefetch}
          target={target}
          rel={rel}
          download={download}
          replace={replace}
          scroll={scroll}
        />
      }
    >
      {children}
      <LinkReport />
    </ButtonPrimitive>
  );
}

export { NavLink };
