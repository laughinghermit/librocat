import type { VariantProps } from "class-variance-authority";
import type { ComponentProps } from "react";
import { buttonVariants } from "@/components/ui/button";
import { NavLink } from "@/components/ui/nav-link";
import { cn } from "@/lib/utils";

/**
 * The dashboard's link styled as a button: button-link.tsx's, through
 * NavLink, so the agent bridge lists and presses it. Public pages keep the
 * plain one, which ships no JavaScript.
 */
export function ButtonLink({
  className,
  variant,
  size,
  ...props
}: ComponentProps<typeof NavLink> & VariantProps<typeof buttonVariants>) {
  return <NavLink className={cn(buttonVariants({ variant, size }), className)} {...props} />;
}
