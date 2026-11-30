/*
 * サービスワーカー（#18 #36）
 *  - ふだん（オフラインの準備がオフ）：何も保存しない。いつもネットから最新版を読む
 *  - おとなメニュー「端末 → オフラインで遊べるようにする」をオンにした端末だけ：
 *      ・offline-files.js に書いた ファイルを全部 保存する
 *      ・新しいバージョンが出たら、新しいファイルを全部 保存し終わってから 入れかわる（アップデートしてもオフラインで遊べる）
 *      ・ネットにつながっていれば最新版を読み、つながらないとき（3秒以上かかるとき）は 保存したものを使う
 * VERSION は version.js と同じ値にする
 */
const VERSION = "261130.1";
const CACHE = "eg-" + VERSION;
const FLAG = "eg-offline-flag"; // このキャッシュがあれば「オフラインの準備：オン」
const isVersionCache = (k) => /^eg-\d/.test(k);
let offlineOn = null;
const checkOffline = async () => (offlineOn = (await caches.keys()).includes(FLAG));

async function fileList() {
  const res = await fetch("./offline-files.js?v=" + VERSION, { cache: "reload" });
  const text = await res.text();
  return JSON.parse(text.slice(text.indexOf("["), text.indexOf("]") + 1));
}
/** 全部のファイルを このバージョンのキャッシュに保存（1つでも失敗したら やりなおし） */
async function saveAll() {
  const list = await fileList();
  const cache = await caches.open(CACHE);
  await cache.addAll(list.map((u) => new Request(u, { cache: "reload" })));
}

self.addEventListener("install", (e) => {
  e.waitUntil((async () => {
    if (await checkOffline()) await saveAll(); // 失敗したら古い版のまま（オフラインで遊べる状態を保つ）
    await self.skipWaiting();
  })());
});
self.addEventListener("activate", (e) => {
  e.waitUntil((async () => {
    const on = await checkOffline();
    for (const k of await caches.keys()) if (isVersionCache(k) && (!on || k !== CACHE)) await caches.delete(k);
    await self.clients.claim();
  })());
});
self.addEventListener("message", (e) => {
  if (e.data && e.data.type === "offline") offlineOn = !!e.data.on;
});
self.addEventListener("fetch", (e) => {
  const req = e.request;
  if (req.method !== "GET" || new URL(req.url).origin !== location.origin) return;
  if (new URL(req.url).pathname.includes("/__tts/")) return; // 読み上げの保存は ページ側で管理
  e.respondWith((async () => {
    const on = offlineOn === null ? await checkOffline() : offlineOn;
    if (!on) return fetch(req); // ふだんは保存しない
    const cache = await caches.open(CACHE);
    try {
      const res = await Promise.race([
        fetch(req, { cache: "no-cache" }),
        new Promise((_, rej) => setTimeout(() => rej(new Error("timeout")), 3000)),
      ]);
      if (res && res.ok) cache.put(req, res.clone());
      return res;
    } catch {
      const hit = await cache.match(req, { ignoreSearch: true });
      if (hit) return hit;
      return fetch(req);
    }
  })());
});
