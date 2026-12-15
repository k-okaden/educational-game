/* とけい（#72）
 * じゆうに あそぶ／ちょうど（みじかい はりだけ）／ちょうど と はん（ながい はりを まわす）／はんぶん／どの とけい？
 * 字が よめなくても あそべるように、もんだいは 声、こたえは とけい や ケーキの 絵。
 * 「ちょうど＝ケーキ まるごと」「はん＝ケーキ はんぶん」：ながい はりが まわった ところを ケーキの いろで ぬる。
 * みじかい はり・「◯じ」は あか、ながい はり・「◯ふん」は あお。
 */
(function () {
  "use strict";
  const GAME_ID = "clock";
  const ROUND = 5; // 1かい ＝ 5もん。ほしシールが 5こ たまると おうかん メダル
  const HINT_UNTIL = 5; // 「ちょうど」は 5もん せいかい するまで、あわせる 数字を ひからせる

  const $ = (id) => document.getElementById(id);
  const secs = { menu: $("menu"), play: $("play") };
  const fits = { menu: EG.fit($("menuFit"), { max: 3 }), play: EG.fit($("playFit"), { max: 3 }) };
  const ja = (t) => EG.say(t, "ja");
  const en = (t) => EG.say(t, "en");
  const el = (html) => { const t = document.createElement("template"); t.innerHTML = html.trim(); return t.content.firstChild; };
  const cap = (s) => s.charAt(0).toUpperCase() + s.slice(1);
  const word = (n) => EG.numberWord(n);

  // ---- じかん（T ＝ 0じ から なんぷん。12じかんで ひとまわり） ----
  const norm = (T) => ((Math.round(T) % 720) + 720) % 720;
  const hourOf = (T) => { const h = Math.floor(norm(T) / 60); return h === 0 ? 12 : h; };
  const minOf = (T) => norm(T) % 60;
  const kana = (T) => { const h = hourOf(T), m = minOf(T); return m === 0 ? `${h}じ` : m === 30 ? `${h}じ はん` : `${h}じ ${m}ふん`; };
  const jaSay = (T) => { const h = hourOf(T), m = minOf(T); return m === 0 ? `${h}時` : m === 30 ? `${h}時半` : `${h}時${m}分`; };
  const enSay = (T) => {
    const h = hourOf(T), m = minOf(T);
    if (m === 0) return `${cap(word(h))} o'clock`;
    if (m === 30) return `Half past ${word(h)}`;
    return `${cap(word(h))} ${m < 10 ? "oh " + word(m) : word(m)}`;
  };
  const digital = (T) => `<b>${hourOf(T)}</b>:<i>${String(minOf(T)).padStart(2, "0")}</i>`;
  // 1にちの じかん（じゆうに あそぶ、24じかん。あさ・ひる・よる で わける）：[えもじ, がめんの ことば, よみあげ]
  const SLEEP = ["😴", "ねてる", "まだ、寝てる時間だね。"];
  const PLAY = ["🧸", "あそぶ", "遊ぶ時間だね！"];
  const LIFE24 = [
    SLEEP, SLEEP, SLEEP, SLEEP, SLEEP, SLEEP, SLEEP,
    ["☀️", "おきる", "起きる時間だね！"], // 7
    ["🎒", "ほいくえんに いく", "保育園に、行く時間だね！"],
    PLAY,
    ["🛝", "おそとで あそぶ", "お外で、遊ぶ時間だね！"],
    ["📚", "えほん", "絵本の、時間だね！"],
    ["🍙", "おひるごはん", "お昼ごはんの、時間だね！"], // 12
    ["💤", "おひるね", "お昼寝の、時間だね！"],
    ["💤", "おひるね", "お昼寝の、時間だね！"],
    ["🍰", "おやつ", "おやつの、時間だね！"], // 15
    ["🖍️", "おえかき", "お絵かきの、時間だね！"],
    PLAY,
    ["🏠", "おうちに かえる", "保育園から、帰る時間だね！"], // 18
    ["🍛", "よるごはん", "夜ごはんの、時間だね！"],
    ["🛁", "おふろ", "お風呂の、時間だね！"],
    ["🌙", "ねる", "寝る時間だね！"], // 21
    SLEEP, SLEEP,
  ];
  const day = (T) => ((Math.round(T) % 1440) + 1440) % 1440;
  const h24 = (T) => Math.floor(day(T) / 60);
  /** あさ（4〜11じ）・ひる（12〜17じ）・よる（18〜3じ） */
  const period = (T) => { const h = h24(T); return h >= 4 && h < 12 ? ["☀️", "あさ", "朝", "in the morning"] : h >= 12 && h < 18 ? ["🌤️", "ひる", "昼", "in the afternoon"] : ["🌙", "よる", "夜", "at night"]; };

  // ---- とけいの 絵（SVG） ----
  const C = 260, R = 250, CAKE = "#ffd6e3", CAKE_EDGE = "#f7a8c2";
  const pt = (deg, r) => [C + Math.sin(deg * Math.PI / 180) * r, C - Math.cos(deg * Math.PI / 180) * r];
  function cakeArc(cx, r, deg, edge = 4) {
    if (deg <= 0) return "";
    if (deg >= 360) return `<circle cx="${cx}" cy="${cx}" r="${r}" fill="${CAKE}"/>`;
    const a = deg * Math.PI / 180;
    return `<path d="M ${cx} ${cx} L ${cx} ${cx - r} A ${r} ${r} 0 ${deg > 180 ? 1 : 0} 1 ${cx + Math.sin(a) * r} ${cx - Math.cos(a) * r} Z" fill="${CAKE}" stroke="${CAKE_EDGE}" stroke-width="${edge}"/>`;
  }
  /**
   * @param {number} T ながい はり・みじかい はりの いち（ぷん）
   * @param {{cake?:boolean, glow?:number, star?:boolean, hourDeg?:number, ghost?:number, small?:boolean}} o
   *   hourDeg：みじかい はりを ゆびで うごかしている ときの かくど（ながい はりとは べつ）
   */
  function clockInner(T, { cake = true, glow = 0, star = false, hourDeg = null, ghost = null, small = false } = {}) {
    const mDeg = (((T % 60) + 60) % 60) * 6;
    const hDeg = hourDeg !== null ? hourDeg : ((((T / 60) % 12) + 12) % 12) * 30;
    let g = `<circle cx="${C}" cy="${C}" r="${R}" fill="#fff" stroke="#3b2f2a" stroke-width="12"/>`;
    if (cake) {
      const fill = Math.round(mDeg) % 360 === 0 ? 360 : mDeg; // ちょうど ＝ まるごと
      g += cakeArc(C, R - 6, fill);
      for (let i = 0; i < 12; i++) { const d = i * 30 + 15; if (d < fill) { const [x, y] = pt(d, 168); g += `<text x="${x}" y="${y + 13}" font-size="36" text-anchor="middle">🍓</text>`; } }
    }
    for (let i = 0; i < 60; i++) {
      const big = i % 5 === 0; if (small && !big) continue;
      const [x1, y1] = pt(i * 6, big ? R - 32 : R - 20), [x2, y2] = pt(i * 6, R - 8);
      g += `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="${big ? "#3b2f2a" : "#cdbfb5"}" stroke-width="${big ? 7 : 3}" stroke-linecap="round"/>`;
    }
    if (star) { const [x, y] = pt(0, R - 64); g += `<circle${glow === 12 ? ' class="glow"' : ""} cx="${x}" cy="${y}" r="40" fill="${glow === 12 ? "#ffe27a" : "#fff3b0"}"${glow === 12 ? ' stroke="#f0a000" stroke-width="7"' : ""}/><text x="${x}" y="${y + 20}" font-size="54" text-anchor="middle">⭐</text>`; }
    for (let i = 1; i <= 12; i++) {
      if (star && i === 12) continue;
      const [x, y] = pt(i * 30, R - 64);
      if (i === glow) g += `<circle class="glow" cx="${x}" cy="${y}" r="40" fill="#ffe27a" stroke="#f0a000" stroke-width="7"/>`;
      g += `<text x="${x}" y="${y + 18}" text-anchor="middle" font-size="52" font-weight="900" fill="#3b2f2a">${i}</text>`;
    }
    const hand = (deg, len, w, col, op = 1) => { const [x, y] = pt(deg, len), [bx, by] = pt(deg + 180, 24); return `<line x1="${bx}" y1="${by}" x2="${x}" y2="${y}" stroke="${col}" stroke-width="${w}" stroke-linecap="round" opacity="${op}"/>`; };
    if (ghost !== null) g += hand(((ghost / 60) % 12) * 30, 128, 26, "#e5484d", 0.25) + hand((ghost % 60) * 6, 204, 16, "#3b82f6", 0.25);
    g += hand(hDeg, 128, 26, "#e5484d") + hand(mDeg, 204, 16, "#3b82f6");
    g += `<circle cx="${C}" cy="${C}" r="17" fill="#3b2f2a"/>`;
    return g;
  }
  const clockSVG = (T, o = {}, cls = "") => `<svg class="ck ${cls}" viewBox="0 0 520 520">${clockInner(T, o)}</svg>`;
  function cakeSVG(part) {
    const deg = { full: 360, half: 180, quarter: 90, three: 270 }[part];
    let g = `<circle cx="100" cy="100" r="88" fill="#f4ede6" stroke="#e2d6cc" stroke-width="3" stroke-dasharray="8 8"/>`;
    g += deg >= 360 ? `<circle cx="100" cy="100" r="88" fill="${CAKE}" stroke="${CAKE_EDGE}" stroke-width="5"/>` : cakeArc(100, 88, deg, 5);
    for (let i = 0; i < 8; i++) { const d = i * 45 + 22; if (d < deg) { const a = d * Math.PI / 180; g += `<text x="${100 + Math.sin(a) * 56}" y="${100 - Math.cos(a) * 56 + 10}" font-size="28" text-anchor="middle">🍓</text>`; } }
    return `<svg class="cake" viewBox="0 0 200 200">${g}</svg>`;
  }

  // ---- セーブ（メダル・なれぐあい）。ほかの 端末の 分も まぜる ----
  function load() {
    const out = { medals: 0, choka: 0, han: 0 };
    for (const { d } of EG.save.all(GAME_ID)) {
      if (!d) continue;
      for (const k of Object.keys(out)) out[k] = Math.max(out[k], d[k] || 0);
    }
    return out;
  }
  const save = (s) => EG.save.set(GAME_ID, s);

  // ---- 画面の きりかえ ----
  let screen = "menu";
  const header = EG.mountHeader({
    title: "とけい",
    onBack: () => { if (screen === "play") { showMenu(); return false; } },
  });
  const setTitle = (t) => { if (header) header.querySelector("h1").textContent = t; };
  function show(name) {
    EG.hush();
    screen = name;
    for (const [k, s] of Object.entries(secs)) s.classList.toggle("eg-hidden", k !== name);
  }

  const MODES = [
    { id: "free", em: "🕰️", t: "じゆうに あそぶ", s: "はりを うごかすと よむよ", c: "#4f8ff7" },
    { id: "choka", em: "⭐", t: "ちょうど", s: "あかい はりを ◯じ に", c: "#ff7f50" },
    { id: "han", em: "🍰", t: "ちょうど と はん", s: "ながい はりを ぐるぐる", c: "#ff6fa5" },
    { id: "half", em: "🎂", t: "はんぶん", s: "はんぶんの ケーキは？", c: "#f2b200" },
    { id: "which", em: "🔍", t: "どの とけい？", s: "きいて えらぶ", c: "#2ecc71" },
  ];
  function showMenu() {
    show("menu");
    setTitle("とけい");
    const S = load();
    const box = el(`<div class="dz col"><div class="medals">👑 <b>${S.medals}</b></div><div class="menu5"></div></div>`);
    if (!S.medals) box.querySelector(".medals").classList.add("zero");
    MODES.forEach((m) => {
      const b = el(`<button class="mcard"><span class="em">${m.em}</span><span><span class="t">${m.t}</span><span class="s">${m.s}</span></span></button>`);
      b.style.setProperty("--mc", m.c);
      b.onclick = () => { EG.sfx.tap(); start(m.id); };
      box.querySelector(".menu5").appendChild(b);
    });
    fits.menu.innerHTML = "";
    fits.menu.appendChild(box);
  }

  // ---------- あそびの 共通 ----------
  let mode = null, qi = 0, runId = 0, lastT = null;
  function start(m) {
    mode = m; qi = 0; lastT = null; runId++;
    show("play");
    setTitle(MODES.find((x) => x.id === m).t);
    next();
  }
  function next() {
    fits.play.innerHTML = "";
    if (mode === "free") return free();
    if (qi >= ROUND) return medal();
    ({ choka, han, half, which })[mode]();
  }
  /** あそびの わく：左に とけい、右に もんだい・ようす・シール */
  function frame(qHtml, speak, { stickers = true } = {}) {
    const box = el(`<div class="dz">
      <div class="pnl cpnl"><span class="bird">🐤</span></div>
      <div class="side">
        <div class="pnl qbar"><button class="say-btn eg-center" aria-label="もういちど きく">🔊</button><div class="qt">${qHtml}</div></div>
        <div class="pnl info"></div>
        ${stickers ? `<div class="pnl stickers">${Array.from({ length: ROUND }, (_, i) => `<span class="${i < qi ? "on" : ""}">${i < qi ? "⭐" : "☆"}</span>`).join("")}</div>` : ""}
      </div></div>`);
    box.querySelector(".say-btn").onclick = () => { EG.sfx.tap(); speak(); };
    fits.play.appendChild(box);
    return { box, cp: box.querySelector(".cpnl"), info: box.querySelector(".info"), bird: box.querySelector(".bird") };
  }
  /** せいかい：かんせい・かみふぶき・シール・ことりが はねる */
  async function correct(f, sayJa, sayEn) {
    const my = runId;
    EG.sfx.correct(); EG.sfx.cheer(); EG.confetti(70);
    f.bird.classList.remove("hop"); void f.bird.offsetWidth; f.bird.classList.add("hop");
    const sl = f.box.querySelectorAll(".stickers span")[qi];
    if (sl) { sl.textContent = "⭐"; sl.classList.add("on", "new"); }
    EG.stars.add(GAME_ID);
    await EG.wait(500);
    if (sayJa) await ja(sayJa);
    if (sayEn) await en(sayEn);
    qi++;
    await EG.wait(600);
    if (my === runId && screen === "play") next();
  }
  function medal() {
    const S = load(); S.medals++; save(S);
    EG.sfx.fanfare(); EG.confetti(200);
    EG.showReward({ title: "おうかん メダル！", emoji: "👑", onAgain: () => start(mode), onMenu: showMenu, menuLabel: "とけいの はじめ" });
  }
  /** あたらしい もんだいの じかん（まえと おなじに しない） */
  function pick(gen) { let T; do T = gen(); while (T === lastT); lastT = T; return T; }

  /**
   * ゆびで はりを うごかせる とけい
   * @param {"long"|"short"|"both"} which うごかせる はり
   */
  function dial(host, T0, { which = "long", draw = {}, onMove, onRelease } = {}) {
    host.insertAdjacentHTML("beforeend", `<svg class="ck big" viewBox="0 0 520 520"></svg>`);
    const svg = host.querySelector("svg.ck.big");
    const st = { T: T0, hourDeg: null, opts: draw };
    const paint = () => { svg.innerHTML = clockInner(st.T, Object.assign({}, st.opts, { hourDeg: st.hourDeg })); };
    paint();
    let drag = null, lastDeg = 0, moved = false;
    const angleOf = (e) => {
      const r = svg.getBoundingClientRect();
      const x = (e.clientX - r.left) / r.width * 520 - C, y = (e.clientY - r.top) / r.height * 520 - C;
      return { deg: ((Math.atan2(x, -y) * 180 / Math.PI) + 360) % 360, dist: Math.hypot(x, y) };
    };
    const diff = (a, b) => { let d = a - b; while (d > 180) d -= 360; while (d < -180) d += 360; return d; };
    svg.addEventListener("pointerdown", (e) => {
      if (st.locked) return;
      const { deg, dist } = angleOf(e);
      if (dist > 300) return;
      let h = which;
      if (which === "both") {
        const hD = ((st.T / 60) % 12 + 12) % 12 * 30, mD = ((st.T % 60) + 60) % 60 * 6;
        h = Math.abs(diff(deg, hD)) < Math.abs(diff(deg, mD)) && dist < 190 ? "short" : "long";
      }
      drag = h; lastDeg = deg; moved = false; st.turn = 0;
      try { svg.setPointerCapture(e.pointerId); } catch { /* noop */ }
      e.preventDefault();
    });
    svg.addEventListener("pointermove", (e) => {
      if (!drag) return;
      const { deg } = angleOf(e);
      const d = diff(deg, lastDeg);
      if (Math.abs(d) < 0.5) return;
      moved = true;
      if (drag === "long") st.T += d / 6; // ながい はりを まわすと みじかい はりも いっしょに うごく
      else { st.hourDeg = deg; st.turn += d; } // みじかい はりを まわした りょう（12を こえても わかるように）
      lastDeg = deg;
      paint();
      onMove && onMove(st);
    });
    const up = () => {
      if (!drag) return;
      const was = drag; drag = null;
      if (!moved) return;
      if (was === "short") { // みじかい はり：ちかい 数字に すいつく（ふんは そのまま）
        const m = minOf(st.T);
        let h = Math.round((st.hourDeg - m * 0.5) / 30); h = ((h % 12) + 12) % 12;
        // まわした りょう（30ど＝1じかん）に いちばん ちかい じこくに する → 12を こえて まわすと あさ・よる が かわる
        const aim = st.T + st.turn * 2, base = h * 60 + m; let best = base;
        for (let k = -4; k <= 4; k++) { const c = base + k * 720; if (Math.abs(c - aim) < Math.abs(best - aim)) best = c; }
        st.T = best; st.hourDeg = null;
      }
      paint();
      onRelease && onRelease(st, was);
    };
    svg.addEventListener("pointerup", up);
    svg.addEventListener("pointercancel", up);
    st.paint = paint; st.svg = svg;
    st.set = (T) => { st.T = T; st.hourDeg = null; paint(); };
    return st;
  }

  // ---------- ① じゆうに あそぶ ----------
  function free() {
    let T = 7 * 60; // あさ 7じ（おきる）から
    const f = frame("はりを うごかしてね", () => readOut(T), { stickers: false });
    f.box.classList.add("free");
    const showInfo = (T) => {
      const [em, lb] = LIFE24[h24(T)], [pe, pk] = period(T);
      f.info.innerHTML = `<div class="dig">${digital(T)}</div><div class="pd">${pe} ${pk}</div><div class="kn">${kana(T)}</div><div class="life"><span class="lem">${em}</span><span class="llb">${lb}</span></div>`;
    };
    async function readOut(T) {
      const m = minOf(T), [, , pj, pen] = period(T);
      if (m === 0) await ja(`${pj}の、${jaSay(T)}。${LIFE24[h24(T)][2]}`);
      else await ja(`${pj}の、${jaSay(T)}。`);
      await en(`${enSay(T)} ${pen}.`);
    }
    const d = dial(f.cp, T, {
      which: "both", draw: { cake: true },
      onMove: (st) => { if (st.hourDeg === null) showInfo(st.T); },
      onRelease: (st) => {
        st.set(Math.round(st.T / 5) * 5); // ながい はりは 5ふん ごとに すいつく
        T = day(st.T); st.T = T;
        showInfo(T);
        const lem = f.info.querySelector(".life"); if (lem) lem.classList.add("pop");
        EG.sfx.pop(hourOf(T));
        readOut(T);
      },
    });
    showInfo(d.T);
    EG.wait(300).then(() => ja("針を、うごかしてみてね。"));
  }

  // ---------- ② ちょうど（ながい はりは 12 に こてい、みじかい はりだけ） ----------
  function choka() {
    const S = load();
    const target = pick(() => EG.randInt(1, 12) * 60) % 720;
    const h = hourOf(target);
    let start; do start = EG.randInt(1, 12) * 60 % 720; while (hourOf(start) === h);
    let wrongs = 0;
    const hint = S.choka < HINT_UNTIL;
    const speak = async () => { await ja(`${h}時に、してね。`); await en(`Make it ${word(h)} o'clock!`); };
    const f = frame(`<span class="hr">${h}じ</span> に してね`, speak);
    f.info.innerHTML = `<div class="tip">あかい みじかい はりを<br>ゆびで うごかしてね</div><div class="dig dim">${digital(start)}</div>`;
    const d = dial(f.cp, start, {
      which: "short", draw: { cake: false, star: true, glow: hint ? h : 0 },
      onRelease: async (st) => {
        const now = norm(st.T);
        f.info.querySelector(".dig").innerHTML = digital(now);
        if (hourOf(now) === h) {
          st.locked = true;
          f.info.querySelector(".dig").classList.remove("dim");
          const S2 = load(); S2.choka++; save(S2);
          return correct(f, `${h}時！`, `${cap(word(h))} o'clock!`);
        }
        wrongs++;
        EG.sfx.wrong();
        if (wrongs >= 2) { st.opts.glow = h; st.paint(); await ja(`いまは、${hourOf(now)}時。ひかっている、${h}に、してね。`); }
        else await ja(`いまは、${hourOf(now)}時。${h}時に、してね。`);
      },
    });
    void d;
    EG.wait(300).then(speak);
  }

  // ---------- ③ ちょうど と はん（ながい はりを まわす） ----------
  function han() {
    const target = pick(() => EG.randInt(1, 12) * 60 + (Math.random() < 0.5 ? 30 : 0)) % 720;
    const start = target - EG.randInt(1, 3) * 30; // 1〜3かい「はん」ぶん まえ から（とけいまわりに まわす）
    let wrongs = 0;
    const speak = async () => { await ja(`${jaSay(target)}に、してね。`); await en(`Make it ${enSay(target).replace(/^./, (c) => c.toLowerCase())}!`); };
    const f = frame(`<span class="hr">${kana(target)}</span> に してね`, speak);
    f.info.innerHTML = `<div class="tip">あおい ながい はりを<br>ぐるぐる まわしてね</div><div class="dig">${digital(start)}</div>`;
    dial(f.cp, start, {
      which: "long", draw: { cake: true },
      onMove: (st) => { f.info.querySelector(".dig").innerHTML = digital(Math.round(st.T)); },
      onRelease: async (st) => {
        st.set(Math.round(st.T / 30) * 30); // 12 と 6 に すいつく
        const now = norm(st.T);
        f.info.querySelector(".dig").innerHTML = digital(now);
        if (now === target) {
          st.locked = true;
          const S2 = load(); S2.han++; save(S2);
          const m = minOf(target);
          return correct(f, m === 30 ? `ケーキが、はんぶん！ ${jaSay(target)}！` : `ケーキ、まるごと！ ${jaSay(target)}！`, enSay(target) + "!");
        }
        wrongs++;
        EG.sfx.wrong();
        const over = ((now - target + 720) % 720) < 360; // とおりすぎた
        if (wrongs >= 2) { st.opts.ghost = target; st.paint(); }
        await ja(`いまは、${jaSay(now)}。${over ? "とおりすぎたよ。もどしてね。" : "あと、すこし！"}`);
      },
    });
    EG.wait(300).then(speak);
  }

  // ---------- ④ はんぶん（「はん」の まえの じゅんび） ----------
  function half() {
    const askFull = qi === 2; // 5もんの うち 1もんは「まるごと」
    const ans = askFull ? "full" : "half";
    const speak = async () => { await ja(askFull ? "まるごとの、ケーキは、どれ？" : "はんぶんの、ケーキは、どれ？"); await en(askFull ? "Which is the whole cake?" : "Which is half?"); };
    const f = frame(askFull ? "まるごとの ケーキは どれ？" : "はんぶんの ケーキは どれ？", speak);
    f.box.classList.add("pick");
    f.cp.innerHTML = `<div class="ans n3"></div><span class="bird">🐤</span>`;
    f.bird = f.cp.querySelector(".bird");
    f.info.innerHTML = `<div class="tip">${askFull ? "ぜんぶ ある ケーキを<br>さがしてね" : "はんぶんこ した<br>ケーキを さがしてね"}</div>`;
    const opts = EG.shuffle(askFull ? ["full", "half", "quarter"] : ["half", EG.shuffle(["full", "three"])[0], "quarter"]);
    EG.renderChoices(f.cp.querySelector(".ans"), opts, ans, {
      label: (v) => cakeSVG(v),
      onCorrect: () => correct(f, askFull ? "まるごと！" : "はんぶん！ はんぶんこ！", askFull ? "The whole cake!" : "Half!"),
      onWrong: (v) => ja({ full: "それは、まるごと。", quarter: "それは、すこしだけ。", three: "それは、ちょっと たべた ケーキ。", half: "それは、はんぶん。" }[v]),
    });
    EG.wait(300).then(speak);
  }

  // ---------- ⑤ どの とけい？（きいて えらぶ） ----------
  function which() {
    const S = load();
    const withHan = S.han > 0 || S.choka >= HINT_UNTIL; // 「はん」を あそんだら はんも まぜる
    const target = pick(() => EG.randInt(1, 12) * 60 + (withHan && Math.random() < 0.5 ? 30 : 0)) % 720;
    const h = hourOf(target), m = minOf(target);
    // まちがい：おなじ じ の ちがう かたち／ちがう じ の おなじ かたち
    const other = () => { let x; do x = EG.randInt(1, 12); while (x === h); return x % 12; };
    const set = new Set([target]);
    if (withHan) set.add(((h % 12) * 60 + (m ? 0 : 30)) % 720);
    while (set.size < 3) set.add((other() * 60 + (withHan ? (Math.random() < 0.5 ? m : 30 - m) : 0)) % 720);
    const speak = async () => { await ja(`${jaSay(target)}の、とけいは、どれ？`); await en(`Which clock says ${enSay(target).toLowerCase()}?`); };
    const f = frame(`<span class="hr">${kana(target)}</span> の とけいは どれ？`, speak);
    f.box.classList.add("pick");
    f.cp.innerHTML = `<div class="ans n3"></div><span class="bird">🐤</span>`;
    f.bird = f.cp.querySelector(".bird");
    f.info.innerHTML = `<div class="tip">あかい みじかい はりの 数字と<br>ケーキの かたちを みてね</div>`;
    EG.renderChoices(f.cp.querySelector(".ans"), EG.shuffle([...set]), target, {
      label: (v) => clockSVG(v, { cake: true }, "mini"),
      onCorrect: () => correct(f, jaSay(target) + "！", enSay(target) + "!"),
      onWrong: (v) => ja(`それは、${jaSay(v)}。`),
    });
    EG.wait(300).then(speak);
  }

  showMenu();
})();
