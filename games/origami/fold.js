/* おりがみ（#74）：かみを おる 計算と 図（SVG）
 * かみは 多角形の かさなり（layers、下から上の じゅん）。それぞれ どちらの 面が 上か（up: "c" いろ／"w" しろ）と
 * どの おりで できた かけらか（tag）を もつ。
 * おる（fold）＝ 線より うごく がわの かけらを 線で うらがえして（鏡うつし）、上に かさねる。
 * 図は この計算から つくるので、作品は「どの線で、どちらを おるか」を 書くだけで よい（models.js）。
 */
(function () {
  "use strict";
  const sub = (a, b) => [a[0] - b[0], a[1] - b[1]];
  const cross = (o, a, b) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]);
  const lerp = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
  const dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);

  /** 線 a→b への 足（いちばん ちかい 点） */
  function foot(p, a, b) {
    const d = sub(b, a), L = d[0] * d[0] + d[1] * d[1];
    const t = ((p[0] - a[0]) * d[0] + (p[1] - a[1]) * d[1]) / L;
    return [a[0] + d[0] * t, a[1] + d[1] * t];
  }
  const reflect = (p, a, b) => { const f = foot(p, a, b); return [2 * f[0] - p[0], 2 * f[1] - p[1]]; };

  /** 多角形を 線の 片がわ（sign と おなじ がわ）だけに きる */
  function clip(pts, a, b, sign) {
    const out = [], n = pts.length, s = (p) => cross(a, b, p) * sign;
    for (let i = 0; i < n; i++) {
      const p = pts[i], q = pts[(i + 1) % n], sp = s(p), sq = s(q);
      if (sp >= -1e-9) out.push(p);
      if ((sp > 1e-9 && sq < -1e-9) || (sp < -1e-9 && sq > 1e-9)) out.push(lerp(p, q, sp / (sp - sq)));
    }
    return out.length >= 3 && Math.abs(area(out)) > 0.5 ? out : null;
  }
  function area(pts) { let s = 0; for (let i = 0; i < pts.length; i++) { const p = pts[i], q = pts[(i + 1) % pts.length]; s += p[0] * q[1] - q[0] * p[1]; } return s / 2; }

  const clone = (st) => ({ layers: st.layers.map((l) => ({ ...l, pts: l.pts.map((p) => p.slice()) })), deco: st.deco.slice() });

  /**
   * おる
   * @param op { a, b: 線の 2点, m: うごく がわの 点, only?: [tag]（その かけらだけ おる）, id }
   * @returns { st: おった あと, stay: うごかない かけら, move: うごく かけら（おる まえ） }
   */
  function fold(st, op) {
    if (op.to) { // かど to[0] を to[1] に あわせて おる（2点の まんなかを とおる 線）
      const [p, q] = op.to, mid = lerp(p, q, 0.5), d = sub(q, p);
      op = Object.assign({}, op, { a: mid, b: [mid[0] - d[1], mid[1] + d[0]], m: p });
    }
    const sign = Math.sign(cross(op.a, op.b, op.m));
    const stay = [], move = [];
    for (const l of st.layers) {
      if (op.only && !op.only.includes(l.tag)) { stay.push(l); continue; }
      const s = clip(l.pts, op.a, op.b, -sign), m = clip(l.pts, op.a, op.b, sign);
      if (s) stay.push({ ...l, pts: s });
      if (m) move.push({ ...l, pts: m });
    }
    const moved = move.slice().reverse().map((l) => ({ ...l, pts: l.pts.map((p) => reflect(p, op.a, op.b)), up: l.up === "c" ? "w" : "c", tag: op.id }));
    return { st: { layers: stay.concat(moved), deco: st.deco.slice() }, stay, move };
  }
  /** うらがえす（左右を 入れかえる） */
  function turn(st, cx) {
    return {
      layers: st.layers.slice().reverse().map((l) => ({ ...l, pts: l.pts.map((p) => [2 * cx - p[0], p[1]]).reverse(), up: l.up === "c" ? "w" : "c" })),
      deco: st.deco.map((d) => ({ ...d, mirror: !d.mirror })),
    };
  }
  function bbox(sts) {
    let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
    for (const st of sts) for (const l of st.layers) for (const p of l.pts) { x0 = Math.min(x0, p[0]); y0 = Math.min(y0, p[1]); x1 = Math.max(x1, p[0]); y1 = Math.max(y1, p[1]); }
    return { x0, y0, x1, y1, cx: (x0 + x1) / 2 };
  }

  /**
   * 作品の すべての だんかいを 計算する
   * model.steps[i].ops：{ fold: {a,b,m,only} } ／ { turn: true } ／ { deco: [...] } ／ { paint: tag, color }
   * @returns frames[i] = { ops: [{ op, before, after, stay, move }], before, after }
   */
  function build(model) {
    let st = { layers: [{ pts: model.start.map((p) => p.slice()), up: model.up || "w", tag: "base" }], deco: [] };
    const all = [st];
    const steps = model.steps.map((step, si) => {
      const ops = step.ops.map((op, oi) => {
        const before = st;
        let r = { op, before };
        if (op.fold) {
          const fo = Object.assign({ id: op.fold.id || `s${si}o${oi}` }, op.fold);
          if (fo.to) { const [p, q] = fo.to, mid = lerp(p, q, 0.5), d = sub(q, p); Object.assign(fo, { a: mid, b: [mid[0] - d[1], mid[1] + d[0]], m: p }); }
          op = Object.assign({}, op, { fold: fo }); r.op = op;
          const f = fold(st, fo);
          st = f.st; Object.assign(r, { stay: f.stay, move: f.move });
        } else if (op.turn) {
          st = turn(st, bbox([st]).cx);
        } else if (op.deco) {
          st = clone(st); st.deco = st.deco.concat(op.deco);
        } else if (op.paint) {
          st = clone(st); st.layers.forEach((l) => { if (op.paint.includes(l.tag)) l.fill = op.color; });
        }
        r.after = st; all.push(st);
        return r;
      });
      return { ops, before: ops[0].before, after: st };
    });
    // かみの うごきも はみださないように、うらがえした かけらの 位置も 入れる
    const box = bbox(all);
    const pad = 26;
    return { steps, view: [box.x0 - pad, box.y0 - pad, box.x1 - box.x0 + pad * 2, box.y1 - box.y0 + pad * 2], final: st };
  }

  // ---------- 図 ----------
  const INK = "#3a2e28";
  const WHITE = "#fffdf7";
  const fmt = (pts) => pts.map((p) => `${p[0].toFixed(1)},${p[1].toFixed(1)}`).join(" ");
  function poly(l, color, sw) {
    const fill = l.fill || (l.up === "c" ? color : WHITE);
    return `<polygon points="${fmt(l.pts)}" fill="${fill}" stroke="${INK}" stroke-width="${sw}" stroke-linejoin="round"/>`;
  }
  function decoSVG(st, cx) {
    return st.deco.map((d) => {
      const x = d.mirror ? 2 * cx - d.x : d.x;
      if (d.t === "dot") return `<circle cx="${x}" cy="${d.y}" r="${d.r}" fill="${d.c || INK}"/>`;
      if (d.t === "eye") return `<g><circle cx="${x}" cy="${d.y}" r="${d.r}" fill="${INK}"/><circle cx="${x + d.r * 0.35}" cy="${d.y - d.r * 0.35}" r="${d.r * 0.38}" fill="#fff"/></g>`;
      if (d.t === "oval") return `<ellipse cx="${x}" cy="${d.y}" rx="${d.rx}" ry="${d.ry}" fill="${d.c || INK}"/>`;
      if (d.t === "path") return `<path d="${d.d}" fill="none" stroke="${d.c || INK}" stroke-width="${d.w || 4}" stroke-linecap="round" stroke-linejoin="round"/>`;
      return "";
    }).join("");
  }
  /** かみの かさなりを えがく。moving を わたすと その かけらを 角度 th で とちゅうまで おった ところを えがく */
  function drawState(st, color, opts = {}) {
    const sw = opts.sw || 3.5;
    let g = "";
    for (const l of st.layers) g += poly(l, color, sw);
    if (st.deco.length) g += decoSVG(st, opts.cx || 0);
    return g;
  }
  /** おる とちゅう（th：0→π）。うごく かけらは 線を じくに まわる（たて から 見た 影） */
  function drawFolding(r, color, th, sw = 3.5) {
    const { a, b } = r.op.fold;
    let g = "";
    for (const l of r.stay) g += poly(l, color, sw);
    const flipped = th > Math.PI / 2;
    const list = flipped ? r.move.slice().reverse() : r.move;
    for (const l of list) {
      const pts = l.pts.map((p) => { const f = foot(p, a, b); const c = Math.cos(th); return [f[0] + (p[0] - f[0]) * c, f[1] + (p[1] - f[1]) * c]; });
      const up = flipped ? (l.up === "c" ? "w" : "c") : l.up;
      g += `<polygon points="${fmt(pts)}" fill="${l.fill || (up === "c" ? color : WHITE)}" stroke="${INK}" stroke-width="${sw}" stroke-linejoin="round" opacity="${flipped ? 1 : 0.96}"/>`;
    }
    return g;
  }
  /** おりせん（点線）と やじるし・ゆび */
  function drawGuide(r, view) {
    const { a, b } = r.op.fold;
    // 線を かみの はしまで のばして かく
    const pts = [].concat(...r.move.map((l) => l.pts), ...r.stay.map((l) => l.pts));
    const d = sub(b, a), L = Math.hypot(d[0], d[1]), u = [d[0] / L, d[1] / L];
    let t0 = Infinity, t1 = -Infinity;
    for (const p of r.move.flatMap((l) => l.pts)) {
      if (Math.abs(cross(a, b, p)) / L < 0.8) { const t = (p[0] - a[0]) * u[0] + (p[1] - a[1]) * u[1]; t0 = Math.min(t0, t); t1 = Math.max(t1, t); }
    }
    if (!isFinite(t0)) { t0 = 0; t1 = L; }
    const p0 = [a[0] + u[0] * (t0 - 8), a[1] + u[1] * (t0 - 8)], p1 = [a[0] + u[0] * (t1 + 8), a[1] + u[1] * (t1 + 8)];
    let g = `<line x1="${p0[0]}" y1="${p0[1]}" x2="${p1[0]}" y2="${p1[1]}" stroke="#fff" stroke-width="9" stroke-linecap="round"/>`;
    g += `<line x1="${p0[0]}" y1="${p0[1]}" x2="${p1[0]}" y2="${p1[1]}" stroke="#ff7a1a" stroke-width="5" stroke-dasharray="13 9" stroke-linecap="round"/>`;
    // いちばん とおい かど → うつった ところ
    let s = null, best = -1;
    for (const p of r.move.flatMap((l) => l.pts)) { const dd = Math.abs(cross(a, b, p)) / L; if (dd > best) { best = dd; s = p; } }
    const e = reflect(s, a, b);
    // ふくらみ：かみの まんなかから はなれる むき
    const all = pts; const c = all.reduce((acc, p) => [acc[0] + p[0] / all.length, acc[1] + p[1] / all.length], [0, 0]);
    const mid = lerp(s, e, 0.5), len = dist(s, e);
    let k = (mid[0] - c[0]) * u[0] + (mid[1] - c[1]) * u[1] >= 0 ? 1 : -1;
    const ctl = [mid[0] + u[0] * k * len * 0.42, mid[1] + u[1] * k * len * 0.42];
    const end = lerp(e, ctl, 0.08);
    g += `<path d="M${s[0]},${s[1]} Q${ctl[0]},${ctl[1]} ${end[0]},${end[1]}" fill="none" stroke="#fff" stroke-width="11" stroke-linecap="round"/>`;
    g += `<path d="M${s[0]},${s[1]} Q${ctl[0]},${ctl[1]} ${end[0]},${end[1]}" fill="none" stroke="#3b82f6" stroke-width="6" stroke-linecap="round" marker-end="url(#og-ah)"/>`;
    g += `<circle cx="${e[0]}" cy="${e[1]}" r="7" fill="none" stroke="#3b82f6" stroke-width="3" stroke-dasharray="4 3"/>`;
    g += `<text x="${s[0]}" y="${s[1]}" font-size="34" text-anchor="middle" dominant-baseline="middle" class="og-finger">👆</text>`;
    return g;
  }
  const DEFS = `<defs><marker id="og-ah" viewBox="0 0 10 10" refX="5" refY="5" markerWidth="4" markerHeight="4" orient="auto"><path d="M0,0 L10,5 L0,10 z" fill="#3b82f6"/></marker></defs>`;

  window.Origami = { build, drawState, drawFolding, drawGuide, bbox, DEFS, turn, fold };
})();
