/**
 * The narrow reading column Settings and Connect sit in, left-aligned
 * under the bar, so lines stay short (640px; `wide`, 720px, for Billing's
 * plans side by side). The Library takes the page's width for its list.
 */
export function Screen({ children, wide = false }: { children: React.ReactNode; wide?: boolean }) {
  return (
    <div className={`flex w-full flex-col ${wide ? "max-w-settings" : "max-w-reading"}`}>
      {children}
    </div>
  );
}
