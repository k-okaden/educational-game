/*
 * ごはん モンスター（#42 #44）※作りかけ：dev モードの端末だけ
 *
 * ごはんを上手に食べると、こどもの モンスターが育つ。野菜も食べたら コイン1まい。
 * 採点は大人（大人用の端末、または この画面の ⚙️ 3秒長押し）。こどもの端末は モンスターを見る・おやつ・きせかえ。
 *
 * データ：EG.save("gohan-monster", { v:1, ev:{ id: できごと } }, こども)
 *   できごとを1件ずつ足していく形にして、同期では「全部の端末の できごとを 合わせる」だけにする
 *   （大人の端末と こどもの端末で 同時に書いても 消えない）。消すときは { k:"del", ref } を足す。
 *   start   { t, sid, min }                         いただきます（sid：いっしょに食べた2人で同じ）
 *   meal    { t, start, sid, timeOk, amountOk, veg, pts, coins, min }  ごちそうさま（採点）
 *   cancel  { t, start }                            いただきます の取り消し
 *   bonus   { t, sid, coins }                       なかよしボーナス（id は "b-"+sid で1回だけ）
 *   buy     { t, item, cost }                       おやつ・きせかえを買った
 *   wear    { t, slot, item }                       きせかえ（item:null ではずす）
 *   adj     { t, coins }                            大人によるコインの修正
 *   newegg  { t, species, color, leaf }             おとなになった モンスターを見送って あたらしい たまご
 *   goal    { t, useTime, min, useAmount, amount }  目標（こどもごと）
 *   link    { t, with }                             双子リンク（いっしょに食べる相手）
 */
