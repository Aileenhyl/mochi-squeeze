// Inclusions under the filling. Each tile has its own contact shadow and facet normals.
(() => {
  'use strict';
  const sheets = new Map();
  const SIDE = 68, COLS = 8;
  const recipes = {
    salt:  {count: 420, size: 27, tint: [239, 243, 244], contrast: 46, gloss: 1},
    sugar: {count: 145, size: 17, tint: [255, 246, 224], contrast: 39, gloss: 1},
    cocoa: {count: 61,  size: 35, tint: [91, 54, 44],    contrast: 38, gloss: .24},
    nut:   {count: 78,  size: 25, tint: [229, 176, 95],  contrast: 61, gloss: .27},
    mint:  {count: 68,  size: 34, tint: [109, 221, 194], contrast: 35, gloss: .45},
    gold:  {count: 15,  size: 15, tint: [246, 178, 33],  contrast: 56, gloss: .7}
  };
  function random(seed) {
    let n = 2166136261;
    for (const ch of String(seed)) n = Math.imul(n ^ ch.charCodeAt(0), 16777619);
    return () => {
      n = Math.imul(n, 1664525) + 1013904223 | 0;
      return (n >>> 0) / 4294967296;
    };
  }
  const clamp = (x, a, b) => Math.min(b, Math.max(a, x));

  function atlas(mode) {
    if (sheets.has(mode)) return sheets.get(mode);
    const {tint, contrast, gloss} = recipes[mode], rand = random(mode);
    const sheet = document.createElement('canvas');
    sheet.width = SIDE * COLS;
    sheet.height = SIDE * 4;
    const ctx = sheet.getContext('2d');
    const path = pts => {
      ctx.beginPath();
      for (const [x, y] of pts) ctx.lineTo(x, y);
      ctx.closePath();
    };
    const fill = (pts, color) => {
      path(pts);
      ctx.fillStyle = color;
      ctx.fill();
    };
    for (let i = 0; i < 32; ++i) {
      ctx.save();
      ctx.translate((i % COLS + .5) * SIDE - 2, ((i >> 3) + .5) * SIDE - 2);
      const ice = mode === 'salt' || mode === 'sugar';
      const glass = ice && i % 4 === 0;
      const depth = .32 + rand() * .68;
      const light = (rand() - .47) * (ice ? .8 : 1.3);
      const angle = rand() * Math.PI;
      const ratio = .55 + .48 * rand();
      const color = (l, alpha = 1) => {
        let rgb = tint.map(v => clamp(Math.round(v + contrast * (l + light)), 0, 255));
        return 'rgba(' + rgb.join(',') + ',' + alpha + ')';
      };
      // A jittered, chamfered rectangle with the top face displaced towards the light.
      const shape = [[-1,-.62],[-.64,-1],[.69,-1],[1,-.78],[1,.7],[.62,1],[-.65,1],[-1,.68]];
      const outline = shape.map(([x,y]) => {
        const variance = mode === 'nut' ? .51 : .29;
        const u = (x + (rand() - .5) * variance) * 15.7;
        const v = (y + (rand() - .5) * variance) * 15.7 * ratio;
        return [u * Math.cos(angle) - v * Math.sin(angle), u * Math.sin(angle) + v * Math.cos(angle)];
      });
      const top = outline.map(([x,y]) => {
        const f = .8 - depth * .18 + rand() * .15;
        return [x*f - 3*depth, y*f - 3.75*depth];
      });
      ctx.shadowColor = 'rgba(45,30,17,.56)';
      ctx.shadowOffsetX = 3;
      ctx.shadowOffsetY = 4;
      ctx.shadowBlur = 5;
      fill(outline, color(-2.05, glass ? .41 : .93));
      ctx.shadowColor = 'transparent';
      if (glass) ctx.globalAlpha = .6;
      for (let j = 0; j < 8; j++) {
        const k = (j + 1) % 8;
        const a = outline[j], b = outline[k];
        const dot = ((b[0]-a[0]) - (b[1]-a[1])) / Math.hypot(b[0]-a[0],b[1]-a[1]);
        fill([a,b,top[k],top[j]], color(-.92 + dot*.77 + rand()*.57));
      }
      const grad = ctx.createLinearGradient(-11,-18,9,14);
      grad.addColorStop(0, color(.84));
      grad.addColorStop(1, color(-.38));
      fill(top, grad);
      path(top);
      ctx.clip();
      const m = Math.floor(rand()*8);
      fill([top[m], top[(m+1)%8], top[(m+3)%8], [rand()*7-5, rand()*7-5]], color(-.84, .27));
      ctx.globalAlpha = 1;
      ctx.fillStyle = 'rgba(255,255,255,' + gloss*.87 + ')';
      const flecks = ice ? 8 : 4;
      for (let j = 0; j < flecks; j++) {
        const s = .6 + 2.3 * rand();
        ctx.fillRect(rand()*24-15, rand()*19-15,s,s*.86);
      }
      path(top);
      ctx.strokeStyle = 'rgba(255,255,255,' + gloss*.85 + ')';
      ctx.lineWidth = 1 + rand()*2.2;
      ctx.stroke();
      ctx.restore();
    }
    sheets.set(mode, sheet);
    return sheet;
  }

  window.makeGrains = function makeGrains(seed, mode = 'salt') {
    if (!Object.prototype.hasOwnProperty.call(recipes, mode)) mode = 'salt';
    const rand = random(seed);
    const grains = [];
    const inset = y => 107 + Math.max(0, (750 - y) * .068);
    const deposit = type => {
      const {count, size} = recipes[type];
      const image = atlas(type);
      for (let i = 0; i < count; ++i) {
        const big = rand();
        const diameter = size * (.16 + .87 * Math.pow(big,1.47));
        const r = diameter * .64;
        // A low mound follows the curved bottom seam, with a few crystals up the sides.
        const side = rand() < (type === 'salt' ? .23 : .27);
        let x = side ? (130 + rand() * 162) : 122 + 756 * rand();
        if (side && rand() < .5) x = 1000 - x;
        const t = (x-500)/380;
        let y = 780 + 109*rand() - 50*Math.pow(rand(),2) - 53*t*t - 17*t;
        if (side) y -= (type === 'salt' ? 204 : 414) * Math.pow(rand(), 1.5);
        if (type === 'gold') y = 837 + rand()*45 - 61*t*t;
        if (rand()<.06) y += 22;
        const floor = rand() < .057 ? 908 : 891;
        y = clamp(y, 140 + r, floor - r);
        const margin = inset(y) + r;
        x = clamp(x, margin, 1000 - margin);
        const tile = Math.floor(rand()*32);
        grains.push({
          image, u: tile % COLS * SIDE, v: (tile >> 3) * SIDE,
          x, y, x0:x, y0:y, r, floor, vx:0, vy:0,
          side: diameter * 2, speed: .66 + .53*rand(),
          layer: type === 'gold' ? 100 : big*.66 + rand()*.62
        });
      }
    };
    deposit(mode);
    if (mode === 'salt') deposit('gold');
    grains.sort((a,b) => a.layer - b.layer);
    let moving = false;
    function reset() {
      moving = false;
      for (const g of grains) {
        g.x = g.x0; g.y = g.y0; g.vx = 0; g.vy = 0;
      }
    }
    function draw(ctx, px=500, py=500, force=0, dx=0, dy=0, dt=1/60) {
      const h = clamp(dt, 0, .04);
      const active = force > .0001 && Number.isFinite(px + py);
      const animate = active || moving;
      const damp = Math.exp(-h * 12);
      let restless = false;
      ctx.save();
      for (const g of grains) {
        if (animate) {
          let fx = 0, fy = 0;
          const a = g.x - px, b = g.y - py;
          const s = (a*a+b*b) / 64200;
          if (active && s < 1) {
            const magnitude = (1-s)*(1-s) * force * g.speed;
            fx = magnitude * (a * 71 + clamp(dx,-32,32) * 232);
            fy = magnitude * (b * 71 + clamp(dy,-32,32) * 232);
          }
          g.vx = (g.vx + (fx + (g.x0 - g.x) * 48) * h) * damp;
          g.vy = (g.vy + (fy + (g.y0 - g.y) * 48) * h) * damp;
          g.y = clamp(g.y + g.vy * h, 140 + g.r, g.floor - g.r);
          const margin = inset(g.y) + g.r;
          g.x = clamp(g.x + g.vx * h, margin, 1000 - margin);
          if (Math.abs(g.x-g.x0) + Math.abs(g.y-g.y0) > .18 ||
              Math.abs(g.vx)+Math.abs(g.vy)>1.1) restless = true;
        }
        const half = g.side * .5;
        ctx.drawImage(g.image, g.u, g.v, SIDE, SIDE, g.x-half, g.y-half, g.side, g.side);
      }
      ctx.restore();
      if (moving && !restless && !active) reset();
      moving = restless;
    }
    return {draw, reset};
  };
})();
