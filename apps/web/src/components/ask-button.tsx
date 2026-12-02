"use client";

import { Sparkles } from "lucide-react";
import { useTransition } from "react";
import { useGoTo } from "@/components/explorer";
import { Button } from "@/components/ui/button";
import { Spinner } from "@/components/ui/spinner";
import { agentMark } from "@/lib/agent-policy";

/**
 * "Ask Libro", on a search's results: the same words, asked of Libro as a
 * question, its answer shown over the rows. One press, one credit; never
 * asked unasked. A browser agent's press asks the person first.
 */
export function AskLibro({ q }: { q: string }) {
  const go = useGoTo();
  const [pending, start] = useTransition();
  return (
    <Button
      type="button"
      size="sm"
      variant="outline"
      disabled={pending}
      onClick={() => start(() => go({ root: "search", q, ask: true }))}
      {...agentMark("library.ask")}
    >
      {pending ? <Spinner /> : <Sparkles />}
      Ask Libro
    </Button>
  );
}
