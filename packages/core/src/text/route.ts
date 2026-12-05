import type { Vec2 } from '../geometry/vec2';

/**
 * One-stroke routing for line drawings: the shortest way to draw every line of a drawing with as
 * few pen lifts as possible, going back over lines where it must (the route inspection, or
 * "Chinese postman", problem).
 *
 * Lines that cross, touch end to middle, or share a stretch are joined where they meet. Each
 * connected part of the drawing becomes one stroke; the part holding `start` runs from `start`
 * to `end`.
 */

const EPS = 1e-6;
const key = (p: Vec2) => `${Math.round(p.x / EPS)},${Math.round(p.y / EPS)}`;
const dist = (a: Vec2, b: Vec2) => Math.hypot(a.x - b.x, a.y - b.y);

/** Where segment a–b meets c–d, as the share t along a–b, for crossings and touches. */
function crossings(a: Vec2, b: Vec2, c: Vec2, d: Vec2): number[] {
  const rx = b.x - a.x;
  const ry = b.y - a.y;
  const sx = d.x - c.x;
  const sy = d.y - c.y;
  const len = Math.hypot(rx, ry);
  if (len < EPS) return [];
  const den = rx * sy - ry * sx;
  const out: number[] = [];
  // c or d on a–b (touching, or overlapping when parallel).
  for (const p of [c, d]) {
    const t = ((p.x - a.x) * rx + (p.y - a.y) * ry) / (len * len);
    const off = Math.abs((p.x - a.x) * ry - (p.y - a.y) * rx) / len;
    if (off < EPS && t > -EPS / len && t < 1 + EPS / len) out.push(t);
  }
  if (Math.abs(den) > EPS * EPS) {
    const t = ((c.x - a.x) * sy - (c.y - a.y) * sx) / den;
    const u = ((c.x - a.x) * ry - (c.y - a.y) * rx) / den;
    const tol = EPS / len;
    const ulen = Math.hypot(sx, sy);
    if (t > -tol && t < 1 + tol && u > -EPS / ulen && u < 1 + EPS / ulen) out.push(t);
  }
  return out;
}

type Edge = { a: number; b: number; points: Vec2[]; length: number };

/** The drawing as a graph: nodes where lines end or meet, edges the line pieces between. */
function buildGraph(lines: Vec2[][]) {
  // Split points along each line: per line, per segment, shares t.
  const splits = lines.map((l) => l.map(() => [] as number[]));
  for (let i = 0; i < lines.length; i++)
    for (let k = 0; k + 1 < lines[i]!.length; k++) {
      const a = lines[i]![k]!;
      const b = lines[i]![k + 1]!;
      for (let j = 0; j < lines.length; j++)
        for (let l = 0; l + 1 < lines[j]!.length; l++) {
          // A line's own neighbouring segments share their end: not a meeting.
          if (i === j && Math.abs(k - l) <= 1) continue;
          for (const t of crossings(a, b, lines[j]![l]!, lines[j]![l + 1]!)) splits[i]![k]!.push(t);
        }
    }
  const nodes = new Map<string, number>();
  const nodePts: Vec2[] = [];
  const node = (p: Vec2) => {
    const k = key(p);
    let n = nodes.get(k);
    if (n === undefined) {
      n = nodePts.length;
      nodes.set(k, n);
      nodePts.push(p);
    }
    return n;
  };
  const edges: Edge[] = [];
  const seen = new Set<string>();
  lines.forEach((line, i) => {
    // The line with its split points added, each marked as a node or not.
    const pts: { p: Vec2; isNode: boolean }[] = [];
    line.forEach((p, k) => {
      pts.push({ p, isNode: k === 0 || k === line.length - 1 });
      const b = line[k + 1];
      if (!b) return;
      const ts = [...new Set(splits[i]![k]!.map((t) => Math.min(Math.max(t, 0), 1)))].sort(
        (x, y) => x - y,
      );
      for (const t of ts) {
        const q = { x: p.x + (b.x - p.x) * t, y: p.y + (b.y - p.y) * t };
        if (t < EPS) pts[pts.length - 1]!.isNode = true;
        else if (t > 1 - EPS) {
          // The next vertex: marked when it's pushed.
          pts.push({ p: b, isNode: true });
        } else pts.push({ p: q, isNode: true });
      }
    });
    // Merge repeated points (a split at a vertex), keeping node marks.
    const merged: { p: Vec2; isNode: boolean }[] = [];
    for (const v of pts) {
      const last = merged[merged.length - 1];
      if (last && dist(last.p, v.p) < EPS) last.isNode ||= v.isNode;
      else merged.push({ ...v });
    }
    let from = 0;
    for (let k = 1; k < merged.length; k++) {
      if (!merged[k]!.isNode) continue;
      const piece = merged.slice(from, k + 1).map((v) => v.p);
      from = k;
      let length = 0;
      for (let m = 1; m < piece.length; m++) length += dist(piece[m - 1]!, piece[m]!);
      if (length < EPS) continue;
      const a = node(piece[0]!);
      const b = node(piece[piece.length - 1]!);
      // Two lines along the same stretch: draw it once.
      const id =
        piece.length === 2 ? [Math.min(a, b), Math.max(a, b)].join('-') : piece.map(key).join(' ');
      if (seen.has(id)) continue;
      seen.add(id);
      seen.add(piece.length === 2 ? id : [...piece].reverse().map(key).join(' '));
      edges.push({ a, b, points: piece, length });
    }
  });
  return { nodePts, edges, node: (p: Vec2) => nodes.get(key(p)) };
}

