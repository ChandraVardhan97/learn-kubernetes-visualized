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

/** Split a long name where people would: after a dot, slash, dash or equals sign, or before a capital. */
function breakWord(word: string, limit: number): string[] {
  const parts = word.split(/(?<=[./=:-])|(?<=[a-z])(?=[A-Z])/).flatMap(part => part.match(new RegExp(`.{1,${limit}}`, 'g')) ?? []);
  const lines: string[] = [];
  for (const part of parts) {
    if (lines.length && lines.at(-1)!.length + part.length <= limit) lines[lines.length - 1] += part;
    else lines.push(part);
  }
  return lines;
}

/** Break text between words, splitting only a word that cannot fit on a line by itself. */
export function wrapText(text: string, limit: number): string[] {
  const lines: string[] = [];
  for (const word of text.split(/\s+/).filter(Boolean)) {
    const pieces = word.length > limit ? breakWord(word, limit) : [word];
    for (const piece of pieces) {
      const last = lines.at(-1);
      if (last !== undefined && piece === pieces[0] && last.length + piece.length < limit) lines[lines.length - 1] = `${last} ${piece}`;
      else lines.push(piece);
    }
  }
  return lines;
}

export function nodeText(node: SceneNode, width: number) {
  return {
    // A document's folded corner takes some of the first line.
    label: wrapText(node.label, Math.floor((width - (['object', 'token'].includes(kindOf(node)) ? 48 : 26)) / 9)),
    detail: wrapText(node.detail ?? '', Math.floor((width - 26) / 7.1)),
  };
}

