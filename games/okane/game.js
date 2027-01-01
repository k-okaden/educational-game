/* おかね（#81）
 * おかねを しろう／いくら かな？／おみせやさん。
 * レベル：1えん だけ（〜10）／10えん も（〜100、10の かたまり と おなじ かんがえ）。
 * おかねの 絵は 本物の 色・穴・大きさの じゅんに にせた オリジナル（もようは かかない。通貨の 模造に ならないように）。
 * かずは 英語で よむ（ほかの ゲームと おなじ）。
 */
(function () {
  "use strict";
  const GAME_ID = "okane";
  const ROUND = 5; // 1かい ＝ 5もん。シールが 5こで メダル

  const $ = (id) => document.getElementById(id);
  const secs = { menu: $("menu"), play: $("play") };
  const fits = { menu: EG.fit($("menuFit"), { max: 3 }), play: EG.fit($("playFit"), { max: 3 }) };
  const ja = (t) => EG.say(t, "ja");
  const en = (t) => EG.say(t, "en");
  const el = (html) => { const t = document.createElement("template"); t.innerHTML = html.trim(); return t.content.firstChild; };
  const word = (n) => EG.numberWord(n);

  // ---- おかねの 絵 ----
  // r：本物の 大きさの じゅん（500 > 10 > 100 > 5 > 50 > 1）
  const COIN = {
    1: { r: 40, f: ["#f6f6f4", "#c4c4c0"], ink: "#85857f", ja: "1円", name: "しろっぽい ぎんいろ", say: "白っぽい、銀色の、1円" },
    5: { r: 44, f: ["#f4d67c", "#c99a2e"], ink: "#86600f", hole: 11, ja: "5円", name: "きんいろ・まんなかに あな", say: "金色で、まんなかに、あながある、5円" },
    10: { r: 47, f: ["#e3a070", "#a65a2c"], ink: "#6b3413", ja: "10円", name: "ちゃいろっぽい どういろ", say: "茶色っぽい、10円" },
    50: { r: 42, f: ["#f2f2f0", "#b2b2ae"], ink: "#6b6b66", hole: 12, ja: "50円", name: "ぎんいろ・まんなかに あな", say: "銀色で、まんなかに、あながある、50円" },
    100: { r: 45, f: ["#f0f0ee", "#a7a7a3"], ink: "#5c5c58", ja: "100円", name: "ぎんいろ", say: "銀色の、100円" },
    500: { r: 53, f: ["#f2de9c", "#c09e48"], ink: "#775c14", ring: true, ja: "500円", name: "きんいろ・まんなかは ぎんいろ", say: "いちばん大きい、500円" },
  };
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

  // ---- セーブ ----
  function load() {
    const out = { medals: 0, lv: 1 };
    let t = -1;
    for (const { d, t: tt } of EG.save.all(GAME_ID)) {
      if (!d) continue;
      out.medals = Math.max(out.medals, d.medals || 0);
      if ((tt || 0) > t) { t = tt || 0; out.lv = d.lv || 1; }
    }
    return out;
  }
  const save = (s) => EG.save.set(GAME_ID, s);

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
    { id: "count", em: "💴", t: "いくら かな？", s: "かぞえて えらぶ", c: "#4f8ff7" },
    { id: "shop", em: "🏪", t: "おみせやさん", s: "おかねを はらおう", c: "#ff6fa5" },
  ];
  const LEVELS = [
    { lv: 1, t: "1えん だけ", s: "10えん まで" },
    { lv: 2, t: "10えん も", s: "100えん まで" },
  ];
  function showMenu() {
    show("menu");
    setTitle("おかね");
    const S = load();
    const box = el(`<div class="dz col"><div class="mtop"><div class="lvs"></div><div class="medals ${S.medals ? "" : "zero"}">👑 <b>${S.medals}</b></div></div><div class="menu3"></div></div>`);
    LEVELS.forEach((L) => {
      const b = el(`<button class="lvb ${L.lv === S.lv ? "on" : ""}"><span class="lc">${L.lv === 1 ? coinSVG(1, 0.6) : coinSVG(10, 0.6) + coinSVG(1, 0.6)}</span><span><b>${L.t}</b><small>${L.s}</small></span></button>`);
      b.onclick = () => { EG.sfx.tap(); const s = load(); s.lv = L.lv; save(s); showMenu(); ja(L.lv === 1 ? "1円だけで、あそぶよ。" : "10円も、つかうよ。"); };
      box.querySelector(".lvs").appendChild(b);
    });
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
  let mode = null, qi = 0, runId = 0, lv = 1, last = null;
  function start(m) {
    mode = m; qi = 0; runId++; last = null; lv = load().lv;
    show("play");
    setTitle(MODES.find((x) => x.id === m).t);
    next();
  }
  function next() {
    fits.play.innerHTML = "";
    if (mode === "learn") return learn();
    if (qi >= ROUND) return medal();
    ({ count, shop })[mode]();
  }
  const stickersHTML = () => `<div class="pnl stickers">${Array.from({ length: ROUND }, (_, i) => `<span class="${i < qi ? "on" : ""}">${i < qi ? "⭐" : "☆"}</span>`).join("")}</div>`;
  function qbar(box, qHtml, speak) {
    const q = el(`<div class="pnl qbar"><button class="say-btn eg-center" aria-label="もういちど きく">🔊</button><div class="qt">${qHtml}</div></div>`);
    q.querySelector(".say-btn").onclick = () => { EG.sfx.tap(); speak(); };
    box.prepend(q);
  }
  async function correct(box, sayJa, sayEn) {
    const my = runId;
    EG.sfx.cheer(); EG.confetti(70);
    const sl = box.querySelectorAll(".stickers span")[qi];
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
    EG.showReward({ title: "おかね メダル！", emoji: "👑", onAgain: () => start(mode), onMenu: showMenu, menuLabel: "おかねの はじめ" });
  }
  /** きんがく → おかね（おおきい じゅん） */
  const coinsOf = (yen) => { const a = []; for (const v of [500, 100, 50, 10, 5, 1]) while (yen >= v) { a.push(v); yen -= v; } return a; };
  const jaYen = (n) => `${n}円`;
  const enYen = (n) => `${word(n)} yen`;
  function pickAmount(gen) { let v; do v = gen(); while (v === last); last = v; return v; }

  // ---------- ① おかねを しろう ----------
  function learn() {
    const box = el(`<div class="dz learn"><div class="pnl cpnl"><div class="all"></div></div>
      <div class="side"><div class="pnl info"><div class="big"></div><div class="nm">おかねを さわってね</div></div>
      <button class="pnl ten">${coinSVG(1, 0.55)}<b>×10 ＝</b>${coinSVG(10, 0.6)}<small>1えんが 10こで？</small></button></div></div>`);
    qbar(box, "おかねを さわってね", () => ja("お金を、さわってね。"));
    const info = box.querySelector(".info");
    for (const v of [1, 5, 10, 50, 100, 500]) {
      const b = el(`<button class="cbtn">${coinSVG(v, 1.55)}</button>`);
      b.onclick = async () => {
        EG.sfx.pop([1, 5, 10, 50, 100, 500].indexOf(v) * 2);
        info.querySelector(".big").innerHTML = coinSVG(v, 2.2);
        info.querySelector(".nm").innerHTML = `<b>${v}えん</b><small>${COIN[v].name}</small>`;
        info.classList.remove("pop"); void info.offsetWidth; info.classList.add("pop");
        await ja(COIN[v].say + "。");
        en(enYen(v) + ".");
      };
      box.querySelector(".all").appendChild(b);
    }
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
    big.innerHTML = `<div class="ten10">${coinSVG(10, 2.2)}</div>`;
    info.querySelector(".nm").innerHTML = `<b>1えん 10こ ＝ 10えん</b>`;
    EG.sfx.correct();
    await ja("1円が、10こで、10円！");
    en("Ten one-yen coins make ten yen!");
  }

  /** おかねを ならべる（10えん の あと 1えん。タップで かぞえる） */
  function coinRow(host, coins, { s = 1, onTap } = {}) {
    host.innerHTML = "";
    coins.forEach((v, i) => {
      const b = el(`<button class="cbtn" data-v="${v}">${coinSVG(v, s)}<i class="cnt"></i></button>`);
      if (onTap) b.onclick = () => onTap(b, v, i);
      host.appendChild(b);
    });
  }

  // ---------- ② いくら かな？ ----------
  function count() {
    const ans = pickAmount(() => lv === 1 ? EG.randInt(2, 10) : EG.randInt(1, 6) * 10 + EG.randInt(1, 9));
    const coins = lv === 1 ? Array(ans).fill(1) : Array(Math.floor(ans / 10)).fill(10).concat(Array(ans % 10).fill(1)); // 10えん と 1えん だけ
    const speak = async () => { await ja("ぜんぶで、なん円？"); await en("How much money is this?"); };
    const box = el(`<div class="dz pick"><div class="pnl cpnl"><div class="tray"></div><div class="sum"></div></div><div class="ans n3"></div>${stickersHTML()}</div>`);
    qbar(box, "ぜんぶで なんえん？", speak);
    let total = 0;
    const sumEl = box.querySelector(".sum");
    const tray = box.querySelector(".tray");
    const s = coins.length > 12 ? 0.95 : coins.length > 8 ? 1.15 : 1.4;
    tray.classList.toggle("many", coins.length > 8);
    coinRow(tray, coins, {
      s,
      onTap: (b, v) => {
        if (b.classList.contains("done")) return;
        total += v;
        b.classList.add("done");
        b.querySelector(".cnt").textContent = total;
        sumEl.textContent = `${total}えん`;
        EG.sfx.pop(Math.min(11, total % 12));
        en(word(total));
      },
    });
    const max = lv === 1 ? 12 : 99;
    let opts = EG.makeChoices(ans, 3, 1, max);
    if (lv === 2 && ans % 10 && Math.floor(ans / 10) !== ans % 10) { // 23 と 32 の とりちがえも まぜる
      const sw = (ans % 10) * 10 + Math.floor(ans / 10);
      if (!opts.includes(sw)) opts = EG.shuffle([ans, sw, opts.find((x) => x !== ans)]);
    }
    EG.renderChoices(box.querySelector(".ans"), opts, ans, {
      label: (v) => `${v}<small>えん</small>`,
      onCorrect: () => correct(box, jaYen(ans) + "！", enYen(ans) + "!"),
      guide: async (v, n) => {
        if (n === 1) {
          tray.classList.add("hint");
          await ja(lv === 2 ? "10円は、10、20、と かぞえるよ。おかねを さわって、かぞえてみよう。" : "おかねを さわって、かぞえてみよう。");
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
  function shop() {
    const price = pickAmount(() => lv === 1 ? EG.randInt(2, 9) : EG.randInt(1, 4) * 10 + EG.randInt(1, 9));
    const item = EG.shuffle(GOODS.slice())[0];
    // おさいふ：おなじ おかねは かさねて おく（おすと 1こ トレーへ）
    const purse = lv === 1 ? { 1: 10 } : { 10: Math.floor(price / 10) + 1, 1: 9 };
    const speak = async () => { await ja(`${jaYen(price)}です。おさいふから、お金を、トレーに、いれてね。`); await en(`It's ${enYen(price)}.`); };
    const box = el(`<div class="dz shop">
      <div class="srow"><div class="pnl good"><div class="gi">${item}</div><div class="tag">${price}えん</div></div>
        <div class="pnl trayp"><div class="tl">トレー　<b class="tsum">0えん</b></div><div class="tray"></div></div></div>
      <div class="brow"><div class="pnl wallet"><div class="wl">👛<br>おさいふ</div><div class="piles"></div></div>${stickersHTML()}</div></div>`);
    qbar(box, `<span class="pr">${price}えん</span> です<small>おさいふの おかねを おして トレーに いれてね</small>`, speak);
    const trayEl = box.querySelector(".tray"), pilesEl = box.querySelector(".piles"), sumEl = box.querySelector(".tsum");
    let overs = 0, done = false;
    const inTray = () => [...trayEl.children].reduce((a, c) => a + +c.dataset.v, 0);
    const piles = {};
    function paintPile(v) {
      const n = purse[v], b = piles[v];
      b.querySelector(".stack").innerHTML = Array.from({ length: Math.min(n, 4) }, (_, i) => `<span style="--i:${i}">${coinSVG(v, 0.85)}</span>`).join("") || `<span class="empty">${coinSVG(v, 0.85)}</span>`;
      b.querySelector(".pn").textContent = `×${n}`;
      b.classList.toggle("out", !n);
    }
    function paintTray() {
      const t = inTray();
      sumEl.textContent = `${t}えん`;
      sumEl.classList.toggle("over", t > price);
      trayEl.classList.toggle("many", trayEl.children.length > 8);
    }
    async function moved(into) {
      paintTray();
      const t = inTray();
      if (t === price && !done) {
        done = true;
        Object.values(piles).forEach((b) => b.classList.remove("need"));
        EG.sfx.correct();
        return correct(box, "ちょうど！ まいど、ありがとう！", `${enYen(price)}. Thank you!`);
      }
      if (t > price && into) {
        overs++;
        await ja("おおすぎるよ。トレーの お金を さわって、もどしてね。");
        if (overs >= 2 && !done) hint();
      } else en(word(t));
    }
    function hint() { // トレーを からにして、10えん・1えんを いくつ いれるか 見せる
      [...trayEl.children].forEach((c) => { purse[c.dataset.v]++; c.remove(); });
      Object.keys(piles).forEach(paintPile);
      paintTray();
      const tens = Math.floor(price / 10), ones = price % 10;
      if (piles[10] && tens) piles[10].classList.add("need");
      if (piles[1] && (lv === 1 ? price : ones)) piles[1].classList.add("need");
      ja(lv === 2 ? `10円を ${tens}こ、1円を ${ones}こ、いれてね。` : `1円を、${price}こ、いれてね。`);
    }
    for (const v of Object.keys(purse).map(Number).sort((a, b) => b - a)) {
      const b = el(`<button class="pile" data-v="${v}"><span class="stack"></span><b class="pn"></b></button>`);
      piles[v] = b;
      b.onclick = () => {
        if (done || !purse[v]) return;
        purse[v]--;
        paintPile(v);
        EG.sfx.pop(v === 10 ? 7 : 3);
        const c = el(`<button class="cbtn" data-v="${v}">${coinSVG(v, 0.9)}</button>`);
        c.onclick = () => {
          if (done) return;
          c.remove(); purse[v]++; paintPile(v);
          EG.sfx.tap();
          moved(false);
        };
        const after = [...trayEl.children].find((x) => +x.dataset.v < v); // 10えん の あとに 1えん
        trayEl.insertBefore(c, after || null);
        c.classList.add("hop");
        moved(true);
      };
      pilesEl.appendChild(b);
      paintPile(v);
    }
    fits.play.appendChild(box);
    EG.wait(300).then(speak);
  }

  showMenu();
})();
