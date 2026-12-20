/* ブロック（#75）：ブロックを ななめ上から 見た 図（SVG）で えがく
 * ブロック b = { x, y, z, w, d, c }：x・y は ポッチの ます、z は だん（1だん ＝ ふつうの ブロック 1こ分）。
 * w は x むき、d は y むきの ポッチの かず。見る人は +x・+y・+z の ほうに いる（x・y が 大きいほど てまえ）。
 */
(function () {
  "use strict";
  const COL = {
    red: ["#e5484d", "#c23338", "#a5262b"], blue: ["#3b82f6", "#2563c9", "#1d4fa3"],
    yellow: ["#ffd23f", "#e8b400", "#c79a00"], green: ["#2ecc71", "#20a85a", "#168545"],
    white: ["#ffffff", "#e4ded8", "#cbc3bb"], black: ["#55504c", "#3d3936", "#2b2826"],
  };
  const NAME = { red: ["あか", "赤い", "red"], blue: ["あお", "青い", "blue"], yellow: ["きいろ", "黄色い", "yellow"], green: ["みどり", "緑の", "green"], white: ["しろ", "白い", "white"], black: ["くろ", "黒い", "black"] };
  const K = 26, H = K * 1.2 * 0.82, C30 = Math.cos(Math.PI / 6), S30 = 0.5, INK = "#3a2e28";
  const P = (x, y, z) => [(x - y) * C30 * K, (x + y) * S30 * K - z * H];
  const q = (x, y, z) => P(x, y, z).map((v) => v.toFixed(1)).join(",");

  /** 1こ えがく。opt：dz（うかせる だん）、hl（オレンジの ふち） */
  function brick(b, opt = {}) {
    const [t, l, r] = COL[b.c] || COL.white;
    const z = b.z + (opt.dz || 0), x0 = b.x, y0 = b.y, x1 = b.x + b.w, y1 = b.y + b.d, z1 = z + 1;
    const st = opt.hl ? "#ff7a1a" : INK, sw = opt.hl ? 4 : 1.6;
    const face = (pts, fill) => `<polygon points="${pts}" fill="${fill}" stroke="${st}" stroke-width="${sw}" stroke-linejoin="round"/>`;
    let g = face(`${q(x0, y1, z)} ${q(x1, y1, z)} ${q(x1, y1, z1)} ${q(x0, y1, z1)}`, l);
    g += face(`${q(x1, y0, z)} ${q(x1, y1, z)} ${q(x1, y1, z1)} ${q(x1, y0, z1)}`, r);
    g += face(`${q(x0, y0, z1)} ${q(x1, y0, z1)} ${q(x1, y1, z1)} ${q(x0, y1, z1)}`, t);
    const rx = K * 0.32 * C30 * 1.25, ry = rx * 0.5, hh = K * 0.22;
    // ポッチは おくから じゅんに
    for (let s = 0; s < b.w + b.d - 1; s++) for (let i = 0; i < b.w; i++) {
      const j = s - i; if (j < 0 || j >= b.d) continue;
      const [cx, cy] = P(x0 + i + 0.5, y0 + j + 0.5, z1);
      g += `<path d="M${(cx - rx).toFixed(1)},${cy.toFixed(1)} v${-hh} a${rx.toFixed(1)},${ry.toFixed(1)} 0 0 0 ${(2 * rx).toFixed(1)},0 v${hh} a${rx.toFixed(1)},${ry.toFixed(1)} 0 0 1 ${(-2 * rx).toFixed(1)},0z" fill="${l}" stroke="${INK}" stroke-width="1.2"/>`
        + `<ellipse cx="${cx.toFixed(1)}" cy="${(cy - hh).toFixed(1)}" rx="${rx.toFixed(1)}" ry="${ry.toFixed(1)}" fill="${t}" stroke="${INK}" stroke-width="1.2"/>`;
    }
    return g;
  }
  /** おく から てまえ の じゅんに ならべる（かさならない はこ どうしは、どれかの じくで 分けられる） */
  function behind(a, b) {
    const az = a.z + (a.dz || 0), bz = b.z + (b.dz || 0);
    if (a.x + a.w <= b.x) return true; if (b.x + b.w <= a.x) return false;
    if (a.y + a.d <= b.y) return true; if (b.y + b.d <= a.y) return false;
    return az < bz;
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
  /** まわす（90°×rot）。x・y を 入れかえて、ふたたび 0 から はじまるように する */
  function rotate(list, rot) {
    let out = list.map((b) => Object.assign({}, b));
    for (let k = 0; k < ((rot % 4) + 4) % 4; k++) out = out.map((b) => Object.assign({}, b, { x: -(b.y + b.d), y: b.x, w: b.d, d: b.w }));
    return out;
  }
  /** 見える はんい（viewBox）。extraZ だけ 上に よゆう（おちてくる ぶん） */
  function view(list, extraZ = 0, pad = 14) {
    let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9;
    for (const b of list) for (const xx of [b.x, b.x + b.w]) for (const yy of [b.y, b.y + b.d]) for (const zz of [b.z, b.z + 1.3 + extraZ]) {
      const [px, py] = P(xx, yy, zz); x0 = Math.min(x0, px); x1 = Math.max(x1, px); y0 = Math.min(y0, py); y1 = Math.max(y1, py);
    }
    return [x0 - pad, y0 - pad, x1 - x0 + pad * 2, y1 - y0 + pad * 2].map((v) => +v.toFixed(1)).join(" ");
  }
  /** おく ところ（てんせんの わく） */
  function ghost(b) {
    return `<polygon points="${q(b.x, b.y, b.z)} ${q(b.x + b.w, b.y, b.z)} ${q(b.x + b.w, b.y + b.d, b.z)} ${q(b.x, b.y + b.d, b.z)}" fill="rgba(59,130,246,.22)" stroke="#3b82f6" stroke-width="3" stroke-dasharray="7 5"/>`;
  }
  /** いくつかの ブロックを えがく（list の b.dz・b.hl を つかう） */
  function scene(list) { return order(list).map((b) => brick(b, { dz: b.dz, hl: b.hl })).join(""); }
  /** 1こだけの 絵（ぶひんばこ・カード） */
  function svg(list, cls = "bk-svg") { return `<svg class="${cls}" viewBox="${view(list)}">${scene(list)}</svg>`; }
  /** ブロックの なまえ：[がめん, よみあげ] */
  function partName(b) {
    const a = Math.min(b.w, b.d), c = Math.max(b.w, b.d);
    const n = NAME[b.c] || NAME.white;
    const shape = a === c ? ["しかくい", "四角い"] : a === 1 ? (c >= 4 ? ["ほそながい", "細長い"] : ["ちいさい", "小さい"]) : ["ながい", "長い"];
    if (a === 1 && c === 1) return [`${n[0]}の 1つぶ`, `${n[1]}、ひとつぶの`, "1×1"];
    return [`${n[0]}の ${shape[0]}`, `${n[1]}${shape[1]}`, `${a}×${c}`];
  }
  window.Bricks = { brick, scene, svg, view, ghost, order, rotate, partName, NAME, P };
})();
