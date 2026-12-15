/*
 * トップ画面（ハブ）
 *  はじめて → ゲスト／ログイン → だれが あそぶ？（毎回）→ ゲーム一覧
 *  ⚙️ を3秒長押し → おとなメニュー（おと・こども・クラウド・デバッグ）
 */
(function () {
  "use strict";
  EG.isHub = true;
  // バージョン（右上に小さく）
  $v();
  function $v() { const el = document.getElementById("ver"); if (el) el.textContent = "v" + (self.EG_VERSION || "?"); }
  const $ = (id) => document.getElementById(id);
  const { getJ, putJ } = EG.storage;
  const K = EG.KEYS;

  const ICONS = ["🐶", "🐱", "🐰", "🐻", "🐼", "🦁", "🐸", "🐧", "🐤", "🦊", "🦄", "🦖", "🐳", "🍓", "🚀", "⭐"];
  const COLORS = ["#4f8ff7", "#ff9f43", "#2ecc71", "#ff6fa5", "#a66cff", "#ffc93c", "#1abc9c", "#ff6b6b"];

  // ---------- 1画面に収める（スクロールしない） ----------
  document.querySelectorAll("[data-fit]").forEach((el) => EG.fit(el, { fill: true }));
  const fitKids = EG.gridFit(document.getElementById("kids"), () => EG.profiles.list().length + 1, { gap: 24, ratio: 1.3, max: 240 });
  // いま開いている メニュー（さんすう／こくご）。アプリを開いたときは えらぶ画面から（sessionStorage）
  const CAT_KEY = "eg.cat";
  const getCat = () => { try { return sessionStorage.getItem(CAT_KEY) || ""; } catch { return ""; } };
  const setCat = (c) => { try { c ? sessionStorage.setItem(CAT_KEY, c) : sessionStorage.removeItem(CAT_KEY); } catch { /* noop */ } };
  const gamesIn = (cat) => window.EG_GAMES.filter((g) => EG.listed(g) && (g.category || "sansu") === cat);
  const cats = () => window.EG_CATEGORIES.filter(EG.listed);
  const fitGames = EG.gridFit(document.getElementById("grid"), () => (getCat() ? gamesIn(getCat()).length : cats().length), { gap: 24, ratio: 1, max: 300 });

  // ---------- 画面の切りかえ ----------
  let cur = "";
  const stack = [];
  function show(id) {
    if (cur === "scan" && id !== "scan") stopScan();
    document.querySelectorAll(".scr").forEach((s) => (s.hidden = s.id !== "scr-" + id));
    cur = id;
    window.scrollTo(0, 0);
  }
  /** 「もどる」で戻れるように進む */
  function go(id) { if (cur) stack.push(cur); show(id); enter(id); }
  function back() { const id = stack.pop(); if (id) { show(id); enter(id); } else route(); }
  document.querySelectorAll("[data-back]").forEach((b) => b.addEventListener("click", () => { EG.sfx.tap(); back(); }));

  /** いまの状態から、出す画面を決める */
  function route() {
    stack.length = 0;
    if (!EG.mode.get()) { show("welcome"); return; }
    const cur = EG.profiles.current();
    if (cur && EG.promise.needed(cur.id)) EG.profiles.unselect(); // 前に選んだ子のまま 日がたった → 選びなおして やくそく から（#32）
    if (!EG.profiles.current()) {
      if (!EG.profiles.list().length) { show("newkid"); enter("newkid"); return; }
      show("who"); enter("who"); return;
    }
    show("games"); enter("games");
  }
  function enter(id) {
    if (id === "who") renderWho();
    if (id === "games") renderGames();
    if (id === "newkid") resetKidForm();
    if (id === "setup") $("f-err").textContent = "";
  }

  // ---------- ① はじめて ----------
  $("w-guest").onclick = () => { EG.sfx.tap(); EG.mode.set("guest"); route(); };
  $("w-login").onclick = () => { EG.sfx.tap(); go("login"); };

  // ---------- ② ログイン ----------
  $("l-scan").onclick = () => { EG.sfx.tap(); startScan(); };
  $("l-setup").onclick = () => { EG.sfx.tap(); go("setup"); };

  /** おうちに入ったあとの共通処理（この端末のこどもを引きつぐか聞く） */
  async function afterLogin(cloud, loginFn, { created = false } = {}) {
    const mine = EG.profiles.list().map((k) => k.id); // この端末の子ども
    const res = await loginFn();
    if (!res.sameAccount) putJ(K.remote, {});
    // この端末の記録は消さずに、そのままクラウドに送る（#50）
    EG.mode.set("cloud");
    await cloud.syncNow();
    if (!res.sameAccount && mine.length) {
      if (askMerge(mine)) await cloud.syncNow();
    }
    EG.toast(created ? "「おうち」を作りました" : "ログインしました");
    route();
    if (created) openAdult({ firstQr: true }); // QR を保存してもらう
  }

  /**
   * ログインしたあと、この端末の子どもと クラウドにいた子どもが同じ子なら まとめる（#50）
   * @param {string[]} mine  ログイン前から この端末にいた子どもの ID
   * @returns {boolean} まとめたか
   */
  function askMerge(mine) {
    let did = false;
    const all = () => EG.profiles.list();
    for (const id of mine) {
      const me = EG.profiles.get(id);
      if (!me) continue;
      const others = all().filter((k) => !mine.includes(k.id)); // ほかの端末から来た子ども
      if (!others.length) break;
      let to = null;
      const same = others.find((k) => k.name === me.name);
      if (same) {
        if (confirm(`この端末の「${me.name}」と、クラウドにいた「${same.name}」は同じ子どもですか？\n\nOK：1人にまとめます（星は合計、ゲームの記録は両方を合わせます）\nキャンセル：別の子どもとして残します`)) to = same;
      } else {
        const ans = prompt(`この端末の「${me.name}」を、クラウドにいた子どもとまとめますか？ 番号を入力してください。\n` +
          others.map((k, i) => `${i + 1}: ${k.name}`).join("\n") + `\n（空欄：まとめずに、別の子どもとして残す）`);
        const n = parseInt(ans || "", 10);
        if (others[n - 1]) to = others[n - 1];
      }
      if (to) { EG.profiles.merge(me.id, to.id); did = true; }
    }
    if (did) EG.toast("子どもをまとめました");
    return did;
  }

  // ---------- ③ QR 読み取り ----------
  let stream = null, scanTimer = 0, detector = null, scanning = false;
  async function startScan() {
    go("scan");
    const msg = $("scan-msg");
    msg.textContent = "1台目の「おとなメニュー → クラウド → 2台目をつなぐ」の QR をカメラに映してください";
    const video = $("scan-video");
    try {
      stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: "environment" }, audio: false });
    } catch {
      msg.textContent = "カメラが使えません。ブラウザの設定でカメラを許可してください。";
      return;
    }
    video.srcObject = stream;
    try { await video.play(); } catch { /* noop */ }
    detector = null;
    try {
      if ("BarcodeDetector" in window && (await BarcodeDetector.getSupportedFormats()).includes("qr_code")) detector = new BarcodeDetector({ formats: ["qr_code"] });
    } catch { /* noop */ }
    if (!detector && !window.jsQR) await EG.loadScript("shared/vendor/jsQR.js");
    const canvas = document.createElement("canvas");
    const ctx = canvas.getContext("2d", { willReadFrequently: true });
    scanning = true;
    const tick = async () => {
      if (!scanning) return;
      let text = null;
      if (video.readyState >= 2) {
        if (detector) {
          const r = await detector.detect(video).catch(() => []);
          text = r[0] && r[0].rawValue;
        } else {
          const s = Math.min(1, 720 / Math.max(video.videoWidth, video.videoHeight));
          canvas.width = Math.round(video.videoWidth * s);
          canvas.height = Math.round(video.videoHeight * s);
          ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
          const img = ctx.getImageData(0, 0, canvas.width, canvas.height);
          const r = window.jsQR(img.data, canvas.width, canvas.height, { inversionAttempts: "dontInvert" });
          text = r && r.data;
        }
      }
      if (text && scanning) {
        stopScan();
        EG.sfx.correct();
        msg.textContent = "ログインしています…";
        try {
          const cloud = await EG.loadCloud();
          const c = cloud.parseQr(text);
          await afterLogin(cloud, () => cloud.join(c));
        } catch (e) {
          msg.textContent = e.message;
          EG.sfx.wrong();
          setTimeout(() => { if (cur === "scan") startScanAgain(); }, 2500);
        }
        return;
      }
      scanTimer = setTimeout(tick, 150);
    };
    tick();
  }
  function startScanAgain() { stack.pop(); startScan(); }
  function stopScan() {
    scanning = false;
    clearTimeout(scanTimer);
    if (stream) stream.getTracks().forEach((t) => t.stop());
    stream = null;
  }

  // カメラアプリで QR を読んで開いたとき（#join=...）
  async function handleJoinHash() {
    if (!location.hash.startsWith("#join=")) return false;
    const text = location.href;
    history.replaceState(null, "", location.pathname + location.search); // 履歴に残さない
    try {
      const cloud = await EG.loadCloud();
      const c = cloud.parseQr(text);
      if (!confirm("この QR の「おうち」に参加しますか？")) return false;
      await afterLogin(cloud, () => cloud.join(c));
      return true;
    } catch (e) { alert(e.message); return false; }
  }

  // ---------- ④ Firebase 設定（1台目） ----------
  $("setup-form").addEventListener("submit", async (e) => {
    e.preventDefault();
    const btn = $("f-submit");
    $("f-err").textContent = "";
    btn.disabled = true; btn.textContent = "作成しています…";
    try {
      const cloud = await EG.loadCloud();
      if (!cloud) throw new Error("読み込みに失敗しました");
      const cfg = cloud.parseConfig($("f-config").value);
      await afterLogin(cloud, () => cloud.createHousehold(cfg), { created: true });
      $("f-config").value = "";
    } catch (err) {
      $("f-err").textContent = err.message;
    } finally {
      btn.disabled = false; btn.textContent = "「おうち」を作る";
    }
  });

  // ---------- ⑤ だれが あそぶ？ ----------
  function renderWho() {
    // ごはんモンスターの「ごはんの画面」（#45）：こどもを選ばずに開ける。いまは dev モードの端末だけ
    const meal = window.EG_CATEGORIES.find((c) => c.id === "gohan-monster");
    $("who-meal").hidden = !(meal && EG.listed(meal));
    $("who-sp").hidden = !$("who-meal").hidden;
    $("who-meal").onclick = () => EG.sfx.tap();
    const box = $("kids");
    box.innerHTML = "";
    EG.profiles.list().forEach((p, i) => {
      const b = document.createElement("button");
      b.className = "kid";
      b.style.animationDelay = i * 80 + "ms";
      b.style.setProperty("--kc", p.color);
      b.innerHTML = `<span class="face"></span><b></b><small>⭐ ${EG.stars.get(null, p.id)}</small>`;
      b.querySelector(".face").textContent = p.icon;
      b.querySelector("b").textContent = p.name;
      b.onclick = () => { EG.sfx.correct(); selectKid(p.id); };
      box.appendChild(b);
    });
    const add = document.createElement("button");
    add.className = "kid add";
    add.innerHTML = `<span class="face">＋</span><b>ふやす</b><small>&nbsp;</small>`;
    add.onclick = () => { EG.sfx.tap(); go("newkid"); };
    box.appendChild(add);
    fitKids();
  }

  // ---------- やくそく（#29） ----------
  /** こどもを選ぶ。その日はじめて／しばらく遊んでいなかったら、やくそく を出してから */
  function selectKid(pid) {
    EG.profiles.select(pid);
    setCat("");
    const next = (wait) => {
      if (!stampNeeded(pid)) { route(); return; }
      setTimeout(() => location.assign("games/calendar/index.html?login=1"), wait); // 「ありがとう！ 遊ぼう！」を さいごまで
    };
    if (EG.promise.needed(pid)) showPromise(pid, () => next(1800));
    else { EG.promise.touch(pid); next(0); }
  }
  /** きょう まだ カレンダーの スタンプを おしていなければ、やくそく の あとに カレンダーを ひらく（#58） */
  function stampNeeded(pid) {
    const cal = window.EG_CATEGORIES.find((c) => c.id === "calendar");
    if (!cal || !EG.listed(cal)) return false;
    const t = new Date();
    const key = `${t.getFullYear()}-${String(t.getMonth() + 1).padStart(2, "0")}-${String(t.getDate()).padStart(2, "0")}`;
    return !EG.save.all("calendar", pid).some((x) => (x.d?.stamps || []).includes(key));
  }
  let prState = null;
  function showPromise(pid, done) {
    const kid = EG.profiles.get(pid);
    const items = EG.settings.promise.items.map((x) => x.trim()).filter(Boolean);
    if (!kid || !items.length) { done(); return; }
    prState = { kid, items, i: 0, done };
    stack.length = 0;
    show("promise");
    $("pr-face").style.setProperty("--kc", kid.color);
    $("pr-face").textContent = kid.icon;
    $("pr-title").textContent = `${EG.callName(kid)}、やくそく できる？`;
    renderPromise(true);
  }
  function renderPromise(first) {
    const { kid, items, i } = prState;
    $("pr-num").textContent = `やくそく ${i + 1}`;
    $("pr-text").textContent = items[i];
    const card = $("pr-card");
    card.style.animation = "none"; void card.offsetWidth; card.style.animation = "";
    EG.renderProgress($("pr-progress"), i, items.length);
    $("pr-progress").style.display = items.length > 1 ? "" : "none";
    readPromise((first ? `${EG.callName(kid)}、約束できる？ ` : "") + items[i]);
  }
  /** やくそくを読み上げる。読み終わるまで「うん、やくそく！」は押せない（#40。長くても10秒で押せる） */
  let prRead = 0;
  function readPromise(text) {
    const my = ++prRead, btn = $("pr-ok");
    const unlock = () => { if (my !== prRead) return; btn.disabled = false; btn.textContent = "🤝 うん、やくそく！"; };
    if (!EG.settings.voice) { unlock(); return; }
    btn.disabled = true; btn.textContent = "👂 きいてね";
    Promise.race([EG.say(text, "ja", { speed: 1.25 }), EG.wait(10000)]).then(unlock, unlock);
  }
  $("pr-again").onclick = () => { if (!prState) return; EG.sfx.tap(); readPromise(prState.items[prState.i]); };
  $("pr-ok").onclick = () => {
    if (!prState || $("pr-ok").disabled) return;
    EG.sfx.correct();
    prState.i++;
    if (prState.i < prState.items.length) { renderPromise(false); return; }
    const { kid, done } = prState;
    prState = null;
    EG.promise.touch(kid.id);
    EG.sfx.cheer();
    EG.confetti(80);
    EG.say("ありがとう！ 遊ぼう！", "ja", { speed: 1.25 });
    done();
  };

  // ---------- ⑥ こどもを ふやす ----------
  let pickIcon = ICONS[0], pickColor = COLORS[0], pickCall = "";
  $("kid-call").addEventListener("click", (e) => {
    const b = e.target.closest("button[data-call]");
    if (!b) return;
    EG.sfx.tap();
    pickCall = b.dataset.call;
    $("kid-call").querySelectorAll("button").forEach((x) => x.classList.toggle("on", x === b));
  });
  function resetKidForm() {
    pickCall = "";
    $("kid-call").querySelectorAll("button").forEach((x) => x.classList.toggle("on", x.dataset.call === ""));
    pickIcon = ICONS[Math.floor(Math.random() * ICONS.length)];
    pickColor = COLORS[EG.profiles.list().length % COLORS.length];
    $("kid-name").value = "";
    $("kid-err").textContent = "";
    // はじめての こどもは「もどる」なし
    document.querySelector("#scr-newkid [data-back]").style.visibility = EG.profiles.list().length ? "visible" : "hidden";
    renderKidPick();
  }
  function renderKidPick() {
    const pv = $("kid-preview");
    pv.style.setProperty("--kc", pickColor);
    pv.querySelector("span").textContent = pickIcon;
    $("kid-icons").innerHTML = "";
    ICONS.forEach((ic) => {
      const b = document.createElement("button");
      b.type = "button"; b.textContent = ic;
      b.className = ic === pickIcon ? "on" : "";
      b.onclick = () => { EG.sfx.pop(ICONS.indexOf(ic)); pickIcon = ic; renderKidPick(); };
      $("kid-icons").appendChild(b);
    });
    $("kid-colors").innerHTML = "";
    COLORS.forEach((c, i) => {
      const b = document.createElement("button");
      b.type = "button"; b.style.setProperty("--c", c);
      b.className = c === pickColor ? "on" : "";
      b.setAttribute("aria-label", "いろ " + (i + 1));
      b.onclick = () => { EG.sfx.pop(i); pickColor = c; renderKidPick(); };
      $("kid-colors").appendChild(b);
    });
  }
  $("kid-form").addEventListener("submit", (e) => {
    e.preventDefault();
    const name = $("kid-name").value.trim();
    if (!name) { $("kid-err").textContent = "なまえを いれてね"; EG.sfx.wrong(); return; }
    const first = !EG.profiles.list().length;
    const id = EG.profiles.create({ name, icon: pickIcon, color: pickColor, call: pickCall });
    EG.sfx.fanfare();
    if (first) selectKid(id);
    else route();
  });

  // ---------- ⑦ ゲーム一覧 ----------
  const grid = $("grid");
  function renderGames() {
    const kid = EG.profiles.current();
    if (!kid) return route();
    const chip = $("kid-chip");
    chip.style.setProperty("--kc", kid.color);
    chip.querySelector(".ic").textContent = kid.icon;
    chip.querySelector(".nm").textContent = kid.name;
    grid.innerHTML = "";
    const cat = getCat();
    const catDef = cats().find((c) => c.id === cat && !c.href);
    $("hub-name").textContent = catDef ? catDef.title : "あそびのひろば";
    $("cat-back").hidden = !catDef;
    $("kid-chip").hidden = !!catDef;
    // さいしょは さんすう・こくご・カレンダー など。えらぶと そのゲーム一覧
    // href のあるメニュー（ごはんモンスター など）は ゲーム一覧を通らずに そのまま開く
    const items = catDef ? gamesIn(cat) : cats().map((c) => Object.assign({ isCat: !c.href }, c));
    items.forEach((g, i) => {
      const a = document.createElement("a");
      a.className = "card" + (g.isCat || g.href && !g.category ? " cat" : "") + (g.dev ? " dev" : "");
      if (g.isCat) {
        a.href = "#";
        a.dataset.cat = g.id;
        a.addEventListener("click", (e) => { e.preventDefault(); setCat(g.id); renderGames(); });
      } else {
        a.href = g.href;
        a.dataset.id = g.id;
      }
      a.style.setProperty("--c", g.color);
      a.style.animationDelay = i * 70 + "ms";
      a.innerHTML = `<span class="mystars"></span><span class="emoji"></span><span class="t"></span><span class="s"></span>`;
      const ic = a.querySelector(".emoji");
      ic.textContent = g.symbol || g.emoji;
      if (g.symbol) ic.classList.add("sym");
      a.querySelector(".t").textContent = g.title;
      a.querySelector(".s").textContent = g.sub || "";
      if (g.dev) a.insertAdjacentHTML("beforeend", '<span class="devtag">dev</span>');
      a.addEventListener("click", () => EG.sfx.tap());
      grid.appendChild(a);
    });
    updateStars();
    updateSyncDot();
    fitGames();
  }
  function updateStars() {
    grid.querySelectorAll(".card").forEach((a) => {
      const n = a.dataset.cat ? gamesIn(a.dataset.cat).reduce((sum, g) => sum + EG.stars.get(g.id), 0) : EG.stars.get(a.dataset.id);
      const el = a.querySelector(".mystars");
      el.textContent = n ? "⭐" + n : "";
      el.style.display = n ? "" : "none";
    });
    $("total").querySelector("b").textContent = EG.stars.get();
  }
  $("kid-chip").onclick = () => { EG.sfx.tap(); EG.profiles.unselect(); setCat(""); route(); };
  $("cat-back").onclick = () => { EG.sfx.tap(); setCat(""); renderGames(); };

  function updateSyncDot() {
    const dot = $("sync-dot");
    if (EG.mode.get() !== "cloud" || !EG.cloud) { dot.className = "sync-dot"; dot.title = ""; return; }
    const s = EG.cloud.state();
    dot.className = "sync-dot " + (s.busy ? "busy" : s.error ? "err" : "ok");
    dot.title = s.error || (s.lastSync ? "どうき " + fmtTime(s.lastSync) : "");
  }
  const fmtTime = (t) => (t ? new Date(t).toLocaleString("ja-JP", { month: "numeric", day: "numeric", hour: "2-digit", minute: "2-digit" }) : "—");

  // データが変わったら画面を更新（クラウド同期・ほかの端末での削除など）
  window.addEventListener("eg:data", () => {
    if (cur === "games") { if (!EG.profiles.current()) route(); else updateStars(); }
    else if (cur === "who") renderWho();
    if (isOpen()) fillAdult();
  });
  window.addEventListener("eg:cloud", () => { updateSyncDot(); if (isOpen()) fillCloud(); });

  // ---------- おとなメニュー ----------
  const dlg = $("adult");
  const isOpen = () => dlg.hasAttribute("open");
  EG.adultLock($("games-gear"), openAdult);
  EG.adultLock($("who-gear"), openAdult);
  EG.adultLock($("newkid-gear"), openAdult);
  $("a-close").onclick = () => EG.closeDialog(dlg);
  // タブ
  function selectTab(name) {
    dlg.querySelectorAll("#a-tabs button").forEach((b) => b.classList.toggle("on", b.dataset.tab === name));
    dlg.querySelectorAll(".pane").forEach((p) => (p.hidden = p.dataset.pane !== name));
  }
  $("a-tabs").addEventListener("click", (e) => {
    const b = e.target.closest("button[data-tab]");
    if (!b) return;
    EG.sfx.tap();
    selectTab(b.dataset.tab);
  });
  function openAdult({ firstQr = false } = {}) {
    fillAdult();
    showQrView(firstQr);
    $("a-qr-first").hidden = !firstQr;
    selectTab(firstQr ? "cloud" : "sound");
    EG.openDialog(dlg);
  }
  /** クラウドのタブの中で「QR を見せる画面」と「ふつうの画面」を切りかえる */
  function showQrView(on) {
    $("a-qr-box").hidden = !on;
    $("a-tts-box").hidden = true;
    $("a-log-box").hidden = true;
    $("a-cloud-main").hidden = on;
    if (on) renderQr();
  }
  // ---- 自然な読み上げ（Azure、#35） ----
  function showTtsView(on) {
    $("a-tts-box").hidden = !on;
    $("a-qr-box").hidden = true;
    $("a-log-box").hidden = true;
    $("a-cloud-main").hidden = on;
    if (!on) return;
    const c = EG.tts.conf();
    $("t-key").value = c.key || "";
    $("t-region").value = c.region || "japaneast";
    const fill = (sel, list, val) => { sel.innerHTML = ""; list.forEach(([v, label]) => sel.add(new Option(label + "  " + v, v))); sel.value = val || list[0][0]; };
    fill($("t-ja"), EG.tts.JA_VOICES, c.jaVoice);
    fill($("t-en"), EG.tts.EN_VOICES, c.enVoice);
    $("t-enon").checked = c.en !== false;
    $("t-names").checked = EG.tts.namesOn(c);
    $("t-msg").textContent = EG.tts.lastError ? "前回のエラー：" + EG.tts.lastError : ""; $("t-msg").style.color = "";
  }
  const ttsForm = () => ({
    key: $("t-key").value.trim(), region: ($("t-region").value.trim() || "japaneast").toLowerCase(),
    jaVoice: $("t-ja").value, enVoice: $("t-en").value, en: $("t-enon").checked, names: $("t-names").checked, namesAsked: true,
  });
  async function ttsTest(lang) {
    const c = ttsForm();
    if (!c.key) { $("t-msg").textContent = "キーを入力してください"; return; }
    $("t-msg").textContent = "読み上げています…"; $("t-msg").style.color = "";
    try {
      EG.tts.stop();
      await EG.tts.speak(lang === "ja" ? "こんにちは。ホオジロザメを釣ったよ！" : "Three plus two equals five!", lang, lang === "ja" ? 0.95 : EG.settings.rate, c);
      $("t-msg").textContent = "読み上げできました。よければ「保存」を押してください。"; $("t-msg").style.color = "var(--good)";
    } catch (e) { $("t-msg").textContent = e.message; }
  }
  $("a-tts").onclick = () => { EG.sfx.tap(); showTtsView(true); };

  // ---- 読み上げのログ（#48） ----
  const gameTitle = (id) => { const g = (window.EG_GAMES || []).concat(window.EG_CATEGORIES || []).find((x) => x.id === id); return g ? g.title : id; };
  /** この端末とほかの端末のログ：[{ name, self, log, updatedAt }] */
  function allLogs() {
    const me = { name: (EG.cloud ? EG.cloud.state().deviceName : "") + "（この端末）", self: true, log: EG.ttsLog.get(), updatedAt: Date.now() };
    let others = {};
    try { others = JSON.parse(localStorage.getItem("eg.ttslog.remote") || "{}") || {}; } catch { /* noop */ }
    return [me, ...Object.values(others)];
  }
  function logText(devs) {
    const rows = [];
    devs.forEach((d) => (d.log.items || []).forEach((x) => rows.push({ ...x, dev: d.name.replace("（この端末）", "") })));
    rows.sort((a, b) => b.t - a.t);
    if (!rows.length) return "記録はまだありません。";
    return rows.map((x) => [
      fmtTime(x.t), x.dev, gameTitle(x.g), x.why + (x.ms >= 500 ? `（${(x.ms / 1000).toFixed(1)}秒）` : ""), x.text ? `「${x.text}」` : "",
    ].filter(Boolean).join("  ")).join("\n");
  }
  function fillLog() {
    const devs = allLogs();
    const t = $("l-sum");
    t.innerHTML = "";
    const head = t.insertRow();
    ["端末（今月）", "Azure", "保存から", "端末の声"].forEach((h) => { const c = head.insertCell(); c.textContent = h; c.style.fontWeight = "700"; });
    devs.forEach((d) => {
      const n = (d.log.month === EG.ttsLog.get().month && d.log.n) || {};
      const tr = t.insertRow();
      [d.name, n.azure || 0, n.cache || 0, n.fallback || 0].forEach((v) => (tr.insertCell().textContent = v));
    });
    $("l-list").textContent = logText(devs);
    $("l-list").scrollTop = 0;
  }
  function showLogView(on) {
    $("a-log-box").hidden = !on;
    $("a-tts-box").hidden = true;
    $("a-qr-box").hidden = true;
    $("a-cloud-main").hidden = on;
    if (on) fillLog();
  }
  $("a-log").onclick = () => { EG.sfx.tap(); showLogView(true); };
  $("l-back").onclick = () => { EG.sfx.tap(); showLogView(false); };
  $("l-sync").onclick = async (e) => {
    EG.sfx.tap();
    const btn = e.currentTarget; btn.disabled = true;
    try { if (EG.cloud) await EG.cloud.syncNow(); } finally { btn.disabled = false; fillLog(); }
  };
  $("l-copy").onclick = async () => {
    EG.sfx.tap();
    const text = "あそびのひろば " + (self.EG_VERSION || "") + " 読み上げのログ\n" + logText(allLogs());
    try { await navigator.clipboard.writeText(text); EG.toast("コピーしました"); }
    catch {
      const r = document.createRange(); r.selectNodeContents($("l-list"));
      const sel = getSelection(); sel.removeAllRanges(); sel.addRange(r);
      EG.toast("選んだ文字をコピーしてください");
    }
  };
  $("l-clear").onclick = () => {
    if (!confirm("この端末の読み上げのログを消しますか？\n（ほかの端末のログは、その端末で消してください）")) return;
    EG.ttsLog.clear(); fillLog();
  };
  $("t-back").onclick = () => { EG.sfx.tap(); showTtsView(false); };
  $("t-test-ja").onclick = () => ttsTest("ja");
  $("t-test-en").onclick = () => ttsTest("en");
  $("t-save").onclick = async (e) => {
    const c = ttsForm();
    if (!c.key) { $("t-msg").textContent = "キーを入力してください"; return; }
    const btn = e.currentTarget; btn.disabled = true;
    try { await EG.cloud.setTts(c); EG.toast("読み上げの設定を保存しました"); showTtsView(false); fillCloud(); }
    catch (err) { $("t-msg").textContent = err.message; }
    finally { btn.disabled = false; }
  };
  $("t-del").onclick = async () => {
    if (!confirm("自然な読み上げ（Azure）の設定を削除しますか？\n（すべての端末で端末の声に戻ります）")) return;
    try { await EG.cloud.setTts(null); EG.toast("削除しました"); showTtsView(false); fillCloud(); }
    catch (err) { $("t-msg").textContent = err.message; }
  };
  // やくそく の設定
  function fillPromise() {
    const pr = EG.settings.promise;
    if ($("p-items").contains(document.activeElement)) return; // 入力中は作り直さない
    $("p-on").checked = pr.on;
    $("p-gap").value = String(pr.gapMin);
    const box = $("p-items");
    box.innerHTML = "";
    pr.items.forEach((text, i) => {
      const row = document.createElement("div");
      row.className = "p-item";
      row.innerHTML = `<input maxlength="40" /><button>削除</button>`;
      const inp = row.querySelector("input");
      inp.value = text;
      inp.oninput = () => { pr.items[i] = inp.value; EG.saveSettings(); };
      row.querySelector("button").onclick = () => { pr.items.splice(i, 1); EG.saveSettings(); fillPromise(); };
      box.appendChild(row);
    });
  }
  $("p-on").onchange = (e) => { EG.settings.promise.on = e.target.checked; EG.saveSettings(); };
  $("p-gap").onchange = (e) => { EG.settings.promise.gapMin = +e.target.value; EG.saveSettings(); };
  $("p-add").onclick = () => {
    EG.settings.promise.items.push("");
    EG.saveSettings(); fillPromise();
    const ins = $("p-items").querySelectorAll("input"); ins[ins.length - 1].focus();
  };
  $("p-reset").onclick = () => {
    if (!confirm("約束を最初の2つに戻しますか？")) return;
    EG.settings.promise.items = EG.DEFAULT_PROMISES.slice(); EG.saveSettings(); fillPromise();
  };
  $("p-try").onclick = () => {
    const kid = EG.profiles.current() || EG.profiles.list()[0];
    if (!kid) { EG.toast("先に子どもを作ってください"); return; }
    EG.closeDialog(dlg);
    showPromise(kid.id, route);
  };

  function fillAdult() {
    fillPromise();
    $("s-sound").checked = EG.settings.sound;
    $("s-cheer").checked = EG.settings.cheer;
    $("s-voice").checked = EG.settings.voice;
    $("s-rate").value = EG.settings.rate;
    fillVoices();
    fillKids();
    fillCloud();
    fillDebug();
  }

  // おと・こえ
  async function fillVoices() {
    await EG.voicesReady;
    const js = $("s-javoice");
    js.innerHTML = "";
    js.add(new Option("おすすめ（自動）", ""));
    EG.japaneseVoices().forEach((v) => js.add(new Option(v.name, v.voiceURI)));
    js.value = EG.settings.jaVoiceURI || "";
    if (js.value !== (EG.settings.jaVoiceURI || "")) js.value = "";
    const sel = $("s-voiceuri");
    sel.innerHTML = "";
    sel.add(new Option("おすすめ（自動）", ""));
    EG.englishVoices().forEach((v) => sel.add(new Option(`${v.name} (${v.lang})`, v.voiceURI)));
    sel.value = EG.settings.voiceURI;
    if (sel.value !== EG.settings.voiceURI) sel.value = "";
  }
  const SAMPLE = "one, two, three. Three plus two equals five!";
  $("s-voiceuri").onchange = (e) => { EG.settings.voiceURI = e.target.value; EG.saveSettings(); EG.say(SAMPLE); };
  $("s-test").onclick = () => EG.say(SAMPLE);
  $("s-javoice").onchange = (e) => { EG.settings.jaVoiceURI = e.target.value; EG.saveSettings(); sayJa("こんにちは。ホオジロザメを釣ったよ！"); };
  function sayJa(text) {
    try {
      speechSynthesis.cancel();
      const u = new SpeechSynthesisUtterance(text);
      u.lang = "ja-JP";
      const v = EG.japaneseVoices().find((x) => x.voiceURI === EG.settings.jaVoiceURI) || EG.japaneseVoices()[0];
      if (v) u.voice = v;
      speechSynthesis.speak(u);
    } catch { /* noop */ }
  }
  $("s-sound").onchange = (e) => { EG.settings.sound = e.target.checked; EG.saveSettings(); };
  $("s-cheer").onchange = (e) => { EG.settings.cheer = e.target.checked; EG.saveSettings(); if (e.target.checked) EG.sfx.cheer(); };
  $("s-voice").onchange = (e) => { EG.settings.voice = e.target.checked; EG.saveSettings(); };
  $("s-rate").onchange = (e) => { EG.settings.rate = +e.target.value; EG.saveSettings(); EG.say("one, two, three"); };

  // ---- ひらがなつり（もとの アプリ）の きろくを ひきつぐ ----
  // もとの公開先（k-okaden.github.io/hiragana-fishing/）は同じドメインなので、同じ端末なら記録が読める
  const HF_KEY = "hiragana-tsuri-v3", HF_DONE = "eg.hfMigrated";
  function hfOldPlayers() {
    try {
      if (localStorage.getItem(HF_DONE)) return [];
      const o = JSON.parse(localStorage.getItem(HF_KEY) || "null");
      return o && Array.isArray(o.players) ? o.players.filter((p) => p && p.name && p.state) : [];
    } catch { return []; }
  }
  function hfMerge(a, b) {
    const out = { caught: Object.assign({}, a && a.caught), progress: JSON.parse(JSON.stringify((a && a.progress) || {})), mode: (a && a.mode) || (b && b.mode), rows: (a && a.rows) || (b && b.rows) };
    for (const [id, n] of Object.entries((b && b.caught) || {})) out.caught[id] = Math.max(out.caught[id] || 0, n);
    for (const [ch, p] of Object.entries((b && b.progress) || {})) { out.progress[ch] = Object.assign({}, out.progress[ch]); for (const [m, v] of Object.entries(p || {})) if (v) out.progress[ch][m] = v; }
    return out;
  }
  function migrateHiragana() {
    const olds = hfOldPlayers();
    let moved = 0;
    for (const op of olds) {
      let kid = EG.profiles.list().find((k) => k.name === op.name);
      if (!kid) {
        const list = EG.profiles.list();
        const ans = prompt(`ひらがなつりの「${op.name}」の記録を、どの子どもに引き継ぎますか？ 番号を入力してください。\n` +
          list.map((k, i) => `${i + 1}: ${k.name}`).join("\n") + `\n0: 「${op.name}」を新しく作る\n（空欄: 引き継がない）`);
        if (ans === null || ans.trim() === "") continue;
        const n = parseInt(ans, 10);
        if (n === 0) kid = EG.profiles.get(EG.profiles.create({ name: op.name, icon: "🐟", color: "#2f97b8" }));
        else if (list[n - 1]) kid = list[n - 1];
        else continue;
      }
      const cur = EG.save.all("hiragana-fishing", kid.id).sort((x, y) => y.t - x.t)[0];
      const merged = hfMerge(cur && cur.d, op.state);
      EG.save.set("hiragana-fishing", merged, kid.id);
      const before = Object.keys((cur && cur.d && cur.d.caught) || {}).length, after = Object.keys(merged.caught).length;
      if (after > before) EG.stars.add("hiragana-fishing", after - before, kid.id); // ずかんに ふえたぶん ほしを ふやす
      moved++;
    }
    try { localStorage.setItem(HF_DONE, String(Date.now())); } catch { /* noop */ }
    EG.toast(moved ? `${moved}人分を引き継ぎました` : "引き継ぐ記録はありませんでした");
    fillAdult();
  }
  $("a-hf").onclick = () => { EG.sfx.tap(); migrateHiragana(); };

  // こども
  function fillKids() {
    $("a-hf-box").hidden = !hfOldPlayers().length;
    const box = $("a-kids");
    box.innerHTML = "";
    const list = EG.profiles.list();
    if (!list.length) box.innerHTML = `<p class="note">まだいません</p>`;
    list.forEach((p) => {
      const row = document.createElement("div");
      row.className = "a-kid";
      row.style.setProperty("--kc", p.color);
      row.innerHTML = `<span class="ic eg-center"></span><span class="nm"></span><button class="cl"></button><button class="mg">まとめる</button><button class="rs">星を0に</button><button class="del">削除</button>`;
      const CALLS = ["", "くん", "ちゃん", "さん"];
      row.querySelector(".cl").textContent = "呼び方：" + (p.call || "なし");
      row.querySelector(".cl").onclick = () => {
        const next = CALLS[(CALLS.indexOf(p.call || "") + 1) % CALLS.length];
        EG.profiles.update(p.id, { call: next });
        fillAdult();
      };
      row.querySelector(".ic").textContent = p.icon;
      row.querySelector(".nm").textContent = `${p.name}　⭐${EG.stars.get(null, p.id)}`;
      row.querySelector(".rs").onclick = () => {
        if (confirm(`${p.name} の星を0にしますか？`)) { EG.stars.reset(p.id); fillAdult(); }
      };
      // 同じ子どもが2人になってしまったとき用（#50）
      row.querySelector(".mg").hidden = list.length < 2;
      row.querySelector(".mg").onclick = () => {
        const others = list.filter((k) => k.id !== p.id);
        const ans = prompt(`「${p.name}」を、どの子どもにまとめますか？ 番号を入力してください。\n` +
          others.map((k, i) => `${i + 1}: ${k.name}（⭐${EG.stars.get(null, k.id)}）`).join("\n") +
          `\n\n「${p.name}」の星はまとめ先に足し、ゲームの記録は両方を合わせます。「${p.name}」は一覧から消えます。`);
        const to = others[parseInt(ans || "", 10) - 1];
        if (!to) return;
        if (!confirm(`「${p.name}」を「${to.name}」にまとめます。よろしいですか？${EG.mode.get() === "cloud" ? "\n（ほかの端末にも反映されます）" : ""}`)) return;
        EG.profiles.merge(p.id, to.id);
        EG.toast(`「${to.name}」にまとめました`);
        fillAdult();
      };
      row.querySelector(".del").onclick = () => {
        if (doubleConfirm(`${p.name} を削除します。星・進み具合も消えます${EG.mode.get() === "cloud" ? "（ほかの端末からも）" : ""}。`)) {
          EG.profiles.remove(p.id); fillAdult();
          if (cur === "games" && !EG.profiles.current()) route();
        }
      };
      box.appendChild(row);
    });
  }
  $("a-addkid").onclick = () => { EG.closeDialog(dlg); go("newkid"); };
  $("a-reset-all").onclick = () => {
    if (confirm("全員の星を0にしますか？")) { EG.stars.reset(); fillAdult(); }
  };

  // クラウド
  function fillCloud() {
    const isCloud = EG.mode.get() === "cloud" && EG.cloud && EG.cloud.isLoggedIn();
    $("a-guest").hidden = isCloud;
    $("a-cloud").hidden = !isCloud;
    dlg.querySelectorAll(".cloud-only").forEach((b) => (b.hidden = !isCloud));
    if (!isCloud) {
      // なぜゲストになったか（#50）
      let k = null;
      try { k = JSON.parse(localStorage.getItem("eg.cloudKicked") || "null"); } catch { /* noop */ }
      $("a-kicked").hidden = !k;
      if (k) $("a-kicked").textContent = `${fmtTime(k.t)} にゲストに切り替わりました：${k.why || "理由不明"}。もう一度ログインすると、この端末の記録は消さずにクラウドへ送ります。`;
      return;
    }
    try { localStorage.removeItem("eg.cloudKicked"); } catch { /* noop */ }
    const s = EG.cloud.state();
    $("a-cloud-info").innerHTML = "";
    $("a-cloud-info").append(
      `Firebase：${s.projectId}`, document.createElement("br"),
      `この端末：${s.deviceName}`, document.createElement("br"),
      `自然な読み上げ：${EG.tts.conf().key ? "オン（Azure）" : "オフ（端末の声）"}`, document.createElement("br"),
      `最後の同期：${s.busy ? "同期中…" : fmtTime(s.lastSync)}`
    );
    $("a-cloud-err").textContent = s.error;
    fillDevices();
  }
  function fillDevices() {
    const box = $("a-devices");
    box.innerHTML = "";
    const list = EG.cloud.devices();
    if (!list.length) { box.innerHTML = `<p class="note">「今すぐ同期」を押すと表示されます</p>`; return; }
    list.forEach((d) => {
      const row = document.createElement("div");
      row.className = "a-kid";
      row.style.setProperty("--kc", d.self ? "#2ecc71" : "#cfc6bd");
      row.innerHTML = `<span class="ic eg-center">📱</span><span class="nm"><span class="n"></span><span class="meta"></span></span><button class="rn">名前</button>`;
      row.querySelector(".n").textContent = d.name + (d.self ? "（この端末）" : "");
      row.querySelector(".meta").textContent = "最後の同期：" + fmtTime(d.updatedAt);
      row.querySelector(".rn").onclick = async () => {
        const nm = prompt("端末の名前", d.name);
        if (nm === null) return;
        try { await EG.cloud.renameDevice(d.uid, nm); } catch (e) { alert(e.message); }
        fillAdult();
      };
      if (!d.self) {
        const del = document.createElement("button");
        del.className = "del"; del.textContent = "外す";
        del.onclick = async () => {
          if (!confirm(`「${d.name}」を「おうち」から外しますか？\n（その端末で遊んだ星は残ります）`)) return;
          try { await EG.cloud.removeDevice(d.uid); EG.toast("外しました"); } catch (e) { alert(e.message); }
          fillAdult();
        };
        row.appendChild(del);
      }
      box.appendChild(row);
    });
  }
  $("a-login").onclick = () => { EG.closeDialog(dlg); go("login"); };
  $("a-sync").onclick = async (e) => { const btn = e.currentTarget; btn.disabled = true; await EG.cloud.syncNow(); btn.disabled = false; fillAdult(); };
  $("a-showqr").onclick = () => { EG.sfx.tap(); $("a-qr-first").hidden = true; showQrView(true); };
  $("a-qr-back").onclick = () => { EG.sfx.tap(); showQrView(false); };
  let qrUrl = "";
  async function renderQr() {
    if (!window.qrcode) await EG.loadScript("shared/vendor/qrcode.js");
    const qr = qrcode(0, "M");
    qr.addData(EG.cloud.qrPayload());
    qr.make();
    qrUrl = qr.createDataURL(8, 4); // 長押しで保存できるように <img> にする
    $("a-qr").src = qrUrl;
  }
  $("a-saveqr").onclick = () => {
    const a = document.createElement("a");
    a.href = qrUrl;
    a.download = "asobi-hiroba-qr.gif";
    document.body.appendChild(a); a.click(); a.remove();
    EG.toast("保存できないときは、QR を長押しして保存してください", 3500);
  };
  $("a-regen").onclick = async (e) => {
    if (!doubleConfirm("QR を作り直します。古い QR では新しく参加できなくなります（今つながっている端末はそのまま）。")) return;
    const btn = e.currentTarget;
    btn.disabled = true;
    try { await EG.cloud.regenerate(); await renderQr(); EG.toast("新しい QR になりました。保存し直してください", 3500); }
    catch (err) { alert(err.message); }
    finally { btn.disabled = false; }
  };

  // おうちから外されたとき
  window.addEventListener("eg:kicked", () => {
    if (isOpen()) EG.closeDialog(dlg);
    alert("この端末は「おうち」から外されました。\n遊んだ記録はゲストとしてこの端末に残ります。");
    route();
  });

  // デバッグ
  // ---- オフラインで遊ぶ（#36） ----
  async function fillOffline() {
    const ok = EG.offline.supported();
    $("o-on").disabled = !ok;
    if (!ok) { $("o-status").textContent = "この開き方（ファイルを直接開いている など）では使えません。"; return; }
    const on = await EG.offline.isOn();
    $("o-on").checked = on;
    const net = navigator.onLine === false ? "いまはオフラインです。" : "いまはオンラインです。";
    if (!on) { $("o-status").textContent = net + " オフラインの準備：オフ"; return; }
    const c = await EG.offline.savedCount();
    $("o-status").textContent = `${net} オフラインの準備：オン（保存済み ${c.saved}/${c.total}、v${self.EG_VERSION || "?"}）`;
  }
  $("o-on").onchange = async (e) => {
    const box = e.currentTarget;
    if (box.checked) {
      box.disabled = true;
      $("o-barbox").hidden = false; $("o-bar").style.width = "0";
      try {
        await EG.offline.enable((n, total) => { $("o-bar").style.width = Math.round(n / total * 100) + "%"; $("o-status").textContent = `保存しています… ${n}/${total}`; });
        EG.toast("オフラインで遊べるようになりました");
      } catch (err) { box.checked = false; await EG.offline.disable(); $("o-status").textContent = "保存できませんでした：" + err.message; }
      finally { box.disabled = false; $("o-barbox").hidden = true; }
      if (box.checked) fillOffline();
    } else {
      if (!confirm("オフラインの準備をオフにして、保存したファイルを削除しますか？")) { box.checked = true; return; }
      await EG.offline.disable(); EG.toast("オフにしました"); fillOffline();
    }
  };
  window.addEventListener("online", () => { if (isOpen()) fillOffline(); });
  window.addEventListener("offline", () => { if (isOpen()) fillOffline(); });

  // dev モード（#44）：この端末だけ 作りかけのゲームを出す
  $("o-dev").onchange = (e) => {
    EG.settings.dev = e.currentTarget.checked; EG.saveSettings();
    EG.toast(EG.settings.dev ? "開発中のゲームを表示します" : "開発中のゲームを隠しました");
    if (cur === "games") renderGames();
    if (cur === "who") renderWho();
  };
  async function fillDebug() {
    $("o-dev").checked = !!EG.settings.dev;
    fillOffline();
    EG.offline.supported() && EG.offline.list().then((l) => { $("o-size").textContent = (l.bytes / 1024 / 1024).toFixed(1); }).catch(() => {});
    const kid = EG.profiles.current();
    const c = EG.cloud ? EG.cloud.debug() : {};
    let persisted = "—";
    try { persisted = navigator.storage && navigator.storage.persisted ? ((await navigator.storage.persisted()) ? "はい" : "いいえ") : "—"; } catch { /* noop */ }
    const rows = [
      ["モード", EG.mode.get() || "（未設定）"],
      ["端末ID", c.deviceId || "—"],
      ["子ども", EG.profiles.list().length + "人"],
      ["遊んでいる子", kid ? kid.name : "—"],
      ["データの形式", "v" + EG.SCHEMA_VERSION],
      ["ログイン", c.uid ? "はい" : "いいえ"],
      ["ログイン情報の残り", (() => { let x = {}; try { x = JSON.parse(localStorage.getItem("eg.cloud") || "{}") || {}; } catch { /* noop */ } return x.joined && x.hid ? "あり（おうちに参加ずみ）" : x.uid ? "あり（参加していない）" : "なし"; })()],
      ["Firebase", c.projectId || "—"],
      ["おうちID", c.hid ? c.hid.slice(0, 4) + "…" : "—"],
      ["最後の同期", fmtTime(c.lastSync)],
      ["消えにくい保存", persisted],
    ];
    const t = $("a-dbg");
    t.innerHTML = "";
    rows.forEach(([k, v]) => { const tr = t.insertRow(); tr.insertCell().textContent = k; tr.insertCell().textContent = v; });
    $("a-json").textContent = JSON.stringify(dump(), null, 2);
  }
  /** 保存データの中身（パスワード・トークンは伏せる） */
  function dump() {
    const out = {};
    try {
      Object.keys(localStorage).filter((k) => k.startsWith("eg.")).sort().forEach((k) => {
        let v = localStorage.getItem(k);
        try { v = JSON.parse(v); } catch { /* 文字列のまま */ }
        if (k === "eg.cloud" && v && typeof v === "object") {
          v = Object.assign({}, v);
          ["key", "idToken", "refreshToken", "apiKey"].forEach((x) => { if (v[x]) v[x] = "（非表示）"; });
        }
        out[k] = v;
      });
    } catch { /* noop */ }
    return out;
  }
  $("a-copy").onclick = async () => {
    try { await navigator.clipboard.writeText($("a-json").textContent); EG.toast("コピーしました"); }
    catch { EG.toast("コピーできませんでした"); }
  };

  /** 消す前の2回確認（2回目は「けす」と入力） */
  function doubleConfirm(msg) {
    if (!confirm(msg + "\n\n本当に削除しますか？")) return false;
    const v = prompt("確認のため「削除」と入力してください");
    return (v || "").trim() === "削除";
  }
  $("d-local").onclick = async () => {
    if (!doubleConfirm("この端末のデータ（ログイン・子ども・星・設定）をすべて削除します。" + (EG.mode.get() === "cloud" ? "クラウドのデータは残ります（この端末は「おうち」から抜けます）。" : ""))) return;
    if (EG.cloud && EG.cloud.isLoggedIn()) await EG.cloud.leave();
    await EG.wipeLocal();
    location.replace(location.pathname);
  };
  $("d-cloud").onclick = async (e) => {
    if (!doubleConfirm("クラウドのデータ（すべての端末の子ども・星・進み具合）をすべて削除します。")) return;
    const btn = e.currentTarget;
    btn.disabled = true;
    try { await EG.cloud.wipeCloud(); EG.toast("クラウドのデータを削除しました"); EG.closeDialog(dlg); route(); }
    catch (err) { alert(err.message); }
    finally { btn.disabled = false; }
  };
  $("d-all").onclick = async () => {
    if (!doubleConfirm("クラウドとこの端末のデータをすべて削除して、最初の画面に戻ります（Firebase のプロジェクトは残ります）。")) return;
    try { await EG.cloud.wipeCloud(); await EG.cloud.leave(); } catch (err) { if (!confirm(err.message + "\nこの端末だけ削除しますか？")) return; }
    await EG.wipeLocal();
    location.replace(location.pathname);
  };

  // ページを開いたまま QR の URL が開かれたとき
  window.addEventListener("hashchange", () => { handleJoinHash().then((ok) => ok || route()); });

  // ---------- はじめる ----------
  (async () => {
    await EG.cloudReady;
    // 旧方式（メール＋パスワード）のままの端末などは ゲストにもどす
    // cloud.js を読みこめなかっただけ（ネットが弱い など）のときは ゲストにしない（#50）
    if (EG.mode.get() === "cloud" && EG.cloud && !EG.cloud.isLoggedIn()) EG.mode.set("guest");
    if (sessionStorage.getItem("eg.cloudRestored")) {
      sessionStorage.removeItem("eg.cloudRestored");
      EG.toast("クラウド保存に戻しました（この端末の記録も同期します）");
    }
    if (await handleJoinHash()) return;
    route();
  })();
})();
