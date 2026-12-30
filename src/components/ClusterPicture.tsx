import type { Frame, SceneNode } from '../lib/scene-types';
import {
  detailLine, detailSize, drawEdges, headroom, kindOf, labelLine, labelSize, nodeText, stepLayout,
  type Direction, type EdgeLabelBox, type PictureLayout, type PlacedNode,
} from '../lib/picture-layout';

/** The site's one drawing of each kind of object. Lessons and labs both use it. */
export function Shape({ kind, width: w, height: h }: { kind: NonNullable<SceneNode['type']>; width: number; height: number }) {
  switch (kind) {
    case 'pod':
      return <rect className="picture-pod" width={w} height={h} rx={Math.min(h / 2, 38)} />;
    case 'service':
      return <rect className="picture-service" width={w} height={h} rx={Math.min(h / 2, 44)} />;
    case 'node':
      return <>
        <rect className="picture-node" width={w} height={h} rx={14} />
        <path className="picture-node-base" d={`M0 ${h - 12}h${w}v0a14 12 0 0 1 -14 12h${28 - w}a14 12 0 0 1 -14 -12z`} />
      </>;
    case 'storage':
      return <>
        <path className="picture-storage" d={`M0 13v${h - 26}c0 17 ${w} 17 ${w} 0v${26 - h}`} />
        <ellipse className="picture-storage-lid" cx={w / 2} cy={13} rx={w / 2} ry={12} />
      </>;
    case 'control':
      return <>
        <rect className="picture-control" width={w} height={h} rx={16} />
        <rect className="picture-control-line" x={7} y={7} width={w - 14} height={h - 14} rx={10} />
      </>;
    case 'actor':
      return <>
        <rect className="picture-actor" width={w} height={h} rx={12} />
        <g className="picture-actor-dots"><circle cx={16} cy={14} r={4} /><circle cx={29} cy={14} r={4} /><circle cx={42} cy={14} r={4} /></g>
      </>;
    case 'token':
      // A kitchen ticket: a bite out of each short side.
      return <path className="picture-token" d={`M14 0h${w - 28}a14 14 0 0 1 14 14v${h / 2 - 25}a11 11 0 0 0 0 22v${h / 2 - 25}a14 14 0 0 1 -14 14h${28 - w}a14 14 0 0 1 -14 -14v${25 - h / 2}a11 11 0 0 0 0 -22v${25 - h / 2}a14 14 0 0 1 14 -14z`} />;
    case 'gpu': {
      const cells = Math.floor((w - 28) / 24);
      const legs = Math.floor((w - 20) / 22);
      return <>
        <path className="picture-gpu-legs" d={Array.from({ length: legs }, (_, index) => `M${(w - (legs - 1) * 22) / 2 + index * 22} -6v${h + 12}`).join('')} />
        <rect className="picture-gpu" width={w} height={h} rx={10} />
        <g className="picture-gpu-memory">{Array.from({ length: cells }, (_, index) => <rect key={index} x={(w - cells * 24 + 8) / 2 + index * 24} y={9} width={16} height={12} rx={3} />)}</g>
      </>;
    }
    case 'cache': {
      const cells = Math.floor((w - 8) / 20);
      const edge = (w - cells * 20) / 2;
      return <>
        <rect className="picture-cache" width={w} height={h} rx={10} />
        <path className="picture-cache-cells" d={`M0 24h${w}` + Array.from({ length: cells - 1 }, (_, index) => `M${edge + (index + 1) * 20} 0v24`).join('')} />
        <g className="picture-cache-notes">{Array.from({ length: Math.ceil(cells * .6) }, (_, index) => <circle key={index} cx={edge + index * 20 + 10} cy={12.5} r={4} />)}</g>
      </>;
    }
    default:
      return <>
        <path className="picture-object" d={`M8 0h${w - 30}l22 22v${h - 30}a8 8 0 0 1 -8 8h${16 - w}a8 8 0 0 1 -8 -8v${16 - h}a8 8 0 0 1 8 -8z`} />
        <path className="picture-object-fold" d={`M${w - 22} 0v14a8 8 0 0 0 8 8h14z`} />
      </>;
  }
}

