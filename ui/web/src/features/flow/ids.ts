// Ids for new nodes and edges. Random (not a counter), so two open tabs never mint the same id for different things.
const alphabet = "abcdefghijklmnopqrstuvwxyz0123456789";

export function newId(prefix: "n" | "e", taken: ReadonlySet<string> = new Set()): string {
  for (;;) {
    let tail = "";
    for (let i = 0; i < 8; i += 1) tail += alphabet[Math.floor(Math.random() * alphabet.length)];
    const id = `${prefix}${tail}`;
    if (!taken.has(id)) return id;
  }
}
