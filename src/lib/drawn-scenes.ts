/** Lesson visuals that use the drawn diagrams. The rest keep the text layout until these are approved. */
const drawn = new Set(['m02-l01-api-store', 'm07-l02-affinity', 'm10-l03-termination']);

export const isDrawn = (sceneId: string) => drawn.has(sceneId);