/** Shortest paths from `src` over the edges: distance and the edge used to reach each node. */
function dijkstra(n: number, adj: number[][], edges: Edge[], src: number) {
  const d = new Array<number>(n).fill(Infinity);
  const via = new Array<number>(n).fill(-1);
  const done = new Uint8Array(n);
  d[src] = 0;
  for (;;) {
    let u = -1;
    for (let i = 0; i < n; i++) if (!done[i] && d[i]! < Infinity && (u < 0 || d[i]! < d[u]!)) u = i;
    if (u < 0) break;
    done[u] = 1;
    for (const e of adj[u]!) {
      const ed = edges[e]!;
      const v = ed.a === u ? ed.b : ed.a;
      if (d[u]! + ed.length < d[v]! - 1e-12) {
        d[v] = d[u]! + ed.length;
        via[v] = e;
      }
    }
  }
  return { d, via };
}

/** Pairs up `odd` nodes with the least total distance (exact for up to 16, else greedy). */
function pairUp(odd: number[], cost: (a: number, b: number) => number): [number, number][] {
  const n = odd.length;
  if (n === 0) return [];
  if (n > 16) {
    const left = [...odd];
    const out: [number, number][] = [];
    while (left.length) {
      const a = left.shift()!;
      let best = 0;
      for (let i = 1; i < left.length; i++) if (cost(a, left[i]!) < cost(a, left[best]!)) best = i;
      out.push([a, left.splice(best, 1)[0]!]);
    }
    return out;
  }
  const memo = new Map<number, { c: number; pairs: [number, number][] }>();
  const solve = (mask: number): { c: number; pairs: [number, number][] } => {
    if (mask === 0) return { c: 0, pairs: [] };
    const hit = memo.get(mask);
    if (hit) return hit;
    let i = 0;
    while (!(mask & (1 << i))) i++;
    let best = { c: Infinity, pairs: [] as [number, number][] };
    for (let j = i + 1; j < n; j++) {
      if (!(mask & (1 << j))) continue;
      const rest = solve(mask & ~(1 << i) & ~(1 << j));
      const c = rest.c + cost(odd[i]!, odd[j]!);
      if (c < best.c) best = { c, pairs: [[odd[i]!, odd[j]!], ...rest.pairs] };
    }
    memo.set(mask, best);
    return best;
  };
  return solve((1 << n) - 1).pairs;
}

/**
 * Routes a drawing as few strokes as possible: one per connected part. The part that holds
 * `start` is drawn from `start` and ends at `end` (both must be on its lines). Lines are gone over
 * twice where that's the shortest way to keep the pen down.
 */
