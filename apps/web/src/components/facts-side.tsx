import type { ReactNode } from "react";

/**
 * A document's facts (what it is filed as and tied to): part of the
 * document, never a pane of their own. From `xl` they are a column right
 * beside the text, filling the pane's container to its right edge (Add's),
 * as a docs site sets "On this page": no rule, no scroll of their own,
 * staying in view down a long document. Below that,
 * and on a phone, they are a "Details" part under the text.
 */
export function FactsSide({ children, action }: { children: ReactNode; action?: ReactNode }) {
  return (
    <aside
      aria-label="Details"
      data-slot="facts-side"
      className="mt-8 border-t py-6 xl:sticky xl:top-0 xl:mt-0 xl:min-w-64 xl:flex-1 xl:self-start xl:border-t-0 xl:pt-4 print:hidden"
    >
      {/* The document's one action, level with its title (explorer-pane.tsx Pane `action`). */}
      {action && <div className="mb-5 flex border-b pb-5 max-xl:hidden">{action}</div>}
      <h2 className="type-heading pb-3 xl:hidden">Details</h2>
      {children}
    </aside>
  );
}
