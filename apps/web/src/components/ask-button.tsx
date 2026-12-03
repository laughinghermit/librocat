"use client";

import { Sparkles } from "lucide-react";
import { useRouter } from "next/navigation";
import { useTransition } from "react";
import { Button } from "@/components/ui/button";
import { Spinner } from "@/components/ui/spinner";
import { agentMark } from "@/lib/agent-policy";
import { askHref } from "@/lib/explorer";

/**
 * "Get Libro's answer", over a search's results: the same words, asked of Libro
 * as a question, its answer shown over the rows (Ask Libro beside the
 * header's field is the usual way to ask: header-search.tsx). One press, one credit; never
 * asked unasked. A browser agent's press asks the person first.
 */
export function AskLibro({ q }: { q: string }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  return (
    <Button
      type="button"
      size="sm"
      variant="link"
      disabled={pending}
      onClick={() =>
        start(() =>
          // The asker's clock goes with the question: "today" and "last week" are theirs.
          router.push(askHref(q, new Date().getTimezoneOffset())),
        )
      }
      {...agentMark("library.answer")}
    >
      {pending && <Spinner />}
      <Sparkles />
      Get Libro's answer
    </Button>
  );
}
