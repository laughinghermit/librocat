/**
 * The beginning of a kept file's text, for its row: a file's row opens in
 * place to a preview (explorer-list.tsx), and its page has the rest. (A
 * concept is read whole in its row: it has no page.) Pure.
 */

/** The most characters a row's preview shows. */
export const PREVIEW_CHARS = 600;

/**
 * The beginning of a text: its first paragraphs while they fit
 * PREVIEW_CHARS, else its first paragraph cut at the end of a sentence;
 * never mid-word, and never inside a table, a picture, or a code block
 * (the text stops before one). A text that fits is returned whole.
 */
export function excerptOf(body: string): string {
  const text = body.trim();
  if (text.length <= PREVIEW_CHARS) return text;
  const kept: string[] = [];
  let size = 0;
  for (const para of text.split(/\n{2,}/)) {
    // What a row doesn't hold ends the excerpt.
    if (/^(```|~~~)|!\[[^\]]*\]\(|<img\b|^\s*\|/im.test(para)) break;
    if (size + para.length > PREVIEW_CHARS) {
      if (kept.length === 0) {
        const cut = para.slice(0, PREVIEW_CHARS);
        const end = Math.max(cut.lastIndexOf(". "), cut.lastIndexOf("? "), cut.lastIndexOf("! "));
        kept.push(end > 80 ? cut.slice(0, end + 1) : `${cut.slice(0, cut.lastIndexOf(" "))}…`);
      }
      break;
    }
    kept.push(para);
    size += para.length + 2;
  }
  return kept.join("\n\n");
}
