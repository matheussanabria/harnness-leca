// EP-27.06 captions render page. Implements the window.__harnessMotion contract used by the capture service
// (ready, duration, seek). Time maps to the item list of data.json; words are written with textContent only.
(() => {
  "use strict";
  const SAFE_WIDTH = 900;
  const BOX_OVERHANG = 10;
  const MIN_FITTED = 20;
  let data = null;
  const fitted = new Map();
  const cap = () => document.getElementById("cap");

  /** A system font is present when text measures differently from both generic fallbacks. */
  function installed(name) {
    const context = document.createElement("canvas").getContext("2d");
    const sample = "mmmmmmmmmmlliWWW ação";
    return ["monospace", "serif"].some((generic) => {
      context.font = `72px ${generic}`;
      const fallback = context.measureText(sample).width;
      context.font = `72px "${name}", ${generic}`;
      return context.measureText(sample).width !== fallback;
    });
  }

  /** Never falls back silently to another font: the look the user picked, or an error. */
  async function loadFont(font) {
    const unavailable = () => new Error(`font_unavailable: ${font.name}`);
    if (!font.google) {
      if (!installed(font.name)) throw unavailable();
      return;
    }
    await new Promise((resolve, reject) => {
      const link = document.createElement("link");
      link.rel = "stylesheet";
      link.href = `https://fonts.googleapis.com/css2?family=${encodeURIComponent(font.name)}:wght@${font.weight}&display=block`;
      link.onload = resolve;
      link.onerror = () => reject(unavailable());
      document.head.append(link);
    });
    const faces = await document.fonts.load(`${font.weight} 72px "${font.name}"`, "Aáçãõé").catch(() => []);
    if (!faces.length) throw unavailable();
  }

  /** @param {number[][]} lines @param {(index: number) => string} classOf */
  function build(lines, classOf) {
    cap().replaceChildren(...lines.map((line) => {
      const row = document.createElement("div");
      row.className = "ln";
      line.forEach((index, position) => {
        const word = document.createElement("span");
        word.className = `w ${classOf(index)}`;
        word.textContent = data.words[index];
        if (position) row.append(" ");
        row.append(word);
      });
      return row;
    }));
  }

  /** Font size of a page: the chosen one, or smaller until every line fits the safe width. */
  function sizeOf(pageIndex) {
    if (fitted.has(pageIndex)) return fitted.get(pageIndex);
    let size = data.style.fontSize;
    build(data.pages[pageIndex], () => "on");
    // The box highlight reaches past both ends of its line (.box .w), which offsetWidth does not include.
    const overhang = data.style.preset === "box" ? 2 * BOX_OVERHANG : 0;
    for (;;) {
      cap().style.fontSize = `${size}px`;
      const widest = overhang + Math.max(...[...cap().children].map((row) => row.offsetWidth));
      if (widest <= SAFE_WIDTH || size <= MIN_FITTED) break;
      size = Math.max(MIN_FITTED, Math.min(size - 1, Math.floor((size * SAFE_WIDTH) / widest)));
    }
    fitted.set(pageIndex, size);
    return size;
  }

  function show(item) {
    if (!item || item.page === null) return cap().replaceChildren();
    const size = sizeOf(item.page);
    const still = item.active === null;
    build(data.pages[item.page], (index) => (index === item.active ? "on" : still || index < item.active ? "done" : ""));
    cap().style.fontSize = `${size}px`;
  }

  const frame = () => new Promise((resolve) => requestAnimationFrame(() => resolve()));

  const ready = (async () => {
    data = await (await fetch("data.json")).json();
    await loadFont(data.font);
    cap().className = `cap ${data.position} ${data.style.preset}${data.style.uppercase ? " upper" : ""}`;
    cap().style.fontFamily = `"${data.font.name}"`;
    cap().style.fontWeight = String(data.font.weight);
  })();

  window.__harnessMotion = {
    ready,
    duration: () => (data ? data.durationMs : 0),
    async seek(ms) {
      await ready;
      let current = null;
      for (const item of data.items) {
        if (item.atMs > ms + 0.001) break;
        current = item;
      }
      show(current);
      await frame();
      await frame();
    },
  };
})();
