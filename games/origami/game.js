/* おりがみ（#74）
 * さくひんを えらぶ → 1だんずつ 図と 声で おりかたを 見せる → できた！
 * 図は fold.js が かみの かさなりを 計算して えがく。おる ところは くりかえし アニメーションで 見せる
 *（おる 線を 出す → パタンと おれる → おれた かたち）。
 * 字が よめなくても すすめるように、ボタンは 大きな ◀ ▶ と 🔊。
 */
(function () {
  "use strict";
  const GAME_ID = "origami";
  const O = window.Origami, MODELS = window.ORIGAMI_MODELS;
  const $ = (id) => document.getElementById(id);
  const secs = { menu: $("menu"), play: $("play") };
  const fits = { menu: EG.fit($("menuFit"), { max: 3 }), play: EG.fit($("playFit"), { max: 3 }) };
  const ja = (t) => EG.say(t, "ja");
  const en = (t) => EG.say(t, "en");
  const el = (html) => { const t = document.createElement("template"); t.innerHTML = html.trim(); return t.content.firstChild; };
  const BUILT = {};
  const built = (m) => BUILT[m.id] || (BUILT[m.id] = O.build(m));
  const cxOf = (st) => O.bbox([st]).cx;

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
    title: "おりがみ",
    onBack: () => { if (screen === "play") { showMenu(); return false; } },
  });
  const setTitle = (t) => { if (header) header.querySelector("h1").textContent = t; };
  function show(name) {
    EG.hush();
    stopAnim();
    screen = name;
    for (const [k, s] of Object.entries(secs)) s.classList.toggle("eg-hidden", k !== name);
  }

  /** できあがりの 図（カードや 「こうなるよ」用） */
  function finalSVG(m, st) {
    st = st || built(m).final;
    const bb = O.bbox([st]), pad = 10;
    return `<svg class="og-svg" viewBox="${bb.x0 - pad} ${bb.y0 - pad} ${bb.x1 - bb.x0 + pad * 2} ${bb.y1 - bb.y0 + pad * 2}">${O.drawState(st, m.color, { cx: cxOf(st) })}</svg>`;
  }

  // ---------- さくひんを えらぶ ----------
  function showMenu() {
    show("menu");
    setTitle("おりがみ");
    const S = load();
    const n = Object.values(S.done).filter((v) => v > 0).length;
    const box = el(`<div class="dz col">
      <div class="og-top"><div class="og-hello">🧻 おりがみを 1まい よういしてね</div><div class="og-count ${n ? "" : "zero"}">📒 できたよ <b>${n}</b></div></div>
      <div class="og-cards"></div></div>`);
    MODELS.forEach((m) => {
      const made = S.done[m.id] || 0;
      const b = el(`<button class="og-card">
        ${made ? `<span class="og-made">✅${made > 1 ? `<small>×${made}</small>` : ""}</span>` : `<span class="og-new">NEW</span>`}
        <span class="og-pic">${finalSVG(m)}</span>
        <span class="og-name">${m.name}</span>
        <span class="og-lv">${"★".repeat(m.level)}<i>${"★".repeat(3 - m.level)}</i></span></button>`);
      b.style.setProperty("--mc", m.color);
      b.onclick = () => { EG.sfx.tap(); start(m); };
      box.querySelector(".og-cards").appendChild(b);
    });
    fits.menu.innerHTML = "";
    fits.menu.appendChild(box);
    ja("なにを、折ろうかな？");
  }

  // ---------- おりかた ----------
  let model = null, si = 0, f = null;
  function start(m) {
    model = m; si = 0;
    show("play");
    setTitle(m.name);
    step();
  }
  function step() {
    stopAnim();
    const m = model, B = built(m), S = B.steps[si], last = si === B.steps.length - 1;
    const st = m.steps[si];
    fits.play.innerHTML = "";
    const box = el(`<div class="dz">
      <div class="pnl og-stage"><span class="og-no">${si + 1}</span><svg class="og-svg big" viewBox="${B.view.join(" ")}">${O.DEFS}<g class="og-g"></g></svg></div>
      <div class="og-side">
        <div class="pnl og-say"><button class="say-btn eg-center" aria-label="もういちど きく">🔊</button><div class="og-txt"></div></div>
        <div class="og-mid">
          <div class="pnl og-next"><div class="og-lb">こうなるよ</div>${finalSVG(m, S.after)}</div>
          ${st.tip ? `<div class="og-tip"><b>おうちの人へ</b><span></span></div>` : ""}
        </div>
        <div class="og-dots">${B.steps.map((_, i) => `<span class="${i < si ? "on" : i === si ? "cur" : ""}"></span>`).join("")}<span class="fin">${m.emoji}</span></div>
        <div class="og-nav">
          <button class="eg-btn og-prev" ${si === 0 ? "disabled" : ""}><span class="ic">◀</span>まえ</button>
          <button class="eg-btn og-go ${last ? "done" : ""}">${last ? "できた！" : "つぎ"}<span class="ic">${last ? "🎉" : "▶"}</span></button>
        </div>
      </div></div>`);
    box.querySelector(".og-txt").textContent = st.say;
    if (st.tip) box.querySelector(".og-tip span").textContent = st.tip;
    box.querySelector(".say-btn").onclick = () => { EG.sfx.tap(); ja(st.ja); restartAnim(); };
    box.querySelector(".og-prev").onclick = () => { if (si > 0) { EG.sfx.tap(); si--; step(); } };
    box.querySelector(".og-go").onclick = () => {
      EG.sfx.tap();
      if (last) finish(); else { si++; step(); }
    };
    // 図を さわっても もういちど うごく
    box.querySelector(".og-stage").onclick = () => restartAnim();
    fits.play.appendChild(box);
    f = { g: box.querySelector(".og-g") };
    EG.hush();
    ja(st.ja);
    playAnim(S);
  }

  // ---- アニメーション：おる 線 → おれる → おれた かたち を くりかえす ----
  const T_GUIDE = 1100, T_FOLD = 1000, T_AFTER = 500, T_TURN = 900, T_SHOW = 700, T_HOLD = 1800;
  let raf = 0, t0 = 0, plan = null;
  const ease = (x) => x < 0.5 ? 2 * x * x : 1 - Math.pow(-2 * x + 2, 2) / 2;
  function makePlan(S) {
    const segs = [];
    for (const r of S.ops) {
      if (r.op.fold) { segs.push({ k: "guide", r, d: T_GUIDE }, { k: "fold", r, d: T_FOLD }, { k: "after", r, d: T_AFTER }); }
      else if (r.op.turn) { segs.push({ k: "turn", r, d: T_TURN }, { k: "after", r, d: T_AFTER }); }
      else segs.push({ k: "show", r, d: T_SHOW });
    }
    for (const s of segs) s.anim = s.d;
    segs[segs.length - 1].d += T_HOLD;
    let at = 0; for (const s of segs) { s.at = at; at += s.d; }
    return { segs, total: at };
  }
  function draw(seg, x) {
    const c = model.color, r = seg.r;
    if (seg.k === "guide") return O.drawState(r.before, c, { cx: cxOf(r.before) }) + O.drawGuide(r, built(model).view);
    if (seg.k === "fold") return O.drawFolding(r, c, Math.PI * ease(Math.min(1, x)));
    if (seg.k === "after") return O.drawState(r.after, c, { cx: cxOf(r.after) });
    if (seg.k === "turn") {
      // うらがえす：よこに ちぢめて、うらの かたちで ひろげる
      const cx = cxOf(r.before), s = Math.cos(Math.PI * ease(Math.min(1, x)));
      const st = s >= 0 ? r.before : r.after;
      return `<g transform="translate(${cx} 0) scale(${Math.max(0.02, Math.abs(s))} 1) translate(${-cx} 0)">${O.drawState(st, c, { cx: cxOf(st) })}</g>`
        + `<text x="${cx}" y="${O.bbox([r.before]).y0 - 2}" font-size="30" text-anchor="middle">🔄</text>`;
    }
    // ペンで かく・ぬる：ふわっと あらわれる
    return O.drawState(r.before, c, { cx: cxOf(r.before) }) + `<g opacity="${Math.min(1, x * 1.6).toFixed(2)}">${O.drawState(r.after, c, { cx: cxOf(r.after) })}</g>`;
  }
  function frame(now) {
    if (!f || !plan) return;
    let t = (now - t0) % plan.total;
    const seg = plan.segs.find((s) => t < s.at + s.d) || plan.segs[plan.segs.length - 1];
    const x = (t - seg.at) / seg.anim;
    f.g.innerHTML = draw(seg, x);
    raf = requestAnimationFrame(frame);
  }
  function playAnim(S) {
    plan = makePlan(S);
    t0 = performance.now();
    // ページが 見えていないと rAF が うごかないので、さいしょの 1まいは すぐ えがく
    f.g.innerHTML = draw(plan.segs[0], 0);
    raf = requestAnimationFrame(frame);
  }
  function restartAnim() { if (plan) t0 = performance.now(); }
  function stopAnim() { cancelAnimationFrame(raf); raf = 0; plan = null; }

  // ---------- できた！ ----------
  async function finish() {
    const m = model;
    stopAnim();
    const S = load();
    S.done[m.id] = (S.done[m.id] || 0) + 1;
    EG.save.set(GAME_ID, S);
    EG.stars.add(GAME_ID);
    EG.sfx.cheer(); EG.confetti(90);
    // できあがりを 大きく 見せてから ごほうび
    fits.play.innerHTML = "";
    const box = el(`<div class="dz col og-done"><div class="pnl og-donebox"><div class="og-dtitle">できた！</div><div class="og-dpic">${finalSVG(m)}</div><div class="og-dname">${m.name}</div></div></div>`);
    fits.play.appendChild(box);
    const my = m;
    await ja(`${m.ja}の、できあがり！`);
    await en(`${m.en}!`);
    await EG.wait(500);
    if (screen !== "play" || model !== my) return;
    EG.showReward({ title: "じょうずに おれたね！", emoji: m.emoji, onAgain: () => start(m), onMenu: showMenu, menuLabel: "おりがみの はじめ" });
  }

  showMenu();
})();