/** Space that a shape needs above its text: a window bar, a lid, or room for an icon. */
export function headroom(kind: NonNullable<SceneNode['type']>) {
  return kind === 'actor' ? 18 : kind === 'storage' ? 20 : kind === 'cache' ? 26 : kind === 'gpu' ? 24 : kind === 'pod' ? 6 : 4;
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

  // The margins leave room for lines that have to go around a shape.
  const width = preferred === 'across' ? 948 : 376;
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
 * The layout for one step. Objects keep their places when a visual follows the same ones throughout.
 * When each step brings different objects, every step gets a layout of its own, centered at one shared height.
 */
export function stepLayout(frames: readonly Frame[], step: number, direction: Direction): PictureLayout {
  const all = new Set(frames.flatMap(frame => frame.nodes.map(node => node.id))).size;
  const shown = frames.reduce((sum, frame) => sum + frame.nodes.length, 0) / frames.length;
  if (shown / all > .7) return pictureLayout(frames, direction);

  const layouts = frames.map(frame => pictureLayout([frame], direction));
  const layout = layouts[step];
  const height = Math.max(...layouts.map(item => item.height));
  const drop = (height - layout.height) / 2;
  return { ...layout, height, nodes: new Map([...layout.nodes].map(([id, node]) => [id, { ...node, y: node.y + drop }])) };
}

type Point = { x: number; y: number };

/** A line through square corners, for connections that go around other shapes. */
function detour(points: Point[]): PictureEdge {
  const corners = points.filter((point, index) => {
    const before = points[index - 1], after = points[index + 1];
    return !before || !after || !((before.x === point.x && point.x === after.x) || (before.y === point.y && point.y === after.y));
  });
  const end = corners.at(-1)!, last = corners.at(-2)!;
  const dx = Math.sign(end.x - last.x), dy = Math.sign(end.y - last.y);
  const stop = { x: end.x - dx * 13, y: end.y - dy * 13 };
  let path = `M${corners[0].x} ${corners[0].y}`;
  for (let index = 1; index < corners.length - 1; index++) {
    const from = corners[index - 1], corner = corners[index], to = corners[index + 1];
    const reach = Math.min(16, Math.hypot(corner.x - from.x, corner.y - from.y) / 2, Math.hypot(to.x - corner.x, to.y - corner.y) / 2);
    const toward = (point: Point) => ({ x: corner.x + Math.sign(point.x - corner.x) * reach, y: corner.y + Math.sign(point.y - corner.y) * reach });
    const enter = toward(from), leave = toward(to);
    path += `L${enter.x} ${enter.y}Q${corner.x} ${corner.y} ${leave.x} ${leave.y}`;
  }
  const longest = corners.slice(1).map((point, index) => ({ from: corners[index], to: point }))
    .sort((one, two) => Math.hypot(two.to.x - two.from.x, two.to.y - two.from.y) - Math.hypot(one.to.x - one.from.x, one.to.y - one.from.y))[0];
  const middle = { x: (longest.from.x + longest.to.x) / 2, y: (longest.from.y + longest.to.y) / 2 };
  return {
    path: path + `L${stop.x} ${stop.y}`,
    arrow: dy ? `M${end.x} ${end.y}l-9 ${-dy * 15}h18z` : `M${end.x} ${end.y}l${-dx * 15} -9v18z`,
    label: middle, side: 0, middle,
  };
}

/** The corners of a route that avoids the other shapes on screen, or nothing when a plain curve is clear. */
function routeAround(from: PlacedNode, to: PlacedNode, layout: PictureLayout, present: PlacedNode[], lineUp = 0): Point[] | undefined {
  if (from.band > to.band) return routeAround(to, from, layout, present, lineUp)?.reverse();
  const others = present.filter(node => node !== from && node !== to);
  const center = (node: PlacedNode) => ({ x: node.x + node.width / 2, y: node.y + node.height / 2 });
  const a = center(from), b = center(to);
  const outside = (node: PlacedNode, side: number) => side > 0 ? node.x + node.width + 3 : node.x - 3;

  if (layout.direction === 'down') {
    const between = others.filter(node => node.band > from.band && node.band < to.band);
    if (!between.length) return undefined;
    const lanes = [layout.width / 2, layout.width - 7, 7].filter(x => between.every(node => x < node.x - 6 || x > node.x + node.width + 6));
    const lane = lanes[0] ?? layout.width - 7;
    const leave = from.y + from.height + 24, arrive = to.y - 30;
    return [{ x: a.x, y: from.y + from.height + 3 }, { x: a.x, y: leave }, { x: lane, y: leave }, { x: lane, y: arrive }, { x: b.x, y: arrive }, { x: b.x, y: to.y - 3 }];
  }

  if (from.band === to.band) {
    if (Math.abs(from.column - to.column) !== 2) return undefined;
    // Pass over the row, then come down the outer side of anything that sits above the shape.
    const row = present.filter(node => node.band === from.band);
    const top = Math.min(...row.map(node => node.y)) - 36 - lineUp * 22;
    const drop = (node: PlacedNode): Point[] => {
      const x = node.x + node.width / 2 + lineUp * 24;
      if (!row.some(other => other !== node && other.column === node.column && other.y < node.y)) return [{ x, y: node.y - 3 }, { x, y: top }];
      const side = node.column === 0 ? -1 : 1;
      const lane = outside(node, side) + side * (27 - lineUp * 9), y = node.y + node.height / 2;
      return [{ x: outside(node, side), y }, { x: lane, y }, { x: lane, y: top }];
    };
    return [...drop(from), ...drop(to).reverse()];
  }

  const under = others.some(node => node.column === from.column && (node.band > from.band || node.y > from.y) && node.y < to.y && (node.band < to.band || from.column === to.column));
  if (from.column === to.column) {
    if (!under) return undefined;
    const side = from.column === 0 ? -1 : 1, lane = outside(from, side) + side * 27;
    return [{ x: outside(from, side), y: a.y }, { x: lane, y: a.y }, { x: lane, y: b.y }, { x: outside(to, side), y: b.y }];
  }
  const arrive = Math.min(...present.filter(node => node.band === to.band).map(node => node.y)) - 44;
  const side = Math.sign(to.column - from.column), lane = outside(from, side) + side * 27;
  const start = under
    ? [{ x: outside(from, side), y: a.y }, { x: lane, y: a.y }, { x: lane, y: arrive }]
    : [{ x: a.x, y: from.y + from.height + 3 }, { x: a.x, y: arrive }];
  const covered = others.some(node => node.band === to.band && node.column === to.column && node.y < to.y);
  const approach = outside(to, -side) - side * 27;
  return covered
    ? [...start, { x: approach, y: arrive }, { x: approach, y: b.y }, { x: outside(to, -side), y: b.y }]
    : [...start, { x: b.x, y: arrive }, { x: b.x, y: to.y - 3 }];
}

/**
 * Connect two shapes with a curve that leaves and arrives square to their sides.
 * When edges share one shape, `branch` names the end that differs, so each label sits beside its own end.
 */
export function connect(from: PlacedNode, to: PlacedNode, direction: Direction, shift = 0, branch: 'from' | 'to' = 'to'): PictureEdge {
  const head = 13;
  const center = (node: PlacedNode) => ({ x: node.x + node.width / 2, y: node.y + node.height / 2 });
  const a = center(from), b = center(to);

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
export interface DrawnEdge { edge: SceneEdge; line: PictureEdge; crossed: boolean; label?: EdgeLabelBox }

/** Every line and label for one step, placed so labels sit outside the lines they describe. */
export function drawEdges(frame: Frame, layout: PictureLayout): DrawnEdge[] {
  const across = layout.direction === 'across';
  const present = frame.nodes.map(node => layout.nodes.get(node.id)!);
  const edges = (frame.edges ?? []).filter(edge => layout.nodes.has(edge.from) && layout.nodes.has(edge.to));

  let detours = 0;
  const drawn = edges.map(edge => {
    const from = layout.nodes.get(edge.from)!, to = layout.nodes.get(edge.to)!;
    const reply = edges.some(other => other.from === edge.to && other.to === edge.from);
    const shift = reply ? (from.x + from.y < to.x + to.y ? -16 : 16) : 0;
    const fanIn = edges.filter(other => other.to === edge.to).map(other => layout.nodes.get(other.from)!);
    const fanOut = edges.filter(other => other.from === edge.from).map(other => layout.nodes.get(other.to)!);
    const branch = fanIn.length > 1 ? 'from' as const : 'to' as const;
    const around = routeAround(from, to, layout, present, detours);
    if (around) detours++;
    const line = around ? detour(around) : connect(from, to, layout.direction, shift, branch);

    const siblings = branch === 'from' ? fanIn : fanOut;
    if (line.side && siblings.length > 1) {
      const middle = (node: PlacedNode) => node.y + node.height / 2;
      const own = middle(branch === 'from' ? from : to);
      if (own <= Math.min(...siblings.map(middle))) line.side = -1;
      else if (own >= Math.max(...siblings.map(middle))) line.side = 1;
    }
    if (!across && reply) line.label.x += Math.sign(shift) * 48;
    // There is no room beside a vertical line, so its cross joins the label.
    const crossed = edge.state === 'blocked' && (across || !edge.label);
    const limit = across ? 15 : reply ? 12 : siblings.length > 1 ? 17 : 20;
    return { edge, line, crossed, limit };
  });

  const taken: Area[] = [
    ...present,
    ...drawn.filter(item => item.crossed).map(({ line }) => ({ x: line.middle.x - 13, y: line.middle.y - 13, width: 26, height: 26 })),
  ];
  return drawn.map(({ edge, line, crossed, limit }) => {
    if (!edge.label) return { edge, line, crossed };
    const lines = wrapText((edge.state === 'blocked' && !crossed ? '✕ ' : '') + edge.label, limit);
    const width = Math.max(...lines.map(words => words.length)) * 8 + 14;
    const height = lines.length * 18 + 6;
    const label = freeSpace({
      lines, width, height,
      x: line.label.x - width / 2,
      y: line.label.y + line.side * (height / 2 + (crossed ? 14 : 8)) - height / 2,
    }, taken, layout);
    taken.push(label);
    return { edge, line, crossed, label };
  });
}

type Area = { x: number; y: number; width: number; height: number };
const covers = (a: Area, b: Area) => a.x < b.x + b.width && b.x < a.x + a.width && a.y < b.y + b.height && b.y < a.y + a.height;

/** Nudge a label to the nearest place where it hides neither a shape nor another label. */
function freeSpace(box: EdgeLabelBox, others: Area[], layout: PictureLayout): EdgeLabelBox {
  const fit = (x: number, y: number) => ({
    ...box,
    x: Math.max(2, Math.min(layout.width - box.width - 2, x)),
    y: Math.max(-8, Math.min(layout.height - box.height + 8, y)),
  });
  const start = fit(box.x, box.y);
  let best = start, shortest = Infinity;
  if (!others.some(other => covers(start, other))) return start;
  for (let dy = -150; dy <= 150; dy += 6) for (let dx = -150; dx <= 150; dx += 6) {
    const distance = Math.hypot(dx, dy);
    if (distance >= shortest) continue;
    const place = fit(box.x + dx, box.y + dy);
    if (others.some(other => covers(place, other))) continue;
    best = place;
    shortest = distance;
  }
  return best;
}
