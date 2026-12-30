/* おえかき（#79）
 * ましかくの かみに ゆびで じゆうに かく。いろ（にじいろ も）・ふとさ・けしゴム・スタンプ・もどす・ぜんぶ けす。
 * 2人で いっしょに さわっても、ゆびごとに 線が ひける。
 * かいた ものは ひと筆ごとに「op」として おぼえ、もどす ときは さいしょから かきなおす。
 * え は この 端末の 中だけ（IndexedDB「eg-oekaki」）に 保存する。クラウドには 送らない（大きいので）。
 *   now:<こどもID>      … かきかけ（ひらきなおしても つづきから）
 *   pic:<こどもID>:<時刻> … 「かざる」で のこした え（12まいまで。ふるい ものから きえる）
 */
(function () {
  "use strict";
  const GAME_ID = "oekaki";
  const P = 1200; // かみの 大きさ（画素）
  const MAX_PICS = 12;
  const $ = (id) => document.getElementById(id);
  const cv = $("cv"), ctx = cv.getContext("2d");
  const kid = EG.profiles.current();
  const pid = kid && kid.id;

  const header = EG.mountHeader({
    title: "おえかき",
    onBack: () => { const o = document.querySelector(".od-over:not(.eg-hidden)"); if (o) { close(o); return false; } flushNow(); },
  });
  if (!header) return;

  // ---- ことば（いろは 日本語と 英語で よむ） ----
  let sayTok = 0;
  function say(ja, en) {
    const t = ++sayTok;
    EG.say(ja, "ja").then(() => { if (en && t === sayTok) EG.say(en, "en"); });
  }

  const COLORS = [
    ["#ff3b30", "あか", "赤", "red"], ["#ff9500", "オレンジ", "オレンジ", "orange"], ["#ffd60a", "きいろ", "黄色", "yellow"],
    ["#9be15d", "きみどり", "黄緑", "light green"], ["#28a745", "みどり", "緑", "green"], ["#5ac8fa", "みずいろ", "水色", "light blue"],
    ["#1e6fff", "あお", "青", "blue"], ["#a259ff", "むらさき", "紫", "purple"], ["#ff7eb6", "ピンク", "ピンク", "pink"],
    ["#8b5a2b", "ちゃいろ", "茶色", "brown"], ["#222222", "くろ", "黒", "black"], ["rainbow", "にじいろ", "虹色", "rainbow"],
  ];
  const SIZES = [
    { k: "s", w: 10, st: 100, dot: 14, name: "ほそい", sayj: "細い" },
    { k: "m", w: 24, st: 170, dot: 26, name: "ふつう", sayj: "普通" },
    { k: "l", w: 52, st: 270, dot: 42, name: "ふとい", sayj: "太い" },
  ];
  const STAMPS = ["🌸", "⭐", "❤️", "🐶", "🐱", "🐰", "🦖", "🚃", "🍓", "🌈", "🦋", "🐟"];
  const EMOJI_FONT = '"Apple Color Emoji","Segoe UI Emoji","Noto Color Emoji",sans-serif';

  const st = { color: COLORS[0], size: SIZES[1], tool: "pen", stamp: STAMPS[0] }; // tool: pen / eraser / stamp

  // ---- かいた もの ----
  const base = document.createElement("canvas"); // ふるい op を やきつけた もの
  base.width = base.height = P;
  const bctx = base.getContext("2d");
  bctx.fillStyle = "#fff"; bctx.fillRect(0, 0, P, P);
  let ops = [];
  let savedLen = -1; // 「かざる」した ときの ops（同じ えで ほしを ふやさない）

  function hueAt(op, len) { return (op.h0 + len * 0.45) % 360; }
  function seg(c, op, x0, y0, x1, y1, len) {
    c.strokeStyle = op.c === "rainbow" ? `hsl(${hueAt(op, len)},95%,55%)` : op.c;
    c.lineWidth = op.w;
    c.beginPath(); c.moveTo(x0, y0); c.lineTo(x1, y1); c.stroke();
  }
  function dot(c, op, x, y) {
    c.fillStyle = op.c === "rainbow" ? `hsl(${op.h0},95%,55%)` : op.c;
    c.beginPath(); c.arc(x, y, op.w / 2, 0, Math.PI * 2); c.fill();
  }
  function drawOp(c, op) {
    c.save();
    if (op.t === "line") {
      c.lineCap = c.lineJoin = "round";
      const p = op.p;
      dot(c, op, p[0], p[1]);
      let len = 0;
      for (let i = 2; i < p.length; i += 2) {
        len += Math.hypot(p[i] - p[i - 2], p[i + 1] - p[i - 1]);
        seg(c, op, p[i - 2], p[i - 1], p[i], p[i + 1], len);
      }
    } else if (op.t === "stamp") {
      c.font = `${op.s}px ${EMOJI_FONT}`;
      c.textAlign = "center"; c.textBaseline = "middle";
      c.fillText(op.ch, op.x, op.y);
    } else if (op.t === "clear") {
      c.fillStyle = "#fff"; c.fillRect(0, 0, P, P);
    } else if (op.t === "img") {
      c.fillStyle = "#fff"; c.fillRect(0, 0, P, P);
      c.drawImage(op.img, 0, 0, P, P);
    }
    c.restore();
  }
  function redraw() {
    ctx.drawImage(base, 0, 0);
    for (const op of ops) drawOp(ctx, op);
  }
  function pushOp(op) {
    ops.push(op);
    if (ops.length > 160) { // ふるい ものは やきつける（もどせるのは あたらしい 100こ）
      const old = ops.splice(0, 60);
      for (const o of old) drawOp(bctx, o);
      savedLen = -1;
    }
    refreshTools();
    saveNowSoon();
  }

  // ---- ゆびで かく（ゆびごとに 線） ----
  const live = new Map(); // pointerId -> { op, len }
  function pos(e) {
    const r = cv.getBoundingClientRect();
    return [(e.clientX - r.left) * P / r.width, (e.clientY - r.top) * P / r.height];
  }
  cv.addEventListener("pointerdown", (e) => {
    e.preventDefault();
    const [x, y] = pos(e);
    if (st.tool === "stamp") {
      const op = { t: "stamp", ch: st.stamp, x, y, s: st.size.st };
      drawOp(ctx, op); pushOp(op);
      EG.sfx.pop(EG.randInt(0, 11));
      return;
    }
    try { cv.setPointerCapture(e.pointerId); } catch { /* noop */ }
    const eraser = st.tool === "eraser";
    const op = { t: "line", c: eraser ? "#fff" : st.color[0], w: eraser ? st.size.w * 2.2 : st.size.w, h0: Math.floor(Math.random() * 360), p: [x, y] };
    live.set(e.pointerId, { op, len: 0 });
    ctx.save(); dot(ctx, op, x, y); ctx.restore();
  });
  cv.addEventListener("pointermove", (e) => {
    const L = live.get(e.pointerId);
    if (!L) return;
    const evs = e.getCoalescedEvents ? e.getCoalescedEvents() : [e];
    ctx.save(); ctx.lineCap = ctx.lineJoin = "round";
    for (const ev of evs.length ? evs : [e]) {
      const [x, y] = pos(ev), p = L.op.p;
      const px = p[p.length - 2], py = p[p.length - 1];
      const d = Math.hypot(x - px, y - py);
      if (d < 1.5) continue;
      L.len += d;
      p.push(x, y);
      seg(ctx, L.op, px, py, x, y, L.len);
    }
    ctx.restore();
  });
  function end(e) {
    const L = live.get(e.pointerId);
    if (!L) return;
    live.delete(e.pointerId);
    pushOp(L.op);
  }
  cv.addEventListener("pointerup", end);
  cv.addEventListener("pointercancel", end);

  // ---- この 端末に 保存（IndexedDB） ----
  const idb = (() => {
    let dbp = null;
    const open = () => dbp || (dbp = new Promise((res, rej) => {
      const r = indexedDB.open("eg-oekaki", 1);
      r.onupgradeneeded = () => r.result.createObjectStore("pics");
      r.onsuccess = () => res(r.result);
      r.onerror = () => rej(r.error);
    }));
    const tx = (mode, fn) => open().then((db) => new Promise((res, rej) => {
      const t = db.transaction("pics", mode);
      const q = fn(t.objectStore("pics"));
      t.oncomplete = () => res(q && q.result);
      t.onerror = () => rej(t.error);
    }));
    return {
      get: (k) => tx("readonly", (s) => s.get(k)),
      put: (k, v) => tx("readwrite", (s) => s.put(v, k)),
      del: (k) => tx("readwrite", (s) => s.delete(k)),
      keys: () => tx("readonly", (s) => s.getAllKeys()),
    };
  })();
  const blobOf = (q = 0.85) => new Promise((res) => cv.toBlob((b) => res(b), "image/jpeg", q));
  const imgOf = (blob) => new Promise((res, rej) => {
    const u = URL.createObjectURL(blob), im = new Image();
    im.onload = () => res(im);
    im.onerror = rej;
    im.src = u;
  });
  let nowTimer = 0;
  function saveNowSoon() { clearTimeout(nowTimer); nowTimer = setTimeout(flushNow, 1200); }
  async function flushNow() {
    clearTimeout(nowTimer);
    if (!pid) return;
    try { await idb.put("now:" + pid, await blobOf()); } catch { /* 保存できなくても かくのは つづける */ }
  }
  document.addEventListener("visibilitychange", () => { if (document.visibilityState === "hidden") flushNow(); });
  window.addEventListener("pagehide", flushNow);

  async function keep() {
    const has = ops.some((o) => o.t !== "clear");
    if (!has && savedLen === -1 && !ops.length) { say("なにか、描いてから、飾ってね。"); return; }
    try {
      const blob = await blobOf(0.82);
      await idb.put(`pic:${pid}:${Date.now()}`, blob);
      const mine = (await idb.keys()).filter((k) => String(k).startsWith(`pic:${pid}:`)).sort();
      for (const k of mine.slice(0, Math.max(0, mine.length - MAX_PICS))) await idb.del(k);
    } catch {
      EG.toast("この端末に保存できませんでした");
      return;
    }
    const fresh = savedLen !== ops.length && ops.filter((o) => o.t === "line" || o.t === "stamp").length >= 3;
    savedLen = ops.length;
    EG.sfx.fanfare();
    cv.classList.remove("kept"); void cv.offsetWidth; cv.classList.add("kept");
    if (fresh) { EG.stars.add(GAME_ID); EG.confetti(80); }
    say("飾ったよ！ すてきな絵だね。");
    flushNow();
  }

  async function showGallery() {
    const box = $("pics");
    box.innerHTML = "";
    let keys = [];
    try { keys = (await idb.keys()).filter((k) => String(k).startsWith(`pic:${pid}:`)).sort().reverse(); } catch { /* noop */ }
    if (!keys.length) {
      box.innerHTML = `<div class="od-empty">まだ ないよ<br>かいたら 🖼 かざる を おしてね</div>`;
    }
    for (const k of keys) {
      const blob = await idb.get(k).catch(() => null);
      if (!blob) continue;
      const b = document.createElement("button");
      const im = document.createElement("img");
      im.src = URL.createObjectURL(blob);
      b.appendChild(im);
      b.addEventListener("click", async () => {
        EG.sfx.tap();
        try { const img = await imgOf(blob); const op = { t: "img", img }; drawOp(ctx, op); pushOp(op); savedLen = ops.length; } catch { /* noop */ }
        close($("gallery"));
        say("続きを、描こう！");
      });
      box.appendChild(b);
    }
    open($("gallery"));
    say("飾った絵だよ。押すと、続きが描けるよ。");
  }

  // ---- がめん（ボタン） ----
  function open(o) { o.classList.remove("eg-hidden"); }
  function close(o) { o.classList.add("eg-hidden"); }
  document.querySelectorAll(".od-over").forEach((o) => {
    o.addEventListener("click", (e) => { if (e.target === o) { EG.sfx.tap(); close(o); } });
    o.querySelector(".od-x").addEventListener("click", () => { EG.sfx.tap(); close(o); });
  });

  const btn = (cls, html, onTap) => {
    const b = document.createElement("button");
    b.className = "od-btn " + cls;
    b.innerHTML = html;
    b.addEventListener("click", () => { EG.sfx.tap(); onTap(b); });
    return b;
  };
  const colorBtns = COLORS.map((c) => {
    const b = btn("od-col" + (c[0] === "rainbow" ? " rb" : ""), "", () => {
      st.color = c;
      if (st.tool !== "pen") st.tool = "pen";
      refreshTools();
      say(c[2], c[3]);
    });
    b.style.setProperty("--c", c[0]);
    b.setAttribute("aria-label", c[1]);
    $("colors").appendChild(b);
    return b;
  });
  const sizeBtns = SIZES.map((s) => {
    const b = btn("od-size", `<span class="od-dot" style="width:${s.dot}px;height:${s.dot}px"></span><small>${s.name}</small>`, () => {
      st.size = s;
      refreshTools();
      say(s.sayj);
    });
    $("tools").appendChild(b);
    return b;
  });
  const eraserBtn = btn("", `<span class="ic">🧽</span><small>けしゴム</small>`, () => {
    st.tool = st.tool === "eraser" ? "pen" : "eraser";
    refreshTools();
    say(st.tool === "eraser" ? "消しゴム" : st.color[2], st.tool === "eraser" ? "eraser" : st.color[3]);
  });
  const stampBtn = btn("", `<span class="ic"></span><small>スタンプ</small>`, () => {
    renderStamps();
    open($("stampPop"));
    say("スタンプを、選んでね。");
  });
  const undoBtn = btn("", `<span class="ic">↩️</span><small>もどす</small>`, () => {
    if (!ops.length) return;
    ops.pop();
    redraw();
    refreshTools();
    saveNowSoon();
  });
  const clearBtn = btn("", `<span class="ic">🗑</span><small>ぜんぶけす</small>`, () => {
    if (!ops.length || ops[ops.length - 1].t === "clear") return;
    const op = { t: "clear" };
    drawOp(ctx, op); pushOp(op);
    say("新しい紙だよ。↩️ で、元に戻せるよ。");
  });
  const keepBtn = btn("", `<span class="ic">🖼</span><small>かざる</small>`, keep);
  const galBtn = btn("", `<span class="ic">📒</span><small>みる</small>`, showGallery);
  for (const b of [eraserBtn, stampBtn, undoBtn, clearBtn, keepBtn, galBtn]) $("tools").appendChild(b);

  function renderStamps() {
    const box = $("stamps");
    box.innerHTML = "";
    for (const ch of STAMPS) {
      const b = document.createElement("button");
      b.className = ch === st.stamp && st.tool === "stamp" ? "on" : "";
      b.textContent = ch;
      b.addEventListener("click", () => {
        EG.sfx.pop(STAMPS.indexOf(ch));
        st.stamp = ch; st.tool = "stamp";
        refreshTools();
        close($("stampPop"));
        say("紙を、押してね。");
      });
      box.appendChild(b);
    }
  }

  function refreshTools() {
    colorBtns.forEach((b, i) => b.classList.toggle("on", st.tool === "pen" && COLORS[i] === st.color));
    const pc = st.tool === "eraser" ? "#d9cfc7" : st.color[0] === "rainbow" ? "conic-gradient(#ff3b30,#ffd60a,#28a745,#1e6fff,#a259ff,#ff3b30)" : st.color[0];
    sizeBtns.forEach((b, i) => {
      b.classList.toggle("on", SIZES[i] === st.size);
      b.querySelector(".od-dot").style.background = pc;
    });
    eraserBtn.classList.toggle("on", st.tool === "eraser");
    stampBtn.classList.toggle("on", st.tool === "stamp");
    stampBtn.querySelector(".ic").textContent = st.stamp;
    undoBtn.classList.toggle("dis", !ops.length);
  }

  // ---- 画面に あわせる（ボタンの 大きさと かみの 大きさ） ----
  function layout() {
    const wrap = $("draw"), g = 8;
    const W = wrap.clientWidth, H = wrap.clientHeight;
    const portrait = W <= H;
    let b;
    if (portrait) b = Math.floor((W - 6 * g) / 7);
    else b = Math.floor((H - 5 * g) / 6);
    b = Math.max(72, Math.min(portrait ? 110 : 96, b));
    wrap.style.setProperty("--b", b + "px");
    // かみ：のこりの ところに はいる いちばん 大きな ましかく
    const pw = portrait ? Math.min(W, 7 * b + 6 * g) : W - 2 * (2 * b + g) - 2 * 12;
    const ph = portrait ? H - 3 * b - 3 * g : H;
    const s = Math.max(120, Math.floor(Math.min(pw, ph)));
    cv.style.width = cv.style.height = s + "px";
  }
  window.addEventListener("resize", layout);
  window.addEventListener("orientationchange", () => setTimeout(layout, 200));

  // ---- はじめ ----
  ctx.fillStyle = "#fff"; ctx.fillRect(0, 0, P, P);
  refreshTools();
  layout();
  requestAnimationFrame(layout);
  (async () => {
    try {
      const blob = pid && (await idb.get("now:" + pid));
      if (blob) { const img = await imgOf(blob); bctx.drawImage(img, 0, 0, P, P); redraw(); }
    } catch { /* noop */ }
  })();
  say("好きな色を選んで、指で描いてね。");
})();
