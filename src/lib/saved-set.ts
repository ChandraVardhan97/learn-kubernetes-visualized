/** A list of names this browser remembers, such as finished labs or solved puzzles. */
export function savedSet(key: string) {
  function read(): Set<string> {
    try {
      const saved: unknown = JSON.parse(localStorage.getItem(key) ?? '[]');
      return new Set(Array.isArray(saved) ? saved.filter(id => typeof id === 'string') : []);
    } catch {
      return new Set();
    }
  }
  /** Returns false when the browser will not keep the change. */
  function save(ids: Iterable<string>): boolean {
    try {
      localStorage.setItem(key, JSON.stringify([...new Set(ids)]));
      return true;
    } catch {
      return false;
    }
  }
  function mark(id: string, done: boolean): boolean {
    const ids = read();
    if (done) ids.add(id);
    else ids.delete(id);
    return save(ids);
  }
  return { read, save, mark };
}

export const finishedLabs = savedSet('kubernetes-visualized:labs:v1');
export const solvedPuzzles = savedSet('kubernetes-visualized:puzzles:v1');
