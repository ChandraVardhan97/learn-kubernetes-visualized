import type { Frame, SceneEdge, SceneNode } from './scene-types';

export type Direction = 'across' | 'down';
export interface PictureEdge { path: string; arrow: string; label: { x: number; y: number }; side: -1 | 0 | 1; middle: { x: number; y: number } }
export interface PlacedNode { id: string; x: number; y: number; width: number; height: number; band: number; column: number }
export interface PictureLayout { width: number; height: number; direction: Direction; nodes: Map<string, PlacedNode> }

export const labelSize = 17;
export const detailSize = 14.5;
export const labelLine = 21;
export const detailLine = 18;
const padding = 12;

/** Break text between words, splitting only a word that cannot fit on a line by itself. */
export function wrapText(text: string, limit: number): string[] {
  const lines: string[] = [];
  for (const word of text.split(/\s+/).filter(Boolean)) {
    const pieces = word.length > limit ? word.match(new RegExp(`.{1,${limit}}`, 'g'))! : [word];
    for (const piece of pieces) {
      const last = lines.at(-1);
      if (last !== undefined && last.length + piece.length < limit) lines[lines.length - 1] = `${last} ${piece}`;
      else lines.push(piece);
    }
  }
  return lines;
}

export function nodeText(node: SceneNode, width: number) {
  return {
    label: wrapText(node.label, Math.floor((width - 26) / 9)),
    detail: wrapText(node.detail ?? '', Math.floor((width - 26) / 7.1)),
  };
}

/** Space that a shape needs above its text: a window bar, a lid, or room for an icon. */
export function headroom(kind: NonNullable<SceneNode['type']>) {
  return kind === 'actor' ? 18 : kind === 'storage' ? 20 : kind === 'pod' ? 6 : 4;
}

export function kindOf(node: SceneNode): NonNullable<SceneNode['type']> {
  // Some lessons group the kubelet with its machine. It is a process, so draw it as a component.
  if (node.type === 'node' && /kubelet/i.test(node.label)) return 'control';
  return node.type ?? 'object';
}

function nodeHeight(node: SceneNode, width: number) {
  const { label, detail } = nodeText(node, width);
  const text = label.length * labelLine + (detail.length ? detail.length * detailLine + 3 : 0);
  return Math.max(68, text + padding * 2 + headroom(kindOf(node)));
}

function layersFor(ids: string[], edges: SceneEdge[]) {
  const next = new Map<string, Set<string>>(ids.map(id => [id, new Set()]));
  const reaches = (from: string, to: string, seen = new Set<string>()): boolean => {
    if (from === to) return true;
    if (seen.has(from)) return false;
    seen.add(from);
    return [...next.get(from) ?? []].some(id => reaches(id, to, seen));
  };
  // A reply reuses the path of its request, so it must not create another layer.
  for (const { from, to } of edges) if (next.has(from) && next.has(to) && !reaches(to, from)) next.get(from)!.add(to);

  const layer = new Map(ids.map(id => [id, 0]));
  for (let pass = 0; pass < ids.length; pass++) {
    for (const [from, targets] of next) for (const to of targets) {
      layer.set(to, Math.max(layer.get(to)!, layer.get(from)! + 1));
    }
  }
  // Keep a source beside the first thing it talks to.
  for (const [from, targets] of next) {
    const entered = [...next.values()].some(set => set.has(from));
    if (!entered && targets.size) layer.set(from, Math.min(...[...targets].map(id => layer.get(id)!)) - 1);
  }
  const rows: string[][] = [];
  for (const id of ids) (rows[layer.get(id)!] ??= []).push(id);
  for (let index = 1; index < rows.length; index++) {
    const before = rows[index - 1];
    const weight = (id: string) => {
      const parents = before.flatMap((parent, position) => next.get(parent)!.has(id) ? [position] : []);
      return parents.length ? parents.reduce((sum, value) => sum + value, 0) / parents.length : before.length;
    };
    rows[index].sort((a, b) => weight(a) - weight(b));
  }
  return rows;
}

