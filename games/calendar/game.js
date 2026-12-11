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
    const out = { stamps: [], kka: 0 };
    for (const { d } of EG.save.all(GAME_ID)) {
      if (!d) continue;
      out.stamps = out.stamps.concat(d.stamps || []);
      out.kka = Math.max(out.kka, d.kka || 0);
    }
    out.stamps = [...new Set(out.stamps)].sort().slice(-400);
    return out;
  }
  const save = (s) => EG.save.set(GAME_ID, s);

  // ---- 画面の切りかえ ----
  let screen = "today";
  const header = EG.mountHeader({
    title: "きょうは なんにち？",
    onBack: () => {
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
  function buildCal(T, { tags = {}, stamps = new Set(), onTap, today = true } = {}) {
    const c = el(`<div class="pnl cal${onTap ? " tap" : ""}"><h2>${T.m + 1}がつ<small>${MONTH_EN[T.m]}</small></h2><div class="wk"></div><div class="days"></div></div>`);
    const wk = c.querySelector(".wk"), days = c.querySelector(".days");
    WD.forEach((w) => { const h = el(`<div>${w.kana}<small>${w.k}</small></div>`); h.style.setProperty("--wc", w.c); wk.appendChild(h); });
    for (let i = 0; i < T.first; i++) days.appendChild(el(`<div class="d e"></div>`));
    for (let d = 1; d <= T.days; d++) {
      const w = wdOf(T, d);
      const cell = el(`<div class="d${w === 0 ? " sun" : w === 6 ? " sat" : ""}${today && d === T.d ? " today" : ""}" data-d="${d}">${d}</div>`);
      if (stamps.has(keyOf(T, d))) cell.appendChild(el(`<span class="st">⭐</span>`));
      if (tags[d]) { cell.dataset.tag = tags[d].text; cell.classList.add(tags[d].cls); }
      if (onTap) cell.addEventListener("click", () => onTap(d, cell));
      days.appendChild(cell);
    }
    const rows = Math.ceil((T.first + T.days) / 7);
    while (days.children.length < rows * 7) days.appendChild(el(`<div class="d e"></div>`));
    return c;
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
  function showToday(first) {
    show("today");
    setTitle("きょうは なんにち？");
    const T = now(), w = WD[T.wd], S = load();
    const stamps = new Set(S.stamps);
    const done = stamps.has(T.key);
    const box = el(`<div class="dz"></div>`);
    const cal = buildCal(T, {
      stamps,
      onTap: (d) => { EG.sfx.tap(); ja(`${dateSay(T.m, d)}、${WD[wdOf(T, d)].say}`); },
    });
    const side = el(`<div class="side">
      <div class="pnl card-today">
        <button class="say-btn eg-center" aria-label="もういちど きく">🔊</button>
        <div class="q">きょうは</div>
        <div class="big">${T.m + 1}がつ ${T.d}にち</div>
        <div class="yomi">${dayKana(T.d) ? "（" + dayKana(T.d) + "）" : ""}</div>
        <div class="wdc">${w.yomi}</div>
        <div class="en">${w.en}, ${dateEn(T.m, T.d)}</div>
      </div>
      <div class="btns">
        <button class="big-btn stamp" id="stampBtn"${done ? " disabled" : ""}>${done ? "⭐ きょうは おしたよ" : "⭐ はんこを おす"}</button>
        <button class="big-btn go" id="goBtn">▶ あそぶ</button>
      </div>
    </div>`);
    side.querySelector(".wdc").style.setProperty("--wc", w.c);
    side.querySelector(".say-btn").onclick = () => { EG.sfx.tap(); sayToday(); };
    side.querySelector("#goBtn").onclick = () => { EG.sfx.tap(); showMenu(); };
    side.querySelector("#stampBtn").onclick = (e) => {
      const btn = e.currentTarget;
      const S2 = load();
      if (S2.stamps.includes(T.key)) return;
      S2.stamps.push(T.key);
      save(S2);
      EG.stars.add(GAME_ID);
      btn.disabled = true; btn.textContent = "⭐ きょうは おしたよ";
      const cell = cal.querySelector(`.d[data-d="${T.d}"]`);
      if (cell) cell.appendChild(el(`<span class="st new">⭐</span>`));
      EG.sfx.correct(); EG.sfx.cheer(); EG.confetti(80);
      const n = S2.stamps.filter((k) => k.startsWith(T.key.slice(0, 8))).length;
      setTimeout(() => ja(`はんこ、ぽん！ 今月は、${n}こ目だよ。`), 550);
    };
    box.append(cal, side);
    fits.today.innerHTML = "";
    fits.today.appendChild(box);
    const t = todayTexts(T);
    EG.sayPrefetch([t.ja], "ja");
    EG.sayPrefetch([t.en], "en");
    if (first) EG.wait(400).then(sayToday);
  }

  // ---------- ② あそびを えらぶ ----------
  const MODES = [
    { id: "train", em: "🚃", t: "ようびの でんしゃ", s: "なんようびの つぎ？", c: "#4f8ff7" },
    { id: "kka", em: "🌙☀️", t: "きのう・きょう・あした", s: "あしたは なんようび？", c: "#2ecc71" },
    { id: "find", em: "🔍", t: "カレンダーで さがそう", s: "15にちは どこ？", c: "#ff9f43" },
  ];
  function showMenu() {
    show("menu");
    setTitle("カレンダー");
    const box = el(`<div class="dz"><div class="menu3"></div></div>`);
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
    next();
  }
  function next() {
    if (qi >= ROUND) {
      EG.showReward({ title: "ぜんぶ できたね！", emoji: "📅", onAgain: () => start(mode), onMenu: showMenu, menuLabel: "カレンダーの はじめ" });
      return;
    }
    fits.play.innerHTML = "";
    ({ train, kka, find })[mode]();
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

  // 画面の向きが変わったら作り直す（縦・横で並べ方がちがう）
  window.addEventListener("orientationchange", () => setTimeout(() => {
    if (screen === "today") showToday(false); else if (screen === "menu") showMenu();
  }, 300));

  showToday(true);
})();