export function routeStrokes(lines: Vec2[][], start: Vec2, end: Vec2): Vec2[][] {
  const { nodePts, edges, node } = buildGraph(lines.filter((l) => l.length > 1));
  const n = nodePts.length;
  const adj: number[][] = Array.from({ length: n }, () => []);
  edges.forEach((e, i) => {
    adj[e.a]!.push(i);
    adj[e.b]!.push(i);
  });
  // Connected parts.
  const part = new Array<number>(n).fill(-1);
  let parts = 0;
  for (let s = 0; s < n; s++) {
    if (part[s]! >= 0 || adj[s]!.length === 0) continue;
    const stack = [s];
    part[s] = parts;
    while (stack.length) {
      const u = stack.pop()!;
      for (const e of adj[u]!) {
        const v = edges[e]!.a === u ? edges[e]!.b : edges[e]!.a;
        if (part[v]! < 0) {
          part[v] = parts;
          stack.push(v);
        }
      }
    }
    parts++;
  }
  const s0 = node(start);
  const e0 = node(end);
  const count = edges.map(() => 1);
  const shortest = new Map<number, ReturnType<typeof dijkstra>>();
  const sp = (a: number) => {
    let r = shortest.get(a);
    if (!r) shortest.set(a, (r = dijkstra(n, adj, edges, a)));
    return r;
  };
  /** Draws the shortest path from a to b twice (adds a copy of each of its edges). */
  const double = (a: number, b: number) => {
    const { via } = sp(a);
    for (let v = b; v !== a;) {
      const e = via[v]!;
      count[e]!++;
      v = edges[e]!.a === v ? edges[e]!.b : edges[e]!.a;
    }
  };
  const out: Vec2[][] = [];
  // Parts in order: the one with the start first, then by their leftmost node.
  const order = [...Array(parts).keys()].sort((p, q) => {
    if (s0 !== undefined && part[s0] === p) return -1;
    if (s0 !== undefined && part[s0] === q) return 1;
    const left = (r: number) =>
      Math.min(...nodePts.filter((_, i) => part[i] === r).map((p) => p.x));
    return left(p) - left(q);
  });
  for (const p of order) {
    const members = nodePts.map((_, i) => i).filter((i) => part[i] === p);
    const odd = members.filter((i) => adj[i]!.length % 2 === 1);
    let from: number;
    if (s0 !== undefined && e0 !== undefined && part[s0] === p) {
      // A trail from s0 to e0: those two should be odd, everything else even.
      const want = new Set(odd);
      for (const t of [s0, e0])
        if (want.has(t)) want.delete(t);
        else want.add(t);
      if (s0 === e0) want.delete(s0);
      for (const [a, b] of pairUp([...want], (a, b) => sp(a).d[b]!)) double(a, b);
      from = s0;
    } else if (odd.length === 0) {
      from = members.reduce((m, i) =>
        nodePts[i]!.x < nodePts[m]!.x - EPS ||
        (Math.abs(nodePts[i]!.x - nodePts[m]!.x) <= EPS && nodePts[i]!.y > nodePts[m]!.y)
          ? i
          : m,
      );
    } else {
      // Leave out the pair whose doubling would cost most: the stroke runs between them.
      let best: { c: number; pairs: [number, number][]; ends: [number, number] } | null = null;
      for (let i = 0; i < odd.length; i++)
        for (let j = i + 1; j < odd.length; j++) {
          const rest = odd.filter((_, k) => k !== i && k !== j);
          const pairs = pairUp(rest, (a, b) => sp(a).d[b]!);
          const c = pairs.reduce((s, [a, b]) => s + sp(a).d[b]!, 0);
          if (!best || c < best.c - EPS) best = { c, pairs, ends: [odd[i]!, odd[j]!] };
        }
      for (const [a, b] of best!.pairs) double(a, b);
      const [a, b] = best!.ends;
      from = nodePts[a]!.x <= nodePts[b]!.x ? a : b;
    }
    // Hierholzer: walk edges until stuck, splicing in the loops left behind.
    const left = [...count];
    const next = new Array<number>(n).fill(0);
    const stack: { v: number; e: number; rev: boolean }[] = [{ v: from, e: -1, rev: false }];
    const trail: { e: number; rev: boolean }[] = [];
    while (stack.length) {
      const top = stack[stack.length - 1]!;
      const list = adj[top.v]!;
      while (next[top.v]! < list.length && left[list[next[top.v]!]!]! === 0) next[top.v]!++;
      if (next[top.v]! < list.length) {
        const e = list[next[top.v]!]!;
        left[e]!--;
        const ed = edges[e]!;
        const rev = ed.a !== top.v;
        stack.push({ v: rev ? ed.a : ed.b, e, rev });
      } else {
        stack.pop();
        if (top.e >= 0) trail.push({ e: top.e, rev: top.rev });
      }
    }
    trail.reverse();
    const pts: Vec2[] = [nodePts[from]!];
    for (const { e, rev } of trail) {
      const piece = rev ? [...edges[e]!.points].reverse() : edges[e]!.points;
      pts.push(...piece.slice(1));
    }
    if (pts.length > 1) out.push(pts);
  }
  return out;
}