function skipsColumn(from: number, to: number) {
  return Math.floor(from / 3) === Math.floor(to / 3) && Math.abs(from - to) === 2;
}

/** One position for each object, shared by every step, so a change is the only thing that moves. */
export function pictureLayout(frames: readonly Frame[], preferred: Direction): PictureLayout {
  const versions = new Map<string, SceneNode[]>();
  for (const frame of frames) for (const node of frame.nodes) versions.set(node.id, [...versions.get(node.id) ?? [], node]);
  const edges = frames.flatMap(frame => frame.edges ?? []);
  const linked = new Set(edges.flatMap(edge => [edge.from, edge.to]));
  const ids = [...versions.keys()];
  // Objects that are never on screen together can take turns in one place.
  const together = (a: string, b: string) => frames.some(frame => frame.nodes.some(node => node.id === a) && frame.nodes.some(node => node.id === b));
  const guests = new Map<string, string[]>();
  const layers = layersFor(ids.filter(id => linked.has(id)), edges).map(layer => {
    const hosts: string[] = [];
    for (const id of layer) {
      const host = hosts.find(other => [other, ...guests.get(other) ?? []].every(taken => !together(taken, id)));
      if (host) guests.set(host, [...guests.get(host) ?? [], id]);
      else hosts.push(id);
    }
    return hosts;
  });
  const loose = ids.filter(id => !linked.has(id));

  const width = preferred === 'across' ? 900 : 360;
  const nodes = new Map<string, PlacedNode>();
  const height = (id: string, size: number) => Math.max(...[id, ...guests.get(id) ?? []].flatMap(item => versions.get(item)!).map(node => nodeHeight(node, size)));
  const margin = preferred === 'across' ? 30 : 14;
  let bottom = margin;

  if (preferred === 'across') {
    const size = 210;
    const total = (row: string[]) => row.reduce((sum, id) => sum + height(id, size) + 34, -34);
    const columns = Math.min(3, layers.length);
    const gap = columns === 2 ? 190 : 121;
    const left = (width - size * columns - gap * Math.max(0, columns - 1)) / 2;
    // An edge that jumps over a column needs clear space above it.
    const layerOf = new Map(layers.flatMap((row, layer) => row.flatMap(id => [id, ...guests.get(id) ?? []]).map(id => [id, layer] as const)));
    if (edges.some(edge => skipsColumn(layerOf.get(edge.from)!, layerOf.get(edge.to)!))) bottom += 56;
    // A long sequence turns back on the next line instead of shrinking its labels.
    for (let start = 0; start < layers.length; start += 3) {
      const band = start / 3;
      if (band) bottom += 82;
      const group = layers.slice(start, start + 3);
      const tallest = Math.max(...group.map(total));
      group.forEach((row, offset) => {
        const column = band % 2 ? columns - 1 - offset : offset;
        let y = bottom + (tallest - total(row)) / 2;
        for (const id of row) {
          nodes.set(id, { id, x: left + column * (size + gap), y, width: size, height: height(id, size), band, column });
          y += height(id, size) + 34;
        }
      });
      bottom += tallest;
    }
  } else {
    let band = 0;
    layers.forEach((layerIds, layer) => {
      if (layer) bottom += 78;
      for (let start = 0; start < layerIds.length; start += 2) {
        if (start) bottom += 48;
        const row = layerIds.slice(start, start + 2);
        const size = row.length === 1 ? 210 : 162;
        const left = (width - row.length * size - (row.length - 1) * 20) / 2;
        const tall = Math.max(...row.map(id => height(id, size)));
        row.forEach((id, column) => nodes.set(id, { id, x: left + column * (size + 20), y: bottom, width: size, height: tall, band, column }));
        bottom += tall;
        band++;
      }
    });
  }

  if (loose.length) {
    if (layers.length) bottom += 34;
    const perRow = preferred === 'across' ? (loose.length === 4 || layers.length ? 4 : 3) : 2;
    for (let start = 0; start < loose.length; start += perRow) {
      if (start) bottom += 22;
      const row = loose.slice(start, start + perRow);
      const size = preferred === 'across' ? (perRow === 4 ? 200 : 260) : 162;
      const left = (width - row.length * size - (row.length - 1) * 20) / 2;
      const tall = Math.max(...row.map(id => height(id, size)));
      row.forEach((id, column) => nodes.set(id, { id, x: left + column * (size + 20), y: bottom, width: size, height: tall, band: -1, column }));
      bottom += tall;
    }
  }
  for (const [host, others] of guests) for (const id of others) nodes.set(id, { ...nodes.get(host)!, id });
  return { width, height: Math.ceil(bottom + margin), direction: preferred, nodes };
}

