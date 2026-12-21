import { memo, useMemo, type CSSProperties, type ReactNode } from 'react';
import type { ArrFrame, Cell, Frame, GraphFrame, GridFrame, ListFrame, SeqFrame, SpanFrame, Tone, TreeFrame, ViewFrame } from './engine';
import { graphLayout, nodeWidth, treeLayout } from './layout';

/*
 * Draws one photo of the recorder. The elements keep their keys from photo to photo, so the browser glides them from
 * the old place to the new one (CSS transitions); nothing here runs a timer.
 */
const move = (x: number, y: number): CSSProperties => ({ transform: `translate(${x}px, ${y}px)` });
const path = (d: string) => ({ d, style: { d: `path("${d}")` } as CSSProperties });
const letters = (cells: Cell[]) => cells.reduce<number>((m, c) => Math.max(m, String(c).length), 1);

function Box({ name, children, className }: { name: string; children: ReactNode; className?: string }) {
  return <figure className={`dr-view ${className ?? ''}`}>{name && <figcaption>{name}</figcaption>}<div className="dr-scroll">{children}</div></figure>;
}

function ArrView({ f }: { f: ArrFrame }) {
  const n = f.cells.length, W = Math.min(150, Math.max(42, letters(f.cells) * 9 + 18, ...(f.index ? [letters(f.index) * 7 + 10] : [])));
  const names = Object.keys(f.ptr), top = Math.max(1, ...f.cells.map((c) => Math.abs(Number(c)) || 0));
  // Several pointers at one place stand below each other.
  const rank = (k: string) => names.slice(0, names.indexOf(k)).filter((o) => f.ptr[o] === f.ptr[k]).length;
  const rows = names.length ? Math.max(...names.map(rank)) + 1 : 0;
  if (!n) return <Box name={f.name}><p className="dr-empty">empty</p></Box>;
  return (
    <Box name={f.name}>
      <div className="dr-arr" style={{ width: n * W, paddingBottom: rows * 24, '--w': `${W}px` } as CSSProperties}>
        <div className={f.bars ? 'dr-bars' : 'dr-cells'}>
          {f.cells.map((c, i) => (
            <div key={i} className="dr-slot">
              {f.bars ? <div className="dr-bar" data-tone={f.tone[i]} style={{ height: 8 + (Math.abs(Number(c) || 0) / top) * 118 }}><span>{c}</span></div>
                : <div className="dr-cell" data-tone={f.tone[i]}><span key={String(c)}>{c === ' ' ? '␣' : c}</span></div>}
              <small>{f.index ? f.index[i] : i}</small>
            </div>
          ))}
        </div>
        {names.map((k) => {
          const i = f.ptr[k], out = i < 0 || i >= n;
          return <span key={k} className="dr-ptr" data-out={out || undefined} style={{ transform: `translateX(${(Math.min(n, Math.max(-1, i)) + 0.5) * W}px) translateX(-50%)`, bottom: (rows - 1 - rank(k)) * 24 }}>{rank(k) === 0 && '↑ '}{k}</span>;
        })}
      </div>
    </Box>
  );
}

function GridView({ f }: { f: GridFrame }) {
  const W = f.plain ? 22 : Math.min(120, Math.max(38, letters(f.rows.flat()) * 8.5 + 16, letters(f.colHead ?? []) * 7 + 12));
  const at = Object.entries(f.at);
  return (
    <Box name={f.name}>
      <table className={`dr-grid ${f.plain ? 'plain' : ''}`} style={{ '--w': `${W}px` } as CSSProperties}>
        {f.colHead && <thead><tr>{f.rowHead && <td />}{f.colHead.map((c, i) => <th key={i} scope="col">{c}</th>)}</tr></thead>}
        <tbody>
          {f.rows.map((row, r) => (
            <tr key={r}>
              {f.rowHead && <th scope="row">{f.rowHead[r]}</th>}
              {row.map((c, i) => {
                const names = at.filter(([, p]) => p === `${r},${i}`).map(([k]) => k).join(' ');
                return <td key={i}><div className="dr-cell" data-tone={f.tone[`${r},${i}`]}><span key={String(c)}>{c}</span>{names && <em>{names}</em>}</div></td>;
              })}
            </tr>
          ))}
        </tbody>
      </table>
    </Box>
  );
}