/** The parts of a line between the given arc lengths from its start (empty parts dropped). */
function slices(pts: Vec2[], ranges: [number, number][]): Vec2[][] {
  const out: Vec2[][] = [];
  for (const [s0, s1] of ranges) {
    if (s1 - s0 < EPS) continue;
    const piece: Vec2[] = [];
    let at = 0;
    for (let k = 0; k + 1 < pts.length; k++) {
      const a = pts[k]!;
      const b = pts[k + 1]!;
      const d = dist(a, b);
      const lerp = (t: number) => ({ x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t });
      if (at + d >= s0 && at <= s1 && d > 0) {
        if (!piece.length) piece.push(lerp(Math.max(0, (s0 - at) / d)));
        if (at + d <= s1) piece.push(b);
        else {
          piece.push(lerp((s1 - at) / d));
          break;
        }
      }
      at += d;
    }
    if (piece.length > 1) out.push(piece);
  }
  return out;
}

/** The distance from p to segment a–b. */
function segDist(p: Vec2, a: Vec2, b: Vec2): number {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const len2 = dx * dx + dy * dy;
  const t = len2 ? Math.min(Math.max(((p.x - a.x) * dx + (p.y - a.y) * dy) / len2, 0), 1) : 0;
  return Math.hypot(a.x + dx * t - p.x, a.y + dy * t - p.y);
}

/**
 * The drawing with every loop opened, so a band `width` wide along it has one outline per
 * connected part (no holes). Lines in `keep` (the baseline) are never opened. For each loop, the longest
 * line that closes it is opened: cut back from the end where it joins until its new end is 1.5
 * bands from every other line, or given a gap 1.5 bands long where it's clearest, whichever
 * takes less of what shows away. A loop too small for either stays closed (its line kept
 * whole).
 */
