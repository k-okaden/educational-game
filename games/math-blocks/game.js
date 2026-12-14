/*
 * けいさんブロック：たしざん・ひきざん・かけざん・わりざん
 * URL の ?op=add / sub / mul / div で切りかえる（registry.js で別々のカードとして登録）
 */
(function () {
  "use strict";
  const ROUND = 5;
  const params = new URLSearchParams(location.search);
  const OP = ["add", "sub", "mul", "div"].includes(params.get("op")) ? params.get("op") : "add";

  /*
   * 出題の設定。レベルを増やしたいときはここに足すだけ。
   *  gen()   : { a, b, answer } を返す
   *  hint    : "always" ならブロックをいつも見せる / "button" ならヒントボタンで見せる
   *            / "deal" はブロックとおさらは見せて、くばるのは「くばる」ボタンを押したとき（わりざん）
   *  max     : 答えの選択肢の上限
   * レベルどうしで出る数が重ならないように下限も決める（#16）
   */
  const CONFIG = {
    add: {
      title: "たしざん", sym: "+", word: "plus", lead: "あわせて いくつ？",
      levels: [
        { label: "5まで", icon: "🟦🟧", hint: "button", max: 6, gen: () => genAdd(2, 5) },
        { label: "10まで", icon: "🟦🟦🟧", hint: "button", max: 12, gen: () => genAdd(6, 10) },
        { label: "20まで", icon: "🔟➕", hint: "button", max: 22, gen: () => genAdd(11, 20) },
        { label: "100まで", icon: "💯", hint: "button", max: 100, gen: () => genAdd(21, 100) },
      ],
    },
    sub: {
      title: "ひきざん", sym: "−", word: "minus", lead: "のこりは いくつ？",
      levels: [
        { label: "5まで", icon: "🟦❌", hint: "button", max: 5, gen: () => genSub(2, 5) },
        { label: "10まで", icon: "🟦🟦❌", hint: "button", max: 10, gen: () => genSub(6, 10) },
        { label: "20まで", icon: "🔟➖", hint: "button", max: 20, gen: () => genSub(11, 20) },
        { label: "100まで", icon: "💯", hint: "button", max: 100, gen: () => genSub(21, 100) },
      ],
    },
    mul: {
      title: "かけざん", sym: "×", word: "times", lead: "ぜんぶで いくつ？",
      levels: [
        { label: "1〜3のだん", icon: "🟦🟦", hint: "button", max: 20, gen: () => genMul(1, 3, 5) },
        { label: "4・5のだん", icon: "🟦🟦🟦", hint: "button", max: 50, gen: () => genMul(4, 5, 9) },
        { label: "6〜10のだん", icon: "🧮", hint: "button", max: 100, gen: () => genMul(6, 10, 10) },
      ],
    },
    div: {
      title: "わりざん", sym: "÷", word: "divided by", lead: "おなじ かずずつ わけると？",
      levels: [
        { label: "10まで", icon: "🍪🍽", hint: "deal", max: 10, gen: () => genDiv(2, 10, 5) },
        { label: "20まで", icon: "🍪🍽🍽", hint: "deal", max: 12, gen: () => genDiv(11, 20, 5) },
        { label: "100まで", icon: "💯", hint: "button", max: 12, gen: () => genDiv(21, 100, 10) },
      ],
    },
  }[OP];
  EG.mathConfig = CONFIG; // テスト・デバッグ用

  function genAdd(lo, hi) {
    const sum = EG.randInt(lo, hi);
    const a = sum > 20 ? EG.randInt(2, sum - 2) : EG.randInt(1, sum - 1);
    return { a, b: sum - a, answer: sum };
  }
  function genSub(lo, hi) {
    const a = EG.randInt(lo, hi);
    const b = a > 20 ? EG.randInt(2, a - 1) : EG.randInt(1, a);
    return { a, b, answer: a - b };
  }
  // 日本式：a × b は「a こずつ が b つぶん」（a = だん）
  function genMul(aLo, aHi, bMax) {
    const a = EG.randInt(aLo, aHi), b = EG.randInt(1, bMax);
    return { a, b, answer: a * b };
  }
  // わりざん：a こを b つに おなじ数ずつ わける（あまりなし）
  function genDiv(lo, hi, bMax) {
    for (let i = 0; i < 200; i++) {
      const b = EG.randInt(2, bMax), c = EG.randInt(1, 10), a = b * c;
      if (a >= lo && a <= hi) return { a, b, answer: c };
    }
    return { a: lo % 2 ? lo + 1 : lo, b: 2, answer: (lo % 2 ? lo + 1 : lo) / 2 };
  }

  const $ = (id) => document.getElementById(id);
  const menu = $("menu"), play = $("play"), eq = $("eq"), word = $("word"), choicesEl = $("choices"), progressEl = $("progress");
  const GAME_ID = OP;
  const phrase = (q) => `${EG.numberWord(q.a)} ${CONFIG.word} ${EG.numberWord(q.b)}`;
  let level = null, qIndex = 0, lastKey = "";
  let retry = []; // まちがえた問題に にた問題（さいごに もういちど。#51）
  // 画面に合わせて拡大・縮小（スクロールしない）
  EG.fit($("menu-fit"), { fill: true });
  const stageBox = $("stage");
  const stage = EG.fit(stageBox, { max: 3 });
  const BLOCK = 44; // ブロックの基本の大きさ（EG.fit で画面に合わせて拡大される）
  const SMALL = 24; // 10のぼう のとき
  const MID = 32; // 20まで で 10のぼう を つかうとき（1こずつ かぞえる。#65）

  document.title = CONFIG.title;
  EG.mountHeader({
    title: CONFIG.title,
    onBack: () => {
      if (!play.classList.contains("eg-hidden")) { showMenu(); return false; }
    },
  });

  // ---- メニュー ----
  $("lead").textContent = CONFIG.lead;
  $("levels").style.gridTemplateColumns = `repeat(${CONFIG.levels.length}, minmax(0, 1fr))`;
  CONFIG.levels.forEach((lv, i) => {
    const b = document.createElement("button");
    b.className = "eg-btn";
    b.innerHTML = `<span class="e">${lv.icon}</span>${lv.label}<small>${"⭐".repeat(i + 1)}</small>`;
    b.onclick = () => { EG.sfx.tap(); start(lv); };
    $("levels").appendChild(b);
  });

  function showMenu() {
    speechSynthesis?.cancel?.();
    play.classList.add("eg-hidden");
    menu.classList.remove("eg-hidden");
    play.querySelectorAll(".hint-btn").forEach((x) => x.remove());
  }
  function start(lv) {
    level = lv; qIndex = 0; retry = [];
    menu.classList.add("eg-hidden");
    play.classList.remove("eg-hidden");
    next();
  }

  function newQuestion() {
    let q, tries = 0;
    do { q = level.gen(); tries++; } while (`${q.a},${q.b}` === lastKey && tries < 20);
    lastKey = `${q.a},${q.b}`;
    return q;
  }

  /** にた問題：たしざんは 入れかえ（2+3 → 3+2）、ほかは おなじレベルの べつの問題 */
  function similar(q) {
    if (OP === "add" && q.a !== q.b) return { a: q.b, b: q.a, answer: q.answer };
    return newQuestion();
  }

  // ---- 出題 ----
  function next() {
    let q, again = false;
    if (qIndex >= ROUND && retry.length) { q = retry.shift(); again = true; lastKey = `${q.a},${q.b}`; }
    else if (qIndex >= ROUND) {
      EG.showReward({ title: "ぜんぶ できたね！", emoji: "🏆", onAgain: () => start(level), onMenu: showMenu, menuLabel: CONFIG.title + "の はじめ" });
      return;
    }
    EG.renderProgress(progressEl, Math.min(qIndex, ROUND), ROUND);
    if (!q) q = newQuestion();
    word.textContent = again ? "もういちど！" : "";
    eq.innerHTML = `<span class="a">${q.a}</span><span>${CONFIG.sym}</span><span class="b">${q.b}</span><span>=</span><span class="q">?</span>`;

    const speakQ = () => EG.say(phrase(q));
    // 正解したあとに読む文・とびかぞえの数を 先に用意（Azure のとき 間があかないように。#39）
    EG.sayPrefetch([`${phrase(q)} equals ${EG.numberWord(q.answer)}!`], "en");
    if (OP === "mul") EG.sayPrefetch(Array.from({ length: q.b }, (_, r) => EG.numberWord(q.a * (r + 1))), "en", { speed: 1.4 });
    eq.onclick = speakQ;

    const view = drawers[OP](q);
    tapCount.reset();
    // まえの もんだいの ヒント／くばる ボタンが のこらないように（メニューに もどって また はじめたとき 2つになっていた。#68）
    play.querySelectorAll(".hint-btn").forEach((x) => x.remove());
    if (level.hint === "button") {
      stageBox.classList.add("eg-hidden");
      const hb = document.createElement("button");
      hb.className = "eg-btn hint-btn";
      hb.textContent = "💡 ヒント";
      hb.onclick = () => { EG.sfx.tap(); stageBox.classList.remove("eg-hidden"); hb.remove(); view.cleanup = null; view.reveal?.(); };
      stageBox.after(hb);
      view.cleanup = () => hb.remove();
    } else if (level.hint === "deal") {
      // わりざん：ブロックの山と空のおさらだけ見せる。くばるのは ボタンを押したときだけ（#19）
      stageBox.classList.remove("eg-hidden");
      const hb = document.createElement("button");
      hb.className = "eg-btn hint-btn deal";
      hb.textContent = "🍪 くばる";
      hb.onclick = () => { EG.sfx.tap(); hb.remove(); view.cleanup = null; view.reveal?.(); };
      stageBox.after(hb);
      view.cleanup = () => hb.remove();
    } else {
      stageBox.classList.remove("eg-hidden");
      view.reveal?.();
    }
    if (again) EG.say("もういちど、やってみよう", "ja").then(speakQ); else speakQ();

    // まちがえたら：1かいめは ヒントを出して かぞえるよう さそう、2かいめは いっしょに こたえまで（#51）
    let celebrated = false;
    const showHint = () => {
      if (stageBox.classList.contains("eg-hidden") || view.cleanup) {
        stageBox.classList.remove("eg-hidden");
        view.cleanup?.();
        view.cleanup = null;
        view.reveal?.();
      }
    };
    const guide = async (v, n) => {
      if (n === 1) {
        // 1かいめ：じぶんで ブロックを タッチして かぞえてもらう（#59）。ブロックが ゆれて さわる ところを おしえる
        showHint();
        tapCount.reset();
        word.textContent = "👆 ブロックを タッチして かぞえてみよう";
        const els = [...stage.querySelectorAll(".eg-rod, .eg-block")].filter((el) => !el.classList.contains("gone") && el.style.visibility !== "hidden" && (el.classList.contains("eg-rod") || !el.closest(".eg-rod")));
        if (!els.length) { // ひきざんで ぜんぶ なくなるとき（こたえ 0）は かぞえる ブロックが ない
          word.textContent = "👀 のこりは いくつかな？ よく みてね";
          await EG.say("残りは いくつかな？ よく見てね。", "ja");
          return;
        }
        els.forEach((el) => el.classList.add("wiggle"));
        setTimeout(() => els.forEach((el) => el.classList.remove("wiggle")), 2400);
        await EG.say("ブロックを タッチして、かぞえてみよう。", "ja");
        return;
      }
      showHint();
      tapCount.off();
      word.textContent = "いっしょに かぞえよう";
      await EG.say("いっしょに かぞえよう", "ja");
      await view.celebrate();
      celebrated = true;
    };

    const max = Math.max(level.max, q.answer + 2);
    EG.renderChoices(choicesEl, EG.makeChoices(q.answer, 3, 0, max), q.answer, {
      guide,
      onCorrect: async (v, b, { firstTry } = {}) => {
        tapCount.off();
        view.cleanup?.();
        stageBox.classList.remove("eg-hidden");
        const qEl = eq.querySelector(".q");
        qEl.textContent = q.answer;
        qEl.classList.add("done");
        if (!celebrated) await view.celebrate();
        word.textContent = `${phrase(q)} = ${EG.numberWord(q.answer)}`;
        await EG.say(`${phrase(q)} equals ${EG.numberWord(q.answer)}!`);
        EG.confetti(60);
        EG.stars.add(GAME_ID);
        if (!firstTry && !again && retry.length < 2) retry.push(similar(q));
        if (!again) qIndex++;
        EG.renderProgress(progressEl, Math.min(qIndex, ROUND), ROUND);
        await EG.wait(1000);
        next();
      },
    });
  }

  /**
   * ブロックを タップして かぞえる（#52）：おした じゅんに 1, 2, 3…（10のぼうは +10）。
   * こたえの ボタンとは べつで、せいかい・まちがいには かんけいしない。おなじ ブロックは 1かいだけ
   */
  const tapCount = (() => {
    let n = 0, on = true, seen = new WeakSet(), inRod = new WeakMap(), fullOnce = false;
    const live = (b) => !b.classList.contains("gone") && b.style.visibility !== "hidden";
    stageBox.addEventListener("pointerdown", (e) => {
      if (!on || stageBox.classList.contains("eg-hidden")) return;
      let rod = e.target.closest(".eg-rod");
      // ぼうは 中の ブロックを 1こずつ（下から じゅんに）かぞえる。20まで は メーター、100まで は ぼうの上の かず が たまる（#65）
      if (rod && stage.contains(rod)) {
        const b = [...rod.querySelectorAll(".eg-block")].find((x) => live(x) && !seen.has(x));
        if (!b) return;
        seen.add(b);
        n += 1;
        const k = (inRod.get(rod) || 0) + 1; inRod.set(rod, k);
        b.classList.remove("tapped"); void b.offsetWidth; b.classList.add("tapped", "counted");
        b.innerHTML = `<span class="num">${n}</span>`;
        EG.rodMeter(rod, k);
        if (!rod._meter) {
          const t = rod.querySelector(".rod-n") || rod.appendChild(Object.assign(document.createElement("span"), { className: "rod-n" }));
          t.textContent = k;
          rod.classList.toggle("full", k === 10);
        }
        EG.sfx.pop(Math.min(n, 20));
        word.textContent = `${n}  ${EG.numberWord(n)}`;
        EG.say(EG.numberWord(n), "en", { speed: 1.4 });
        if (k === 10) {
          word.textContent = `${n}  ${EG.numberWord(n)}　ぼうの なかは 10こ！`;
          // ことばで いうのは その もんだいで さいしょの 1本だけ（ぼうが たくさん あるとき くりかえさない）
          const first = !fullOnce; fullOnce = true;
          setTimeout(() => { EG.sfx.correct(); if (first) EG.say("棒の中は、10個！", "ja", { interrupt: false }).then(() => EG.say("ten!", "en", { interrupt: false })); }, 400);
        }
        return;
      }
      const el = e.target.closest(".eg-block");
      if (!el || !stage.contains(el) || seen.has(el) || el.classList.contains("gone") || el.style.visibility === "hidden") return;
      seen.add(el);
      n += 1;
      el.classList.remove("tapped"); void el.offsetWidth; el.classList.add("tapped", "counted");
      el.innerHTML = `<span class="num">${n}</span>`;
      EG.sfx.pop(Math.min(n, 20));
      word.textContent = `${n}  ${EG.numberWord(n)}`;
      EG.say(EG.numberWord(n), "en", { speed: 1.4 });
    });
    return {
      reset() {
        n = 0; on = true; seen = new WeakSet(); inRod = new WeakMap(); fullOnce = false;
        stage.querySelectorAll(".eg-rod.full").forEach((r) => r.classList.remove("full"));
        stage.querySelectorAll(".counted").forEach((el) => el.classList.remove("counted"));
        stage.querySelectorAll(".eg-rod").forEach((r) => EG.rodMeter(r, 0));
        stage.querySelectorAll(".eg-block > .num, .eg-rod > .rod-n").forEach((t) => t.remove());
      },
      off() { on = false; },
    };
  })();

  const div = (cls) => Object.assign(document.createElement("div"), { className: cls || "" });
  /** 10のぼう・ばらを 1つずつ光らせる（大きい数のとき。読み上げはしない） */
  async function flashAll(els, ms = 70) {
    for (let i = 0; i < els.length; i++) {
      els[i].classList.remove("tapped"); void els[i].offsetWidth; els[i].classList.add("tapped");
      EG.sfx.pop(i);
      await EG.wait(ms);
    }
  }

  // ---- ブロックの見せ方（演算ごと） ----
  const drawers = {
    // たしざん：青と橙の2つのかたまり → 正解したら1つにがったい（100までは 10のぼう。ばらが10こになったら ぼう1本に）
    add(q) {
      stage.innerHTML = "";
      const big = q.answer > 20;
      const row = div("stage-row");
      const ga = div(), gb = div();
      row.append(ga, Object.assign(div("op"), { textContent: "+" }), gb);
      stage.appendChild(row);
      if (big) {
        EG.renderTens(ga, EG.tensOf(q.a, "a"), { size: SMALL });
        EG.renderTens(gb, EG.tensOf(q.b, "b"), { size: SMALL });
      } else if (q.a >= 10 || q.b >= 10) {
        // 20まで でも 10 を こえたら 10のぼう＋ばら。ぼうの 中も 1こずつ かぞえられる（#65）
        EG.renderTens(ga, EG.tensOf(q.a, "a"), { size: MID, meter: true });
        EG.renderTens(gb, EG.tensOf(q.b, "b"), { size: MID, meter: true, stagger: 60 });
      } else {
        EG.renderBlocks(ga, [{ count: q.a, color: "a" }], { size: BLOCK });
        EG.renderBlocks(gb, [{ count: q.b, color: "b" }], { size: BLOCK, stagger: 60 });
      }
      return {
        async celebrate() {
          stage.innerHTML = "";
          const g = div();
          stage.appendChild(g);
          if (!big) {
            const blocks = EG.renderBlocks(g, [{ count: q.a, color: "a" }, { count: q.b, color: "b" }], { size: BLOCK, stagger: 30 });
            await EG.wait(q.answer * 30 + 300);
            blocks.forEach((b, i) => setTimeout(() => { b.innerHTML = `<span class="num">${i + 1}</span>`; EG.sfx.pop(i); }, i * 70));
            await EG.wait(q.answer * 70 + 200);
            return;
          }
          // ぼうを まとめて、ばらを ならべる
          const A = EG.tensOf(q.a, "a"), B = EG.tensOf(q.b, "b");
          const ones = A.ones.concat(B.ones);
          let t = EG.renderTens(g, { rods: A.rods.concat(B.rods), ones }, { size: SMALL, stagger: 15 });
          await EG.wait(700);
          if (ones.length >= 10) {
            // くりあがり：ばら10こ → ぼう1本
            g.innerHTML = "";
            t = EG.renderTens(g, { rods: A.rods.concat(B.rods, [ones.slice(0, 10)]), ones: ones.slice(10) }, { size: SMALL, stagger: 0 });
            const newRod = t.rods[t.rods.length - 1];
            newRod.classList.add("count-on");
            EG.sfx.correct();
            await EG.wait(700);
          }
          await flashAll(t.rods.concat(t.ones));
        },
      };
    },

    // ひきざん：a こ ならべて、b こ に ✖ → 正解したら とんでいく（100までは 10のぼう。たりないときは ぼう1本を ばら10こに）
    sub(q) {
      stage.innerHTML = "";
      const g = div();
      stage.appendChild(g);
      let timer, leaving = [], staying = [];
      if (q.a <= 20) {
        let blocks;
        if (q.a >= 10) {
          // 10 を こえたら 10のぼう＋ばら（#65）。ばつは うしろ（ばら → ぼうの うえ）から
          const t = EG.renderTens(g, EG.tensOf(q.a, "a"), { size: MID, meter: true });
          blocks = t.rods.flatMap((r) => [...r.querySelectorAll(".eg-block")]).concat(t.ones);
        } else blocks = EG.renderBlocks(g, [{ count: q.a, color: "a" }], { size: BLOCK });
        leaving = blocks.slice(q.a - q.b);
        staying = blocks.slice(0, q.answer);
        return {
          reveal() {
            timer = setTimeout(() => leaving.forEach((b, i) => setTimeout(() => { b.classList.add("gone"); EG.sfx.pop(12 - i); }, i * 120)), 700);
          },
          async celebrate() {
            clearTimeout(timer);
            leaving.forEach((b) => { b.classList.add("gone"); b.style.animationDelay = "0ms"; b.classList.add("fly"); });
            await EG.wait(800);
            leaving.forEach((b) => (b.style.visibility = "hidden"));
            staying.forEach((b, i) => setTimeout(() => {
              b.style.setProperty("--c", "var(--block-c)");
              b.classList.add("tapped");
              b.innerHTML = `<span class="num">${i + 1}</span>`;
              EG.sfx.pop(i);
            }, i * 90));
            await EG.wait(q.answer * 90 + 300);
          },
        };
      }
      // 大きい数
      const aT = Math.floor(q.a / 10), aO = q.a % 10, bT = Math.floor(q.b / 10), bO = q.b % 10;
      let t = EG.renderTens(g, EG.tensOf(q.a, "a"), { size: SMALL });
      let goneEls = [];
      const cross = () => {
        // うしろの ばら bO こ と ぼう bT 本 に ✖
        const ones = t.ones.slice(t.ones.length - bO);
        const rods = t.rods.slice(t.rods.length - bT);
        goneEls = ones.concat(rods);
        ones.forEach((b, i) => setTimeout(() => { b.classList.add("gone"); EG.sfx.pop(12 - i); }, i * 90));
        rods.forEach((r, i) => setTimeout(() => { r.querySelectorAll(".eg-block").forEach((b) => b.classList.add("gone")); EG.sfx.pop(3 - i); }, (ones.length + i) * 90));
        staying = t.rods.slice(0, t.rods.length - bT).concat(t.ones.slice(0, t.ones.length - bO));
      };
      let shown = null; // 「くりさがり → ✖」の見せ方（1回だけ）
      const show = (fast) => shown || (shown = (async () => {
        if (aO < bO) {
          // くりさがり：ぼう1本 → ばら10こ
          g.innerHTML = "";
          t = EG.renderTens(g, { rods: Array.from({ length: aT - 1 }, () => Array(10).fill("a")), ones: Array(aO + 10).fill("a") }, { size: SMALL, stagger: 0 });
          t.ones.slice(aO).forEach((b) => b.classList.add("tapped"));
          EG.sfx.correct();
          await EG.wait(fast ? 300 : 800);
        }
        cross();
        await EG.wait(fast ? 400 : 0);
      })());
      return {
        reveal() { timer = setTimeout(() => show(false), 700); },
        async celebrate() {
          clearTimeout(timer);
          await show(true);
          goneEls.forEach((el) => el.classList.add("fly"));
          await EG.wait(800);
          goneEls.forEach((el) => (el.style.visibility = "hidden"));
          staying.forEach((el) => {
            const bs = el.classList.contains("eg-rod") ? el.querySelectorAll(".eg-block") : [el];
            bs.forEach((b) => b.style.setProperty("--c", "var(--block-c)"));
          });
          await flashAll(staying);
        },
      };
    },

    // かけざん：a こずつ の れつ が b つ。正解したら「2, 4, 6…」と とびかぞえ
    mul(q) {
      stage.innerHTML = "";
      const grid = div("mul-grid");
      stage.appendChild(grid);
      const size = 36;
      const rows = [];
      for (let r = 0; r < q.b; r++) {
        const row = div("mul-row");
        const tag = div("tag");
        const g = div();
        g.style.setProperty("--gap", "4px");
        row.append(tag, g);
        grid.appendChild(row);
        EG.renderBlocks(g, [{ count: q.a, color: r % 2 ? "b" : "a" }], { cols: q.a, size, stagger: 25 });
        g.querySelectorAll(".eg-block").forEach((b) => (b.style.animationDelay = r * 120 + "ms"));
        rows.push({ tag, g });
      }
      return {
        async celebrate() {
          for (let r = 0; r < rows.length; r++) {
            const n = q.a * (r + 1);
            rows[r].tag.textContent = n;
            rows[r].tag.classList.add("on");
            rows[r].g.querySelectorAll(".eg-block").forEach((b) => { b.classList.remove("tapped"); void b.offsetWidth; b.classList.add("tapped"); });
            EG.sfx.pop(r * 2);
            await EG.say(EG.numberWord(n), "en", { speed: 1.4 });
          }
        },
      };
    },

    // わりざん：a こ を b まいの おさらに 1こずつ くばる（おすそわけ）→ 1まいに いくつ？
    div(q) {
      stage.innerHTML = "";
      const wrap = div("div-wrap");
      const pile = div("div-pile");
      const plates = div("div-plates");
      wrap.append(pile, plates);
      stage.appendChild(wrap);
      const size = q.a > 30 ? 26 : 36;
      pile.style.setProperty("--size", size + "px");
      plates.style.setProperty("--size", size + "px");
      const cols = Math.min(10, q.a);
      const blocks = EG.renderBlocks(pile, [{ count: q.a, color: "a" }], { cols, size, stagger: 12 });
      const plateEls = Array.from({ length: q.b }, () => {
        const p = div("plate");
        const inner = div("plate-in");
        inner.style.gridTemplateColumns = `repeat(${Math.min(5, q.answer)}, auto)`;
        p.appendChild(inner);
        plates.appendChild(p);
        return inner;
      });
      plates.style.gridTemplateColumns = `repeat(${Math.min(q.b, 5)}, auto)`;
      let dealP = null, timer;
      const deal = () => dealP || (dealP = (async () => {
        const step = q.a > 40 ? 35 : 90;
        for (let i = 0; i < blocks.length; i++) {
          const b = blocks[blocks.length - 1 - i];
          const dst = plateEls[i % q.b];
          b.style.animation = "none";
          dst.appendChild(b);
          b.style.animation = "eg-pop .25s";
          if (i % q.b === 0) EG.sfx.pop(Math.floor(i / q.b));
          await EG.wait(step);
        }
      })());
      return {
        reveal() { timer = setTimeout(deal, 150); },
        async celebrate() {
          clearTimeout(timer);
          await deal();
          // 1まいめの おさらを かぞえる
          const first = [...plateEls[0].children];
          plateEls[0].parentNode.classList.add("on");
          first.forEach((b, i) => setTimeout(() => {
            b.style.setProperty("--c", "var(--block-c)");
            b.classList.add("tapped");
            b.innerHTML = `<span class="num">${i + 1}</span>`;
            EG.sfx.pop(i);
          }, i * 120));
          await EG.wait(first.length * 120 + 400);
        },
      };
    },
  };
})();
