const key = 'kubernetes-visualized:labs:v1';

export function finishedLabs(): Set<string> {
  try {
    const saved: unknown = JSON.parse(localStorage.getItem(key) ?? '[]');
    return new Set(Array.isArray(saved) ? saved.filter(id => typeof id === 'string') : []);
  } catch {
    return new Set();
  }
}

/** Returns false when the browser will not keep the change. */
export function saveFinishedLabs(ids: Iterable<string>): boolean {
  try {
    localStorage.setItem(key, JSON.stringify([...new Set(ids)]));
    return true;
  } catch {
    return false;
  }
}

export function markLab(id: string, done: boolean): boolean {
  const finished = finishedLabs();
  if (done) finished.add(id);
  else finished.delete(id);
  return saveFinishedLabs(finished);
}