export function openLoops(lines: Vec2[][], keep: Vec2[][], width: number): Vec2[][] {
  // Gaps 1.5 bands long: the bands' round ends stay half a band apart.
  const clear = width * 1.5;
  const all = [...keep, ...lines].filter((l) => l.length > 1);
  const { nodePts, edges } = buildGraph(all);
  // Which edges lie along a kept line: their middles are on it.
  const kept = edges.map((e) => {
    const mid = e.points[Math.floor(e.points.length / 2)]!;
    const m =
      e.points.length === 2
        ? { x: (e.points[0]!.x + e.points[1]!.x) / 2, y: (e.points[0]!.y + e.points[1]!.y) / 2 }
        : mid;
    return keep.some((l) => l.some((a, i) => i + 1 < l.length && segDist(m, a, l[i + 1]!) < EPS));
  });
  // Kruskal: kept lines first, then the shortest; the edges left out close loops.
  const parent = nodePts.map((_, i) => i);
  const find = (i: number): number => (parent[i] === i ? i : (parent[i] = find(parent[i]!)));
  const order = edges
    .map((_, i) => i)
    .sort((a, b) => Number(kept[b]) - Number(kept[a]) || edges[a]!.length - edges[b]!.length);
  const inTree = new Array<boolean>(edges.length).fill(false);
  for (const i of order) {
    const ra = find(edges[i]!.a);
    const rb = find(edges[i]!.b);
    if (ra !== rb) {
      parent[ra] = rb;
      inTree[i] = true;
    }
  }
  const out: Vec2[][] = edges.filter((_, i) => inTree[i]).map((e) => e.points);
  edges.forEach((e, i) => {
    if (inTree[i]) return;
    // The line runs from its far end to the tip: the end at the busier node, where the loop
    // closes onto other lines.
    const deg = (n: number) => edges.filter((f) => f.a === n || f.b === n).length;
    const flip = deg(e.a) > deg(e.b);
    const pts = flip ? [...e.points].reverse() : e.points;
    const tip = nodePts[flip ? e.a : e.b]!;
    const far = nodePts[flip ? e.b : e.a]!;
    const others = edges.filter((_, j) => j !== i);
    /** How far p is from everything but the line itself (and from its own two ends). */
    const clearance = (p: Vec2) => {
      let d = Math.min(dist(p, tip), dist(p, far));
      for (const f of others)
        for (let k = 0; k + 1 < f.points.length; k++)
          d = Math.min(d, segDist(p, f.points[k]!, f.points[k + 1]!));
      return d;
    };
    // Samples along the line: arc length from the far end, and clearance.
    const samples: { at: number; c: number; p: Vec2 }[] = [];
    let len = 0;
    // Sampled every 1/8 of the clearance, but no finer than 0.02 units.
    const step = Math.max(clear / 8, 0.02);
    for (let k = 0; k + 1 < pts.length; k++) {
      const a = pts[k]!;
      const b = pts[k + 1]!;
      const d = dist(a, b);
      const n = Math.max(1, Math.ceil(d / step));
      for (let j = k === 0 ? 0 : 1; j <= n; j++) {
        const p = { x: a.x + ((b.x - a.x) * j) / n, y: a.y + ((b.y - a.y) * j) / n };
        samples.push({ at: len + (d * j) / n, c: clearance(p), p });
      }
      len += d;
    }
    // What a cut takes away that shows: the length of line whose band isn't mostly under
    // another line's band anyway (more than 3/4 of a band from it).
    const shows = (q: { c: number }) => q.c > width * 0.75;
    // Two ways to open it; take the one that takes less of the letter away:
    // - cut back from the tip to the first point that's clear (the line stops short of where it
    //   would have joined),
    // - or leave a gap `clear` long where the line is clearest, if the line is long enough
    //   (2.5 gaps) and the two new ends are clear there.
    // Either may take at most a gap's worth that shows. If neither works (a band too heavy for
    // the loop) the line stays whole and the loop shut: its outline gets a line inside, but
    // nothing of the letter is lost.
    /** Opens the line with ends `need` clear of the rest; false if it can't. */
    const open = (need: number): boolean => {
      const firstClear = [...samples].reverse().find((q) => q.c >= need);
      let cutCost = Infinity;
      if (firstClear) {
        cutCost = 0;
        for (const q of samples) if (q.at > firstClear.at && shows(q)) cutCost += step;
      }
      // The gap: centred where the line is clearest, among spots where its two new ends are
      // clear of the rest and of each other (not across a sharp corner).
      const near = (at: number) =>
        samples.reduce((m, q) => (Math.abs(q.at - at) < Math.abs(m.at - at) ? q : m));
      let from = 0;
      let gapOpens = false;
      if (len >= 2.5 * need)
        for (const q of [...samples].sort((x, y) => y.c - x.c || y.at - x.at)) {
          if (q.c < need) break;
          const f = Math.min(Math.max(q.at - need / 2, 0), len - need);
          const a = near(f);
          const b = near(f + need);
          // Each new end clear of what's left of the line on the other side of the gap.
          const apart = (p: Vec2, keep: (at: number) => boolean) =>
            samples.every((t) => !keep(t.at) || dist(p, t.p) >= need * 0.95);
          if (
            a.c >= need &&
            b.c >= need &&
            apart(a.p, (at) => at >= f + need) &&
            apart(b.p, (at) => at <= f)
          ) {
            from = f;
            gapOpens = true;
            break;
          }
        }
      if (cutCost <= clear && (cutCost <= clear * 0.75 || !gapOpens))
        out.push(...slices(pts, [[0, firstClear!.at]]));
      else if (gapOpens)
        out.push(
          ...slices(pts, [
            [0, from],
            [from + need, len],
          ]),
        );
      else return false;
      return true;
    };
    // Ends 1.5 bands from the rest, or in a tight spot (a stem beside a bowl) 1.15: the bands'
    // round ends then just part.
    if (!open(clear) && !open(width * 1.15)) out.push(pts);
  });
  return out;
}
