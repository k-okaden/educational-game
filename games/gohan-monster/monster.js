/*
 * ごはん モンスター：モンスターの絵（このゲームのための オリジナルのデザイン。SVG で描く）
 *   GM.draw({ stage, species, color, wear, mood, leaf, crack }) -> SVG の文字列
 *   stage  : 0 たまご / 1 あかちゃん / 2 こども / 3 おとな
 *   species: 0 つの / 1 みみ / 2 はね（こどもと 何代目かで決まる）
 *   wear   : { head, face, body }（ITEMS の id）
 *   mood   : "normal" | "happy" | "eat" | "sleep"
 *   leaf   : おとなで 野菜を よく食べたとき、頭に はっぱ
 *   crack  : たまごの ひび（0〜2）
 */
(function () {
  "use strict";
  const GM = (window.GM = window.GM || {});

  // おやつ・きせかえ（cost はコインの数）
  GM.ITEMS = [
    { id: "cookie", kind: "snack", em: "🍪", name: "クッキー", cost: 1 },
    { id: "strawberry", kind: "snack", em: "🍓", name: "いちご", cost: 1 },
    { id: "pudding", kind: "snack", em: "🍮", name: "プリン", cost: 2 },
    { id: "donut", kind: "snack", em: "🍩", name: "ドーナツ", cost: 2 },
    { id: "ribbon", kind: "head", em: "🎀", name: "リボン", cost: 3 },
    { id: "flower", kind: "head", em: "🌸", name: "おはな", cost: 3 },
    { id: "cap", kind: "head", em: "🧢", name: "ぼうし", cost: 4 },
    { id: "crown", kind: "head", em: "👑", name: "おうかん", cost: 5 },
    { id: "glasses", kind: "face", em: "👓", name: "めがね", cost: 3 },
    { id: "sunglasses", kind: "face", em: "🕶️", name: "サングラス", cost: 4 },
    { id: "stripe", kind: "body", em: "〰️", name: "しましま", cost: 5 },
    { id: "dots", kind: "body", em: "⚪", name: "みずたま", cost: 5 },
    { id: "scarf", kind: "body", em: "🧣", name: "マフラー", cost: 6 },
  ];
  GM.ITEM = Object.fromEntries(GM.ITEMS.map((x) => [x.id, x]));

  /** 色を明るく(+)・暗く(-)する */
  function shade(hex, k) {
    const m = /^#?([0-9a-f]{6})$/i.exec(hex || "");
    const n = m ? parseInt(m[1], 16) : 0xf0a030;
    const ch = [(n >> 16) & 255, (n >> 8) & 255, n & 255].map((c) => Math.round(k >= 0 ? c + (255 - c) * k : c * (1 + k)));
    return "#" + ch.map((c) => c.toString(16).padStart(2, "0")).join("");
  }
  GM.shade = shade;

  let uid = 0;
  GM.draw = ({ stage = 0, species = 0, color = "#f0a030", wear = {}, mood = "normal", leaf = false, crack = 0 } = {}) => {
    const id = "m" + ++uid;
    if (stage === 0) {
      const spot = shade(color, 0.25);
      const cracks = [
        "",
        `<path d="M70 92 l10 8 l8 -10 l10 9 l8 -8" fill="none" stroke="#8a7462" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/>`,
        `<path d="M66 92 l10 8 l8 -10 l10 9 l8 -8 l10 8 l6 -6" fill="none" stroke="#8a7462" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/><path d="M92 120 l8 10 l-6 10" fill="none" stroke="#8a7462" stroke-width="3" stroke-linecap="round"/>`,
      ][Math.min(2, crack)];
      return `<svg viewBox="0 0 200 200" class="gm-svg egg"><ellipse cx="100" cy="186" rx="52" ry="8" fill="rgba(0,0,0,.12)"/>
        <g class="gm-wobble"><path d="M100 30 C142 30 160 100 160 128 C160 162 134 184 100 184 C66 184 40 162 40 128 C40 100 58 30 100 30 Z" fill="#fff6e6" stroke="#e8d5bb" stroke-width="3"/>
        <circle cx="78" cy="80" r="10" fill="${spot}"/><circle cx="124" cy="104" r="14" fill="${spot}"/><circle cx="88" cy="150" r="12" fill="${spot}"/><circle cx="134" cy="152" r="7" fill="${spot}"/>
        ${cracks}</g></svg>`;
    }
    const sc = [0, 0.72, 0.86, 1][stage];
    const body = color, dark = shade(color, -0.25), belly = shade(color, 0.55), cheek = "#ff8fa3";
    const mouth = mood === "eat"
      ? `<ellipse class="gm-chew" cx="100" cy="134" rx="12" ry="8" fill="#7a2e2e"/>`
      : mood === "sleep"
        ? `<ellipse cx="100" cy="134" rx="5" ry="4" fill="#5a2e22"/>`
        : mood === "happy"
        ? `<path d="M84 128 Q100 150 116 128 Z" fill="#7a2e2e"/><path d="M92 138 Q100 146 108 138" fill="#ff8fa3"/>`
        : `<path d="M88 130 Q100 142 112 130" fill="none" stroke="#5a2e22" stroke-width="4" stroke-linecap="round"/>`;
    const feature = [
      // つの
      `<path d="M66 70 L58 34 L84 60 Z" fill="${dark}"/><path d="M134 70 L142 34 L116 60 Z" fill="${dark}"/>`,
      // みみ
      `<ellipse cx="62" cy="52" rx="13" ry="30" transform="rotate(-20 62 52)" fill="${body}"/><ellipse cx="62" cy="54" rx="6" ry="20" transform="rotate(-20 62 54)" fill="${belly}"/>
       <ellipse cx="138" cy="52" rx="13" ry="30" transform="rotate(20 138 52)" fill="${body}"/><ellipse cx="138" cy="54" rx="6" ry="20" transform="rotate(20 138 54)" fill="${belly}"/>`,
      // はね ＋ しょっかく
      `<path d="M38 110 Q8 86 22 130 Q30 124 40 128 Z" fill="${belly}" stroke="${dark}" stroke-width="2"/><path d="M162 110 Q192 86 178 130 Q170 124 160 128 Z" fill="${belly}" stroke="${dark}" stroke-width="2"/>
       <path d="M100 62 Q96 40 108 28" fill="none" stroke="${dark}" stroke-width="4" stroke-linecap="round"/><circle cx="108" cy="26" r="7" fill="#ffd166"/>`,
    ][species % 3];
    const clip = `<clipPath id="${id}c"><ellipse cx="100" cy="120" rx="66" ry="60"/></clipPath>`;
    const cloth = wear.body === "stripe"
      ? `<g clip-path="url(#${id}c)" opacity=".38">${[96, 116, 136, 156, 176].map((y) => `<rect x="20" y="${y}" width="160" height="9" fill="#fff"/>`).join("")}</g>`
      : wear.body === "dots"
        ? `<g clip-path="url(#${id}c)" fill="#fff" opacity=".55">${[[60, 110], [140, 112], [76, 160], [126, 162], [100, 178], [48, 140], [152, 142]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="7"/>`).join("")}</g>`
        : wear.body === "scarf"
          ? `<path d="M48 100 Q100 122 152 100 L154 114 Q100 138 46 114 Z" fill="#e74c3c"/><path d="M128 114 L140 150 L124 152 L116 118 Z" fill="#c0392b"/>`
          : "";
    const head = wear.head && GM.ITEM[wear.head] ? `<text x="${wear.head === "ribbon" || wear.head === "flower" ? 132 : 100}" y="${wear.head === "ribbon" || wear.head === "flower" ? 74 : 70}" font-size="${wear.head === "crown" || wear.head === "cap" ? 52 : 40}" text-anchor="middle">${GM.ITEM[wear.head].em}</text>` : "";
    const face = wear.face && GM.ITEM[wear.face] ? `<text x="100" y="124" font-size="64" text-anchor="middle">${GM.ITEM[wear.face].em}</text>` : "";
    const sprout = leaf && !wear.head ? `<path d="M100 64 Q98 50 100 42" stroke="#3a9b4a" stroke-width="4" fill="none"/><path d="M100 46 Q84 30 74 44 Q88 52 100 46 Z" fill="#4cc163"/><path d="M100 44 Q116 26 128 40 Q114 50 100 44 Z" fill="#4cc163"/>` : "";
    return `<svg viewBox="0 0 200 200" class="gm-svg">
      <defs>${clip}</defs>
      <ellipse cx="100" cy="190" rx="${60 * sc}" ry="8" fill="rgba(0,0,0,.12)"/>
      <g transform="translate(100 190) scale(${sc}) translate(-100 -190)"><g class="gm-body">
        ${feature}
        <ellipse cx="72" cy="178" rx="18" ry="11" fill="${dark}"/><ellipse cx="128" cy="178" rx="18" ry="11" fill="${dark}"/>
        <ellipse cx="100" cy="120" rx="66" ry="60" fill="${body}"/>
        <ellipse cx="100" cy="142" rx="42" ry="34" fill="${belly}"/>
        ${cloth}
        ${sprout}
        ${mood === "sleep"
          ? `<path d="M66 108 Q78 116 90 108" fill="none" stroke="#2b2220" stroke-width="4" stroke-linecap="round"/><path d="M110 108 Q122 116 134 108" fill="none" stroke="#2b2220" stroke-width="4" stroke-linecap="round"/>`
          : `<g class="gm-eyes"><ellipse cx="78" cy="106" rx="13" ry="15" fill="#fff"/><ellipse cx="122" cy="106" rx="13" ry="15" fill="#fff"/>
          <circle cx="${mood === "happy" ? 78 : 80}" cy="108" r="7" fill="#2b2220"/><circle cx="${mood === "happy" ? 122 : 124}" cy="108" r="7" fill="#2b2220"/>
          <circle cx="82" cy="104" r="2.5" fill="#fff"/><circle cx="126" cy="104" r="2.5" fill="#fff"/></g>`}
        <ellipse cx="62" cy="128" rx="9" ry="6" fill="${cheek}" opacity=".7"/><ellipse cx="138" cy="128" rx="9" ry="6" fill="${cheek}" opacity=".7"/>
        ${mouth}
        ${face}
        ${head}
      </g></g></svg>`;
  };
})();
