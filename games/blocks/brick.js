/* ブロック（#75 #76）：ブロックを ななめ上から 見た 図（SVG）で えがく
 * ぶひん（x・y は ポッチの ます、z は だん。1だん ＝ ふつうの ブロック 1こ分）
 *   t:"b" ブロック { x, y, z, w, d, c }        w は x むき、d は y むきの ポッチの かず
 *   t:"p" うすい ブロック（プレート、高さ 1/3）
 *   t:"s" ななめ（スロープ）{ …, dir: "x+"|"x-"|"y+"|"y-" }  dir の ほうへ さがる（さがる むきは 2ます。高い がわ 1れつは たいら）
 *   t:"w" タイヤ { x, y, z（ちゅうしん）, ax: "x"|"y"（じく）, out: 1|-1（ホイールの むき）}  じくの むきに 0.6 の あつさ（ax の 値から）
 *   t:"h" タイヤを つける いた（2×2 の うすい いた、ax の むきの りょうがわに ピン）{ x, y, z, w, d, c, ax }
 *   t:"e" まるい パーツ（め・ライト・まど）{ x, y, z（めんの 上の ちゅうしん）, n: "x+"|"y+"…（はる めん）, c, eye（め）, r }
 * 見る人は +x・+y・+z の ほうに いる（x・y が 大きいほど てまえ）。
 */
