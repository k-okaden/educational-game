/* カレンダー（#47）：きょうは なんにち？（はんこ）→ ようびの でんしゃ／きのう・きょう・あした／カレンダーで さがそう */
(function () {
  "use strict";
  const GAME_ID = "calendar";
  const ROUND = 5;
  const TAG_UNTIL = 15; // 「きのう・きょう・あした」の札は、15問 正解するまで出す（なれたら消す）

  const $ = (id) => document.getElementById(id);
  const secs = { today: $("today"), menu: $("menu"), play: $("play") };
  const fits = { today: EG.fit($("todayFit"), { max: 3 }), menu: EG.fit($("menuFit"), { max: 3 }), play: EG.fit($("playFit"), { max: 3 }) };

  // ---- 曜日・日付のことば ----
  // getDay() の順（0=日）。色は漢字の意味に合わせる（月=つき むらさき、火=オレンジ、水=あお、木=みどり、金=きいろ、土=ちゃいろ、日=おひさま あか）
  const WD = [
    { k: "日", kana: "にち", yomi: "にちようび", say: "日曜日", en: "Sunday", c: "var(--sun)" },
    { k: "月", kana: "げつ", yomi: "げつようび", say: "月曜日", en: "Monday", c: "var(--mon)" },
    { k: "火", kana: "か", yomi: "かようび", say: "火曜日", en: "Tuesday", c: "var(--tue)" },
    { k: "水", kana: "すい", yomi: "すいようび", say: "水曜日", en: "Wednesday", c: "var(--wed)" },
    { k: "木", kana: "もく", yomi: "もくようび", say: "木曜日", en: "Thursday", c: "var(--thu)" },
    { k: "金", kana: "きん", yomi: "きんようび", say: "金曜日", en: "Friday", c: "var(--fri)" },
    { k: "土", kana: "ど", yomi: "どようび", say: "土曜日", en: "Saturday", c: "var(--sat)" },
  ];
  const TRAIN = [1, 2, 3, 4, 5, 6, 0]; // でんしゃは げつ → にち
  const MONTH_EN = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
  // とくべつな読み方（ついたち・ふつか …）
  const DAY_KANA = { 1: "ついたち", 2: "ふつか", 3: "みっか", 4: "よっか", 5: "いつか", 6: "むいか", 7: "なのか", 8: "ようか", 9: "ここのか", 10: "とおか", 14: "じゅうよっか", 20: "はつか", 24: "にじゅうよっか" };
  const dayKana = (d) => DAY_KANA[d] || "";
  const daySay = (d) => DAY_KANA[d] || d + "日"; // 読み上げ用
  const dateSay = (m, d) => `${m + 1}月${daySay(d)}`;
  const dateEn = (m, d) => `${MONTH_EN[m]} ${d}`;
  const ja = (t) => EG.say(t, "ja");
  const en = (t) => EG.say(t, "en");

  /** 今日（開いたままでも日付が変わったら追いかける） */
  function now() {
    const t = new Date();
    const y = t.getFullYear(), m = t.getMonth(), d = t.getDate();
    return { y, m, d, wd: t.getDay(), first: new Date(y, m, 1).getDay(), days: new Date(y, m + 1, 0).getDate(), key: `${y}-${String(m + 1).padStart(2, "0")}-${String(d).padStart(2, "0")}` };
  }
  const keyOf = (T, d) => `${T.y}-${String(T.m + 1).padStart(2, "0")}-${String(d).padStart(2, "0")}`;
  const wdOf = (T, d) => (T.first + d - 1) % 7;

  // ---- セーブ（はんこ・なれ具合）。ほかの端末の分も まぜる ----
  function load() {
    const out = { stamps: [], emo: {}, kka: 0, bingoWins: 0 };
    for (const { d } of EG.save.all(GAME_ID)) {
      if (!d) continue;
      out.stamps = out.stamps.concat(d.stamps || []);
      Object.assign(out.emo, d.emo || {});
      out.kka = Math.max(out.kka, d.kka || 0);
      out.bingoWins = Math.max(out.bingoWins, d.bingoWins || 0);
    }
    out.stamps = [...new Set(out.stamps)].sort().slice(-400);
    for (const k of Object.keys(out.emo)) if (!out.stamps.includes(k)) delete out.emo[k];
    return out;
  }
  const save = (s) => EG.save.set(GAME_ID, s);

  // ---- 画面の切りかえ ----
  let screen = "today";
  const header = EG.mountHeader({
    title: "きょうは なんにち？",
    onBack: () => {
      if (locked) { if (nudgeStamp) nudgeStamp(true); return false; } // スタンプを おすまで ぬけられない（#83）
      if (screen === "play") { showMenu(); return false; }
      if (screen === "menu") { showToday(false); return false; }
    },
  });
  const setTitle = (t) => { if (header) header.querySelector("h1").textContent = t; };
  function show(name) {
    EG.hush();
    screen = name;
    for (const [k, el] of Object.entries(secs)) el.classList.toggle("eg-hidden", k !== name);
  }
  const el = (html) => { const t = document.createElement("template"); t.innerHTML = html.trim(); return t.content.firstChild; };

  /**
   * 今月のカレンダー
   * @param {{tags?:object, stamps?:Set<string>, onTap?:(d:number, cell:HTMLElement)=>void, today?:boolean}} o
   */
  function buildCal(T, { tags = {}, stamps = new Set(), emo = {}, onTap, today = true, bingo = new Set() } = {}) {
    const c = el(`<div class="pnl cal${onTap ? " tap" : ""}"><h2>${T.m + 1}がつ<small>${MONTH_EN[T.m]}</small></h2><div class="wk"></div><div class="days"></div></div>`);
    const wk = c.querySelector(".wk"), days = c.querySelector(".days");
    WD.forEach((w) => { const h = el(`<div>${w.kana}<small>${w.k}</small></div>`); h.style.setProperty("--wc", w.c); wk.appendChild(h); });
    for (let i = 0; i < T.first; i++) days.appendChild(el(`<div class="d e"></div>`));
    for (let d = 1; d <= T.days; d++) {
      const w = wdOf(T, d);
      const cell = el(`<div class="d${w === 0 ? " sun" : w === 6 ? " sat" : ""}${today && d === T.d ? " today" : ""}" data-d="${d}">${d}</div>`);
      if (stamps.has(keyOf(T, d))) cell.appendChild(el(`<span class="st">${emo[keyOf(T, d)] || "⭐"}</span>`));
      if (bingo.has(d)) cell.classList.add("bingo");
      if (tags[d]) { cell.dataset.tag = tags[d].text; cell.classList.add(tags[d].cls); }
      if (onTap) cell.addEventListener("click", () => onTap(d, cell));
      days.appendChild(cell);
    }
    const rows = Math.ceil((T.first + T.days) / 7);
    while (days.children.length < rows * 7) days.appendChild(el(`<div class="d e"></div>`));
    return c;
  }

  // ---------- はんこビンゴ（#49）：よこ1列＝1週間、たて1列＝その月の同じ曜日 ----------
  function stampLines(T) {
    const lines = [];
    const rows = Math.ceil((T.first + T.days) / 7);
    for (let r = 0; r < rows; r++) {
      const days = [];
      for (let d = 1; d <= T.days; d++) if (Math.floor((T.first + d - 1) / 7) === r) days.push(d);
      lines.push({ id: "r" + r, days, ja: "1週間ビンゴ！", en: "Week bingo!", hint: "1週間" });
    }
    for (let w = 0; w < 7; w++) {
      const days = [];
      for (let d = 1; d <= T.days; d++) if (wdOf(T, d) === w) days.push(d);
      lines.push({ id: "c" + w, days, ja: `${WD[w].say}ビンゴ！`, en: `${WD[w].en} bingo!`, hint: WD[w].say });
    }
    return lines;
  }
  /** そろった列と、ビンゴのマス */
  function bingoOf(T, stamps) {
    const has = (d) => stamps.has(keyOf(T, d));
    const done = stampLines(T).filter((l) => l.days.every(has));
    const cells = new Set();
    done.forEach((l) => l.days.forEach((d) => cells.add(d)));
    return { done, cells };
  }
  /** あと1つで そろう列（残りの1日が これから来る日のとき） */
  function nearBingo(T, stamps) {
    return stampLines(T).filter((l) => {
      const miss = l.days.filter((d) => !stamps.has(keyOf(T, d)));
      return miss.length === 1 && miss[0] > T.d;
    });
  }

  // ---------- ① きょうは なんにち？ ----------
  function todayTexts(T) {
    const w = WD[T.wd];
    return { ja: `今日は、${dateSay(T.m, T.d)}、${w.say}です。`, en: `Today is ${w.en}, ${dateEn(T.m, T.d)}.` };
  }
  async function sayToday() {
    const t = todayTexts(now());
    await ja(t.ja);
    await en(t.en);
  }
  // スタンプ（#58）：すきな えもじを えらんで、カレンダーの きょうの ひにちを おす
  const STAMPS = ["🐶", "🐱", "🐰", "🦁", "🐼", "🦖", "🚃", "🍓", "🍰", "🌈", "⭐", "🦈"];
  const LOGIN = new URLSearchParams(location.search).has("login"); // こどもを えらんだ あとに きた（あそぶ → ゲームの いちらん）
  let pick = null;
  // ログインスタンプ（#83）：おすまでは 🏠 を かくし、もどる（スワイプ）でも ぬけない。しばらく さわらないと 声と光で もういちど さそう
  let locked = false, nudgeStamp = null, remindTimer = 0, lastAct = Date.now();
  function setLock(on) {
    locked = on;
    const hb = header && header.querySelector(".eg-round-btn");
    if (hb) hb.style.visibility = on ? "hidden" : "";
    clearInterval(remindTimer);
    if (on) remindTimer = setInterval(() => { if (locked && Date.now() - lastAct > 10000) { lastAct = Date.now(); nudgeStamp && nudgeStamp(false); } }, 1000);
  }
  document.addEventListener("pointerdown", () => { lastAct = Date.now(); }, true);
  if (LOGIN) {
    history.pushState({ egStamp: 1 }, "");
    addEventListener("popstate", () => {
      if (!locked) { history.back(); return; }
      history.pushState({ egStamp: 1 }, "");
      nudgeStamp && nudgeStamp(true);
    });
  }
  function showToday(first) {
    show("today");
    setTitle("きょうは なんにち？");
    const T = now(), w = WD[T.wd], S = load();
    const stamps = new Set(S.stamps);
    const done = stamps.has(T.key);
    const box = el(`<div class="dz"></div>`);
    const B = bingoOf(T, stamps);
    let busy = false;
    const cal = buildCal(T, {
      stamps, emo: S.emo, bingo: B.cells,
      onTap: (d, cell) => {
        if (d === T.d && !load().stamps.includes(T.key)) { stampToday(cell); return; }
        EG.sfx.tap(); ja(`${dateSay(T.m, d)}、${WD[wdOf(T, d)].say}`);
      },
    });
    const todayCell = cal.querySelector(`.d[data-d="${T.d}"]`);
    const side = el(`<div class="side">
      <div class="pnl card-today">
        <button class="say-btn eg-center" aria-label="もういちど きく">🔊</button>
        <div class="bingo-n"${B.done.length ? "" : " hidden"}>🎉 ビンゴ <b>${B.done.length}</b></div>
        <div class="q">きょうは</div>
        <div class="big">${T.m + 1}がつ ${T.d}にち</div>
        <div class="yomi">${dayKana(T.d) ? "（" + dayKana(T.d) + "）" : ""}</div>
        <div class="wdc">${w.yomi}</div>
        <div class="en">${w.en}, ${dateEn(T.m, T.d)}</div>
      </div>
      <div class="btns">
        <div class="pnl stamps step1"${done ? " hidden" : ""}>
          <div class="st-hint" id="stHint"></div>
          <div class="st-grid">${STAMPS.map((x, i) => `<button class="eg-center" data-e="${x}" aria-label="${x}" style="--i:${i}">${x}</button>`).join("")}</div>
        </div>
        <button class="big-btn go" id="goBtn"${done ? "" : " hidden"}>▶ あそぶ</button>
      </div>
    </div>`);
    const pal = side.querySelector(".stamps"), hint = side.querySelector("#stHint");
    // ① スタンプを えらぶ → ② きょうの ひにちを おす（#69：じゅんばんに ひからせて あんない）
    const HINT1 = `<span class="st-num">1</span>すきな スタンプを えらんでね <span class="st-arrow">👇</span>`;
    const HINT2 = `<span class="st-num">2</span>きょうの ひにちを おしてね <span class="st-arrow land">👈</span><span class="st-arrow port">👆</span>`;
    hint.innerHTML = HINT1;
    let said2 = false;
    // iPad は ページを開いた すぐは 音が出せない（#70）：さいしょに さわったときに「きょうは…」を読む
    let introPending = false;
    const intro = async () => { if (!introPending) return; introPending = false; await sayToday(); };
    const choose = (x, quiet) => {
      pick = x;
      pal.querySelectorAll("button").forEach((b) => b.classList.toggle("on", b.dataset.e === x));
      pal.classList.remove("step1"); pal.classList.add("step2");
      hint.innerHTML = HINT2;
      if (todayCell) {
        todayCell.classList.add("tapme");
        todayCell.querySelectorAll(".ghost, .finger").forEach((n) => n.remove());
        todayCell.append(el(`<span class="st ghost">${x}</span>`), el(`<span class="finger">👆</span>`));
      }
      if (!quiet && !said2) { said2 = true; intro().then(() => { if (!load().stamps.includes(T.key)) ja("今日の、日にちを、押してね。"); }); }
    };
    pal.querySelectorAll("button").forEach((b) => (b.onclick = () => { if (busy) return; EG.sfx.pop(STAMPS.indexOf(b.dataset.e)); choose(b.dataset.e); }));
    if (pick && !done) choose(pick, true);
    setLock(LOGIN && !done);
    nudgeStamp = async (loud) => { // いま やること（①えらぶ ／ ②ひにちを おす）を 光らせて いう
      if (busy || load().stamps.includes(T.key)) return;
      if (!(await EG.audioReady()) && !loud) return;
      const target = pick ? todayCell : pal;
      if (target) { target.classList.remove("nudge", "bounce"); void target.offsetWidth; target.classList.add(pick ? "bounce" : "nudge"); }
      if (!pick) EG.sfx.tap();
      await intro();
      if (busy || load().stamps.includes(T.key)) return;
      if (loud) await ja("スタンプを、押してから、遊ぼうね！");
      ja(pick ? "今日の、日にちを、押してね。" : "好きなスタンプを、選んでね。");
    };
    side.querySelector(".wdc").style.setProperty("--wc", w.c);
    side.querySelector(".say-btn").onclick = () => { EG.sfx.tap(); introPending = false; sayToday(); };
    side.querySelector("#goBtn").onclick = () => {
      EG.sfx.tap();
      if (LOGIN) location.replace("../../index.html"); else showMenu();
    };
    function stampToday(cell) {
      if (busy) return;
      if (!pick) { // まだ えらんでいない：スタンプの ほうを ゆらして、もういちど いう
        EG.sfx.tap();
        pal.classList.remove("nudge"); void pal.offsetWidth; pal.classList.add("nudge");
        intro().then(() => ja("先に、好きなスタンプを、選んでね。"));
        return;
      }
      busy = true;
      introPending = false;
      setLock(false);
      const S2 = load();
      if (S2.stamps.includes(T.key)) return;
      S2.stamps.push(T.key);
      S2.emo[T.key] = pick;
      save(S2);
      EG.stars.add(GAME_ID);
      cell.classList.remove("tapme");
      cell.querySelectorAll(".ghost, .finger").forEach((n) => n.remove());
      cell.appendChild(el(`<span class="st new">${pick}</span>`));
      setTimeout(() => { EG.sfx.pop(0); EG.sfx.pop(7); cell.classList.add("ponned"); }, 330); // スタンプが つく おと「ポン」（こえは ださない）
      pal.hidden = true;
      // ビンゴ？
      const st2 = new Set(S2.stamps);
      const B2 = bingoOf(T, st2);
      const fresh = B2.done.filter((l) => !B.done.some((x) => x.id === l.id));
      (async () => {
        await EG.wait(800);
        EG.confetti(60);
        if (fresh.length) {
          B2.cells.forEach((d) => { const c = cal.querySelector(`.d[data-d="${d}"]`); if (c) c.classList.add("bingo", "bingo-new"); });
          const bn = side.querySelector(".bingo-n");
          bn.hidden = false; bn.querySelector("b").textContent = B2.done.length;
          EG.stars.add(GAME_ID, 3 * fresh.length);
          EG.sfx.fanfare(); EG.sfx.cheer(true); EG.confetti(200);
          for (const l of fresh) { await ja(l.ja); await en(l.en); }
        } else EG.sfx.cheer();
        const go = side.querySelector("#goBtn");
        go.hidden = false; go.classList.add("ready");
      })();
    }
    box.append(cal, side);
    fits.today.innerHTML = "";
    fits.today.appendChild(box);
    const t = todayTexts(T);
    EG.sayPrefetch([t.ja], "ja");
    EG.sayPrefetch([t.en], "en");
    if (!done) EG.sayPrefetch(["好きなスタンプを、選んでね。", "今日の、日にちを、押してね。", "スタンプを、押してから、遊ぼうね！"], "ja");
    const stampHint = () => { if (!pick && !load().stamps.includes(T.key)) ja("好きなスタンプを、選んでね。"); };
    if (first) EG.wait(400).then(async () => {
      if (!(await EG.audioReady())) { // まだ さわっていない：ボタン いがいの ところに さわったら 読む
        introPending = true;
        const any = (e) => {
          if (e.target.closest("button, .cal .d, a")) return;
          document.removeEventListener("pointerdown", any, true);
          if (introPending) setTimeout(() => intro().then(stampHint), 50);
        };
        document.addEventListener("pointerdown", any, true);
        return;
      }
      await sayToday(); stampHint();
    });
  }

  // ---------- ② あそびを えらぶ ----------
  const MODES = [
    { id: "train", em: "🚃", t: "ようびの でんしゃ", s: "なんようびの つぎ？", c: "#4f8ff7" },
    { id: "kka", em: "🌙☀️", t: "きのう・きょう・あした", s: "あしたは なんようび？", c: "#2ecc71" },
    { id: "find", em: "🔍", t: "カレンダーで さがそう", s: "15にちは どこ？", c: "#ff9f43" },
    { id: "bingo", em: "🎉", t: "ようび ビンゴ", s: "そろえて ビンゴ！", c: "#a66cff" },
    { id: "mtrain", em: "🚄", t: "つきの でんしゃ", s: "1がつの つぎ？", c: "#e0607e" },
  ];
  function showMenu() {
    show("menu");
    setTitle("カレンダー");
    const box = el(`<div class="dz"><div class="menu3 five"></div></div>`);
    MODES.forEach((m) => {
      const b = el(`<button class="mcard"><span class="em">${m.em}</span><span><span class="t">${m.t}</span><span class="s" style="display:block">${m.s}</span></span></button>`);
      b.style.setProperty("--mc", m.c);
      b.onclick = () => { EG.sfx.tap(); start(m.id); };
      box.firstChild.appendChild(b);
    });
    fits.menu.innerHTML = "";
    fits.menu.appendChild(box);
  }

  // ---------- あそびの共通 ----------
  let mode = null, qi = 0, lastQ = "";
  function start(m) {
    mode = m; qi = 0; lastQ = "";
    show("play");
    setTitle(MODES.find((x) => x.id === m).t);
    if (m === "bingo") { fits.play.innerHTML = ""; bingoGame(); return; }
    next();
  }
  function next() {
    if (qi >= ROUND) {
      EG.showReward({ title: "ぜんぶ できたね！", emoji: "📅", onAgain: () => start(mode), onMenu: showMenu, menuLabel: "カレンダーの はじめ" });
      return;
    }
    fits.play.innerHTML = "";
    ({ train, kka, find, mtrain })[mode]();
  }
  async function done() {
    EG.stars.add(GAME_ID);
    qi++;
    await EG.wait(700);
    if (screen === "play") next();
  }
  /** 問題の帯（🔊 で もういちど） */
  function qbar(html, speak) {
    const q = el(`<div class="pnl qbar"><button class="say-btn eg-center" aria-label="もういちど きく">🔊</button><div class="qt">${html}</div></div>`);
    q.querySelector("button").onclick = () => { EG.sfx.tap(); speak(); };
    return q;
  }
  function progress() { const p = el(`<div class="prog"><div></div></div>`); EG.renderProgress(p.firstChild, qi, ROUND); return p; }
  const wdLabel = (i) => `${WD[i].k}<small>${WD[i].yomi}</small>`;
  /** 曜日の答えボタンに色をつける */
  function paintWd(ans) { [...ans.children].forEach((b, i) => { b.classList.add("wd"); b.style.setProperty("--wc", WD[ans._vals[i]].c); }); }
  function choices(cls, vals, answer, opt) {
    const a = el(`<div class="ans ${cls}"></div>`);
    a._vals = vals;
    EG.renderChoices(a, vals, answer, opt);
    return a;
  }
  /** answer と ちがう曜日を n こ */
  function otherWd(answer, n) { return EG.shuffle([0, 1, 2, 3, 4, 5, 6].filter((x) => x !== answer)).slice(0, n); }

  // ---------- ③ ようびの でんしゃ ----------
  function train() {
    let pos;
    do { pos = EG.randInt(0, 6); } while (String(pos) === lastQ);
    lastQ = String(pos);
    const ans = TRAIN[pos];
    const useNext = pos > 0 && (pos === 6 || Math.random() < 0.7);
    const ref = useNext ? TRAIN[pos - 1] : TRAIN[pos + 1];
    const qHtml = `${WD[ref].yomi}の ${useNext ? "つぎ" : "まえ"}は なんようび？`;
    const qSay = `${WD[ref].say}の、${useNext ? "次" : "前"}は、何曜日？`;
    const speak = () => ja(qSay);
    const box = el(`<div class="dz col train-l"></div>`);
    const wrap = el(`<div class="train-wrap"><div class="train"></div><div class="rail"></div></div>`);
    const tr = wrap.firstChild;
    tr.appendChild(el(`<div class="car head"><b>🚃</b></div>`));
    let missCar;
    TRAIN.forEach((w, i) => {
      const car = el(i === pos ? `<div class="car miss"><b>？</b></div>` : `<div class="car"><b>${WD[w].k}</b><span>${WD[w].kana}</span></div>`);
      car.style.setProperty("--wc", WD[w].c);
      if (i === pos) missCar = car;
      tr.appendChild(car);
    });
    const opts = EG.shuffle([ans, ...otherWd(ans, 2)]);
    const a = choices("n3", opts, ans, {
      label: wdLabel,
      onCorrect: async () => {
        missCar.className = "car fill";
        missCar.innerHTML = `<b>${WD[ans].k}</b><span>${WD[ans].kana}</span>`;
        await ja(WD[ans].say + "！");
        await en(WD[ans].en + "!");
        tr.classList.add("run");
        EG.sfx.pop(3);
        await EG.wait(1100);
        done();
      },
      onWrong: (v) => ja(WD[v].say),
    });
    paintWd(a);
    box.append(progress(), qbar(qHtml, speak), wrap, a);
    fits.play.appendChild(box);
    EG.sayPrefetch([WD[ans].say + "！"], "ja");
    EG.sayPrefetch([WD[ans].en + "!"], "en");
    EG.wait(300).then(speak);
  }

  // ---------- ⑥ つきの でんしゃ（#53）：12かげつ の でんしゃ。6りょうずつ 見せて、ぬけた つきを えらぶ ----------
  // 色は きせつ（ふゆ あお・はる ピンク・なつ みどり・あき オレンジ）
  const SEASON = (m) => ["#5aa9e6", "#5aa9e6", "#ff8fb1", "#ff8fb1", "#ff8fb1", "#3cbf7a", "#3cbf7a", "#3cbf7a", "#f39c3d", "#f39c3d", "#f39c3d", "#5aa9e6"][m];
  const SEASON_EM = ["⛄", "👹", "🎎", "🌸", "🎏", "☔", "🎋", "🍉", "🎑", "🍠", "🍁", "🎄"];
  const monLabel = (m) => `${m + 1}<small>がつ</small>`;
  function mtrain() {
    let ans;
    do { ans = EG.randInt(0, 11); } while (String(ans) === lastQ);
    lastQ = String(ans);
    const at = EG.randInt(1, 4); // 6りょうの なかで ぬける ばしょ（はしっこは さける）
    const start = (ans - at + 12) % 12;
    const months = Array.from({ length: 6 }, (_, i) => (start + i) % 12);
    const useNext = Math.random() < 0.65;
    const ref = useNext ? (ans + 11) % 12 : (ans + 1) % 12;
    const qHtml = `${ref + 1}がつの ${useNext ? "つぎ" : "まえ"}は なんがつ？`;
    const qSay = `${ref + 1}月の、${useNext ? "次" : "前"}は、何月？`;
    const speak = () => ja(qSay);
    const box = el(`<div class="dz col train-l"></div>`);
    const wrap = el(`<div class="train-wrap"><div class="train mon"></div><div class="rail"></div></div>`);
    const tr = wrap.firstChild;
    tr.appendChild(el(`<div class="car head"><b>🚄</b></div>`));
    let missCar;
    const carHtml = (m) => `<div class="car"><i>${SEASON_EM[m]}</i><b>${m + 1}</b><span>がつ</span></div>`;
    months.forEach((m) => {
      const car = el(m === ans ? `<div class="car miss"><b>？</b></div>` : carHtml(m));
      car.style.setProperty("--wc", SEASON(m));
      if (m === ans) missCar = car;
      tr.appendChild(car);
    });
    const others = EG.shuffle([(ans + 1) % 12, (ans + 11) % 12, (ans + 2) % 12, (ans + 10) % 12]).slice(0, 2); // ちかい つきで まよわせる
    const opts = EG.shuffle([ans, ...others]);
    const a = choices("n3", opts, ans, {
      label: monLabel,
      onCorrect: async () => {
        missCar.className = "car fill";
        missCar.innerHTML = `<i>${SEASON_EM[ans]}</i><b>${ans + 1}</b><span>がつ</span>`;
        await ja(`${ans + 1}月！`);
        await en(MONTH_EN[ans] + "!");
        tr.classList.add("run");
        EG.sfx.pop(3);
        await EG.wait(1100);
        done();
      },
      onWrong: (v) => ja(`${v + 1}月`),
    });
    [...a.children].forEach((b, i) => { b.classList.add("wd"); b.style.setProperty("--wc", SEASON(opts[i])); });
    box.append(progress(), qbar(qHtml, speak), wrap, a);
    fits.play.appendChild(box);
    EG.sayPrefetch([`${ans + 1}月！`], "ja");
    EG.sayPrefetch([MONTH_EN[ans] + "!"], "en");
    EG.wait(300).then(speak);
  }

  // ---------- ④ きのう・きょう・あした ----------
  const KKA = {
    y: { kana: "きのう", say: "昨日", en: "Yesterday", be: "was", off: -1 },
    t: { kana: "きょう", say: "今日", en: "Today", be: "is", off: 0 },
    m: { kana: "あした", say: "明日", en: "Tomorrow", be: "is", off: 1 },
  };
  function kka() {
    const T = now(), S = load();
    // 今月のカレンダーで見える日だけ聞く（月の終わり・はじめは、となりの月を聞かない）
    const types = [];
    for (const k of ["y", "t", "m"]) {
      const d = T.d + KKA[k].off;
      if (d < 1 || d > T.days) continue;
      types.push(k + "w");
      if (k !== "t") types.push(k + "d");
    }
    let type;
    do { type = types[EG.randInt(0, types.length - 1)]; } while (type === lastQ && types.length > 1);
    lastQ = type;
    const K = KKA[type[0]], isWd = type[1] === "w";
    const day = T.d + K.off, w = wdOf(T, day);
    const qHtml = `<em>${K.kana}</em>は<br>${isWd ? "なんようび" : "なんにち"}？`;
    const qSay = `${K.say}は、${isWd ? "何曜日" : "何日"}？`;
    const speak = () => ja(qSay);
    const showTags = S.kka < TAG_UNTIL;
    const tags = {};
    if (showTags) {
      if (T.d > 1) tags[T.d - 1] = { text: "きのう", cls: "yes" };
      tags[T.d] = { text: "きょう", cls: "today" };
      if (T.d < T.days) tags[T.d + 1] = { text: "あした", cls: "tom" };
    }
    const box = el(`<div class="dz"></div>`);
    const cal = buildCal(T, { tags });
    const side = el(`<div class="side stack"></div>`);
    side.appendChild(qbar(qHtml, speak));
    if (showTags) side.appendChild(el(`<div class="labels"><div>きのう<small>🌙</small></div><div class="k">きょう<small>☀️</small></div><div>あした<small>🌅</small></div></div>`));
    const okJa = `${K.say}は、${isWd ? WD[w].say : daySay(day)}！`;
    const okEn = isWd ? `${K.en} ${K.be} ${WD[w].en}!` : `${K.en} ${K.be} ${dateEn(T.m, day)}!`;
    const onCorrect = async () => {
      const cell = cal.querySelector(`.d[data-d="${day}"]`);
      if (cell) cell.classList.add("hit");
      const S2 = load(); S2.kka++; save(S2);
      await ja(okJa);
      await en(okEn);
      done();
    };
    let a;
    if (isWd) {
      a = choices("n2", EG.shuffle([w, ...otherWd(w, 3)]), w, { label: wdLabel, onCorrect, onWrong: (v) => ja(WD[v].say) });
      paintWd(a);
    } else {
      const set = new Set([day]);
      for (const dd of EG.shuffle([-2, -1, 1, 2])) { if (set.size >= 3) break; const v = day + dd; if (v >= 1 && v <= T.days) set.add(v); }
      const vals = [...set].sort((x, y) => x - y);
      a = choices("n3", vals, day, { label: (v) => `${v}<small>${dayKana(v) || "にち"}</small>`, onCorrect, onWrong: (v) => ja(daySay(v)) });
      [...a.children].forEach((b) => b.classList.add("num"));
    }
    side.append(a, progress());
    box.append(cal, side);
    fits.play.appendChild(box);
    EG.sayPrefetch([okJa], "ja");
    EG.sayPrefetch([okEn], "en");
    EG.wait(300).then(speak);
  }

  // ---------- ⑤ カレンダーで さがそう ----------
  function find() {
    const T = now();
    // 4問に1問くらい「◯ようびは なんかい ある？」
    if (qi > 0 && Math.random() < 0.25 && lastQ !== "count") return countWd(T);
    let d;
    do { d = EG.randInt(1, T.days); } while (String(d) === lastQ);
    lastQ = String(d);
    const qHtml = `<em>${d}にち</em>${dayKana(d) ? `<small style="display:block;font-size:22px;color:var(--ink-soft)">（${dayKana(d)}）</small>` : ""}は どこ？`;
    const qSay = `${daySay(d)}は、どこかな？`;
    const speak = () => ja(qSay);
    let locked = false;
    const box = el(`<div class="dz"></div>`);
    const cal = buildCal(T, {
      today: false,
      onTap: async (v, cell) => {
        if (locked) return;
        if (v !== d) { cell.classList.remove("miss"); void cell.offsetWidth; cell.classList.add("miss"); EG.sfx.wrong(); ja(daySay(v)); return; }
        locked = true;
        cell.classList.add("hit");
        EG.sfx.correct(); EG.sfx.cheer();
        await EG.wait(EG.settings.cheer && EG.settings.sound ? 550 : 0);
        await ja(`${daySay(d)}、${WD[wdOf(T, d)].say}！`);
        await en(`${dateEn(T.m, d)}, ${WD[wdOf(T, d)].en}!`);
        done();
      },
    });
    const side = el(`<div class="side stack"></div>`);
    side.append(qbar(qHtml, speak), el(`<div class="pnl" style="flex:1;display:flex;align-items:center;justify-content:center;font-size:30px;font-weight:900;color:var(--ink-soft);text-align:center;line-height:1.5">👈 カレンダーを<br>タップしてね</div>`), progress());
    box.append(cal, side);
    fits.play.appendChild(box);
    EG.sayPrefetch([`${daySay(d)}、${WD[wdOf(T, d)].say}！`], "ja");
    EG.sayPrefetch([`${dateEn(T.m, d)}, ${WD[wdOf(T, d)].en}!`], "en");
    EG.wait(300).then(speak);
  }
  function countWd(T) {
    lastQ = "count";
    const w = EG.randInt(0, 6);
    const list = [];
    for (let d = 1; d <= T.days; d++) if (wdOf(T, d) === w) list.push(d);
    const n = list.length; // 4 か 5
    const qHtml = `<span style="color:${WD[w].c}">${WD[w].yomi}</span>は<br>なんかい ある？`;
    const qSay = `${WD[w].say}は、何回ある？`;
    const speak = () => ja(qSay);
    const box = el(`<div class="dz"></div>`);
    const cal = buildCal(T, { today: false });
    const side = el(`<div class="side stack"></div>`);
    const a = choices("n3", [3, 4, 5], n, {
      label: (v) => `${v}<small>かい</small>`,
      onCorrect: async () => {
        for (let i = 0; i < list.length; i++) {
          const cell = cal.querySelector(`.d[data-d="${list[i]}"]`);
          cell.classList.add("cnt");
          cell.appendChild(el(`<span class="n">${i + 1}</span>`));
          EG.sfx.pop(i);
          await en(EG.numberWord(i + 1));
        }
        await ja(`${WD[w].say}は、${n}回！`);
        done();
      },
      onWrong: () => ja("カレンダーで、数えてみよう"),
    });
    [...a.children].forEach((b) => b.classList.add("num"));
    side.append(qbar(qHtml, speak), a, progress());
    box.append(cal, side);
    fits.play.appendChild(box);
    EG.sayPrefetch(list.map((_, i) => EG.numberWord(i + 1)), "en");
    EG.sayPrefetch([`${WD[w].say}は、${n}回！`], "ja");
    EG.wait(300).then(speak);
  }

  // ---------- ⑥ ようび ビンゴ（#49）：3×3（まんなか FREE）。呼ばれた曜日をタップ。1列そろえば ビンゴ ----------
  const LINES = [[0, 1, 2], [3, 4, 5], [6, 7, 8], [0, 3, 6], [1, 4, 7], [2, 5, 8], [0, 4, 8], [2, 4, 6]];
  const LV_NAME = ["", "にほんご", "えいご", "なぞなぞ"];
  function bingoGame() {
    const S = load();
    const lv = Math.min(3, 1 + Math.floor((S.bingoWins || 0) / 2)); // 2回ビンゴしたら つぎのレベル
    const T = now();
    // 7つの曜日＋1つ だぶり を まぜて、まんなかは FREE
    const vals = EG.shuffle([0, 1, 2, 3, 4, 5, 6, EG.randInt(0, 6)]);
    vals.splice(4, 0, -1);
    const marked = vals.map((v) => v === -1);
    let call = -1, lastCall = -1, busy = false, over = false;

    const box = el(`<div class="dz bingo-l"></div>`);
    const panel = el(`<div class="pnl call">
      <div class="lv">レベル ${lv}・${LV_NAME[lv]}</div>
      <button class="say-btn eg-center" aria-label="もういちど きく">🔊</button>
      <div class="ct"></div>
      <div class="hint">${lv === 3 ? "こたえの ようびを タップ！" : "おなじ ようびを タップ！"}</div>
    </div>`);
    const card = el(`<div class="pnl bcard"></div>`);
    const cells = vals.map((v, i) => {
      const c = el(v === -1 ? `<div class="bc free mk"><b>⭐</b><span>FREE</span></div>` : `<button class="bc"><b>${WD[v].k}</b><span>${WD[v].yomi}</span></button>`);
      if (v !== -1) c.style.setProperty("--wc", WD[v].c);
      if (v !== -1) c.addEventListener("click", () => tapCell(i, c));
      card.appendChild(c);
      return c;
    });
    box.append(panel, card);
    fits.play.appendChild(box);

    /** 呼ぶことば：{ show, say(), after() } */
    function callOf(w) {
      if (lv === 1) return { show: `${WD[w].yomi}！`, say: () => ja(`${WD[w].say}！`) };
      if (lv === 2) return { show: `${WD[w].en}!`, say: () => en(`${WD[w].en}!`) };
      // なぞなぞ：きょう・あした・きのう（その曜日のときだけ）か、◯ようびの つぎ／まえ
      const rel = [["きょう", "今日", 0], ["あした", "明日", 1], ["きのう", "昨日", -1]].filter(([, , o]) => (T.wd + o + 7) % 7 === w);
      if (rel.length && Math.random() < 0.4) { const [k, j] = rel[0]; return { show: `${k}の ようび！`, say: () => ja(`${j}の曜日！`) }; }
      const pos = TRAIN.indexOf(w);
      if (Math.random() < 0.6) { const ref = TRAIN[(pos + 6) % 7]; return { show: `${WD[ref].yomi}の つぎ！`, say: () => ja(`${WD[ref].say}の、次！`) }; }
      const ref = TRAIN[(pos + 1) % 7];
      return { show: `${WD[ref].yomi}の まえ！`, say: () => ja(`${WD[ref].say}の、前！`) };
    }
    let cur = null;
    function nextCall() {
      const left = [...new Set(vals.filter((v, i) => !marked[i]))];
      const pool = left.length > 1 ? left.filter((v) => v !== lastCall) : left;
      call = lastCall = pool[EG.randInt(0, pool.length - 1)];
      cur = callOf(call);
      const ct = panel.querySelector(".ct");
      ct.textContent = cur.show;
      ct.classList.remove("pop"); void ct.offsetWidth; ct.classList.add("pop");
      EG.sayPrefetch([`${WD[call].say}！`], "ja");
      EG.sayPrefetch([`${WD[call].en}!`], "en");
      EG.wait(250).then(() => cur.say());
    }
    panel.querySelector(".say-btn").onclick = () => { EG.sfx.tap(); if (cur) cur.say(); };

    async function tapCell(i, c) {
      if (busy || over || marked[i]) return;
      const v = vals[i];
      if (v !== call) {
        c.classList.remove("miss"); void c.offsetWidth; c.classList.add("miss");
        EG.sfx.wrong();
        ja(WD[v].say);
        return;
      }
      busy = true;
      marked[i] = true;
      c.classList.add("mk");
      EG.sfx.correct(); EG.sfx.cheer();
      await EG.wait(EG.settings.cheer && EG.settings.sound ? 550 : 0);
      await ja(`${WD[v].say}！`);
      if (lv > 1) await en(`${WD[v].en}!`);
      const win = LINES.filter((l) => l.every((k) => marked[k]));
      if (win.length) {
        over = true;
        win.forEach((l) => l.forEach((k) => cells[k].classList.add("win")));
        EG.sfx.fanfare(); EG.confetti(150);
        await ja("ビンゴ！");
        await en("Bingo!");
        const S2 = load(); S2.bingoWins = (S2.bingoWins || 0) + 1; save(S2);
        EG.stars.add(GAME_ID, 3);
        await EG.wait(900);
        if (screen !== "play") return;
        const up = Math.min(3, 1 + Math.floor(S2.bingoWins / 2)) > lv;
        EG.showReward({ title: up ? "ビンゴ！ レベル アップ！" : "ビンゴ！", emoji: "🎉", onAgain: () => start("bingo"), onMenu: showMenu, menuLabel: "カレンダーの はじめ" });
        return;
      }
      busy = false;
      nextCall();
    }
    nextCall();
  }

  // 画面の向きが変わったら作り直す（縦・横で並べ方がちがう）
  window.addEventListener("orientationchange", () => setTimeout(() => {
    if (screen === "today") showToday(false); else if (screen === "menu") showMenu();
  }, 300));

  showToday(true);
})();
