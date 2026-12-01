"use client";

import dynamic from "next/dynamic";

/**
 * A PDF's pages (pdf-viewer.tsx), loaded in the browser alone, so PDF.js is
 * in this chunk only. While it loads, its frame holds the page's shape, empty:
 * no grey placeholders anywhere.
 */
export const PdfPreview = dynamic(
  () => import("@/components/pdf-viewer").then((m) => m.PdfViewer),
  { ssr: false, loading: () => <div className="aspect-3/4 w-full rounded-lg border" /> },
);