function SeqView({ f }: { f: SeqFrame }) {
  if (f.style === 'vars') return <div className="dr-vars">{f.items.map((x) => <div key={x.key} data-tone={x.tone}><small>{x.key}</small><b key={x.value}>{x.value === '' ? '–' : x.value}</b></div>)}</div>;
  return (
    <Box name={f.name} className={`dr-${f.style}`}>
      {f.items.length === 0 ? <p className="dr-empty">empty</p> : f.style === 'text' ? <pre className="dr-text">{f.items.map((x, i) => <span key={i} data-tone={x.tone}>{x.key || ' '}{'\n'}</span>)}</pre> : (
        <ol className="dr-seq">
          {f.items.map((x, i) => (
            // A stack grows at its end, so the index is a stable name there; the others are named by what they hold.
            <li key={f.style === 'stack' ? i : f.style === 'map' ? x.key : `${x.key}#${f.items.slice(i).filter((y) => y.key === x.key).length}`} data-tone={x.tone}>
              {x.key}{x.value !== undefined && <><i>→</i><b>{x.value}</b></>}
              {f.style === 'stack' && i === f.items.length - 1 && <small>top</small>}
              {f.style === 'queue' && i === 0 && <small>front</small>}
            </li>
          ))}
        </ol>
      )}
    </Box>
  );
}

function Svg({ width, height, children, label }: { width: number; height: number; children: ReactNode; label: string }) {
  return <svg className="dr-svg" role="img" aria-label={label} viewBox={`0 0 ${width} ${height}`} style={{ width, minWidth: Math.min(width, Math.max(260, width * 0.62)) }}>{children}</svg>;
}

function Node({ x, y, label, tone, tag, ptr, square, corner }: { x: number; y: number; label: string; tone?: Tone; tag?: string; ptr?: string; square?: boolean; /** the tag stands at the upper right, away from the edges */ corner?: boolean }) {
  const w = nodeWidth(label);
  return (
    <g className="dr-node" data-tone={tone} style={move(x, y)}>
      <rect className="dr-node-side" x={-w / 2} y={-14} width={w} height={36} rx={square ? 9 : 18} />
      <g className="dr-node-top">
        <rect x={-w / 2} y={-18} width={w} height={36} rx={square ? 9 : 18} />
        <text y={5}>{label}</text>
      </g>
      {tag !== undefined && (corner ? <text className="dr-tag corner" x={w / 2 - 4} y={-17}>{tag}</text> : <text className="dr-tag" y={36}>{tag}</text>)}
      {ptr && <text className="dr-name" y={-25}>{ptr}</text>}
    </g>
  );
}

function TreeView({ f }: { f: TreeFrame }) {
  const { at, width, height } = treeLayout(f);
  if (!f.nodes.length) return <Box name={f.name}><p className="dr-empty">empty tree</p></Box>;
  return (
    <Box name={f.name}>
      <Svg width={width} height={height} label={`${f.name}: ${f.nodes.map((n) => n.label).join(', ')}`}>
        {f.nodes.map((n) => {
          const a = at.get(n.parent), b = at.get(n.id)!;
          if (!a) return null;
          return (
            <g key={n.id} className="dr-edge" data-tone={n.tone === 'dim' ? 'dim' : undefined}>
              <path {...path(`M ${a.x} ${a.y + 16} C ${a.x} ${a.y + 40} ${b.x} ${b.y - 44} ${b.x} ${b.y - 18}`)} />
              {n.edge && <text className="dr-weight" style={move((a.x + b.x * 2) / 3, (a.y + b.y * 2) / 3 - 7)}>{n.edge}</text>}
            </g>
          );
        })}
        {f.nodes.map((n) => { const p = at.get(n.id)!; return <Node key={n.id} x={p.x} y={p.y} label={n.label} tone={n.tone} tag={n.tag} ptr={n.ptr} />; })}
      </Svg>
    </Box>
  );
}

