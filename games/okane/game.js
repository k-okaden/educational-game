/* おかね（#81、おさつ #82）
 * おかねを しろう／いくら かな？／おみせやさん。
 * レベルは えらばない（#82）：まちがえずに できると「なれぐあい」（xp）が ふえ、つかう おかねが ふえていく（STAGES）。
 *   1えん → 10えん → 100えん → 5・50・500えん → 1000えんさつ → 5000・10000えんさつ
 * おかねの 絵は 本物の 色・穴・大きさの じゅんに にせた オリジナル（もよう・人の かおは かかない。通貨の 模造に ならないように）。
 * かずは 英語で よむ（ほかの ゲームと おなじ）。
 */
(function () {
  "use strict";
  const GAME_ID = "okane";
  const ROUND = 5; // 1かい ＝ 5もん。シールが 5こで メダル
  const PER_STAGE = 10; // まちがえずに 10もん できると つぎの おかねへ

  const $ = (id) => document.getElementById(id);
  const secs = { menu: $("menu"), play: $("play") };
  const fits = { menu: EG.fit($("menuFit"), { max: 3 }), play: EG.fit($("playFit"), { max: 3 }) };
  const ja = (t) => EG.say(t, "ja");
  const en = (t) => EG.say(t, "en");
  const el = (html) => { const t = document.createElement("template"); t.innerHTML = html.trim(); return t.content.firstChild; };
  const word = (n) => EG.numberWord(n);

  // ---- こうか（r：本物の 大きさの じゅん 500 > 10 > 100 > 5 > 50 > 1） ----
  const COIN = {
    1: { r: 40, f: ["#f6f6f4", "#c4c4c0"], ink: "#85857f", name: "しろっぽい ぎんいろ", say: "白っぽい、銀色の、1円" },
    5: { r: 44, f: ["#f4d67c", "#c99a2e"], ink: "#86600f", hole: 11, name: "きんいろ・まんなかに あな", say: "金色で、まんなかに、あながある、5円" },
    10: { r: 47, f: ["#e3a070", "#a65a2c"], ink: "#6b3413", name: "ちゃいろっぽい どういろ", say: "茶色っぽい、10円" },
    50: { r: 42, f: ["#f2f2f0", "#b2b2ae"], ink: "#6b6b66", hole: 12, name: "ぎんいろ・まんなかに あな", say: "銀色で、まんなかに、あながある、50円" },
    100: { r: 45, f: ["#f0f0ee", "#a7a7a3"], ink: "#5c5c58", name: "ぎんいろ", say: "銀色の、100円" },
    500: { r: 53, f: ["#f2de9c", "#c09e48"], ink: "#775c14", ring: true, name: "きんいろ・まんなかは ぎんいろ", say: "いちばん大きい、500円玉" },
  };
  // ---- おさつ（いまの おさつの 色：1000 あお・5000 むらさき・10000 ちゃいろ。人の かおは かかない） ----
  const BILL = {
    1000: { f: ["#dfeaf6", "#7393b8"], ink: "#34567e", name: "あおっぽい おさつ", say: "青っぽい、1000円札" },
    5000: { f: ["#ece2f2", "#9a7fb3"], ink: "#5c3e7a", name: "むらさきっぽい おさつ", say: "紫っぽい、5000円札" },
    10000: { f: ["#f1e5d2", "#ad8a5c"], ink: "#6a4a21", name: "ちゃいろっぽい おさつ", say: "茶色っぽい、1万円札。いちばん 大きい お金だよ" },
  };
  const ALL = [1, 5, 10, 50, 100, 500, 1000, 5000, 10000];
  let gid = 0;
  function coinSVG(v, s = 1) {
    const c = COIN[v], R = c.r * s, w = R * 2 + 6, id = "okg" + gid++;
    let h = `<svg class="coin" width="${w}" height="${w}" viewBox="${-R - 3} ${-R - 3} ${w} ${w}"><defs><radialGradient id="${id}" cx=".35" cy=".3" r=".9"><stop offset="0" stop-color="${c.f[0]}"/><stop offset="1" stop-color="${c.f[1]}"/></radialGradient></defs>`;
    h += `<circle r="${R}" fill="url(#${id})" stroke="${c.f[1]}" stroke-width="${3 * s}"/>`;
    h += `<circle r="${R * 0.86}" fill="none" stroke="${c.ink}" stroke-opacity=".35" stroke-width="${2 * s}" ${c.ring ? "" : `stroke-dasharray="${2 * s} ${3 * s}"`}/>`;
    if (c.ring) h += `<circle r="${R * 0.62}" fill="#dcddd9" stroke="${c.f[1]}" stroke-width="${2 * s}"/>`;
    const txt = (y, size, t) => `<text y="${y}" text-anchor="middle" dominant-baseline="middle" font-size="${size}" font-weight="900" fill="${c.ink}">${t}</text>`;
    if (c.hole) {
      h += `<circle r="${c.hole * s}" fill="#fff8ec" stroke="${c.ink}" stroke-opacity=".5" stroke-width="${2 * s}"/>`;
      h += txt(-R * 0.45, R * 0.5, v) + txt(R * 0.55, R * 0.3, "えん");
    } else h += txt(-R * 0.08, R * (String(v).length > 2 ? 0.5 : 0.66), v) + txt(R * 0.5, R * 0.28, "えん");
    return h + "</svg>";
  }
  function billSVG(v, s = 1) {
    const b = BILL[v], W = 150 * s, H = 72 * s, id = "okb" + gid++;
    const txt = (x, y, size, t) => `<text x="${x}" y="${y}" text-anchor="middle" dominant-baseline="middle" font-size="${size}" font-weight="900" fill="${b.ink}">${t}</text>`;
    return `<svg class="coin bill" width="${W + 6}" height="${H + 6}" viewBox="-3 -3 ${W + 6} ${H + 6}"><defs><linearGradient id="${id}" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#fff"/><stop offset="1" stop-color="${b.f[0]}"/></linearGradient></defs>`
      + `<rect width="${W}" height="${H}" rx="${6 * s}" fill="url(#${id})" stroke="${b.f[1]}" stroke-width="${3 * s}"/>`
      + `<rect x="${5 * s}" y="${5 * s}" width="${W - 10 * s}" height="${H - 10 * s}" rx="${4 * s}" fill="none" stroke="${b.f[1]}" stroke-opacity=".5" stroke-width="${1.5 * s}" stroke-dasharray="${3 * s} ${2 * s}"/>`
      + `<ellipse cx="${W * 0.76}" cy="${H / 2}" rx="${H * 0.28}" ry="${H * 0.34}" fill="#fff" fill-opacity=".85" stroke="${b.f[1]}" stroke-opacity=".6" stroke-width="${1.5 * s}"/>`
      + txt(W * 0.37, H * 0.42, (String(v).length > 4 ? 26 : 31) * s, v) + txt(W * 0.37, H * 0.77, 14 * s, "えん") + "</svg>";
  }
  const money = (v, s = 1) => (v >= 1000 ? billSVG(v, s) : coinSVG(v, s));
  const INFO = (v) => BILL[v] || COIN[v];
  const unit = (v) => (v >= 1000 ? "まい" : "こ");
  const unitJa = (v) => (v >= 1000 ? "枚" : "こ");

  // ---- つかう おかね ----
  const R = (a, b) => EG.randInt(a, b);
  const many = (v, n) => Array(n).fill(v);
  const pickFrom = (arr, n) => Array.from({ length: n }, () => arr[R(0, arr.length - 1)]);
  const STAGES = [
    { use: [1], gen: () => many(1, R(2, 10)) },
    { use: [10, 1], gen: () => many(10, R(1, 6)).concat(many(1, R(1, 9))) },
    { use: [100, 10, 1], gen: () => many(100, R(1, 3)).concat(many(10, R(1, 4)), many(1, R(0, 4))) },
    { use: [500, 100, 50, 10, 5, 1], gen: () => pickFrom([500, 100, 50, 10, 5, 1], R(4, 7)) },
    { use: [1000, 500, 100, 50, 10, 5, 1], gen: () => many(1000, R(1, 3)).concat(pickFrom([500, 100, 50, 10], R(2, 4))) },
    { use: [10000, 5000, 1000, 500, 100, 10, 1], gen: () => pickFrom([10000, 5000, 1000], R(1, 2)).concat(pickFrom([1000, 500, 100], R(1, 3))) },
  ];
  // じぶんで えらんだ おかね（#84）で もんだいを つくる。おかねごとの かずの 上限
  const CAP = { 1: 9, 5: 1, 10: 6, 50: 1, 100: 4, 500: 1, 1000: 4, 5000: 1, 10000: 2 };
  function genFor(use) {
    if (use.length === 1) { const v = use[0]; return many(v, R(2, v === 1 ? 10 : Math.max(2, Math.min(6, CAP[v] + 2)))); }
    for (let t = 0; t < 50; t++) {
      let c = [];
      for (const v of use) c = c.concat(many(v, R(0, CAP[v])));
      const kinds = new Set(c).size;
      if (c.length >= 2 && c.length <= 12 && kinds >= 2) return c;
    }
    return use.slice(0, 4);
  }
  const stageOf = (xp) => Math.min(STAGES.length - 1, Math.floor((xp || 0) / PER_STAGE));
  const sortDesc = (a) => a.slice().sort((x, y) => y - x);
  const sum = (a) => a.reduce((x, y) => x + y, 0);
  /** きんがくを つかう おかねで わける（おおきい じゅん） */
  const split = (yen, use) => { const a = []; for (const v of sortDesc(use)) while (yen >= v) { a.push(v); yen -= v; } return a; };
  const tally = (coins) => { const m = new Map(); for (const v of coins) m.set(v, (m.get(v) || 0) + 1); return m; };

  // ---- セーブ（メダル・なれぐあい）。ほかの 端末の 分も まぜる ----
  function load() {
    const out = { medals: 0, xp: 0, use: null };
    let tt = -1;
    for (const { d, t } of EG.save.all(GAME_ID)) {
      if (!d) continue;
      if (d.use && (t || 0) > tt) { tt = t || 0; out.use = d.use; }
      out.medals = Math.max(out.medals, d.medals || 0);
      out.xp = Math.max(out.xp, d.xp || 0);
    }
    return out;
  }
  const save = (s) => EG.save.set(GAME_ID, s);
  /** いま つかう おかね（えらんで いなければ なれぐあいで きまる） */
  const useOf = (S) => (S.use && S.use.length ? ALL.filter((v) => S.use.includes(v)) : [1, 10]); // はじめは 1えん と 10えん（4さい むけ、#86）

  // ---- 画面の きりかえ ----
  let screen = "menu";
  const header = EG.mountHeader({
    title: "おかね",
    onBack: () => { if (screen === "play") { showMenu(); return false; } },
  });
  const setTitle = (t) => { if (header) header.querySelector("h1").textContent = t; };
  function show(name) {
    EG.hush();
    screen = name;
    for (const [k, s] of Object.entries(secs)) s.classList.toggle("eg-hidden", k !== name);
  }

  const MODES = [
    { id: "learn", em: "🪙", t: "おかねを しろう", s: "さわると よむよ", c: "#f2a900" },
    { id: "chokin", em: "🐷", t: "ちょきんばこ", s: "おなじ おかねに わけよう", c: "#c77dff" },
    { id: "count", em: "💴", t: "いくら かな？", s: "かぞえて えらぶ", c: "#4f8ff7" },
    { id: "shop", em: "🏪", t: "おみせやさん", s: "おかねを はらおう", c: "#ff6fa5" },
    { id: "otsuri", em: "💁", t: "おつり", s: "おつりを わたそう", c: "#2ecc71" },
    { id: "jihanki", em: "🥤", t: "じどうはんばいき", s: "のみものを かおう", c: "#ff8a3d" },
    { id: "asobi", em: "🎠", t: "あそびば", s: "いくらで あそべる？", c: "#00b8d4" },
  ];
  function showMenu() {
    show("menu");
    setTitle("おかね");
    const S = load(), use = useOf(S);
    const box = el(`<div class="dz col"><div class="mtop"><div class="pnl uses"><b>つかう おかねを えらんでね</b><span class="ul">${ALL.map((v) => `<button class="${use.includes(v) ? "on" : ""}" data-v="${v}" aria-label="${v}えん">${money(v, v >= 1000 ? 0.4 : 0.6)}<i class="ck eg-center">✔</i></button>`).join("")}</span></div><div class="medals ${S.medals ? "" : "zero"}">👑 <b>${S.medals}</b></div></div><div class="menu3 seven"></div></div>`);
    // おして えらぶ（#84）。1つは のこす
    box.querySelectorAll(".ul button").forEach((b) => (b.onclick = () => {
      const v = +b.dataset.v, S2 = load(), u = useOf(S2);
      const i = u.indexOf(v);
      if (i >= 0) { if (u.length === 1) { EG.sfx.tap(); ja("1つは、えらんでね。"); return; } u.splice(i, 1); } else u.push(v);
      S2.use = ALL.filter((x) => u.includes(x)); save(S2);
      b.classList.toggle("on", i < 0);
      EG.sfx.pop(ALL.indexOf(v));
      ja(i < 0 ? `${v}円を、つかうよ。` : `${v}円は、つかわない。`);
    }));
    MODES.forEach((m) => {
      const b = el(`<button class="mcard"><span class="em">${m.em}</span><span><span class="t">${m.t}</span><span class="s">${m.s}</span></span></button>`);
      b.style.setProperty("--mc", m.c);
      b.onclick = () => { EG.sfx.tap(); start(m.id); };
      box.querySelector(".menu3").appendChild(b);
    });
    fits.menu.innerHTML = "";
    fits.menu.appendChild(box);
  }

  // ---------- あそびの 共通 ----------
  let mode = null, qi = 0, runId = 0, use = [1], last = null;
  function start(m) {
    mode = m; qi = 0; runId++; last = null; use = useOf(load());
    show("play");
    setTitle(MODES.find((x) => x.id === m).t);
    next();
  }
  function next() {
    fits.play.innerHTML = "";
    if (mode === "learn") return learn();
    if (qi >= ROUND) return medal();
    ({ count, chokin, shop, otsuri: () => shop(true), jihanki, asobi })[mode]();
  }
  const stickersHTML = () => `<div class="pnl stickers">${Array.from({ length: ROUND }, (_, i) => `<span class="${i < qi ? "on" : ""}">${i < qi ? "⭐" : "☆"}</span>`).join("")}</div>`;
  function qbar(box, qHtml, speak) {
    const q = el(`<div class="pnl qbar"><button class="say-btn eg-center" aria-label="もういちど きく">🔊</button><div class="qt">${qHtml}</div></div>`);
    q.querySelector(".say-btn").onclick = () => { EG.sfx.tap(); speak(); };
    box.prepend(q);
  }
  /** せいかい。clean（まちがえずに できた）なら なれぐあいが ふえる */
  async function correct(box, sayJa, sayEn, clean) {
    const my = runId;
    EG.sfx.cheer(); EG.confetti(70);
    const sl = box.querySelectorAll(".stickers span")[qi];
    if (sl) { sl.textContent = "⭐"; sl.classList.add("on", "new"); }
    EG.stars.add(GAME_ID);
    const S = load(), before = stageOf(S.xp);
    if (clean) S.xp++;
    const up = stageOf(S.xp) > before;
    // じぶんで えらんでいても、なれたら あたらしい おかねを たす
    const nv = up ? STAGES[stageOf(S.xp)].use.filter((v) => !use.includes(v)) : [];
    if (nv.length) { use = ALL.filter((v) => use.includes(v) || nv.includes(v)); if (S.use) S.use = use.slice(); }
    if (clean) save(S);
    await EG.wait(500);
    if (sayJa) await ja(sayJa);
    if (sayEn) await en(sayEn);
    if (nv.length) {
      EG.sfx.fanfare();
      await ja(`すごい！ つぎから、${nv.map((v) => v + "円").join("と、")}も、つかうよ！`);
    }
    qi++;
    await EG.wait(600);
    if (my === runId && screen === "play") next();
  }
  function medal() {
    const S = load(); S.medals++; save(S);
    EG.sfx.fanfare(); EG.confetti(200);
    EG.showReward({ title: "おかね メダル！", emoji: "👑", onAgain: () => start(mode), onMenu: showMenu, menuLabel: "おかねの はじめ" });
  }
  const jaYen = (n) => `${n}円`;
  const enYen = (n) => `${word(n)} yen`;
  /** あたらしい もんだいの おかね（まえと おなじ きんがくに しない） */
  function pickCoins() { let c; do c = sortDesc(genFor(use)); while (sum(c) === last); last = sum(c); return c; }

  // ---------- ① おかねを しろう ----------
  function learn() {
    const box = el(`<div class="dz learn"><div class="pnl cpnl"><div class="all"></div><div class="bills"></div></div>
      <div class="side"><div class="pnl info"><div class="big"></div><div class="nm">おかねを さわってね</div></div>
      <button class="pnl ten">${coinSVG(1, 0.55)}<b>×10 ＝</b>${coinSVG(10, 0.6)}<small>1えんが 10こで？</small></button></div></div>`);
    qbar(box, "おかねを さわってね", () => ja("お金を、さわってね。"));
    const info = box.querySelector(".info");
    ALL.forEach((v, k) => {
      const b = el(`<button class="cbtn">${money(v, v >= 1000 ? 0.98 : 1.3)}</button>`);
      b.onclick = async () => {
        EG.sfx.pop(k);
        info.querySelector(".big").innerHTML = money(v, v >= 1000 ? 1.7 : 2.1);
        info.querySelector(".nm").innerHTML = `<b>${v}えん${v >= 1000 ? " さつ" : ""}</b><small>${INFO(v).name}</small>`;
        info.classList.remove("pop"); void info.offsetWidth; info.classList.add("pop");
        await ja(INFO(v).say + "。");
        en(enYen(v) + ".");
      };
      box.querySelector(v >= 1000 ? ".bills" : ".all").appendChild(b);
    });
    box.querySelector(".ten").onclick = () => { EG.sfx.tap(); tenToOne(info); };
    fits.play.appendChild(box);
    EG.wait(300).then(() => ja("お金を、さわってね。名前を、よむよ。"));
  }
  /** 1えん 10こが あつまって 10えん 1こに かわる */
  async function tenToOne(info) {
    const my = runId;
    info.querySelector(".nm").innerHTML = "";
    const big = info.querySelector(".big");
    big.innerHTML = `<div class="ones">${Array.from({ length: 10 }, () => `<span>${coinSVG(1, 0.9)}</span>`).join("")}</div>`;
    const ones = [...big.querySelectorAll(".ones span")];
    EG.sayPrefetch(Array.from({ length: 10 }, (_, i) => word(i + 1)));
    for (let i = 0; i < 10; i++) {
      if (my !== runId || screen !== "play") return;
      ones[i].classList.add("lit");
      EG.sfx.pop(i);
      await en(word(i + 1));
    }
    big.querySelector(".ones").classList.add("gather");
    await EG.wait(700);
    if (my !== runId) return;
    big.innerHTML = `<div class="ten10">${coinSVG(10, 2.1)}</div>`;
    info.querySelector(".nm").innerHTML = `<b>1えん 10こ ＝ 10えん</b>`;
    EG.sfx.correct();
    await ja("1円が、10こで、10円！");
    en("Ten one-yen coins make ten yen!");
  }

  // ---------- ② いくら かな？ ----------
  /** まちがいの こたえ：つかった おかね 1つぶん ちがう／位の とりちがえ */
  function distractors(ans, coins) {
    const set = new Set([ans]);
    const ds = EG.shuffle([...new Set(coins)]);
    const s = String(ans);
    if (s.length === 2 && s[0] !== s[1] && s[1] !== "0") set.add(+(s[1] + s[0])); // 23 と 32
    for (const d of ds.concat(ds.map((x) => -x))) { if (set.size >= 3) break; if (ans + d > 0) set.add(ans + d); }
    while (set.size < 3) set.add(ans + R(1, 3));
    return EG.shuffle([...set].slice(0, 3));
  }
  function count() {
    const coins = pickCoins(), ans = sum(coins);
    const speak = async () => { await ja("ぜんぶで、なん円？"); await en("How much money is this?"); };
    const box = el(`<div class="dz pick"><div class="pnl cpnl"><div class="tray"></div><div class="sum"></div></div><div class="ans n3"></div>${stickersHTML()}</div>`);
    qbar(box, "ぜんぶで なんえん？", speak);
    let total = 0;
    const sumEl = box.querySelector(".sum"), tray = box.querySelector(".tray");
    const n = coins.length, s = n > 12 ? 0.95 : n > 8 ? 1.12 : 1.35;
    coins.forEach((v) => {
      const b = el(`<button class="cbtn" data-v="${v}">${money(v, v >= 1000 ? s * 0.95 : s)}<i class="cnt"></i></button>`);
      b.onclick = () => {
        if (b.classList.contains("done")) return;
        total += v;
        b.classList.add("done");
        b.querySelector(".cnt").textContent = total;
        sumEl.textContent = `${total}えん`;
        EG.sfx.pop(Math.min(11, tray.querySelectorAll(".done").length));
        en(word(total));
      };
      tray.appendChild(b);
    });
    EG.renderChoices(box.querySelector(".ans"), distractors(ans, coins), ans, {
      label: (v) => `${v}<small>えん</small>`,
      onCorrect: (v, b, { firstTry }) => correct(box, jaYen(ans) + "！", enYen(ans) + "!", firstTry),
      guide: async (v, k) => {
        if (k === 1) {
          tray.classList.add("hint");
          const big = coins[0];
          await ja(big >= 10 ? `大きい お金から、${big}、${big * 2}、と かぞえるよ。お金を さわって、かぞえてみよう。` : "お金を さわって、かぞえてみよう。");
        } else await countAll(tray, sumEl, coins);
      },
    });
    fits.play.appendChild(box);
    EG.wait(300).then(speak);
  }
  /** いっしょに かぞえる（2かい まちがえたとき） */
  async function countAll(tray, sumEl, coins) {
    const my = runId;
    let total = 0;
    const btns = [...tray.querySelectorAll(".cbtn")];
    btns.forEach((b) => { b.classList.remove("done"); b.querySelector(".cnt").textContent = ""; });
    for (let i = 0; i < coins.length; i++) {
      if (my !== runId) return;
      total += coins[i];
      btns[i].classList.add("done");
      btns[i].querySelector(".cnt").textContent = total;
      sumEl.textContent = `${total}えん`;
      await en(word(total));
    }
  }

  // ---------- ③ おみせやさん ----------
  const GOODS = ["🍎", "🍌", "🍓", "🍩", "🍪", "🍭", "🍦", "🧃", "🍙", "🥐", "🧸", "🚗", "🎈", "✏️", "🦖", "🪀"];
  const BIG_GOODS = ["🚲", "🎮", "👟", "🎒", "🛴", "🧸", "🚂", "🎹"]; // 1000えん より たかい もの
  /** おつりの もんだい（#85）：おきゃくさんが 1まい（1こ）で はらう。おつりは それより ちいさい おかねで */
  function otsuriQ() {
    const big = use.filter((v) => v >= 5 && use.some((x) => x < v));
    const M = big.length ? big[R(0, big.length - 1)] : 10;
    const small = use.filter((x) => x < M).length ? use.filter((x) => x < M) : [1];
    for (let t = 0; t < 80; t++) {
      let c = [];
      for (const v of small) c = c.concat(many(v, R(0, Math.min(CAP[v], 3))));
      const ch = sum(c);
      if (c.length >= 1 && c.length <= 6 && ch > 0 && ch < M && ch !== last) { last = ch; return { M, change: ch, coins: c, small }; }
    }
    return { M, change: small[0], coins: [small[0]], small };
  }
  /*
   * おみせやさん・おつり（#86）：はらう おかねの かずだけ うすい「わく」を だす。
   * おかねを おすと おなじ おかねの わくが 1つ うまって かぞえる。わくより おおくは はいらない（てきとうに おしても すすまない）。
   * ぜんぶ うまったら「はい どうぞ」で わたす。
   */
  function shop(isChange, aq) {
    const oq = isChange ? otsuriQ() : null;
    const gc = aq ? many(100, aq.price / 100) : oq ? oq.coins : pickCoins(), target = sum(gc), price = oq ? oq.M - target : target;
    const item = aq ? aq.a.em : EG.shuffle((price >= 1000 ? BIG_GOODS : GOODS).slice())[0];
    const pu = aq ? [100] : oq ? oq.small : use;
    let sp = split(target, pu);
    if (sum(sp) !== target) sp = gc;
    sp = sortDesc(sp);
    const kinds = sortDesc([...new Set(pu)]);
    const speak = aq
      ? async () => { await ja(aq.say); await en(`It's ${enYen(price)}.`); }
      : oq
      ? async () => { await ja(`${jaYen(price)}の ものを、${jaYen(oq.M)}で、かったよ。おつりを、わたしてね。`); await en(`It's ${enYen(price)}. I paid ${enYen(oq.M)}.`); }
      : async () => { await ja(`${jaYen(price)}です。おさいふの お金を、わくに、いれてね。`); await en(`It's ${enYen(price)}.`); };
    const box = el(`<div class="dz shop">
      <div class="srow"><div class="pnl good"><div class="gi">${item}</div>${aq ? `<div class="anm">${aq.a.name}${aq.times > 1 ? ` ×${aq.times}かい` : ""}</div>` : ""}<div class="tag ${String(price).length > 3 ? "long" : ""}">${price}えん</div>${oq ? `<div class="paid"><small>もらった</small>${money(oq.M, oq.M >= 1000 ? 0.62 : 0.8)}</div>` : ""}</div>
        <div class="pnl trayp"><div class="tl">${oq ? "おつり" : "はらう おかね"}　<b class="tsum">0えん</b></div>${oq ? `<div class="eq"></div>` : ""}<div class="tray slots"></div></div></div>
      <div class="pnl wallet"><div class="wl">${oq ? "🗃️<br>レジ" : "👛<br>おさいふ"}</div><div class="piles"></div><button class="give" hidden>🤲 はい どうぞ</button></div>
      ${stickersHTML()}</div>`);
    qbar(box, aq ? `${aq.html}<small>100えんだまを わくに いれてね</small>` : oq ? `<span class="pr">${price}えん</span> を <span class="pd">${oq.M}えん</span> で かったよ<small>レジの おかねを わくに いれてね</small>`
      : `<span class="pr">${price}えん</span> です<small>おさいふの おかねを わくに いれてね</small>`, speak);
    const trayEl = box.querySelector(".tray"), pilesEl = box.querySelector(".piles"), sumEl = box.querySelector(".tsum");
    const eqEl = box.querySelector(".eq"), give = box.querySelector(".give");
    trayEl.classList.toggle("many", sp.length > 8);
    trayEl.classList.toggle("lots", sp.length > 14);
    pilesEl.classList.toggle("lots", kinds.length > 4);
    // わく
    const slots = sp.map((v) => { const d = el(`<button class="cbtn slot" data-v="${v}">${money(v, v >= 1000 ? 0.72 : 0.9)}</button>`); trayEl.appendChild(d); return d; });
    let done = false, wrongs = 0;
    const filled = () => slots.filter((d) => d.classList.contains("in"));
    const inTray = () => filled().reduce((a, d) => a + +d.dataset.v, 0);
    function paint() {
      const t = inTray();
      sumEl.textContent = `${t}えん`;
      if (eqEl) eqEl.innerHTML = `<span class="pr">${price}</span> ＋ <b>${t}</b> ＝ <span class="${price + t === oq.M ? "ok" : ""}">${price + t}</span><small> / ${oq.M}えん</small>`;
      const all = filled().length === slots.length;
      give.hidden = !all;
      pilesEl.hidden = all; // ぜんぶ うまったら おさいふの かわりに「はい どうぞ」
      if (all) { give.classList.remove("ready"); void give.offsetWidth; give.classList.add("ready"); }
      // つぎに いれる おかねを ひからせる（まちがえたら）
      Object.values(piles).forEach((b) => b.classList.remove("need"));
      if (wrongs && !all) { const nx = slots.find((d) => !d.classList.contains("in")); if (nx) piles[nx.dataset.v].classList.add("need"); }
    }
    // わくの おかねを さわると もどす
    slots.forEach((d) => (d.onclick = () => { if (done || !d.classList.contains("in")) return; d.classList.remove("in"); EG.sfx.tap(); paint(); }));
    const piles = {};
    for (const v of kinds) {
      const sc = v >= 1000 ? (kinds.length > 4 ? 0.52 : 0.75) : kinds.length > 4 ? (v === 500 ? 0.6 : 0.68) : 0.85;
      const b = el(`<button class="pile ${v >= 1000 ? "bl" : ""}" data-v="${v}" aria-label="${v}えん"><span class="stack">${[0, 1, 2].map((i) => `<span style="--i:${i}">${money(v, sc)}</span>`).join("")}</span></button>`);
      piles[v] = b;
      b.onclick = async () => {
        if (done) return;
        const d = slots.find((x) => +x.dataset.v === v && !x.classList.contains("in"));
        if (!d) { // この おかねは いらない／もう いっぱい
          wrongs++;
          EG.sfx.tap();
          b.classList.remove("nope"); void b.offsetWidth; b.classList.add("nope");
          const rest = slots.filter((x) => !x.classList.contains("in"));
          if (!rest.length) return ja("ぜんぶ、はいったよ。はい どうぞ、を、おしてね。");
          paint();
          return ja(slots.some((x) => +x.dataset.v === v) ? `${v}円は、もう、いっぱいだよ。` : `${v}円の、わくは、ないよ。おなじ お金を、さがしてね。`);
        }
        d.classList.add("in", "hop");
        setTimeout(() => d.classList.remove("hop"), 400);
        EG.sfx.pop(Math.min(11, filled().length));
        paint();
        const t = inTray();
        en(word(oq ? price + t : t)); // おつりは ねだんから かぞえたす
      };
      pilesEl.appendChild(b);
    }
    give.onclick = () => {
      if (done) return;
      done = true;
      give.hidden = true;
      EG.sfx.correct();
      if (oq) correct(box, `おつりは、${jaYen(target)}！ ありがとう！`, `Your change is ${enYen(target)}. Thank you!`, wrongs === 0);
      else if (aq) asobiDone(box, aq, wrongs === 0);
      else correct(box, "まいど、ありがとう！", `${enYen(price)}. Thank you!`, wrongs === 0);
    };
    paint();
    fits.play.appendChild(box);
    EG.wait(300).then(speak);
  }

  // ---------- じどうはんばいき（#88）：100えん と 10えん を いれて かう。おおく いれたら おつりが でる ----------
  const DRINKS = [
    { em: "🍵", name: "おちゃ", ja: "お茶" }, { em: "🧃", name: "ジュース", ja: "ジュース" }, { em: "🥛", name: "ぎゅうにゅう", ja: "牛乳" },
    { em: "💧", name: "おみず", ja: "お水" }, { em: "🧋", name: "ミルクティー", ja: "ミルクティー" }, { em: "☕", name: "ココア", ja: "ココア" },
  ];
  function jihanki() {
    const ds = EG.shuffle(DRINKS.slice()).slice(0, 4);
    const prices = EG.shuffle([100, 110, 120, 130, 150, 160, 80, 90]).slice(0, 4);
    const ti = R(0, 3), tgt = ds[ti], price = prices[ti];
    const purse = { 100: 2, 10: 9 }; // どの ねだんも ちょうどでも はらえる
    let ins = 0, done = false, shorts = 0;
    const speak = async () => { await ja(`${tgt.ja}を、かってね。${jaYen(price)}だよ。`); await en(`Let's buy a drink. It's ${enYen(price)}.`); };
    const box = el(`<div class="dz jihanki"><div class="jrow">
      <div class="pnl machine"><div class="shelf">${ds.map((d, i) => `<button class="drink ${i === ti ? "tgt" : ""}" data-i="${i}"><span class="de">${d.em}</span><span class="dp">${prices[i]}えん</span><i class="lamp"></i></button>`).join("")}</div>
        <div class="mlow"><div class="disp">いれた おかね <b>0</b>えん</div><div class="slot-in" aria-hidden="true">⬇︎<br>いれぐち</div><button class="ret">↩︎ もどす</button></div>
        <div class="outs"><div class="out"></div><div class="chg"><small>おつり</small><span class="chgc"></span></div></div></div>
      <div class="pnl wallet jw"><div class="wl">👛<br>おさいふ</div><div class="piles"></div></div></div>${stickersHTML()}</div>`);
    qbar(box, `<span class="tgte">${tgt.em}</span> <span class="pr">${price}えん</span> を かおう<small>おかねを いれて、ひかった ボタンを おしてね</small>`, speak);
    const disp = box.querySelector(".disp b"), out = box.querySelector(".out"), chg = box.querySelector(".chgc"), pilesEl = box.querySelector(".piles");
    const piles = {};
    function paint() {
      disp.textContent = ins;
      box.querySelectorAll(".drink").forEach((b) => b.classList.toggle("lit", prices[+b.dataset.i] <= ins));
      for (const v of [100, 10]) { piles[v].querySelector(".pn").textContent = `×${purse[v]}`; piles[v].classList.toggle("out", !purse[v]); }
    }
    for (const v of [100, 10]) {
      const b = el(`<button class="pile" data-v="${v}"><span class="stack">${[0, 1, 2].map((i) => `<span style="--i:${i}">${money(v, 0.8)}</span>`).join("")}</span><b class="pn"></b></button>`);
      piles[v] = b;
      b.onclick = () => {
        if (done || !purse[v]) return;
        purse[v]--; ins += v;
        EG.sfx.pop(v === 100 ? 6 : 3);
        const sl = box.querySelector(".slot-in"); sl.classList.remove("eat"); void sl.offsetWidth; sl.classList.add("eat");
        paint();
        en(word(ins));
        if (ins >= price && ins - v < price) EG.wait(500).then(() => !done && ja(`${tgt.ja}の、ボタンが、ひかったよ！`));
      };
      pilesEl.appendChild(b);
    }
    box.querySelector(".ret").onclick = () => { // いれた おかねを ぜんぶ もどす
      if (done || !ins) return;
      EG.sfx.tap();
      split(ins, [100, 10]).forEach((v) => purse[v]++);
      ins = 0; paint(); ja("お金を、もどしたよ。");
    };
    box.querySelectorAll(".drink").forEach((b) => (b.onclick = async () => {
      if (done) return;
      const i = +b.dataset.i;
      if (i !== ti) { EG.sfx.tap(); b.classList.remove("nope"); void b.offsetWidth; b.classList.add("nope"); return ja(`それは、${ds[i].ja}だよ。${tgt.ja}は、どれかな？`); }
      if (ins < price) {
        shorts++;
        EG.sfx.tap(); b.classList.remove("nope"); void b.offsetWidth; b.classList.add("nope");
        return ja(`あと、${jaYen(price - ins)}、たりないよ。`);
      }
      done = true;
      out.innerHTML = `<span class="fall">${tgt.em}</span>`;
      EG.sfx.pop(0); EG.sfx.pop(9);
      const c = ins - price;
      await EG.wait(600);
      if (c > 0) {
        chg.innerHTML = split(c, [100, 50, 10]).map((v) => `<span class="clink">${money(v, 0.42)}</span>`).join(""); // ほんものの じどうはんばいきと おなじく 50えんも でる
        EG.sfx.pop(10);
        await ja(`ガコン！ おつりは、${jaYen(c)}。`);
        correct(box, `${tgt.ja}を、かえたね！`, `Here is your change, ${enYen(c)}.`, shorts === 0);
      } else correct(box, `ガコン！ ちょうど！ ${tgt.ja}を、かえたね！`, "Exact!", shorts === 0);
    }));
    paint();
    fits.play.appendChild(box);
    EG.wait(300).then(speak);
  }

  // ---------- あそびば（#88）：あそぶには いくら いる？ ----------
  const RIDES = [
    { em: "🎁", name: "ガチャガチャ", ja: "ガチャガチャ", price: 100, verb: "やる", fun: "カプセルが でたよ！" },
    { em: "🎠", name: "メリーゴーランド", ja: "メリーゴーランド", price: 200, verb: "のる", fun: "くるくる〜！" },
    { em: "🚂", name: "ミニ でんしゃ", ja: "ミニ電車", price: 100, verb: "のる", fun: "がたんごとん！" },
    { em: "🏊", name: "ボール プール", ja: "ボールプール", price: 300, verb: "あそぶ", fun: "ぽよーん！" },
    { em: "🚗", name: "ゴーカート", ja: "ゴーカート", price: 300, verb: "のる", fun: "ぶーん！" },
    { em: "🎡", name: "かんらんしゃ", ja: "観覧車", price: 200, verb: "のる", fun: "たかーい！" },
  ];
  function asobi() {
    // 3もんめから「◯えんで ちょうど あそべるのは どれ？」も まぜる
    if (qi >= 2 && R(0, 1)) return asobiPick();
    const a = RIDES[R(0, RIDES.length - 1)];
    const times = a.price === 100 && R(0, 1) ? R(2, 3) : 1;
    const price = a.price * times;
    const html = times > 1 ? `${a.em} ${a.name}を <b>${times}かい</b> ${a.verb}には？` : `${a.em} ${a.name}は <span class="pr">${a.price}えん</span>`;
    const say = times > 1 ? `${a.ja}は、1回 ${a.price}円。${times}回 ${a.verb === "やる" ? "やる" : "乗る"}には、100円玉が いくつ いるかな？` : `${a.ja}は、${a.price}円。100円玉を、わくに、いれてね。`;
    shop(false, { a, times, price, html, say });
  }
  async function asobiDone(box, aq, clean) {
    const g = box.querySelector(".good .gi");
    if (g) { g.classList.remove("ride"); void g.offsetWidth; g.classList.add("ride"); }
    await ja(aq.a.fun);
    correct(box, aq.times > 1 ? `${aq.times}回で、${jaYen(aq.price)}だね！` : `${jaYen(aq.price)}で、あそべたね！`, `${enYen(aq.price)}.`, clean);
  }
  function asobiPick() {
    const budget = [100, 200, 300][R(0, 2)];
    const opts = [100, 200, 300].map((p) => EG.shuffle(RIDES.filter((r) => r.price === p))[0]);
    const ans = opts.find((r) => r.price === budget);
    const speak = async () => { await ja(`${jaYen(budget)}、もっているよ。ちょうど、あそべるのは、どれかな？`); await en(`You have ${enYen(budget)}.`); };
    const box = el(`<div class="dz pick"><div class="pnl cpnl"><div class="tray">${many(100, budget / 100).map((v) => `<span class="cbtn">${money(v, 1.3)}</span>`).join("")}</div><div class="sum">${budget}えん</div></div><div class="ans n3 rides"></div>${stickersHTML()}</div>`);
    qbar(box, `<span class="pr">${budget}えん</span> で ちょうど あそべるのは どれ？`, speak);
    EG.renderChoices(box.querySelector(".ans"), EG.shuffle(opts.map((r) => r.name)), ans.name, {
      label: (n) => { const r = RIDES.find((x) => x.name === n); return `<span class="re">${r.em}</span><span class="rp">${r.price}えん</span>`; },
      onCorrect: (v, b, { firstTry }) => correct(box, `${ans.ja}は、${jaYen(ans.price)}。ぴったりだね！`, `${enYen(ans.price)}!`, firstTry),
      guide: async () => { await ja("100円玉を、かぞえてみよう。ねだんと、おなじかな？"); },
    });
    fits.play.appendChild(box);
    EG.wait(300).then(speak);
  }

  // ---------- ちょきんばこ（#86）：おなじ おかねの ばこに わける ----------
  function chokin() {
    let kinds = use.length >= 2 ? use.slice() : [1, 10];
    kinds = EG.shuffle(kinds).slice(0, kinds.length >= 3 && qi >= 2 ? 3 : 2).sort((a, b) => a - b);
    const coins = EG.shuffle(Array.from({ length: 6 }, (_, i) => kinds[i % kinds.length]));
    const speak = async () => { await ja("おなじ お金の、ちょきんばこに、いれてね。"); await en("Put each coin in the same bank."); };
    const box = el(`<div class="dz chokin"><div class="pnl ck-now"><div class="ck-left"></div><div class="ck-coin"></div></div><div class="banks"></div>${stickersHTML()}</div>`);
    qbar(box, "おなじ おかねの ばこに いれてね", speak);
    const banks = {};
    for (const v of kinds) {
      const b = el(`<button class="pnl bank" data-v="${v}"><span class="pig eg-center">🐷</span><span class="lbl">${money(v, v >= 1000 ? 0.55 : 0.7)}</span><span class="bn">0</span></button>`);
      banks[v] = b;
      box.querySelector(".banks").appendChild(b);
    }
    let k = 0, wrongs = 0, busy = false;
    const coinEl = box.querySelector(".ck-coin"), leftEl = box.querySelector(".ck-left");
    function showCoin() {
      leftEl.innerHTML = coins.slice(k + 1).map((v) => money(v, v >= 1000 ? 0.34 : 0.42)).join("");
      coinEl.innerHTML = money(coins[k], coins[k] >= 1000 ? 1.5 : 2);
      coinEl.classList.remove("in"); void coinEl.offsetWidth; coinEl.classList.add("in");
      Object.values(banks).forEach((b) => b.classList.remove("need"));
    }
    for (const v of kinds) banks[v].onclick = async () => {
      if (busy || k >= coins.length) return;
      const c = coins[k];
      if (c !== v) {
        wrongs++;
        EG.sfx.tap();
        banks[v].classList.remove("nope"); void banks[v].offsetWidth; banks[v].classList.add("nope");
        banks[c].classList.add("need");
        return ja(`これは、${c}円だよ。${c}円の、ばこは、どれかな？`);
      }
      busy = true;
      coinEl.classList.add("drop");
      EG.sfx.pop(k);
      const bn = banks[v].querySelector(".bn");
      bn.textContent = +bn.textContent + 1;
      banks[v].classList.remove("got"); void banks[v].offsetWidth; banks[v].classList.add("got");
      en(enYen(v));
      await EG.wait(450);
      k++;
      busy = false;
      if (k < coins.length) showCoin();
      else { coinEl.innerHTML = ""; leftEl.innerHTML = ""; correct(box, "ぜんぶ、はいったね！", "All done!", wrongs === 0); }
    };
    showCoin();
    fits.play.appendChild(box);
    EG.wait(300).then(speak);
  }

  showMenu();
})();
