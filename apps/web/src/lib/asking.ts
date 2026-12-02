/**
 * Whether what's typed in the Library's search reads as a question for
 * Libro (convex/ask.ts: one credit) or as words to search by (free). One
 * field, no switch: Enter asks when this says so. Pure.
 */

/** The words a question starts with. */
const QUESTION_WORDS = new Set([
  "how",
  "what",
  "why",
  "when",
  "where",
  "who",
  "whom",
  "whose",
  "which",
  "can",
  "could",
  "should",
  "would",
  "will",
  "do",
  "does",
  "did",
  "is",
  "are",
  "was",
  "were",
  "has",
  "have",
]);

/** From this many words on, it's a sentence, not keywords. */
export const QUESTION_WORDS_MIN = 4;

/**
 * A question: it ends with "?", or starts with a question word and goes on
 * ("how deploy", never a lone "how"), or has four words or more.
 */
export function isQuestion(text: string): boolean {
  const words = text.trim().split(/\s+/).filter(Boolean);
  if (words.length === 0) return false;
  if (text.trim().endsWith("?")) return true;
  if (words.length >= QUESTION_WORDS_MIN) return true;
  const first = (words[0] ?? "").toLowerCase().replace(/[^a-z]/g, "");
  return words.length > 1 && QUESTION_WORDS.has(first);
}

/** A word match, as Libro's call brings it (convex/model.ts search). */
type Hit = {
  id: string;
  title: string | null;
  description: string | null;
  snippet?: string;
  type: string;
  status: string;
  cites: number;
};

/**
 * Libro's word matches as Concepts' rows, best first, without the concept
 * that answers (it's in the answer over them). Pure.
 */
export function askedRows(results: Hit[], answer?: string) {
  return results
    .filter((c) => c.id !== answer)
    .map((c) => ({
      id: c.id,
      title: c.title || c.id,
      description: c.snippet || c.description || "",
      snippet: Boolean(c.snippet),
      type: c.type,
      status: c.status,
      cites: c.cites,
    }));
}
