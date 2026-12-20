/* ブロック（#75）：くみたての 手順書
 * さくひんを えらぶ → 1だんずつ「つかう ブロック」と 図と 声で 見せる → できた！
 * 図では、その だんで つける ブロックが オレンジの ふちで 上から おりてくる（くりかえし）。🔄 で まわして 見られる。
 */
(function () {
  "use strict";
  const GAME_ID = "blocks";
  // 作りかけ（#78）：dev モードの 端末だけ
  if (!EG.settings.dev) { location.replace("../../index.html"); return; }
  const BK = window.Bricks, MODELS = window.BLOCK_MODELS;
  const $ = (id) => document.getElementById(id);
  const secs = { menu: $("menu"), play: $("play") };
  const fits = { menu: EG.fit($("menuFit"), { max: 3 }), play: EG.fit($("playFit"), { max: 3 }) };
  const ja = (t) => EG.say(t, "ja");
  const en = (t) => EG.say(t, "en");
  const el = (html) => { const t = document.createElement("template"); t.innerHTML = html.trim(); return t.content.firstChild; };
  const allOf = (m, upto = m.steps.length) => [].concat(...m.steps.slice(0, upto).map((s) => s.add));
  const count = (m) => allOf(m).length;

  // ---- セーブ（つくった かず）。ほかの 端末の 分も まぜる ----
  function load() {
    const done = {};
    for (const { d } of EG.save.all(GAME_ID)) {
      if (!d || !d.done) continue;
      for (const [k, v] of Object.entries(d.done)) done[k] = Math.max(done[k] || 0, v || 0);
    }
    return { done };
  }

  // ---- 画面の きりかえ ----
  let screen = "menu";
  const header = EG.mountHeader({
    title: "ブロック",
    onBack: () => { if (screen === "play") { showMenu(); return false; } },
  });
  const setTitle = (t) => { if (header) header.querySelector("h1").textContent = t; };
  function show(name) {
    EG.hush();
    stopAnim();
    screen = name;
    for (const [k, s] of Object.entries(secs)) s.classList.toggle("eg-hidden", k !== name);
  }

  // ---------- さくひんを えらぶ ----------
  function showMenu() {
    show("menu");
    setTitle("ブロック");
    const S = load();
    const n = Object.values(S.done).filter((v) => v > 0).length;
    const box = el(`<div class="dz col">
      <div class="bk-top"><div class="bk-hello">🧱 ブロックの はこを よういしてね</div><div class="bk-count ${n ? "" : "zero"}">📒 できたよ <b>${n}</b></div></div>
      <div class="bk-cards"></div></div>`);
    MODELS.forEach((m) => {
      const made = S.done[m.id] || 0;
      const b = el(`<button class="bk-card">
        ${made ? `<span class="bk-made">✅${made > 1 ? `<small>×${made}</small>` : ""}</span>` : `<span class="bk-new">NEW</span>`}
        <span class="bk-pc">🧱 ${count(m)}こ</span>
        <span class="bk-pic">${BK.svg(allOf(m))}</span>
        <span class="bk-name">${m.name}</span>
        <span class="bk-lv">${"★".repeat(m.level)}<i>${"★".repeat(3 - m.level)}</i></span></button>`);
      b.style.setProperty("--mc", m.color);
      b.onclick = () => { EG.sfx.tap(); start(m); };
      box.querySelector(".bk-cards").appendChild(b);
    });
    fits.menu.innerHTML = "";
    fits.menu.appendChild(box);
    ja("なにを、作ろうかな？");
  }

  // ---------- くみたて ----------
  let model = null, si = 0, rot = 0, f = null;
  function start(m) {
    model = m; si = 0; rot = 0;
    show("play");
    setTitle(m.name);
    step();
  }
  /** つかう ブロック：おなじ 形・色を まとめる */
  function parts(add) {
    const map = new Map();
    for (const b of add) {
      const k = BK.partKey(b);
      if (!map.has(k)) map.set(k, { b: BK.sample(b), n: 0 });
      map.get(k).n++;
    }
    return [...map.values()];
  }
  function step() {
    stopAnim();
    const m = model, st = m.steps[si], last = si === m.steps.length - 1;
    fits.play.innerHTML = "";
    const ps = parts(st.add);
    const box = el(`<div class="dz">
      <div class="pnl bk-stage"><span class="bk-no">${si + 1}</span><svg class="bk-svg big"></svg>
        <button class="bk-rot eg-center" aria-label="まわす">🔄</button></div>
      <div class="bk-side">
        <div class="pnl bk-say"><button class="say-btn eg-center" aria-label="もういちど きく">🔊</button><div class="bk-txt"></div></div>
        <div class="pnl bk-box"><div class="bk-lb">🧰 つかう ブロック</div><div class="bk-parts">${ps.map((p) => {
          const nm = BK.partName(p.b);
          return `<div class="bk-part"><span class="bk-ppic">${BK.svg([p.b])}</span><b>×${p.n}</b><span class="bk-pn">${nm[0]}${nm[2] ? `<small>${nm[2]}</small>` : ""}</span></div>`;
        }).join("")}</div>${st.tip ? `<div class="bk-tip"><b>おうちの人へ</b> <span></span></div>` : ""}</div>
        <div class="bk-dots">${m.steps.map((_, i) => `<span class="${i < si ? "on" : i === si ? "cur" : ""}"></span>`).join("")}<span class="fin">${m.emoji}</span></div>
        <div class="bk-nav">
          <button class="eg-btn bk-prev" ${si === 0 ? "disabled" : ""}><span class="ic">◀</span>まえ</button>
          <button class="eg-btn bk-go ${last ? "done" : ""}">${last ? "できた！" : "つぎ"}<span class="ic">${last ? "🎉" : "▶"}</span></button>
        </div>
      </div></div>`);
    box.querySelector(".bk-txt").textContent = st.say;
    if (st.tip) box.querySelector(".bk-tip span").textContent = st.tip;
    box.querySelector(".say-btn").onclick = () => { EG.sfx.tap(); ja(st.ja); restartAnim(); };
    box.querySelector(".bk-rot").onclick = () => { EG.sfx.tap(); rot = (rot + 1) % 4; playAnim(); };
    box.querySelector(".bk-prev").onclick = () => { if (si > 0) { EG.sfx.tap(); si--; step(); } };
    box.querySelector(".bk-go").onclick = () => { EG.sfx.tap(); if (last) finish(); else { si++; step(); } };
    box.querySelector(".bk-stage").addEventListener("click", (e) => { if (!e.target.closest("button")) restartAnim(); });
    fits.play.appendChild(box);
    f = { svg: box.querySelector(".bk-svg.big") };
    EG.hush();
    ja(st.ja);
    playAnim();
  }

  // ---- アニメーション：まえの だんまで → 1こずつ おりてくる → しばらく ひかる、を くりかえす ----
  const T_PRE = 600, T_DROP = 750, T_HOLD = 1800, LIFT = 2.4;
  let raf = 0, t0 = 0, A = null;
  const easeOut = (x) => 1 - Math.pow(1 - x, 3);
  function playAnim() {
    stopAnim();
    const m = model;
    const prev = BK.rotate(allOf(m, si), rot), add = BK.rotate(m.steps[si].add, rot);
    // まわしても 大きさが かわらないように、作品ぜんたい（＋おちてくる ぶん）で 見える はんいを きめる
    const whole = BK.rotate(allOf(m), rot);
    const slid = whole.filter((b) => b.t === "w" || b.t === "e").map((b) => slide(b, 1.8));
    f.svg.setAttribute("viewBox", BK.view(whole.concat(slid), LIFT, 20));
    A = { prev, add, total: T_PRE + T_DROP * add.length + T_HOLD };
    t0 = performance.now();
    draw(0);
    raf = requestAnimationFrame(tick);
  }
  function draw(t) {
    const { prev, add } = A;
    const list = prev.map((b) => Object.assign({}, b));
    let ghosts = "";
    add.forEach((b, i) => {
      const s = T_PRE + T_DROP * i, x = (t - s) / T_DROP;
      if (x < 0) return; // まだ
      const k = x >= 1 ? 0 : 1 - easeOut(x);
      if (x < 1) ghosts += BK.ghost(b);
      // タイヤ・まるい パーツは よこから くっつく。ほかは 上から おりてくる
      if (b.t === "w" || b.t === "e") list.push(Object.assign({}, slide(b, k * 1.8), { hl: true }));
      else list.push(Object.assign({}, b, { dz: LIFT * k, hl: true, mv: k > 0 }));
    });
    // おく ところの わくは、うごいている ぶひんより 下に えがく
    const fixed = list.filter((b) => !b.mv), moving = list.filter((b) => b.mv);
    f.svg.innerHTML = BK.scene(fixed) + ghosts + BK.scene(moving);
  }
  /** そとがわへ d だけ ずらす（タイヤは じくの むき、まるい パーツは めんの むき） */
  function slide(b, d) {
    const c = Object.assign({}, b);
    if (b.t === "w") { const sg = b.out || 1; if ((b.ax || "y") === "x") c.x += sg * d; else c.y += sg * d; }
    else { const n = b.n || "x+", sg = n[1] === "+" ? 1 : -1; if (n[0] === "x") c.x += sg * d; else c.y += sg * d; }
    return c;
  }
  function tick(now) {
    if (!A || !f) return;
    draw((now - t0) % A.total);
    raf = requestAnimationFrame(tick);
  }
  function restartAnim() { if (A) t0 = performance.now(); }
  function stopAnim() { cancelAnimationFrame(raf); raf = 0; A = null; }

  // ---------- できた！ ----------
  async function finish() {
    const m = model;
    stopAnim();
    const S = load();
    S.done[m.id] = (S.done[m.id] || 0) + 1;
    EG.save.set(GAME_ID, S);
    EG.stars.add(GAME_ID);
    EG.sfx.cheer(); EG.confetti(90);
    fits.play.innerHTML = "";
    const box = el(`<div class="dz col bk-done"><div class="pnl bk-donebox"><div class="bk-dtitle">できた！</div><div class="bk-dpic">${BK.svg(allOf(m))}</div><div class="bk-dname">${m.name}</div></div></div>`);
    fits.play.appendChild(box);
    await ja(`${m.ja}の、できあがり！`);
    await en(`${m.en}!`);
    await EG.wait(500);
    if (screen !== "play" || model !== m) return;
    EG.showReward({ title: "じょうずに できたね！", emoji: m.emoji, onAgain: () => start(m), onMenu: showMenu, menuLabel: "ブロックの はじめ" });
  }

  showMenu();
})();
