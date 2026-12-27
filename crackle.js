// Fracture mesh in absolute, 1000 × 1000 pouch coordinates.
(() => {
  'use strict';
  const size = 1000;

  function randomSource(seed) {
    let state = 2166136261;
    for (const c of String(seed)) state = Math.imul(state ^ c.charCodeAt(0), 16777619);
    return () => {
      state = (state + 0x6d2b79f5) | 0;
      let t = Math.imul(state ^ (state >>> 15), 1 | state);
      t ^= t + Math.imul(t ^ (t >>> 7), 61 | t);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  // Each vertex carries the ID of the site (or box side) defining its incoming edge.
  function clip(poly, x, y, dx, dy, id) {
    const limit = (dx * dx + dy * dy) * 0.5;
    const out = [];
    let a = poly[poly.length - 1];
    let da = (a[0] - x) * dx + (a[1] - y) * dy - limit;
    for (const b of poly) {
      const db = (b[0] - x) * dx + (b[1] - y) * dy - limit;
      if ((da > 0) !== (db > 0)) {
        const u = da / (da - db);
        out.push([a[0] + u * (b[0] - a[0]), a[1] + u * (b[1] - a[1]), da > 0 ? id : b[2]]);
      }
      if (db <= 0) out.push(b);
      a = b;
      da = db;
    }
    return out;
  }

  // Bend a shared edge once. Orient every small segment consistently as seen
  // from both sites, even when a long thin shard meets a very short edge.
  function fracture(a, b, x, y, pitch, rand) {
    const dx = b[0] - a[0], dy = b[1] - a[1];
    const len2 = dx * dx + dy * dy;
    const len = Math.sqrt(len2);
    if (len < 0.105 * pitch) return [];
    const count = 2 + Math.min(5, Math.floor(4.2 * len / pitch + rand()));
    const q = ((x - a[0]) * dx + (y - a[1]) * dy) / len2;
    const height = Math.abs((y - a[1]) * dx - (x - a[0]) * dy) / len2;
    const bends = [];
    let prevT = 0, prevH = 0, worst = 0;
    for (let i = 1; i <= count; i++) {
      const t = i === count ? 1 : (i + rand() * 0.54 - 0.27) / count;
      const h = i === count ? 0 : (rand() - 0.5) * 0.112;
      if (i < count) bends.push([t, h]);
      // The two sites project to the same q on the bisector.
      worst = Math.max(worst, Math.abs(prevH + (h - prevH) * (q - prevT) / (t - prevT)));
      prevT = t;
      prevH = h;
    }
    const scale = Math.min(1, 0.72 * height / (worst || 1));
    return bends.map(([t, h]) => [a[0] + dx * t - dy * h * scale, a[1] + dy * t + dx * h * scale]);
  }

  window.buildShell = function buildShell(seed = 1, spacing = 60) {
    const rand = randomSource(seed);
    const n = Math.min(48, Math.max(1, Math.round(size / (+spacing || 60))));
    const pitch = size / n;
    const count = n * n, base = count + 4;
    const sites = Array.from({length: count}, (_, i) => [
      (i % n + 0.055 + rand() * 0.89) * pitch,
      (Math.floor(i / n) + 0.055 + rand() * 0.89) * pitch
    ]);
    const box = [[0, 0, count], [size, 0, count + 1], [size, size, count + 2], [0, size, count + 3]];
    const vertices = new Map(), edges = new Map();
    return sites.map(([x, y], i) => {
      const row = Math.floor(i / n), col = i % n;
      let poly = box;
      // One site per pitch square bounds the covering radius by sqrt(2) pitches.
      for (let r = Math.max(0, row - 3); r <= Math.min(n - 1, row + 3); r++) {
        for (let c = Math.max(0, col - 3); c <= Math.min(n - 1, col + 3); c++) {
          const j = r * n + c;
          if (i === j) continue;
          const dx = sites[j][0] - x, dy = sites[j][1] - y;
          if (dx * dx + dy * dy <= 8 * pitch * pitch) poly = clip(poly, x, y, dx, dy, j);
        }
      }
      // Key junctions by three sorted IDs so independently clipped cells have
      // bit-for-bit identical endpoints, without rounding near the boundary.
      const corners = poly.map((p, k) => {
        const j = p[2], l = poly[(k + 1) % poly.length][2];
        const lo = Math.min(i, j, l), hi = Math.max(i, j, l);
        const key = (lo * base + (i + j + l - lo - hi)) * base + hi;
        if (!vertices.has(key)) vertices.set(key, [p[0], p[1]]);
        return vertices.get(key);
      });
      const points = [];
      for (let k = 0; k < poly.length; k++) {
        const next = (k + 1) % poly.length;
        const j = poly[next][2];
        points.push(corners[k].slice());
        if (j >= count) continue;
        if (j > i) {
          const path = fracture(corners[k], corners[next], x, y, pitch, rand);
          edges.set(i * count + j, path);
          for (const p of path) points.push(p.slice());
        } else {
          const path = edges.get(j * count + i);
          for (let l = path.length - 1; l >= 0; l--) points.push(path[l].slice());
        }
      }
      let radius2 = 0;
      for (const p of points) radius2 = Math.max(radius2, (p[0] - x) ** 2 + (p[1] - y) ** 2);
      return {x, y, points, radius: Math.sqrt(radius2)};
    });
  };
})();
