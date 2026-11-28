// @ts-check
// Memoizes markdown rendering of finished turns. `md()` is pure, and a redraw during streaming used to convert every
// turn of the conversation again. The turn that is still streaming is never cached (every chunk is a new text).
import { md } from "../shared/markdown.js";

/**
 * @param {(text: string) => string} render
 * @param {number} [limit] entries kept (least recently used leaves first)
 */
export function createMarkdownCache(render, limit = 300) {
  /** @type {Map<string, string>} */
  const cache = new Map();
  /** @param {string} text @param {{ streaming?: boolean }} [opts] */
  return (text, opts = {}) => {
    if (opts.streaming || !text) return render(text);
    const hit = cache.get(text);
    if (hit !== undefined) {
      cache.delete(text);
      cache.set(text, hit);
      return hit;
    }
    const html = render(text);
    cache.set(text, html);
    if (cache.size > limit) cache.delete(/** @type {string} */ (cache.keys().next().value));
    return html;
  };
}

export const cachedMd = createMarkdownCache(md);
