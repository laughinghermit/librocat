import { shortWho } from "@/lib/utils";

/**
 * Who did something, in a row or a meta line: names as given, an email as
 * the part before its @ (shortWho), with the whole text in the title when
 * something was shortened.
 */
export function Who({ children, className }: { children: string; className?: string }) {
  const short = shortWho(children);
  return (
    <span title={short === children ? undefined : children} className={className}>
      {short}
    </span>
  );
}