/**
 * Connect two shapes with a curve that leaves and arrives square to their sides.
 * When edges share one shape, `branch` names the end that differs, so each label sits beside its own end.
 */
export function connect(from: PlacedNode, to: PlacedNode, direction: Direction, shift = 0, branch: 'from' | 'to' = 'to', between: PlacedNode[] = []): PictureEdge {
  const head = 13;
  const center = (node: PlacedNode) => ({ x: node.x + node.width / 2, y: node.y + node.height / 2 });
  const a = center(from), b = center(to);

  if (direction === 'across' && from.band === to.band && Math.abs(from.column - to.column) === 2) {
    const y = Math.min(from.y, to.y);
    const top = y - 52;
    return {
      path: `M${a.x} ${from.y - 3}C${a.x} ${top} ${a.x} ${top} ${(a.x + b.x) / 2} ${top}S${b.x} ${top} ${b.x} ${to.y - head}`,
      arrow: `M${b.x} ${to.y - 3}l-9 -15h18z`,
      label: { x: (a.x + b.x) / 2, y: top },
      side: 0,
      middle: { x: (a.x + b.x) / 2, y: top },
    };
  }

  if (direction === 'down' && between.length) {
    // Go around the shapes in the way: down the middle when it is clear, otherwise along an edge.
    const clear = between.every(node => node.x > 184 || node.x + node.width < 176);
    const lane = clear ? 180 : a.x < 176 ? 36 : 324;
    const sign = Math.sign(b.y - a.y);
    const y1 = a.y + sign * (from.height / 2 + 3), y2 = b.y - sign * (to.height / 2 + 3);
    const turn = y1 + sign * 40, back = y2 - sign * 44;
    return {
      path: `M${a.x} ${y1}C${a.x} ${y1 + sign * 24} ${lane} ${y1 + sign * 16} ${lane} ${turn}V${back}C${lane} ${back + sign * 20} ${b.x} ${back + sign * 14} ${b.x} ${y2 - sign * head}`,
      arrow: `M${b.x} ${y2}l-9 ${-sign * 15}h18z`,
      label: { x: (a.x + lane) / 2, y: y1 + sign * 36 },
      side: 0,
      middle: { x: lane, y: (turn + back) / 2 },
    };
  }

  const sideways = direction === 'across' && from.band === to.band && from.column !== to.column;
  if (sideways) {
    const sign = Math.sign(b.x - a.x);
    const x1 = a.x + sign * (from.width / 2 + 3), x2 = b.x - sign * (to.width / 2 + 3);
    const y1 = a.y + shift, y2 = b.y + shift, bend = (x2 - x1) / 2;
    return {
      path: `M${x1} ${y1}C${x1 + bend} ${y1} ${x2 - bend} ${y2} ${x2 - sign * head} ${y2}`,
      arrow: `M${x2} ${y2}l${-sign * 15} -9v18z`,
      label: { x: (x1 + x2) / 2, y: branch === 'from' ? y1 : y2 },
      side: (branch === 'from' ? y1 - y2 : y2 - y1) > 4 || shift > 0 ? 1 : -1,
      middle: { x: (x1 + x2) / 2, y: (y1 + y2) / 2 },
    };
  }

  const sign = Math.sign(b.y - a.y) || 1;
  const x1 = a.x + shift, x2 = b.x + shift;
  const y1 = a.y + sign * (from.height / 2 + 3), y2 = b.y - sign * (to.height / 2 + 3), bend = (y2 - y1) / 2;
  // Two branches share one end. Their labels sit nearer the ends that differ.
  const outer = from.width < to.width ? x1 : to.width < from.width ? x2 : branch === 'from' ? x1 : x2;
  return {
    path: `M${x1} ${y1}C${x1} ${y1 + bend} ${x2} ${y2 - bend} ${x2} ${y2 - sign * head}`,
    arrow: `M${x2} ${y2}l-9 ${-sign * 15}h18z`,
    label: { x: outer, y: (y1 + y2) / 2 },
    side: 0,
    middle: { x: (x1 + x2) / 2, y: (y1 + y2) / 2 },
  };
}

