import NextLink from "next/link";
import type { ComponentType, ReactNode } from "react";
import { cn } from "@/lib/utils";

/**
 * The mark: Libro, the library cat, as a die-cut sticker (a green rounded
 * square with a paper border and hairline). One kitten, two
 * crops in `public/`: `logo.svg` is the line mark (the kitten on the book,
 * for the hero) and `logo-head.svg` is the head mark: the head as a plain
 * green silhouette on a paper rounded square, the same file as the favicon,
 * so the tab and the header show one icon (the 28 px lockups). Both carry
 * their own colors.
 */
export function LogoMark({
  className,
  line = false,
  alt = "",
}: {
  className?: string;
  /** The full kitten-on-a-book drawing (above 32 px); the head mark otherwise. */
  line?: boolean;
  alt?: string;
}) {
  return (
    // biome-ignore lint/performance/noImgElement: a static SVG; next/image would not optimize it
    <img
      src={line ? "/logo.svg" : "/logo-head.svg"}
      alt={alt}
      width={28}
      height={28}
      className={cn("inline-block size-7 shrink-0", className)}
    />
  );
}

type LinkLike = ComponentType<{
  href: string;
  prefetch?: boolean;
  className?: string;
  children?: ReactNode;
}>;

/**
 * The lockup: the mark and the wordmark, one link home (`href`: the
 * dashboard's Library, whose `/dashboard` opens on its first tab, in its top
 * bar, where `link` is NavLink so the agent bridge lists it). A home button:
 * a quiet hover, the controls' focus ring, and a 44 px target on a touch
 * screen (`hit-area`).
 */
export function Brand({
  className,
  href = "/",
  link: Link = NextLink,
}: {
  className?: string;
  href?: string;
  link?: LinkLike;
}) {
  return (
    <Link
      href={href}
      aria-label="librocat, home"
      // The dashboard's links never prefetch (AGENTS.md); the public header keeps Next's default.
      prefetch={href === "/" ? undefined : false}
      className={cn(
        "hit-area relative inline-flex items-center gap-2.5 rounded-lg font-mono text-2xl font-semibold tracking-tight lowercase outline-none transition-opacity hover:opacity-80 focus-visible:ring-3 focus-visible:ring-ring/50",
        className,
      )}
    >
      <LogoMark />
      <span>
        libro<span className="text-brand">cat</span>
      </span>
    </Link>
  );
}