function GraphView({ f, layout }: { f: GraphFrame; layout: ReturnType<typeof graphLayout> }) {
  const { at, width, height } = layout, both = new Set(f.edges.map((e) => `${e.from}>${e.to}`));
  if (!f.nodes.length) return <Box name={f.name}><p className="dr-empty">no nodes yet</p></Box>;
  return (
    <Box name={f.name}>
      <Svg width={width} height={height} label={`${f.name}: ${f.nodes.map((n) => n.id).join(', ')}`}>
        {f.edges.map((e, i) => {
          const a = at.get(e.from), b = at.get(e.to);
          if (!a || !b || e.from === e.to) return null;
          const dx = b.x - a.x, dy = b.y - a.y, d = Math.hypot(dx, dy) || 1, ux = dx / d, uy = dy / d;
          const bend = f.directed && both.has(`${e.to}>${e.from}`) ? 16 : 0;
          const mx = (a.x + b.x) / 2 - uy * bend, my = (a.y + b.y) / 2 + ux * bend;
          // Where the line meets the border of a wide node.
          const r = Math.min(b.w / 2 / Math.max(0.01, Math.abs(ux)), 18 / Math.max(0.01, Math.abs(uy)), Math.max(b.w / 2, 18)) + 2;
          const ex = b.x - ux * r, ey = b.y - uy * r;
          return (
            <g key={i} className="dr-edge" data-tone={e.tone}>
              <path d={`M ${a.x} ${a.y} Q ${mx - uy * bend} ${my + ux * bend} ${ex} ${ey}`} />
              {f.directed && <polygon points="0,0 -9,-5 -9,5" transform={`translate(${ex} ${ey}) rotate(${(Math.atan2(ey - (my + ux * bend), ex - (mx - uy * bend)) * 180) / Math.PI})`} />}
              {e.label !== undefined && <><circle cx={mx} cy={my} r={Math.max(9, e.label.length * 4 + 3)} /><text className="dr-weight" x={mx} y={my + 4}>{e.label}</text></>}
            </g>
          );
        })}
        {f.nodes.map((n) => { const p = at.get(n.id)!; return <Node key={n.id} x={p.x} y={p.y} label={n.id} tone={n.tone} tag={n.tag} corner />; })}
      </Svg>
    </Box>
  );
}

function ListView({ f }: { f: ListFrame }) {
  if (!f.nodes.length) return <Box name={f.name}><p className="dr-empty">empty list</p></Box>;
  const step = Math.max(...f.nodes.map((n) => nodeWidth(n.label)), 40) + 40, tall = f.nodes.some((n) => n.extra) ? 116 : 92;
  const at = new Map(f.nodes.map((n) => [n.id, { x: 40 + n.col * step, y: 58 + n.row * tall, w: nodeWidth(n.label), row: n.row, col: n.col }]));
  const all = [...at.values()], width = Math.max(...all.map((p) => p.x)) + step, height = Math.max(...all.map((p) => p.y)) + 56;
  const arrow = (from: number, to: number, kind: 'next' | 'prev' | 'extra') => {
    const a = at.get(from)!, b = at.get(to);
    if (!b) return null;
    const way = b.x > a.x ? 1 : -1, near = a.row === b.row && Math.abs(a.col - b.col) === 1, up = kind === 'extra' ? 1 : way > 0 ? -1 : 1;
    let d: string, turn: number;
    if (from === to) { d = `M ${a.x - 9} ${a.y - 18} C ${a.x - 26} ${a.y - 48} ${a.x + 26} ${a.y - 48} ${a.x + 9} ${a.y - 19}`; turn = 100; }
    else if (near && kind !== 'extra') { const y = kind === 'prev' ? 8 : f.double ? -7 : 0; d = `M ${a.x + (way * a.w) / 2} ${a.y + y} C ${a.x + (way * a.w) / 2 + way * 8} ${a.y + y} ${b.x - (way * b.w) / 2 - way * 12} ${b.y + y} ${b.x - (way * b.w) / 2 - way * 2} ${b.y + y}`; turn = way > 0 ? 0 : 180; }
    else if (a.row === b.row) { const h = Math.min(46, 20 + Math.abs(a.col - b.col) * 6); d = `M ${a.x + way * 7} ${a.y + up * 18} C ${a.x + way * 22} ${a.y + up * (18 + h)} ${b.x - way * 22} ${b.y + up * (18 + h)} ${b.x - way * 7} ${b.y + up * 20}`; turn = up > 0 ? -90 - way * -14 : 90 - way * 14; }
    else { const down = b.y > a.y ? 1 : -1; d = `M ${a.x} ${a.y + down * 18} C ${a.x} ${a.y + down * 44} ${b.x} ${b.y - down * 46} ${b.x} ${b.y - down * 20}`; turn = 90 * down; }
    const end = d.split(' ').slice(-2).join(' ');
    return <g key={`${from}${kind}`} className="dr-edge" data-kind={kind}><path {...path(d)} /><polygon points="0,0 -8,-4.5 -8,4.5" style={{ transform: `translate(${end.replace(' ', 'px, ')}px) rotate(${turn}deg)` }} /></g>;
  };
  return (
    <Box name={f.name}>
      <Svg width={width} height={height} label={`${f.name}: ${f.nodes.map((n) => n.label).join(', ')}`}>
        {f.nodes.map((n) => {
          if (n.next) return arrow(n.id, n.next, 'next');
          // The end of the list. In a turned list an arrow comes in from the right, so the mark goes to the left.
          const p = at.get(n.id)!, side = f.nodes.some((o) => o.next === n.id && o.row === n.row && o.col > n.col) ? -1 : 1;
          return <g key={`${n.id}end`} className="dr-null" style={move(p.x + (side * p.w) / 2, p.y)}><path d={side > 0 ? 'M 0 0 h 12 M 12 -7 v 14 M 16 -4 v 8' : 'M 0 0 h -12 M -12 -7 v 14 M -16 -4 v 8'} /></g>;
        })}
        {f.nodes.map((n) => (n.prev ? arrow(n.id, n.prev, 'prev') : null))}
        {f.nodes.map((n) => (n.extra ? arrow(n.id, n.extra, 'extra') : null))}
        {f.nodes.map((n) => { const p = at.get(n.id)!; return <Node key={n.id} x={p.x} y={p.y} label={n.label} tone={n.tone} ptr={n.ptr} square />; })}
      </Svg>
      {f.extraName && f.nodes.some((n) => n.extra) && <p className="dr-legend"><i /> {f.extraName}</p>}
    </Box>
  );
}