export interface EdgeLabelBox { lines: string[]; x: number; y: number; width: number; height: number }
export interface DrawnEdge { edge: SceneEdge; line: PictureEdge; label?: EdgeLabelBox }

/** Every line and label for one step, placed so labels sit outside the lines they describe. */
export function drawEdges(frame: Frame, layout: PictureLayout): DrawnEdge[] {
  const across = layout.direction === 'across';
  const present = frame.nodes.map(node => layout.nodes.get(node.id)!);
  const edges = (frame.edges ?? []).filter(edge => layout.nodes.has(edge.from) && layout.nodes.has(edge.to));

  return edges.map(edge => {
    const from = layout.nodes.get(edge.from)!, to = layout.nodes.get(edge.to)!;
    const reply = edges.some(other => other.from === edge.to && other.to === edge.from);
    const shift = reply ? (from.x + from.y < to.x + to.y ? -16 : 16) : 0;
    const fanIn = edges.filter(other => other.to === edge.to).map(other => layout.nodes.get(other.from)!);
    const fanOut = edges.filter(other => other.from === edge.from).map(other => layout.nodes.get(other.to)!);
    const branch = fanIn.length > 1 ? 'from' as const : 'to' as const;
    const between = present.filter(node => node !== from && node !== to
      && node.y > Math.min(from.y, to.y) && node.y < Math.max(from.y, to.y) && node.band !== from.band && node.band !== to.band);
    const line = connect(from, to, layout.direction, shift, branch, between);

    const siblings = branch === 'from' ? fanIn : fanOut;
    if (line.side && siblings.length > 1) {
      const middle = (node: PlacedNode) => node.y + node.height / 2;
      const own = middle(branch === 'from' ? from : to);
      if (own <= Math.min(...siblings.map(middle))) line.side = -1;
      else if (own >= Math.max(...siblings.map(middle))) line.side = 1;
    }
    if (!edge.label) return { edge, line };
    // There is no room beside a vertical line, so its cross joins the label.
    const mark = !across && edge.state === 'blocked' ? '✕ ' : '';
    const lines = wrapText(mark + edge.label, across ? 15 : reply ? 12 : siblings.length > 1 ? 17 : 20);
    if (!across && reply) line.label.x += Math.sign(shift) * 48;
    const width = Math.max(...lines.map(words => words.length)) * 7.5 + 14;
    const height = lines.length * 18 + 6;
    return {
      edge, line,
      label: {
        lines, width, height,
        x: Math.max(2, Math.min(layout.width - width - 2, line.label.x - width / 2)),
        y: line.label.y + line.side * (height / 2 + (edge.state === 'blocked' ? 14 : 8)) - height / 2,
      },
    };
  });
}
