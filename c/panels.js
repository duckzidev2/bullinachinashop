// Private screens for games with secrets: your cards (Liar Bar, Skull, Uno), hiding
// your fleet (Battleship) and boards (Codenames, Guess Who, tasks in Ditto Among Us).
// Used by the phone controller (/c) and by "Play" on the viewer page (/v).
// The game sends {panel: {kind: "cards" | "fleet" | "grid", ...}} and {panel: false} to
// close it. `k` is the question's number: it goes back with the answer. Answers go back as {t: "sig", kind: "panel", data: {...}}, which the
// relay passes through untouched.
// Card pictures: /c/img/<dex number>.png
window.ppPanel = (() => {
  // The page tells the game that it can show these (hello, when it connects).
  const VERSION = 2;
  const css = `
  #pp-panel { position: fixed; inset: 0; z-index: 12; display: none; flex-direction: column; align-items: center;
    justify-content: center; gap: 10px; padding: 10px max(12px, env(safe-area-inset-left)); background: #202e37; color: #ebede9;
    font-family: system-ui, sans-serif; text-align: center; touch-action: manipulation; user-select: none; -webkit-user-select: none; }
  #pp-panel.on { display: flex; }
  #pp-panel-flip { position: fixed; left: 6px; top: 6px; z-index: 13; display: none; padding: 5px 8px; border: 2px solid #577277; border-radius: 0;
    background: #202e37; color: #a8b5b2; font: 700 11px system-ui, sans-serif; touch-action: manipulation; }
  #pp-panel-flip.on { display: block; }
  #pp-panel .title { font: 800 20px system-ui, sans-serif; white-space: pre-wrap; }
  #pp-panel .note { font-size: 15px; color: #e8c170; min-height: 1.2em; white-space: pre-wrap; }
  #pp-panel .row { display: flex; flex-wrap: wrap; gap: 8px; justify-content: center; }
  #pp-panel .card { width: min(17vw, 24vh, 110px); aspect-ratio: 5 / 7; padding: 4px; border: 4px solid #577277; border-radius: 0;
    background: #ebede9; color: #151d28; display: flex; flex-direction: column; align-items: center; justify-content: space-between;
    font: 700 12px system-ui, sans-serif; }
  #pp-panel .card.good { border-color: #468232; }
  #pp-panel .card.picked { transform: translateY(-10px); background: #e8c170; }
  #pp-panel .card img { width: 100%; flex: 1; min-height: 0; object-fit: contain; image-rendering: pixelated; pointer-events: none; }
  #pp-panel .go { padding: 14px 26px; border: 0; border-radius: 0; background: var(--player, #a8b5b2); color: #090a14;
    font: 800 20px system-ui, sans-serif; }
  #pp-panel .go.loud { background: #a53030; color: #ebede9; }
  #pp-panel .go:disabled { opacity: 0.35; }
  #pp-panel .fleet { display: flex; gap: 18px; align-items: center; justify-content: center; }
  #pp-panel .sea { display: grid; gap: 2px; background: #253a5e; padding: 2px; }
  #pp-panel .cell { width: min(11.5vh, 11vw, 58px); aspect-ratio: 1; border: 0; border-radius: 0; padding: 0; background: #4f8fba; }
  #pp-panel .cell.s0 { background: #3c5e8b; } #pp-panel .cell.s1 { background: #a53030; } #pp-panel .cell.s2 { background: #a4dddb; }
  #pp-panel .cell.sel { outline: 3px solid #e8c170; outline-offset: -3px; }
  #pp-panel .side { display: flex; flex-direction: column; gap: 8px; max-width: 230px; }
  #pp-panel .ship { display: flex; align-items: center; gap: 8px; padding: 4px 10px; border: 3px solid #577277; border-radius: 0;
    background: #394a50; color: #ebede9; font: 700 15px system-ui, sans-serif; }
  #pp-panel .ship.sel { border-color: #e8c170; }
  #pp-panel .ship img { width: 34px; height: 34px; object-fit: contain; image-rendering: pixelated; }
  #pp-panel .side .go { padding: 10px; font-size: 16px; }
  #pp-panel .big { font: 900 min(30vh, 110px)/1 system-ui, sans-serif; color: #e8c170; }
  #pp-panel .row.many { gap: 5px; padding-top: 10px; }
  #pp-panel .card.tint { color: #090a14; font-size: 17px; }
  #pp-panel .card.off, #pp-panel .tile.off { opacity: 0.35; }
  #pp-panel .go.small { padding: 10px 14px; font-size: 15px; }
  #pp-panel .grid { display: grid; gap: 3px; flex: 1; min-height: 0; width: 100%; max-width: 900px; grid-auto-rows: minmax(0, 1fr); }
  #pp-panel .tile { border: 0; border-radius: 0; padding: 2px; min-width: 0; min-height: 0; overflow: hidden; background: #ebede9; color: #151d28;
    display: flex; flex-direction: column; align-items: center; justify-content: center; font-family: system-ui, sans-serif; font-weight: 700; }
  #pp-panel .tile span { white-space: nowrap; }
  #pp-panel .tile img { flex: 1; min-height: 0; max-width: 100%; object-fit: contain; image-rendering: pixelated; pointer-events: none; }
  #pp-panel .grid.flat .tile { flex-direction: row; gap: 3px; } #pp-panel .grid.flat .tile img { flex: 0 1 auto; height: 100%; min-width: 0; }
  #pp-panel .tile.sel { outline: 4px solid #e8c170; outline-offset: -4px; }
  #pp-panel .tile.down { background: #394a50; color: #577277; } #pp-panel .tile.down img { opacity: 0.15; }
  #pp-panel .tile.ok { background: #75a743; } #pp-panel .tile.no { background: #a53030; }
  #pp-panel .say { font: 700 18px system-ui, sans-serif; padding: 8px 10px; border: 3px solid #e8c170; border-radius: 0; width: min(46vw, 300px);
    background: #ebede9; color: #151d28; user-select: text; -webkit-user-select: text; }
  #pp-panel .num { width: 40px; padding: 8px 0; border: 3px solid #577277; border-radius: 0; background: #394a50; color: #ebede9; font: 800 17px system-ui, sans-serif; }
  #pp-panel .num.sel { border-color: #e8c170; background: #e8c170; color: #151d28; }
  @media (orientation: portrait) { #pp-panel .fleet { flex-direction: column; } #pp-panel .cell { width: min(13vw, 7vh); }
    #pp-panel .side { flex-flow: row wrap; justify-content: center; max-width: none; } }`;
  const style = document.createElement("style");
  style.textContent = css;
  document.head.appendChild(style);
  const root = document.createElement("div");
  root.id = "pp-panel";
  document.body.appendChild(root);
  // Switches between the cards and the normal controller (to hold X + Y, for example).
  let away = false;
  const flip = document.createElement("button");
  flip.id = "pp-panel-flip";
  document.body.appendChild(flip);
  flip.addEventListener("click", () => { away = !away; show(true); });
  const show = (open) => {
    root.classList.toggle("on", open && !away);
    flip.classList.toggle("on", open);
    flip.textContent = away ? "Cards" : "Controller";
  };

  let send = () => {};
  let picked = [];
  let handKey = "";

  const make = (tag, cls, parent, text) => {
    const el = document.createElement(tag);
    if (cls) el.className = cls;
    if (text !== undefined) el.textContent = text;
    parent.appendChild(el);
    return el;
  };
  const picture = (dex, parent) => {
    const img = make("img", "", parent);
    img.alt = "";
    img.onerror = () => img.remove();
    img.src = `/c/img/${Number(dex) || 0}.png`;
  };

  function open(cfg, answer) {
    send = (data) => answer(cfg.k === undefined ? data : { ...data, k: cfg.k });
    root.replaceChildren();
    show(true);
    make("div", "title", root, cfg.title || "");
    if (cfg.kind === "fleet") fleet(cfg);
    else if (cfg.kind === "grid") grid(cfg);
    else cards(cfg);
  }
  function close() {
    away = false;
    show(false);
    root.replaceChildren();
    picked = [];
    handKey = "";
  }
  const isOpen = () => root.classList.contains("on");

  // ---- cards: tap up to `pick` of them, then a button
  function cards(cfg) {
    const hand = cfg.cards || [];
    const key = JSON.stringify(hand);
    if (key !== handKey || !cfg.pick) picked = [];  // new cards: nothing picked yet
    handKey = key;
    if (cfg.big) make("div", "big", root, cfg.big);
    make("div", "note", root, cfg.note || "");
    const row = make("div", "row" + (hand.length > 7 ? " many" : ""), root);
    const buttons = [];
    const refresh = () => {
      row.childNodes.forEach((el, i) => el.classList.toggle("picked", picked.includes(i)));
      buttons.forEach(([el, b]) => { el.disabled = !!b.cards && picked.length === 0; });
    };
    hand.forEach((c, i) => {
      const el = make("button", "card" + (c.good ? " good" : "") + (c.bg ? " tint" : "") + (c.off ? " off" : ""), row);
      if (c.bg) el.style.background = "#" + c.bg;
      if (hand.length > 7) {  // a big hand shrinks until it fits (nothing scrolls here)
        const tall = innerHeight > innerWidth;
        const rows = Math.ceil(hand.length / (tall ? 5 : 10));
        el.style.width = `min(${(86 / Math.ceil(hand.length / rows)).toFixed(1)}vw, ${(38 / rows).toFixed(1)}vh, 84px)`;
      }
      if (c.img) picture(c.img, el);
      const label = make("span", "", el, c.name || "");
      if (hand.length > 7 && (c.name || "").length > 5) label.style.fontSize = "11px";
      el.addEventListener("click", () => {
        if (!cfg.pick || c.off) return;
        if (cfg.pick === 1 && !picked.includes(i)) picked = [];  // one card: the new one replaces it
        if (picked.includes(i)) picked = picked.filter((k) => k !== i);
        else if (picked.length < cfg.pick) picked.push(i);
        refresh();
      });
    });
    const bar = make("div", "row", root);
    (cfg.buttons || []).forEach((b) => {
      const el = make("button", "go" + (b.loud ? " loud" : "") + ((cfg.buttons || []).length > 5 ? " small" : ""), bar, b.text || "OK");
      if (b.bg) el.style.background = "#" + b.bg;
      buttons.push([el, b]);
      el.addEventListener("click", () => {
        if (el.disabled) return;
        const data = { id: b.id };
        if (b.cards) data.cards = picked.slice();
        if (b.n !== undefined) data.n = b.n;
        if (!send(data)) return;  // not connected right now: try again
        picked = [];
        bar.replaceChildren();    // one answer; the game sends the next screen
      });
    });
    refresh();
  }

  // ---- grid: a board of little pictures. cfg.mode:
  //   "show"  just look at it
  //   "pick"  tap one, then a button with `pick`
  //   "flip"  tap any of them down and up again; the buttons send which ones are down
  //   "order" tap them in cfg.order; a wrong one starts over; done = {id: "done"}
  // cfg.say = a text box (its hint), cfg.nums = pick a number (buttons with `num` need one)
  function grid(cfg) {
    const tiles = cfg.cells || [];
    const cols = cfg.cols || 5;
    const down = new Set(cfg.down || []);
    let pick = -1, num = 0, step = 0, sent = false;
    if (cfg.note) make("div", "note", root, cfg.note);
    // low and wide squares: the picture goes next to the name
    const flat = innerWidth > innerHeight && tiles.length / cols > 4;
    const board = make("div", "grid" + (flat ? " flat" : ""), root);
    board.style.gridTemplateColumns = `repeat(${cols}, minmax(0, 1fr))`;
    const font = `min(${(100 / cols / (flat ? 9.5 : 7.5)).toFixed(2)}vw, 3.6vh, 15px)`;
    const els = tiles.map((c, i) => {
      const el = make("button", "tile" + (c.off ? " off" : ""), board);
      if (c.bg) el.style.background = "#" + c.bg;
      if (c.fg) el.style.color = "#" + c.fg;
      if (c.name) make("span", "", el, c.name).style.fontSize = c.large ? "min(7vw, 9vh, 34px)" : font;
      if (c.img) picture(c.img, el);
      el.addEventListener("click", () => tap(i, el));
      return el;
    });
    const bar = make("div", "row", root);
    const answer = (data) => {
      if (sent || !send(data)) return;
      sent = true;
      bar.replaceChildren();
    };
    const tap = (i, el) => {
      if (sent || tiles[i].off) return;
      if (cfg.mode === "pick") pick = pick === i ? -1 : i;
      if (cfg.mode === "flip") { if (down.has(i)) down.delete(i); else down.add(i); }
      if (cfg.mode === "order") {
        if (el.classList.contains("ok")) return;
        if (i === cfg.order[step]) {
          step++;
          el.classList.add("ok");
          if (step === cfg.order.length) answer({ id: "done" });
        } else {
          step = 0;
          els.forEach((e) => e.classList.remove("ok"));
          el.classList.add("no");
          setTimeout(() => el.classList.remove("no"), 350);
        }
      }
      refresh();
    };
    let say = null;
    if (cfg.say) {
      say = make("input", "say", bar);
      say.placeholder = cfg.say;
      say.maxLength = cfg.max || 20;
      say.autocomplete = "off";
    }
    const nums = (cfg.nums || []).map((n) => {
      const el = make("button", "num", bar, String(n));
      el.addEventListener("click", () => { num = n; refresh(); });
      return [el, n];
    });
    const buttons = (cfg.buttons || []).map((b) => {
      const el = make("button", "go small" + (b.loud ? " loud" : ""), bar, b.text || "OK");
      el.addEventListener("click", () => {
        if (el.disabled) return;
        const data = { id: b.id };
        if (b.n !== undefined) data.n = b.n;
        if (b.pick) data.pick = pick;
        if (b.num) data.n = num;
        if (say) data.text = say.value;
        if (cfg.mode === "flip") data.down = [...down];
        answer(data);
      });
      return [el, b];
    });
    const refresh = () => {
      els.forEach((el, i) => { el.classList.toggle("sel", i === pick); el.classList.toggle("down", down.has(i)); });
      nums.forEach(([el, n]) => el.classList.toggle("sel", n === num));
      buttons.forEach(([el, b]) => { el.disabled = (!!b.pick && pick < 0) || (!!b.num && !num); });
    };
    refresh();
  }

  // ---- fleet: tap a Pokemon, then a square; or Shuffle
  function fleet(cfg) {
    const size = cfg.size || 6;
    const ships = (cfg.ships || []).map((s) => ({ ...s, x: 0, y: 0, d: 0 }));
    let sel = 0;
    make("div", "note", root, cfg.note || "");
    const wrap = make("div", "fleet", root);
    const sea = make("div", "sea", wrap);
    sea.style.gridTemplateColumns = `repeat(${size}, auto)`;
    const side = make("div", "side", wrap);
    const cellsOf = (s) => Array.from({ length: s.len }, (_, i) => [s.x + (s.d ? 0 : i), s.y + (s.d ? i : 0)]);
    const fits = (s, list) => {
      const mine = cellsOf(s);
      if (mine.some(([x, y]) => x < 0 || y < 0 || x >= size || y >= size)) return false;
      const taken = new Set(list.filter((o) => o !== s).flatMap(cellsOf).map(String));
      return !mine.some((c) => taken.has(String(c)));
    };
    const shuffle = () => {
      const done = [];
      for (const s of ships) {
        for (let n = 0; n < 500; n++) {
          s.d = Math.random() < 0.5 ? 1 : 0;
          s.x = Math.floor(Math.random() * size);
          s.y = Math.floor(Math.random() * size);
          if (fits(s, [...done, s])) break;
        }
        done.push(s);
      }
    };
    // Put a ship as close as it fits to where it was tapped.
    const put = (s, x, y, d) => {
      const old = [s.x, s.y, s.d];
      s.d = d;
      s.x = Math.max(0, Math.min(x, size - (d ? 1 : s.len)));
      s.y = Math.max(0, Math.min(y, size - (d ? s.len : 1)));
      if (!fits(s, ships)) [s.x, s.y, s.d] = old;
    };
    const cells = [];
    for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
      const el = make("button", "cell", sea);
      cells.push(el);
      el.addEventListener("click", () => {
        const hit = ships.findIndex((s) => cellsOf(s).some(([a, b]) => a === x && b === y));
        if (hit >= 0 && hit !== sel) sel = hit;
        else put(ships[sel], x, y, ships[sel].d);
        draw();
      });
    }
    const rows = ships.map((s, i) => {
      const el = make("button", "ship", side);
      picture(s.img, el);
      make("span", "", el, `${s.name} (${s.len})`);
      el.addEventListener("click", () => { sel = i; draw(); });
      return el;
    });
    const button = (text, act) => {
      const el = make("button", "go", side, text);
      el.addEventListener("click", act);
    };
    button(cfg.turn || "Turn", () => { const s = ships[sel]; put(s, s.x, s.y, s.d ? 0 : 1); draw(); });
    button(cfg.shuffle || "Shuffle", () => { shuffle(); draw(); });
    button(cfg.done || "Done", () => send({ ships: ships.map((s) => [s.x, s.y, s.d]) }));
    const draw = () => {
      cells.forEach((el) => { el.className = "cell"; });
      ships.forEach((s, i) => cellsOf(s).forEach(([x, y]) => {
        cells[y * size + x].className = `cell s${i}` + (i === sel ? " sel" : "");
      }));
      rows.forEach((el, i) => el.classList.toggle("sel", i === sel));
    };
    shuffle();
    draw();
  }

  return { open, close, isOpen, VERSION };
})();