function SpanView({ f, low, high }: { f: SpanFrame; low: number; high: number }) {
  const k = 100 / (high - low || 1);
  const rows = Math.max(0, ...f.items.map((s) => s.row)) + 1;
  return (
    <Box name={f.name}>
      <div className="dr-spans" style={{ height: rows * 34 + 24 }}>
        {f.items.map((s, i) => <div key={i} className="dr-span" data-tone={s.tone} style={{ left: `${(s.from - low) * k}%`, width: `max(${(s.to - s.from) * k}%, 6px)`, top: s.row * 34 }}><span>{s.label}</span></div>)}
        {f.line !== null && <div className="dr-line" style={{ left: `${(f.line - low) * k}%` }}><small>{f.line}</small></div>}
        <small className="dr-from">{low}</small><small className="dr-to">{high}</small>
      </div>
    </Box>
  );
}

/** Text with `code` in it. */
export function Note({ text }: { text: string }) {
  return <>{text.split('`').map((s, i) => (i % 2 ? <code key={i}>{s}</code> : s))}</>;
}

/** All views of one step. The recording is needed too: a graph is laid out once for all of its steps. */
export const Stage = memo(function Stage({ frames, at }: { frames: Frame[]; at: number }) {
  const layouts = useMemo(() => {
    const byName = new Map<string, GraphFrame[]>();
    for (const f of frames) for (const v of f.views) if (v.kind === 'graph') byName.set(v.name, [...(byName.get(v.name) ?? []), v]);
    return new Map([...byName].map(([name, list]) => [name, graphLayout(list)]));
  }, [frames]);
  // All time lines of a question share one scale, from the first step to the last.
  const scale = useMemo(() => {
    const all = frames.flatMap((f) => f.views.flatMap((v) => (v.kind === 'spans' ? v.items : [])));
    return { low: all.reduce((m, s) => Math.min(m, s.from), 0), high: all.reduce((m, s) => Math.max(m, s.to), 1) };
  }, [frames]);
  const draw = (v: ViewFrame, i: number) => {
    const key = `${v.kind}:${v.name}:${i}`;
    switch (v.kind) {
      case 'arr': return <ArrView key={key} f={v} />;
      case 'grid': return <GridView key={key} f={v} />;
      case 'seq': return <SeqView key={key} f={v} />;
      case 'tree': return <TreeView key={key} f={v} />;
      case 'graph': return <GraphView key={key} f={v} layout={layouts.get(v.name)!} />;
      case 'list': return <ListView key={key} f={v} />;
      case 'spans': return <SpanView key={key} f={v} {...scale} />;
    }
  };
  // The variables stand on top, whenever they were added.
  const views = frames[at].views, vars = views.filter((v) => v.kind === 'seq' && v.style === 'vars');
  return <>{vars.map(draw)}<div className="dr-views">{views.filter((v) => !vars.includes(v)).map((v, i, all) => draw(v, all.slice(0, i).filter((x) => x.kind === v.kind && x.name === v.name).length))}</div></>;
});