/** One shape on its own, for explaining what the drawings mean. */
export function ShapeSample({ kind }: { kind: NonNullable<SceneNode['type']> }) {
  const [width, height] = kind === 'pod' ? [64, 104] : kind === 'service' ? [148, 56] : kind === 'storage' ? [96, 92] : kind === 'token' ? [104, 64] : [132, 84];
  return (
    <svg className="shape-sample" width={width + 6} height={height + 6} viewBox={`-3 -3 ${width + 6} ${height + 6}`} aria-hidden="true">
      <Shape kind={kind} width={width} height={height} />
    </svg>
  );
}

function Ring({ kind, width, height }: { kind: string; width: number; height: number }) {
  const round = kind === 'pod' || kind === 'service';
  return <rect className="picture-ring" x={-7} y={-7} width={width + 14} height={height + 14} rx={round ? Math.min(height / 2, 40) + 7 : 20} />;
}

function Badge({ state, x }: { state: 'failed' | 'warning' | 'ready'; x: number }) {
  return (
    <g className="picture-badge" data-state={state} transform={`translate(${x} 2)`}>
      <circle r={14} />
      <path d={state === 'failed' ? 'M-5-5l10 10M5-5l-10 10' : state === 'warning' ? 'M0-7v8M0 6v.5' : 'M-6 0l4 5l8-9'} />
    </g>
  );
}

function PictureNode({ node, place }: { node: SceneNode; place: PlacedNode }) {
  const kind = kindOf(node);
  const state = node.state ?? 'idle';
  const { label, detail } = nodeText(node, place.width);
  const text = label.length * labelLine + (detail.length ? detail.length * detailLine + 3 : 0);
  const base = kind === 'node' ? 6 : 0;
  const top = (place.height + headroom(kind) - base - text) / 2;
  const center = place.width / 2;
  return (
    <g className="picture-item" data-kind={kind} data-state={state} transform={`translate(${place.x} ${place.y})`}>
      {state !== 'idle' && state !== 'ready' && <Ring kind={kind} width={place.width} height={place.height} />}
      <Shape kind={kind} width={place.width} height={place.height} />
      <text className="picture-label" fontSize={labelSize} textAnchor="middle">
        {label.map((line, index) => <tspan key={index} x={center} y={top + index * labelLine + 16}>{line}</tspan>)}
      </text>
      {detail.length > 0 && (
        <text className="picture-detail" fontSize={detailSize} textAnchor="middle">
          {detail.map((line, index) => <tspan key={index} x={center} y={top + label.length * labelLine + 3 + index * detailLine + 13}>{line}</tspan>)}
        </text>
      )}
      {(state === 'failed' || state === 'warning' || state === 'ready') && <Badge state={state} x={place.width - 16} />}
    </g>
  );
}

function EdgeLabel({ box }: { box: EdgeLabelBox }) {
  return (
    <g className="picture-edge-label">
      <rect x={box.x} y={box.y} width={box.width} height={box.height} rx={7} />
      <text fontSize={15} textAnchor="middle">
        {box.lines.map((words, index) => <tspan key={index} x={box.x + box.width / 2} y={box.y + 17 + index * 18}>{words}</tspan>)}
      </text>
    </g>
  );
}

function Picture({ frame, layout }: { frame: Frame; layout: PictureLayout }) {
  const edges = drawEdges(frame, layout);
  return (
    <svg className="cluster-picture-svg" data-direction={layout.direction} viewBox={`0 0 ${layout.width} ${layout.height}`} aria-hidden="true">
      {edges.map(({ edge, line }, index) => (
        <g key={index} className="picture-edge" data-state={edge.state ?? 'idle'}>
          <path className="picture-line" d={line.path} pathLength={1} />
          <path className="picture-arrow" d={line.arrow} />
        </g>
      ))}
      {frame.nodes.map(node => <PictureNode key={node.id} node={node} place={layout.nodes.get(node.id)!} />)}
      {edges.map(({ label }, index) => label && <EdgeLabel key={index} box={label} />)}
      {edges.map(({ line, crossed }, index) => crossed && (
        <path key={index} className="picture-cross" d={`M${line.middle.x - 9} ${line.middle.y - 9}l18 18m0-18l-18 18`} />
      ))}
    </svg>
  );
}

/** Wide and narrow drawings of the same step. Styles show the one that fits its container. */
export default function ClusterPicture({ frames, step, only }: { frames: readonly Frame[]; step: number; only?: Direction }) {
  const directions: Direction[] = only ? [only] : ['across', 'down'];
  return (
    <div className="cluster-picture" data-only={only}>
      {directions.map(direction => <Picture key={direction + step} frame={frames[step]} layout={stepLayout(frames, step, direction)} />)}
    </div>
  );
}