(function () {
  "use strict";
  const GID = "gohan-monster";
  const HOME = "../../index.html";
  const ADULT_KEY = "eg.gohan.adultDevice"; // この端末は大人用（開くと すぐ大人の画面）
  const SEEN_KEY = "eg.gohan.seen"; // この端末で もう ごほうびを見せた 記録 { pid: { meals: [id...] } }
  const STAGES = [ // 育つ ポイント（この たまごを育てはじめてからの合計）
    { at: 0, name: "たまご" }, { at: 2, name: "あかちゃん" }, { at: 10, name: "こども" }, { at: 25, name: "おとな" },
  ];
  const DEFAULT_GOAL = { useTime: true, min: 60, useAmount: true, amount: "ひとくちずつ ぜんぶの おさら" };
  const STALE = 4 * 3600 * 1000; // 4時間たった いただきます は 終わったことにする
  const $ = (id) => document.getElementById(id);
  const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));

  // 作りかけ：dev モードでない端末では開かない
  if (!EG.settings.dev || !EG.mode.get()) { location.replace(HOME); return; }
  const adultDevice = () => { try { return localStorage.getItem(ADULT_KEY) === "1"; } catch { return false; } };
  // ?meal=1：ごはんの画面（#45）。「だれが あそぶ？」から こどもを選ばずに開く。食卓に置いておく画面で、大人が別の端末で いただきます するまで 何も始まらない
  const mealEntry = new URLSearchParams(location.search).get("meal") === "1";
  const kid = mealEntry ? null : EG.profiles.current();
  if (!kid && !adultDevice() && !mealEntry) { location.replace(HOME); return; }

  // ---------- データ ----------
  function localEv(pid) {
    const L = EG.storage.getJ(EG.KEYS.local);
    const g = L.profiles && L.profiles[pid] && L.profiles[pid].games && L.profiles[pid].games[GID];
    return (g && g.d && g.d.ev) || {};
  }
  /** この端末と ほかの端末の できごとを 合わせる。この端末に足りないものがあれば 保存しなおす（ほかの端末にも伝わる） */
  function events(pid) {
    const ev = {};
    for (const s of EG.save.all(GID, pid)) Object.assign(ev, (s.d && s.d.ev) || {});
    const mine = localEv(pid);
    if (Object.keys(ev).some((k) => !mine[k])) EG.save.set(GID, { v: 1, ev }, pid);
    return ev;
  }
  function add(pid, e, id = "e" + EG.randomId(10)) {
    const ev = events(pid);
    ev[id] = Object.assign({ t: Date.now() }, e);
    EG.save.set(GID, { v: 1, ev }, pid);
    return id;
  }
  const hash = (s) => { let h = 7; for (const c of String(s)) h = (h * 31 + c.charCodeAt(0)) >>> 0; return h; };

  /** できごとから いまの状態を計算する */
  function derive(pid) {
    const ev = events(pid);
    const all = Object.entries(ev).map(([id, e]) => Object.assign({ id }, e)).sort((a, b) => a.t - b.t);
    const del = new Set(all.filter((e) => e.k === "del").map((e) => e.ref));
    const live = all.filter((e) => e.k !== "del" && !del.has(e.id));
    const S = { pid, coins: 0, pts: 0, gen: 0, meals: [], genMeals: [], owned: new Set(), wear: {}, goal: Object.assign({}, DEFAULT_GOAL), link: null, active: null, grown: [] };
    const ended = new Set(live.filter((e) => e.k === "meal" || e.k === "cancel").map((e) => e.start));
    for (const e of live) {
      if (e.k === "meal") { S.coins += e.coins || 0; S.pts += e.pts || 0; S.meals.push(e); S.genMeals.push(e); }
      else if (e.k === "bonus" || e.k === "adj") S.coins += e.coins || 0;
      else if (e.k === "buy") { S.coins -= e.cost || 0; const it = GM.ITEM[e.item]; if (it && it.kind !== "snack") S.owned.add(e.item); }
      else if (e.k === "wear") S.wear[e.slot] = e.item || null;
      else if (e.k === "newegg") { S.gen++; S.pts = 0; S.genMeals = []; S.grown.push(e); }
      else if (e.k === "goal") S.goal = { useTime: !!e.useTime, min: e.min || 60, useAmount: !!e.useAmount, amount: e.amount || "" };
      else if (e.k === "link") S.link = e.with || null;
      else if (e.k === "start" && !ended.has(e.id) && Date.now() - e.t < STALE) S.active = e;
    }
    S.stage = STAGES.reduce((st, s, i) => (S.pts >= s.at ? i : st), 0);
    S.next = STAGES[S.stage + 1] ? STAGES[S.stage + 1].at - S.pts : 0;
    S.species = hash(pid + ":" + S.gen) % 3;
    const veg = S.genMeals.filter((m) => m.veg).length;
    S.leaf = S.stage === 3 && veg >= S.genMeals.length / 2;
    S.vegCount = veg;
    return S;
  }
  const kids = () => EG.profiles.list();
  const colorOf = (pid) => (EG.profiles.get(pid) || {}).color || "#f0a030";
  const monsterSvg = (S, mood) => GM.draw({ stage: S.stage, species: S.species, color: colorOf(S.pid), wear: S.stage ? S.wear : {}, mood, leaf: S.leaf, crack: S.stage ? 0 : Math.min(2, S.pts) });
  const say = (t) => EG.say(t, "ja", { speed: 0.95 / EG.settings.rate });
  const mmss = (ms) => { const s = Math.max(0, Math.floor(ms / 1000)); return Math.floor(s / 60) + ":" + String(s % 60).padStart(2, "0"); };

  // ---------- 画面の切りかえ ----------
  const back = mealEntry ? "meal" : "kid"; // 大人の画面から もどる先
  let mode = mealEntry ? "meal" : adultDevice() || !kid ? "adult" : "kid";
  let header = null;
  function setMode(m) {
    mode = m;
    $("kidView").hidden = m !== "kid";
    $("mealView").hidden = m !== "meal";
    $("adultView").hidden = m !== "adult";
    $("gear").hidden = m === "adult";
    if (header) header.hidden = m !== "kid";
    if (m === "kid") renderKid(); else if (m === "meal") { mealSig = ""; renderMeal(); } else renderAdult();
  }
  if (kid) header = EG.mountHeader({ title: "ごはん モンスター" });
  EG.adultLock($("gear"), () => setMode("adult"));
  $("aToKid").hidden = back === "kid" && !kid;
  $("aToKid").textContent = back === "meal" ? "ごはんの画面へ" : "子どもの画面へ";
  $("aToKid").onclick = () => { EG.sfx.tap(); setMode(back); };
  $("mHome").onclick = () => { EG.sfx.tap(); location.href = HOME; };
  $("aHome").onclick = () => { EG.sfx.tap(); location.href = HOME; };

  // ================= こどもの画面 =================
  const stageBox = EG.fit($("stageBox"), { max: 3 });
  let mood = "normal", moodTimer = 0, K = null;
  function setMood(m, ms = 1600) {
    mood = m; clearTimeout(moodTimer);
    if (m !== "normal") moodTimer = setTimeout(() => { mood = "normal"; drawMon(); }, ms);
    drawMon();
  }
  function drawMon() {
    if (!K) return;
    $("mon").innerHTML = monsterSvg(K, mood);
  }
  function renderKid() {
    if (!kid) return;
    K = derive(kid.id);
    $("coins").querySelector("b").textContent = K.coins;
    $("stageName").textContent = STAGES[K.stage].name;
    const total = K.stage < 3 ? STAGES[K.stage + 1].at - STAGES[K.stage].at : 0;
    const got = K.stage < 3 ? K.pts - STAGES[K.stage].at : 0;
    $("hearts").innerHTML = K.stage < 3
      ? `つぎまで ${Array.from({ length: Math.min(total, 15) }, (_, i) => `<span class="${i < Math.round(got / total * Math.min(total, 15)) ? "on" : ""}">♥</span>`).join("")}`
      : "おとなに なったよ！";
    $("btnSnack").disabled = $("btnWear").disabled = K.stage === 0;
    $("btnEgg").hidden = K.stage < 3;
    drawMon();
    checkParty([kid.id]);
  }
  const TAP_LINES = [["くすぐったいよ！", "くすぐったいよ"], ["えへへ。", "えへへ"], ["ごはん、おいしかった？", "ごはん おいしかった？"], ["遊ぼう！", "あそぼう！"]];
  $("mon").addEventListener("click", () => {
    if (!K) return;
    EG.sfx.tap();
    const m = $("mon"); m.classList.remove("bounce"); void m.offsetWidth; m.classList.add("bounce");
    if (K.stage === 0) return bubble("なかで うごいてる！", "中で動いてる！");
    const l = TAP_LINES[Math.floor(Math.random() * TAP_LINES.length)];
    setMood("happy"); bubble(l[1], l[0]);
  });
  const bubbleTimers = new WeakMap();
  function bubble(text, speak, b = $("bubble")) {
    b.textContent = text; b.hidden = false;
    clearTimeout(bubbleTimers.get(b)); bubbleTimers.set(b, setTimeout(() => { b.hidden = true; }, 2600));
    if (speak) say(speak);
  }

  // ================= ごはんの画面（#45） =================
  // 並べるのは 双子リンクしている2人（リンクがなければ 家の子ども全員）。大人が いただきます した子だけ 起きて お皿とタイマー
  const mealBox = EG.fit($("mealRow"), { max: 3 });
  let MS = [], mealSig = "", spoke = {};
  function mealSet() {
    const list = kids(), order = list.map((p) => p.id);
    const L = list.map((p) => derive(p.id)).find((S) => S.link && order.includes(S.link));
    return L ? [L.pid, L.link].sort((a, b) => order.indexOf(a) - order.indexOf(b)) : order;
  }
  function plateD(left) {
    const ang = left * Math.PI * 2;
    return left >= 0.999 ? "M60 18 A42 42 0 1 1 59.99 18 Z" : left <= 0 ? "" : `M60 60 L60 18 A42 42 0 ${ang > Math.PI ? 1 : 0} 1 ${60 + 42 * Math.sin(ang)} ${60 - 42 * Math.cos(ang)} Z`;
  }
  function renderMeal() {
    if (mode !== "meal") return;
    MS = mealSet().map(derive);
    const sig = JSON.stringify(MS.map((S) => [S.pid, S.active && S.active.id, S.meals.length, S.stage, S.wear, S.gen]));
    if (sig !== mealSig) {
      mealSig = sig;
      const any = MS.some((S) => S.active);
      $("mealTitle").textContent = any ? "いただきます！" : "ごはん まってるよ";
      mealBox.innerHTML = MS.length ? MS.map((S) => {
        const p = EG.profiles.get(S.pid);
        return `<div class="gm-slot${S.active ? " eating" : ""}" data-pid="${S.pid}" style="--kc:${p.color}">
          <div class="gm-slot-name"><span class="eg-center gm-kic">${p.icon}</span>${esc(p.name)}</div>
          <div class="gm-slot-scene">
            <div class="gm-bubble" hidden></div>
            ${S.active ? `<div class="gm-meal"><svg viewBox="0 0 120 120" class="gm-plate"><circle cx="60" cy="60" r="56" fill="#fff" stroke="#e6d6c3" stroke-width="4"/><path class="pl" fill="#ffb347"/><circle cx="60" cy="60" r="30" fill="none" stroke="#f1e6d8" stroke-width="3"/></svg><div class="gm-left"></div></div>` : `<div class="gm-zzz">z<span>z</span><span>z</span></div>`}
            <button class="gm-mon" data-pid="${S.pid}" aria-label="モンスター">${monsterSvg(S, S.active ? "eat" : "sleep")}</button>
          </div></div>`;
      }).join("") : `<p class="gm-anote">子どもが登録されていません</p>`;
    }
    tickMeal();
    checkParty(MS.map((S) => S.pid));
  }
  // 食べている間：お皿が少しずつ空になる・声かけ
  function tickMeal() {
    for (const S of MS) {
      if (!S.active) continue;
      const slot = mealBox.querySelector(`.gm-slot[data-pid="${S.pid}"]`); if (!slot) continue;
      const a = S.active, goal = (a.min || S.goal.min) * 60000, el = Date.now() - a.t;
      slot.querySelector(".pl").setAttribute("d", plateD(Math.max(0, 1 - el / goal)));
      const rest = Math.ceil((goal - el) / 60000);
      slot.querySelector(".gm-left").textContent = !S.goal.useTime ? "もぐもぐ" : rest > 0 ? `あと ${rest}ふん` : "じかんだよ！";
      const nm = EG.callName(EG.profiles.get(S.pid)), sp = (spoke[a.id] = spoke[a.id] || {});
      if (!sp.start) { sp.start = 1; say(`${nm}、いただきます！ 一緒に食べようね。`); }
      if (!S.goal.useTime) continue;
      if (rest <= 5 && rest > 0 && !sp.five && goal > 6 * 60000) { sp.five = 1; say(`${nm}、あと5分だよ。がんばれー！`); }
      if (rest <= 0 && !sp.end) { sp.end = 1; say(`${nm}、時間だよ。ごちそうさまできるかな？`); }
    }
  }
  mealBox.addEventListener("click", (e) => {
    const m = e.target.closest(".gm-mon"); if (!m) return;
    const S = MS.find((x) => x.pid === m.dataset.pid); if (!S) return;
    EG.sfx.tap();
    m.classList.remove("bounce"); void m.offsetWidth; m.classList.add("bounce");
    const b = m.parentElement.querySelector(".gm-bubble");
    if (S.active) bubble("もぐもぐ。おいしいね", "もぐもぐ。おいしいね。", b);
    else if (S.stage === 0) bubble("すやすや… ごはん まだかな", "すやすや。ごはん、まだかな。", b);
    else bubble("むにゃむにゃ… ごはん まだかな", "むにゃむにゃ。ごはん、まだかな。", b);
  });

  // おやつ・きせかえ
  let sheetKind = "";
  function openSheet(kind) {
    sheetKind = kind;
    $("sheetTitle").textContent = kind === "snack" ? "おやつ" : "きせかえ";
    renderSheet();
    $("sheet").hidden = false;
  }
  function renderSheet() {
    K = derive(kid.id);
    $("sheetCoins").innerHTML = `🪙 <b>${K.coins}</b>`;
    const items = GM.ITEMS.filter((x) => (sheetKind === "snack" ? x.kind === "snack" : x.kind !== "snack"));
    $("sheetItems").innerHTML = items.map((x) => {
      const own = K.owned.has(x.id), worn = K.wear[x.kind] === x.id;
      const label = sheetKind === "snack" ? `🪙${x.cost}` : worn ? "つけてる" : own ? "つける" : `🪙${x.cost}`;
      const cant = !own && x.cost > K.coins;
      return `<button class="gm-item${worn ? " worn" : ""}${cant ? " cant" : ""}" data-id="${x.id}"><span class="em eg-center">${x.em}</span><span class="nm">${x.name}</span><span class="pr">${label}</span></button>`;
    }).join("");
    $("sheetNote").textContent = K.coins ? "" : "コインは やさいを たべると もらえるよ";
  }
  $("sheetItems").addEventListener("click", (e) => {
    const b = e.target.closest(".gm-item"); if (!b) return;
    const x = GM.ITEM[b.dataset.id];
    K = derive(kid.id);
    if (x.kind !== "snack" && K.owned.has(x.id)) { // もっている：つける・はずす
      EG.sfx.tap();
      const on = K.wear[x.kind] === x.id;
      add(kid.id, { k: "wear", slot: x.kind, item: on ? null : x.id });
      renderSheet(); renderKid(); if (!on) setMood("happy");
      return;
    }
    if (x.cost > K.coins) { EG.sfx.wrong ? EG.sfx.wrong() : EG.sfx.tap(); bubble("コインが たりないよ", "コインが足りないよ。野菜を食べると、もらえるよ。"); return; }
    add(kid.id, { k: "buy", item: x.id, cost: x.cost });
    if (x.kind === "snack") {
      $("sheet").hidden = true;
      feed(x);
    } else {
      add(kid.id, { k: "wear", slot: x.kind, item: x.id });
      EG.sfx.cheer();
      renderSheet(); renderKid(); setMood("happy", 2200);
      say(`${x.name}、似合うね！`);
    }
  });
  async function feed(x) {
    renderKid();
    const f = $("fly"); f.textContent = x.em; f.hidden = false;
    f.classList.remove("go"); void f.offsetWidth; f.classList.add("go");
    await EG.wait(700);
    f.hidden = true;
    setMood("eat", 1500); EG.sfx.correct();
    await EG.wait(1500);
    setMood("happy", 2000);
    bubble("おいしい！ ありがとう！", "おいしい！ ありがとう！");
  }
  $("btnSnack").onclick = () => { EG.sfx.tap(); openSheet("snack"); };
  $("btnWear").onclick = () => { EG.sfx.tap(); openSheet("wear"); };
  $("sheetClose").onclick = () => { EG.sfx.tap(); $("sheet").hidden = true; };
  $("btnEgg").onclick = () => {
    EG.sfx.tap();
    if (!confirm("おとなになった モンスターは「そだてた モンスター」に のこるよ。あたらしい たまごを そだてる？")) return;
    add(kid.id, { k: "newegg", species: K.species, color: colorOf(kid.id), leaf: K.leaf });
    renderKid();
    say("新しい卵が来たよ！ ごはんを食べて、育ててね。");
  };

  // ごちそうさまの あとの ごほうび（この端末で まだ見せていない 新しい採点があれば）
  function seen() { return EG.storage.getJ(SEEN_KEY); }
  function checkParty(pids) {
    if (!$("party").hidden) return;
    const all = seen(), got = [];
    for (const pid of pids) {
      const S = derive(pid), mine = all[pid] || { meals: [] };
      const fresh = S.meals.filter((m) => !mine.meals.includes(m.id));
      if (!fresh.length) continue;
      all[pid] = { meals: S.meals.slice(-50).map((m) => m.id) };
      const m = fresh[fresh.length - 1];
      if (Date.now() - m.t > 6 * 3600 * 1000) continue; // 古い記録は お祝いしない
      const prevPts = S.pts - (m.pts || 0);
      const prevStage = STAGES.reduce((st, x, i) => (prevPts >= x.at ? i : st), 0);
      got.push({ S, m, up: S.stage > prevStage, bonus: events(pid)["b-" + m.sid] });
    }
    EG.storage.putJ(SEEN_KEY, all);
    if (!got.length) return;
    const rowsOf = ({ m, bonus }) => {
      const r = [];
      if (m.timeOk) r.push("⏰ じかんないに たべた");
      if (m.amountOk) r.push("🍽️ もくひょう できた");
      if (m.veg) r.push("🥦 やさいも たべた → 🪙1");
      if (bonus) r.push("🤝 なかよし ボーナス → 🪙" + (bonus.coins || 1));
      if (!r.length) r.push("🍚 ごちそうさま できた");
      return r;
    };
    const one = got.length === 1, up = got.find((g) => g.up);
    $("partyTitle").textContent = up ? (up.S.stage === 1 ? "うまれたよ！" : "おおきく なったよ！") : "ごちそうさま！";
    $("party").classList.toggle("two", !one);
    $("partyMon").innerHTML = got.map((g) => `<div class="gm-pm">${one ? "" : `<b>${esc(EG.profiles.get(g.S.pid).name)}</b>`}${monsterSvg(g.S, "happy")}<ul class="gm-party-list">${rowsOf(g).map((r) => `<li>${r}</li>`).join("")}</ul></div>`).join("");
    $("party").hidden = false;
    EG.sfx.cheer(true);
    say(got.map((g) => {
      const nm = EG.callName(EG.profiles.get(g.S.pid));
      return `${nm}、ごはん頑張ったね！${g.m.veg ? "野菜も食べたから、コインを1枚もらったよ。" : ""}${g.up ? (g.S.stage === 1 ? "モンスターが生まれたよ！" : "モンスターが大きくなったよ！") : ""}`;
    }).join("") + (got.some((g) => g.bonus) ? "二人とも頑張ったね。仲良しボーナス！" : ""));
  }
  $("partyOk").onclick = () => { EG.sfx.tap(); $("party").hidden = true; if (mode === "kid") { renderKid(); setMood("happy", 2500); } else if (mode === "meal") { mealSig = ""; renderMeal(); } };

  // ================= おとなの画面 =================
  let tab = "meal", scoring = null, logPid = null;
  $("aTabs").addEventListener("click", (e) => {
    const b = e.target.closest("button[data-tab]"); if (!b) return;
    EG.sfx.tap(); tab = b.dataset.tab; scoring = null;
    $("aTabs").querySelectorAll("button").forEach((x) => x.classList.toggle("on", x === b));
    renderAdult();
  });
  const pane = EG.fit($("aPane"), { fill: true });
  function renderAdult() {
    if (mode !== "adult") return;
    const list = kids();
    if (!list.length) { pane.innerHTML = `<p class="gm-anote">子どもが登録されていません。トップ画面で子どもを追加してください。</p>`; return; }
    if (tab === "meal") pane.innerHTML = mealPane(list);
    else if (tab === "log") pane.innerHTML = logPane(list);
    else pane.innerHTML = setPane(list);
  }
  function mealPane(list) {
    return `<div class="gm-kids">${list.map((p) => {
      const S = derive(p.id);
      const partner = S.link && EG.profiles.get(S.link) ? EG.profiles.get(S.link) : null;
      let body;
      if (scoring && scoring.pid === p.id && S.active) {
        const el = Date.now() - S.active.t, goalMin = S.active.min || S.goal.min;
        const timeOk = scoring.timeOk !== undefined ? scoring.timeOk : el <= goalMin * 60000;
        body = `<div class="gm-score">
          <p class="gm-anote">食べた時間 ${mmss(el)}（目標 ${goalMin}分）</p>
          ${S.goal.useTime ? `<label class="gm-check"><input type="checkbox" data-sc="timeOk" ${timeOk ? "checked" : ""}/> 時間内に食べ終わった</label>` : ""}
          ${S.goal.useAmount ? `<label class="gm-check"><input type="checkbox" data-sc="amountOk" ${scoring.amountOk ? "checked" : ""}/> 量の目標：${esc(S.goal.amount || "—")}</label>` : ""}
          <label class="gm-check"><input type="checkbox" data-sc="veg" ${scoring.veg ? "checked" : ""}/> 野菜も食べた（コイン1枚）</label>
          <div class="gm-row"><button class="gm-abtn" data-act="record" data-pid="${p.id}">記録する</button><button class="gm-abtn sub" data-act="unscore">戻る</button></div></div>`;
      } else if (S.active) {
        const goalMin = S.active.min || S.goal.min;
        body = `<p class="gm-timer" data-since="${S.active.t}" data-goal="${goalMin}">${mmss(Date.now() - S.active.t)}</p>
          <p class="gm-anote">目標 ${S.goal.useTime ? goalMin + "分" : "なし"}${partner ? ` ・ ${esc(partner.name)}と一緒` : ""}</p>
          <div class="gm-row"><button class="gm-abtn" data-act="score" data-pid="${p.id}">ごちそうさま</button><button class="gm-abtn sub" data-act="cancel" data-pid="${p.id}">取り消し</button></div>`;
      } else {
        body = `<p class="gm-anote">${STAGES[S.stage].name} ・ コイン ${S.coins}${partner ? ` ・ 双子リンク：${esc(partner.name)}` : ""}</p>
          <div class="gm-row"><button class="gm-abtn" data-act="start" data-pid="${p.id}">いただきます${partner && !derive(partner.id).active ? `<small>（${esc(partner.name)}も一緒に）</small>` : ""}</button></div>`;
      }
      return `<div class="gm-kcard" style="--kc:${p.color}"><div class="gm-kname"><span class="eg-center gm-kic">${p.icon}</span>${esc(p.name)}<span class="gm-mini">${monsterSvg(S, "normal")}</span></div>${body}</div>`;
    }).join("")}</div>`;
  }
  function logPane(list) {
    if (!logPid || !EG.profiles.get(logPid)) logPid = (kid && kid.id) || list[0].id;
    const S = derive(logPid);
    const rows = S.meals.slice(-6).reverse().map((m) => {
      const d = new Date(m.t);
      const marks = [m.timeOk ? "⏰" : "", m.amountOk ? "🍽️" : "", m.veg ? "🥦" : ""].join("") || "—";
      return `<tr><td>${d.getMonth() + 1}/${d.getDate()} ${d.getHours()}:${String(d.getMinutes()).padStart(2, "0")}</td><td>${m.min != null ? m.min + "分" : ""}</td><td>${marks}</td><td>${m.coins ? "🪙" + m.coins : ""}</td><td><button class="gm-abtn sub tiny" data-act="del" data-id="${m.id}">削除</button></td></tr>`;
    }).join("");
    return `<div class="gm-row gm-pick">${list.map((p) => `<button class="gm-abtn ${p.id === logPid ? "" : "sub"}" data-act="logpid" data-pid="${p.id}">${p.icon} ${esc(p.name)}</button>`).join("")}</div>
      <p class="gm-anote">${STAGES[S.stage].name}（育つポイント ${S.pts}${S.next ? `・次まで ${S.next}` : ""}）・ ごはん ${S.meals.length}回（野菜 ${S.meals.filter((m) => m.veg).length}回）・ 育てたモンスター ${S.gen}匹</p>
      <table class="gm-log"><thead><tr><th>日時</th><th>時間</th><th>できた</th><th>コイン</th><th></th></tr></thead><tbody>${rows || `<tr><td colspan="5">まだ記録がありません</td></tr>`}</tbody></table>
      <div class="gm-row"><span class="gm-anote">コイン ${S.coins}枚</span><button class="gm-abtn sub" data-act="adj" data-n="-1">−1</button><button class="gm-abtn sub" data-act="adj" data-n="1">＋1</button></div>`;
  }
  function setPane(list) {
    return `<div class="gm-sets">${list.map((p) => {
      const S = derive(p.id), g = S.goal;
      const mins = [15, 20, 30, 40, 45, 50, 60, 75, 90, 120];
      return `<div class="gm-kcard" style="--kc:${p.color}" data-pid="${p.id}"><div class="gm-kname"><span class="eg-center gm-kic">${p.icon}</span>${esc(p.name)}</div>
        <label class="gm-check"><input type="checkbox" data-g="useTime" ${g.useTime ? "checked" : ""}/> 時間の目標
          <select data-g="min">${mins.map((m) => `<option value="${m}" ${m === g.min ? "selected" : ""}>${m}分</option>`).join("")}</select></label>
        <label class="gm-check"><input type="checkbox" data-g="useAmount" ${g.useAmount ? "checked" : ""}/> 量の目標</label>
        <input class="gm-text" data-g="amount" maxlength="30" value="${esc(g.amount)}" placeholder="例：ひとくちずつ ぜんぶの おさら" />
        <label class="gm-check">一緒に食べる相手（双子リンク）
          <select data-g="link"><option value="">なし</option>${list.filter((q) => q.id !== p.id).map((q) => `<option value="${q.id}" ${S.link === q.id ? "selected" : ""}>${esc(q.name)}</option>`).join("")}</select></label>
      </div>`;
    }).join("")}</div>
    <label class="gm-check gm-dev"><input type="checkbox" id="aDevice" ${adultDevice() ? "checked" : ""}/> この端末を大人用にする（開くと、すぐこの画面になります。子どもを選ばなくても開けます）</label>
    <p class="gm-anote">育つポイント：時間内 +1、量の目標 +1、野菜 +1（野菜はコイン1枚）。2人とも目標を達成すると、なかよしボーナスでコイン1枚ずつ。食べられなかった日も、減ることはありません。</p>`;
  }
  // 2人いっしょの ごはんが 両方とも終わったら なかよしボーナス
  function maybeBonus(sid) {
    if (!sid) return;
    const ps = kids().map((p) => derive(p.id));
    const inSid = ps.filter((S) => Object.values(events(S.pid)).some((e) => e.k === "start" && e.sid === sid));
    if (inSid.length < 2) return;
    const meals = inSid.map((S) => S.meals.find((m) => m.sid === sid));
    if (meals.some((m) => !m)) return;
    const ok = meals.every((m, i) => (!inSid[i].goal.useTime || m.timeOk) && (!inSid[i].goal.useAmount || m.amountOk));
    if (!ok) return;
    for (const S of inSid) if (!events(S.pid)["b-" + sid]) add(S.pid, { k: "bonus", sid, coins: 1 }, "b-" + sid);
    EG.toast("2人とも目標達成！ なかよしボーナス（コイン1枚ずつ）", 3000);
  }
  $("aPane").addEventListener("click", (e) => {
    const b = e.target.closest("button[data-act]"); if (!b) return;
    const act = b.dataset.act, pid = b.dataset.pid;
    EG.sfx.tap();
    if (act === "start") {
      const S = derive(pid), sid = "s" + EG.randomId(8);
      const who = [S];
      if (S.link && EG.profiles.get(S.link)) { const P = derive(S.link); if (!P.active) who.push(P); }
      for (const X of who) add(X.pid, { k: "start", sid, min: X.goal.min });
      EG.toast(who.length > 1 ? "2人の いただきます を記録しました" : "いただきます を記録しました");
    } else if (act === "cancel") {
      const S = derive(pid);
      if (S.active && confirm("この いただきます を取り消しますか？（記録は残りません）")) add(pid, { k: "cancel", start: S.active.id });
    } else if (act === "score") {
      scoring = { pid, amountOk: false, veg: false };
    } else if (act === "unscore") {
      scoring = null;
    } else if (act === "record") {
      const S = derive(pid); if (!S.active) { scoring = null; return renderAdult(); }
      const box = b.closest(".gm-score"), v = (k) => { const i = box.querySelector(`[data-sc=${k}]`); return !!(i && i.checked); };
      const timeOk = S.goal.useTime && v("timeOk"), amountOk = S.goal.useAmount && v("amountOk"), veg = v("veg");
      const pts = (timeOk ? 1 : 0) + (amountOk ? 1 : 0) + (veg ? 1 : 0);
      add(pid, { k: "meal", start: S.active.id, sid: S.active.sid, timeOk, amountOk, veg, pts, coins: veg ? 1 : 0, min: Math.round((Date.now() - S.active.t) / 60000) });
      scoring = null;
      EG.sfx.cheer();
      EG.toast("記録しました。子どもの画面でモンスターが喜びます", 2600);
      maybeBonus(S.active.sid);
    } else if (act === "logpid") {
      logPid = pid;
    } else if (act === "del") {
      if (confirm("この記録を削除しますか？（育つポイント・コインも戻ります）")) add(logPid, { k: "del", ref: b.dataset.id });
    } else if (act === "adj") {
      add(logPid, { k: "adj", coins: +b.dataset.n });
    }
    renderAdult();
  });
  $("aPane").addEventListener("change", (e) => {
    const t = e.target;
    if (t.id === "aDevice") {
      try { t.checked ? localStorage.setItem(ADULT_KEY, "1") : localStorage.removeItem(ADULT_KEY); } catch { /* noop */ }
      EG.toast(t.checked ? "この端末を大人用にしました" : "大人用をやめました");
      return;
    }
    if (t.dataset.sc && scoring) { scoring[t.dataset.sc] = t.checked; return; }
    const card = t.closest(".gm-kcard[data-pid]"); if (!card || !t.dataset.g) return;
    const pid = card.dataset.pid;
    if (t.dataset.g === "link") {
      const S = derive(pid), to = t.value || null;
      if (S.link && S.link !== to) add(S.link, { k: "link", with: null }); // 前の相手を はずす
      add(pid, { k: "link", with: to });
      if (to) { const P = derive(to); if (P.link && P.link !== pid) add(P.link, { k: "link", with: null }); add(to, { k: "link", with: pid }); }
      renderAdult();
    } else {
      const q = (k) => card.querySelector(`[data-g=${k}]`);
      add(pid, { k: "goal", useTime: q("useTime").checked, min: +q("min").value, useAmount: q("useAmount").checked, amount: q("amount").value.trim() });
    }
    EG.toast("保存しました", 1200);
  });

  // ---------- 時計・同期 ----------
  setInterval(() => {
    if (mode === "meal") tickMeal();
    if (mode === "adult") document.querySelectorAll(".gm-timer").forEach((el) => { el.textContent = mmss(Date.now() - +el.dataset.since); el.classList.toggle("over", Date.now() - +el.dataset.since > +el.dataset.goal * 60000); });
  }, 1000);
  let syncN = 0;
  // 大人の端末で つけた記録が すぐ届くように、開いている間は ときどき同期する
  setInterval(() => {
    if (document.visibilityState !== "visible" || EG.mode.get() !== "cloud") return;
    if (mode !== "meal" && ++syncN % 2) return; // ごはんの画面は5秒ごと、ほかは10秒ごと
    EG.loadCloud().then((c) => c && c.syncNow && c.syncNow()).catch(() => {});
  }, 5000);
  window.addEventListener("eg:data", (e) => {
    if (!e.detail || e.detail.what !== "sync") return;
    if (mode === "kid") { if ($("sheet").hidden) renderKid(); }
    else if (mode === "meal") renderMeal();
    else if (!scoring && !(document.activeElement && /INPUT|SELECT/.test(document.activeElement.tagName))) renderAdult();
  });

  setMode(mode);
})();