(function () {
  "use strict";
  const COL = {
    red: ["#e5484d", "#c23338", "#a5262b"], blue: ["#3b82f6", "#2563c9", "#1d4fa3"],
    yellow: ["#ffd23f", "#e8b400", "#c79a00"], green: ["#2ecc71", "#20a85a", "#168545"],
    white: ["#ffffff", "#e4ded8", "#cbc3bb"], black: ["#55504c", "#3d3936", "#2b2826"],
    glass: ["#d6eeff", "#aad7f7", "#8cc3ea"],
  };
  const NAME = { red: ["あか", "赤い", "red"], blue: ["あお", "青い", "blue"], yellow: ["きいろ", "黄色い", "yellow"], green: ["みどり", "緑の", "green"], white: ["しろ", "白い", "white"], black: ["くろ", "黒い", "black"], glass: ["とうめい", "透明の", "clear"] };
  const K = 26, H = K * 1.2 * 0.82, C30 = Math.cos(Math.PI / 6), S30 = 0.5, INK = "#3a2e28";
  const VIEW = [1, 1, (K / H) * 2 * S30]; // 見る人の むき
  const P = (x, y, z) => [(x - y) * C30 * K, (x + y) * S30 * K - z * H];
  const f2 = (p) => P(p[0], p[1], p[2]).map((v) => v.toFixed(1)).join(",");
  const vis = (n) => n[0] * VIEW[0] + n[1] * VIEW[1] + n[2] * VIEW[2] > 1e-6;
  const hgt = (b) => (b.t === "p" || b.t === "h" ? 1 / 3 : 1);
  const NV = { "x+": [1, 0, 0], "x-": [-1, 0, 0], "y+": [0, 1, 0], "y-": [0, -1, 0] };

  function face(pts, col, n, o) {
    if (!vis(n)) return "";
    const [t, l, r] = COL[col] || COL.white;
    const c = n[2] > 0.2 ? t : Math.abs(n[1]) > Math.abs(n[0]) ? l : r;
    const st = o.hl ? "#ff7a1a" : INK, sw = o.hl ? 4 : 1.6;
    return `<polygon points="${pts.map(f2).join(" ")}" fill="${c}" stroke="${st}" stroke-width="${sw}" stroke-linejoin="round"/>`;
  }
  function studs(x0, y0, w, d, z, col) {
    const [t, l] = COL[col] || COL.white;
    const rx = K * 0.32 * C30 * 1.25, ry = rx * 0.5, hh = K * 0.2;
    let g = "";
    for (let s = 0; s < w + d - 1; s++) for (let i = 0; i < w; i++) {
      const j = s - i; if (j < 0 || j >= d) continue;
      const [cx, cy] = P(x0 + i + 0.5, y0 + j + 0.5, z);
      g += `<path d="M${(cx - rx).toFixed(1)},${cy.toFixed(1)} v${-hh} a${rx.toFixed(1)},${ry.toFixed(1)} 0 0 0 ${(2 * rx).toFixed(1)},0 v${hh} a${rx.toFixed(1)},${ry.toFixed(1)} 0 0 1 ${(-2 * rx).toFixed(1)},0z" fill="${l}" stroke="${INK}" stroke-width="1.1"/>`
        + `<ellipse cx="${cx.toFixed(1)}" cy="${(cy - hh).toFixed(1)}" rx="${rx.toFixed(1)}" ry="${ry.toFixed(1)}" fill="${t}" stroke="${INK}" stroke-width="1.1"/>`;
    }
    return g;
  }
  /** はこの 6めん（見える めん だけ えがく） */
  function boxFaces(x0, y0, z0, x1, y1, z1, c, o) {
    return face([[x0, y1, z0], [x1, y1, z0], [x1, y1, z1], [x0, y1, z1]], c, [0, 1, 0], o)
      + face([[x1, y0, z0], [x1, y1, z0], [x1, y1, z1], [x1, y0, z1]], c, [1, 0, 0], o)
      + face([[x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1]], c, [0, 0, 1], o);
  }
  /** ななめ：dir の ほうへ さがる。高い がわ 1れつは たいら（ポッチ） */
  function slope(b, z0, o) {
    const x0 = b.x, y0 = b.y, x1 = b.x + b.w, y1 = b.y + b.d, z1 = z0 + 1, lo = z0 + 1 / 3, c = b.c;
    const F = (pts, n) => face(pts, c, n, o);
    let g = "";
    if (b.dir === "x+") {
      const xm = x0 + 1;
      g += F([[x0, y0, z0], [x0, y1, z0], [x0, y1, z1], [x0, y0, z1]], [-1, 0, 0]);
      g += F([[x0, y1, z0], [x1, y1, z0], [x1, y1, lo], [xm, y1, z1], [x0, y1, z1]], [0, 1, 0]);
      g += F([[x0, y0, z0], [x1, y0, z0], [x1, y0, lo], [xm, y0, z1], [x0, y0, z1]], [0, -1, 0]);
      g += F([[x1, y0, z0], [x1, y1, z0], [x1, y1, lo], [x1, y0, lo]], [1, 0, 0]);
      g += F([[xm, y0, z1], [x1, y0, lo], [x1, y1, lo], [xm, y1, z1]], [0.6, 0, 0.8]);
      g += F([[x0, y0, z1], [xm, y0, z1], [xm, y1, z1], [x0, y1, z1]], [0, 0, 1]);
      g += studs(x0, y0, 1, b.d, z1, c);
    } else if (b.dir === "x-") {
      const xm = x1 - 1;
      g += F([[x0, y1, z0], [x1, y1, z0], [x1, y1, z1], [xm, y1, z1], [x0, y1, lo]], [0, 1, 0]);
      g += F([[x1, y0, z0], [x1, y1, z0], [x1, y1, z1], [x1, y0, z1]], [1, 0, 0]);
      g += F([[x0, y0, z0], [x0, y1, z0], [x0, y1, lo], [x0, y0, lo]], [-1, 0, 0]);
      g += F([[x0, y0, lo], [xm, y0, z1], [xm, y1, z1], [x0, y1, lo]], [-0.6, 0, 0.8]);
      g += F([[xm, y0, z1], [x1, y0, z1], [x1, y1, z1], [xm, y1, z1]], [0, 0, 1]);
      g += studs(xm, y0, 1, b.d, z1, c);
    } else if (b.dir === "y+") {
      const ym = y0 + 1;
      g += F([[x0, y0, z0], [x1, y0, z0], [x1, y0, z1], [x0, y0, z1]], [0, -1, 0]);
      g += F([[x1, y0, z0], [x1, y1, z0], [x1, y1, lo], [x1, ym, z1], [x1, y0, z1]], [1, 0, 0]);
      g += F([[x0, y0, z0], [x0, y1, z0], [x0, y1, lo], [x0, ym, z1], [x0, y0, z1]], [-1, 0, 0]);
      g += F([[x0, y1, z0], [x1, y1, z0], [x1, y1, lo], [x0, y1, lo]], [0, 1, 0]);
      g += F([[x0, ym, z1], [x1, ym, z1], [x1, y1, lo], [x0, y1, lo]], [0, 0.6, 0.8]);
      g += F([[x0, y0, z1], [x1, y0, z1], [x1, ym, z1], [x0, ym, z1]], [0, 0, 1]);
      g += studs(x0, y0, b.w, 1, z1, c);
    } else { // y-
      const ym = y1 - 1;
      g += F([[x1, y0, z0], [x1, y1, z0], [x1, y1, z1], [x1, ym, z1], [x1, y0, lo]], [1, 0, 0]);
      g += F([[x0, y1, z0], [x1, y1, z0], [x1, y1, z1], [x0, y1, z1]], [0, 1, 0]);
      g += F([[x0, y0, z0], [x1, y0, z0], [x1, y0, lo], [x0, y0, lo]], [0, -1, 0]);
      g += F([[x0, y0, lo], [x1, y0, lo], [x1, ym, z1], [x0, ym, z1]], [0, -0.6, 0.8]);
      g += F([[x0, ym, z1], [x1, ym, z1], [x1, y1, z1], [x0, y1, z1]], [0, 0, 1]);
      g += studs(x0, ym, b.w, 1, z1, c);
    }
    return g;
  }
  /** まるの てん（じく ax に すいちょくな めん） */
  function ring(ax, a, u, v, r, n = 28) {
    return Array.from({ length: n }, (_, i) => {
      const t = (i / n) * 2 * Math.PI, p = Math.cos(t) * r, q = Math.sin(t) * r;
      return ax === "x" ? [a, u + p, v + q] : [u + p, a, v + q];
    });
  }
  const polyS = (pts, fill, o, sw = 1.6) => `<polygon points="${pts.map(f2).join(" ")}" fill="${fill}" stroke="${o.hl ? "#ff7a1a" : INK}" stroke-width="${o.hl ? 3.5 : sw}" stroke-linejoin="round"/>`;
  function wheel(b, z, o) {
    const r = 0.62, N = 28, ax = b.ax || "y", a0 = ax === "x" ? b.x : b.y, a1 = a0 + 0.6;
    const u = ax === "x" ? b.y : b.x;
    let g = "";
    for (let i = 0; i < N; i++) {
      const t = (i / N) * 2 * Math.PI, t2 = ((i + 1) / N) * 2 * Math.PI, tm = (t + t2) / 2;
      const pt = (tt, a) => ax === "x" ? [a, u + Math.cos(tt) * r, z + Math.sin(tt) * r] : [u + Math.cos(tt) * r, a, z + Math.sin(tt) * r];
      const n = ax === "x" ? [0, Math.cos(tm), Math.sin(tm)] : [Math.cos(tm), 0, Math.sin(tm)];
      if (vis(n)) g += `<polygon points="${[pt(t, a0), pt(t2, a0), pt(t2, a1), pt(t, a1)].map(f2).join(" ")}" fill="${COL.black[2]}" stroke="${COL.black[2]}" stroke-width="0.6"/>`;
    }
    for (const [a, sgn] of [[a1, 1], [a0, -1]]) {
      const n = ax === "x" ? [sgn, 0, 0] : [0, sgn, 0];
      if (!vis(n)) continue;
      g += polyS(ring(ax, a, u, z, r), COL.black[1], o);
      if (sgn === (b.out || 1)) { // ホイール（灰色）と まんなか
        g += polyS(ring(ax, a, u, z, 0.4), "#c9c4bf", {}, 1.2);
        g += polyS(ring(ax, a, u, z, 0.25), "#e6e2de", {}, 1);
        g += polyS(ring(ax, a, u, z, 0.1, 12), "#8d8780", {}, 1);
      }
    }
    return g;
  }
  function round(b, z) {
    const nv = NV[b.n || "x+"];
    if (!vis(nv)) return "";
    const ax = b.n[0], r = b.r || 0.28;
    const a = ax === "x" ? b.x : b.y, u = ax === "x" ? b.y : b.x;
    let g = polyS(ring(ax, a, u, z, r, 20), COL[b.c] ? COL[b.c][0] : b.c || "#fff", { hl: b.hl }, 1.2);
    if (b.eye) {
      const off = 0.05;
      g += `<polygon points="${ring(ax, a, u + off * (ax === "x" ? 1 : -1), z - 0.02, r * 0.5, 16).map(f2).join(" ")}" fill="${INK}"/>`;
    }
    return g;
  }

  /** 1こ えがく。b.dz（うかせる だん）、b.hl（オレンジの ふち） */
  function piece(b) {
    const o = { hl: b.hl }, z = b.z + (b.dz || 0);
    if (b.t === "w") return wheel(b, z, o);
    if (b.t === "e") return round(b, z);
    if (b.t === "s") return slope(b, z, o);
    const z1 = z + hgt(b);
    if (b.t === "h") { // タイヤを つける いた：うすい いた ＋ りょうがわに ピン
      const ax = b.ax || "y", pz = z + 0.05, cx = b.x + b.w / 2, cy = b.y + b.d / 2;
      const pin = (a0, a1) => {
        const pts = ax === "y" ? [[cx - 0.12, a0, pz - 0.12], [cx + 0.12, a0, pz - 0.12], [cx + 0.12, a1, pz + 0.12], [cx - 0.12, a1, pz + 0.12]]
          : [[a0, cy - 0.12, pz - 0.12], [a0, cy + 0.12, pz - 0.12], [a1, cy + 0.12, pz + 0.12], [a1, cy - 0.12, pz + 0.12]];
        return `<polygon points="${pts.map(f2).join(" ")}" fill="#9b958f" stroke="${INK}" stroke-width="1"/>`;
      };
      const lo = ax === "y" ? b.y : b.x, hi = ax === "y" ? b.y + b.d : b.x + b.w;
      return pin(lo - 0.6, lo) + boxFaces(b.x, b.y, z, b.x + b.w, b.y + b.d, z1, b.c, o) + studs(b.x, b.y, b.w, b.d, z1, b.c) + pin(hi, hi + 0.6);
    }
    return boxFaces(b.x, b.y, z, b.x + b.w, b.y + b.d, z1, b.c, o) + studs(b.x, b.y, b.w, b.d, z1, b.c);
  }
  /** ならべかえ・見える はんいの ための はこ [x0,y0,z0,x1,y1,z1] */
  function box(b) {
    const dz = b.dz || 0;
    if (b.t === "w") {
      const ax = b.ax || "y", r = 0.62;
      return ax === "x" ? [b.x, b.y - r, b.z - r + dz, b.x + 0.6, b.y + r, b.z + r + dz] : [b.x - r, b.y, b.z - r + dz, b.x + r, b.y + 0.6, b.z + r + dz];
    }
    if (b.t === "e") {
      const r = b.r || 0.28, ax = (b.n || "x+")[0], sg = (b.n || "x+")[1] === "+" ? 1 : -1;
      return ax === "x" ? [b.x + (sg > 0 ? 0 : -0.01), b.y - r, b.z - r + dz, b.x + (sg > 0 ? 0.01 : 0), b.y + r, b.z + r + dz]
        : [b.x - r, b.y + (sg > 0 ? 0 : -0.01), b.z - r + dz, b.x + r, b.y + (sg > 0 ? 0.01 : 0), b.z + r + dz];
    }
    return [b.x, b.y, b.z + dz, b.x + b.w, b.y + b.d, b.z + hgt(b) + dz];
  }
  /** おく から てまえ の じゅんに ならべる（かさならない はこ どうしは、どれかの じくで 分けられる） */
  function behind(a, b) {
    const A = box(a), B = box(b), e = 1e-6;
    if (A[3] <= B[0] + e) return true; if (B[3] <= A[0] + e) return false;
    if (A[4] <= B[1] + e) return true; if (B[4] <= A[1] + e) return false;
    return A[2] < B[2];
  }
  function order(list) {
    const out = [], left = list.slice();
    while (left.length) {
      let k = left.findIndex((a) => !left.some((b) => b !== a && behind(b, a)));
      if (k < 0) k = 0;
      out.push(left.splice(k, 1)[0]);
    }
    return out;
  }
  /** まわす（90°×rot）：(x, y) → (-y, x) */
  const ROTD = { "x+": "y+", "y+": "x-", "x-": "y-", "y-": "x+" };
  function rot1(b) {
    b = Object.assign({}, b);
    if (b.t === "w") {
      if ((b.ax || "y") === "y") { const nx = -(b.y + 0.6); b.y = b.x; b.x = nx; b.ax = "x"; b.out = -(b.out || 1); }
      else { const nx = -b.y; b.y = b.x; b.x = nx; b.ax = "y"; }
      return b;
    }
    if (b.t === "e") { const nx = -b.y; b.y = b.x; b.x = nx; b.n = ROTD[b.n || "x+"]; return b; }
    const nx = -(b.y + b.d); b.y = b.x; b.x = nx; [b.w, b.d] = [b.d, b.w];
    if (b.t === "h") b.ax = (b.ax || "y") === "y" ? "x" : "y";
    if (b.t === "s") b.dir = ROTD[b.dir];
    return b;
  }
  function rotate(list, rot) {
    let out = list.slice();
    for (let k = 0; k < ((rot % 4) + 4) % 4; k++) out = out.map(rot1);
    return out;
  }
  /** 見える はんい（viewBox）。extraZ だけ 上に よゆう（おちてくる ぶん） */
  function view(list, extraZ = 0, pad = 14) {
    let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9;
    for (const b of list) {
      const B = box(b);
      for (const xx of [B[0], B[3]]) for (const yy of [B[1], B[4]]) for (const zz of [B[2], B[5] + 0.25 + extraZ]) {
        const [px, py] = P(xx, yy, zz); x0 = Math.min(x0, px); x1 = Math.max(x1, px); y0 = Math.min(y0, py); y1 = Math.max(y1, py);
      }
    }
    return [x0 - pad, y0 - pad, x1 - x0 + pad * 2, y1 - y0 + pad * 2].map((v) => +v.toFixed(1)).join(" ");
  }
  /** おく ところ（てんせんの わく）。タイヤ・まるい パーツは なし */
  function ghost(b) {
    if (b.t === "w" || b.t === "e") return "";
    const q = (x, y) => f2([x, y, b.z]);
    return `<polygon points="${q(b.x, b.y)} ${q(b.x + b.w, b.y)} ${q(b.x + b.w, b.y + b.d)} ${q(b.x, b.y + b.d)}" fill="rgba(59,130,246,.22)" stroke="#3b82f6" stroke-width="3" stroke-dasharray="7 5"/>`;
  }
  function scene(list) { return order(list).map(piece).join(""); }
  function svg(list, cls = "bk-svg") { return `<svg class="${cls}" viewBox="${view(list)}">${scene(list)}</svg>`; }

  /** ぶひんばこ 用：おなじ ものを まとめる かぎ と、見本の ぶひん */
  function partKey(b) {
    if (b.t === "w") return "w";
    if (b.t === "h") return `h-${b.c}`;
    if (b.t === "e") return b.eye ? "eye" : `e-${b.c}`;
    return `${b.t}-${Math.min(b.w, b.d)}x${Math.max(b.w, b.d)}-${b.c}`;
  }
  function sample(b) {
    if (b.t === "w") return { t: "w", x: 0, y: 0, z: 0, ax: "y", out: 1 };
    if (b.t === "h") return { t: "h", x: 0, y: 0, z: 0, w: 2, d: 2, c: b.c, ax: "y" };
    if (b.t === "e") return { t: "e", x: 0, y: 0, z: 0, n: "y+", c: b.c, eye: b.eye, r: 0.42 };
    const s = { t: b.t, x: 0, y: 0, z: 0, w: Math.max(b.w, b.d), d: Math.min(b.w, b.d), c: b.c };
    if (b.t === "s") { s.w = b.w; s.d = b.d; s.dir = b.dir; }
    return s;
  }
  /** ブロックの なまえ：[がめん, よみあげ, 大きさ] */
  function partName(b) {
    if (b.t === "w") return ["タイヤ", "タイヤ", ""];
    if (b.t === "h") return ["タイヤを つける いた", "タイヤをつける板", "2×2"];
    if (b.t === "e") {
      if (b.eye) return ["めの パーツ", "目のパーツ", ""];
      const n = NAME[b.c] || NAME.white;
      return [`${n[0]}の まるい 1つぶ`, `${n[1]}丸い1つぶ`, "1×1"];
    }
    const a = Math.min(b.w, b.d), c = Math.max(b.w, b.d), n = NAME[b.c] || NAME.white, size = `${a}×${c}`;
    if (b.t === "s") return [`${n[0]}の ななめ`, `${n[1]}ななめの`, size];
    const shape = a === c ? (a === 1 ? "1つぶ" : "しかくい") : a === 1 ? (c >= 4 ? "ほそながい" : "ちいさい") : "ながい";
    if (b.t === "p") return [`${n[0]}の うすい ${shape === "1つぶ" ? "1つぶ" : "いた"}`, `${n[1]}うすい`, size];
    return [`${n[0]}の ${shape}`, `${n[1]}${shape}`, size];
  }
  window.Bricks = { piece, scene, svg, view, ghost, order, rotate, partName, partKey, sample, NAME, COL, P };
})();
