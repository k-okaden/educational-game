/*
 * ゲーム一覧（ハブ画面に表示されるカード）
 * 新しいゲームを作ったら、ここに1行足すだけでトップに並びます。
 *
 *   id      : ほしの記録に使うID（英数字）
 *   title   : カードの名前
 *   sub     : 小さい説明
 *   emoji   : アイコン（絵文字）
 *   symbol  : 絵文字のかわりに大きな白い文字を出す（"+" など）
 *   color   : カードの色
 *   href    : ゲームのURL（このファイルからではなく、トップの index.html からの相対パス）
 *   category: どのメニューに入れるか（"sansu" さんすう ／ "kokugo" こくご ／ "tsukurou" つくろう。EG_CATEGORIES の id）
 *   tags    : 分類（"かず" "えいご" など。将来の絞り込み用）
 *   hidden  : true にすると一覧に出ない（作りかけのとき用）
 *   dev     : true にすると、おとなメニュー「端末」で dev モードをオンにした端末だけに出る（#44）
 * EG_CATEGORIES に href を書くと、ゲーム一覧を通らずに そのページを開く
 */
/* さいしょのメニュー（さんすう・こくご・カレンダー・つくろう）。href があるものは ゲーム一覧を通らずに そのまま開く。ふやすときは ここに足して、ゲームの category に id を書く */
window.EG_CATEGORIES = [
  { id: "sansu", title: "さんすう", sub: "かず・けいさん", emoji: "🔢", color: "#4f8ff7" },
  { id: "kokugo", title: "こくご", sub: "ひらがな", symbol: "あ", color: "#ff6fa5" },
  // カレンダー（#47）：さんすう・こくご と ならぶ ジャンル（#56）。ゲームが1つなので 一覧を通らずに そのまま開く
  { id: "calendar", title: "カレンダー", sub: "ようび・ひにち", emoji: "📅", color: "#9b8cf2", href: "games/calendar/index.html", tags: ["ひにち", "えいご"] },
  // つくろう：おりがみ（#74）・ブロック（#75）
  { id: "tsukurou", title: "つくろう", sub: "おりがみ・おえかき", emoji: "✂️", color: "#2ecc71", tags: ["こうさく"] },
  // ごはん モンスター（#44）：作りかけ。おとなメニュー「端末」の dev モードをオンにした端末だけに出る
  { id: "gohan-monster", title: "ごはん モンスター", sub: "たべて そだてよう", emoji: "🥚", color: "#f0a030", href: "games/gohan-monster/index.html", dev: true },
];

window.EG_GAMES = [
  {
    id: "counting",
    title: "かぞえよう",
    sub: "Count! 1・2・3",
    emoji: "🧱",
    color: "#4f8ff7",
    href: "games/counting/index.html",
    category: "sansu",
    tags: ["かず", "えいご"],
  },
  {
    id: "add",
    title: "たしざん",
    sub: "plus ＋",
    symbol: "+",
    color: "#ff9f43",
    href: "games/math-blocks/index.html?op=add",
    category: "sansu",
    tags: ["かず", "けいさん"],
  },
  {
    id: "sub",
    title: "ひきざん",
    sub: "minus −",
    symbol: "−",
    color: "#2ecc71",
    href: "games/math-blocks/index.html?op=sub",
    category: "sansu",
    tags: ["かず", "けいさん"],
  },
  {
    id: "mul",
    title: "かけざん",
    sub: "times ×",
    symbol: "×",
    color: "#a66cff",
    href: "games/math-blocks/index.html?op=mul",
    category: "sansu",
    tags: ["かず", "けいさん"],
  },
  {
    id: "div",
    title: "わりざん",
    sub: "divided by ÷",
    symbol: "÷",
    color: "#1abc9c",
    href: "games/math-blocks/index.html?op=div",
    category: "sansu",
    tags: ["かず", "けいさん"],
  },
  {
    id: "clock",
    title: "とけい",
    sub: "なんじ？ What time?",
    emoji: "🕰️",
    color: "#ff6fa5",
    href: "games/clock/index.html",
    category: "sansu",
    tags: ["とけい", "えいご"],
  },
  {
    id: "okane",
    title: "おかね",
    sub: "おかねを かぞえよう",
    emoji: "💴",
    color: "#f2a900",
    href: "games/okane/index.html",
    category: "sansu",
    tags: ["かず", "えいご"],
  },
  {
    id: "origami",
    title: "おりがみ",
    sub: "おりかたを みよう",
    emoji: "📄",
    color: "#ff6fa5",
    href: "games/origami/index.html",
    category: "tsukurou",
    tags: ["こうさく", "えいご"],
  },
  {
    id: "oekaki",
    title: "おえかき",
    sub: "じゆうに かこう",
    emoji: "🎨",
    color: "#a259ff",
    href: "games/oekaki/index.html",
    category: "tsukurou",
    tags: ["こうさく", "えいご"],
  },
  {
    id: "blocks",
    title: "ブロック",
    sub: "くみたてかたを みよう",
    emoji: "🧱",
    color: "#e5484d",
    href: "games/blocks/index.html",
    category: "tsukurou",
    dev: true, // 作りかけ（#78）：おとなメニュー「端末」の dev モードをオンにした端末だけに出る
    tags: ["こうさく", "えいご"],
  },
  {
    id: "hiragana-fishing",
    title: "ひらがなつり",
    sub: "かいて つろう",
    emoji: "🎣",
    color: "#2f97b8",
    href: "games/hiragana-fishing/index.html",
    category: "kokugo",
    tags: ["ひらがな", "かく"],
  },
];
