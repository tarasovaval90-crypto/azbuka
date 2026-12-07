(() => {
  "use strict";
  const L = window.LETTERS, GROUPS = window.GROUPS;
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const PAL = ["#f7f4ed", "#e8d9ed", "#d2b3db", "#e9f3ff", "#a9c0f0"];
  const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const shuffle = (a) => { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = (Math.random() * (i + 1)) | 0; [a[i], a[j]] = [a[j], a[i]]; } return a; };
  const rand = (a, b) => a + Math.random() * (b - a);
  const pick = (a) => a[(Math.random() * a.length) | 0];

  /* ---------- Progress ---------- */
  const KEY = "azbuka-v1";
  const store = {
    get(k) { try { return localStorage.getItem(k); } catch (e) { return null; } },
    set(k, v) { try { localStorage.setItem(k, v); } catch (e) {} },
    del(k) { try { localStorage.removeItem(k); } catch (e) {} }
  };
  if (new URLSearchParams(location.search).has("reset")) store.del(KEY);
  let state = { learned: [], best: {} };
  try { state = Object.assign(state, JSON.parse(store.get(KEY) || "{}")); } catch (e) {}
  const save = () => store.set(KEY, JSON.stringify(state));
  const isLearned = (i) => state.learned.includes(i);

  /* ---------- Небо и эффекты ---------- */
  const sky = $("#sky"), sctx = sky.getContext("2d");
  const fx = $("#fx"), fctx = fx.getContext("2d");
  let W = 0, H = 0, DPR = 1, stars = [], flares = [], flakes = [], shooters = [], parts = [];
  let nextShoot = 0;

  function resize() {
    DPR = Math.min(2, window.devicePixelRatio || 1);
    W = innerWidth; H = innerHeight;
    for (const c of [sky, fx]) { c.width = W * DPR; c.height = H * DPR; }
    sctx.setTransform(DPR, 0, 0, DPR, 0, 0);
    fctx.setTransform(DPR, 0, 0, DPR, 0, 0);
    const area = W * H;
    stars = Array.from({ length: Math.min(700, Math.round(area / 1500)) }, () => ({
      x: Math.random() * W, y: Math.random() * H, r: Math.pow(Math.random(), 3) * 1.5 + .35,
      p: Math.random() * 6.3, s: rand(.6, 2.4), c: pick(PAL), z: rand(.02, .12)
    }));
    flares = Array.from({ length: Math.round(area / 45000) + 5 }, () => ({
      x: Math.random() * W, y: Math.random() * H * .9, r: rand(4, 11), p: Math.random() * 6.3, s: rand(.4, 1.1), c: pick(PAL), z: rand(.05, .15)
    }));
    flakes = Array.from({ length: Math.min(110, Math.round(W / 6)) }, () => newFlake(true));
  }
  function newFlake(anyY) {
    return { x: Math.random() * W, y: anyY ? Math.random() * H : -10, r: rand(.6, 2.6), vy: rand(.18, .7), sw: Math.random() * 6.3, sp: rand(.005, .02), a: rand(.35, .9) };
  }

  function sparklePath(ctx, x, y, r, rot = 0) {
    ctx.save(); ctx.translate(x, y); ctx.rotate(rot);
    ctx.beginPath();
    ctx.moveTo(0, -r);
    ctx.quadraticCurveTo(0, 0, r, 0);
    ctx.quadraticCurveTo(0, 0, 0, r);
    ctx.quadraticCurveTo(0, 0, -r, 0);
    ctx.quadraticCurveTo(0, 0, 0, -r);
    ctx.fill(); ctx.restore();
  }
  function glow(ctx, x, y, r, color, a) {
    const g = ctx.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, hexA(color, a)); g.addColorStop(1, hexA(color, 0));
    ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, y, r, 0, 6.3); ctx.fill();
  }
  function hexA(hex, a) {
    const n = parseInt(hex.slice(1), 16);
    return `rgba(${n >> 16},${(n >> 8) & 255},${n & 255},${a})`;
  }

  function drawSky(t) {
    sctx.clearRect(0, 0, W, H);
    const sc = window.scrollY || 0;
    for (const s of stars) {
      const a = .25 + .75 * (.5 + .5 * Math.sin(t * .001 * s.s + s.p));
      const y = ((s.y - sc * s.z) % H + H) % H;
      sctx.fillStyle = hexA(s.c, a);
      sctx.beginPath(); sctx.arc(s.x, y, s.r, 0, 6.3); sctx.fill();
    }
    sctx.globalCompositeOperation = "lighter";
    for (const f of flares) {
      const k = .5 + .5 * Math.sin(t * .001 * f.s + f.p);
      const y = ((f.y - sc * f.z) % H + H) % H;
      glow(sctx, f.x, y, f.r * 2.4, f.c, .22 * k);
      sctx.fillStyle = hexA(f.c, .35 + .65 * k);
      sparklePath(sctx, f.x, y, f.r * (.55 + .45 * k), t * .0002 * f.s);
    }
    // падающие звёзды
    if (!reduce && t > nextShoot) {
      nextShoot = t + rand(2500, 6500);
      const fromLeft = Math.random() < .5;
      shooters.push({ x: fromLeft ? rand(-50, W * .4) : rand(W * .6, W + 50), y: rand(-20, H * .35), vx: (fromLeft ? 1 : -1) * rand(7, 11), vy: rand(2.5, 4.5), life: 0, max: rand(50, 80) });
    }
    for (let i = shooters.length - 1; i >= 0; i--) {
      const s = shooters[i]; s.life++; s.x += s.vx; s.y += s.vy;
      const k = Math.sin(Math.PI * s.life / s.max);
      const g = sctx.createLinearGradient(s.x, s.y, s.x - s.vx * 14, s.y - s.vy * 14);
      g.addColorStop(0, `rgba(247,244,237,${.95 * k})`); g.addColorStop(.3, `rgba(210,179,219,${.4 * k})`); g.addColorStop(1, "rgba(210,179,219,0)");
      sctx.strokeStyle = g; sctx.lineWidth = 1.6; sctx.lineCap = "round";
      sctx.beginPath(); sctx.moveTo(s.x, s.y); sctx.lineTo(s.x - s.vx * 14, s.y - s.vy * 14); sctx.stroke();
      glow(sctx, s.x, s.y, 8, "#f7f4ed", .6 * k);
      if (s.life >= s.max) shooters.splice(i, 1);
    }
    sctx.globalCompositeOperation = "source-over";
    // снег
    for (const f of flakes) {
      if (!reduce) { f.y += f.vy; f.sw += f.sp; f.x += Math.sin(f.sw) * .35; }
      if (f.y > H + 10) Object.assign(f, newFlake(false));
      sctx.fillStyle = `rgba(247,244,237,${f.a})`;
      sctx.beginPath(); sctx.arc(f.x, f.y, f.r, 0, 6.3); sctx.fill();
      if (f.r > 2) glow(sctx, f.x, f.y, f.r * 3, "#e9f3ff", .15);
    }
  }

  function burst(x, y, n = 30, power = 1) {
    if (reduce) n = Math.min(n, 10);
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2, v = rand(1.2, 5.5) * power;
      parts.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - rand(0, 1.5), life: 0, max: rand(45, 95), r: rand(2, 6.5), rot: Math.random() * 6, vr: rand(-.15, .15), c: pick(PAL), star: Math.random() < .7, g: .045 });
    }
  }
  function burstAt(el, n, power) {
    const r = el.getBoundingClientRect();
    burst(r.left + r.width / 2, r.top + r.height / 2, n, power);
  }
  function celebrate() {
    const waves = reduce ? 1 : 4;
    for (let w = 0; w < waves; w++) setTimeout(() => burst(rand(W * .2, W * .8), rand(H * .2, H * .55), 46, 1.3), w * 260);
    // золотой дождь сверху
    for (let i = 0; i < (reduce ? 10 : 60); i++) parts.push({ x: Math.random() * W, y: rand(-80, -5), vx: rand(-.4, .4), vy: rand(1.5, 3.5), life: 0, max: rand(120, 200), r: rand(2, 5), rot: 0, vr: rand(-.1, .1), c: pick(PAL), star: true, g: .01 });
  }
  function trail(x, y) {
    if (reduce || parts.length > 500) return;
    parts.push({ x: x + rand(-4, 4), y: y + rand(-4, 4), vx: rand(-.5, .5), vy: rand(-.2, .8), life: 0, max: rand(30, 55), r: rand(1.5, 3.5), rot: Math.random() * 6, vr: rand(-.1, .1), c: pick(PAL), star: true, g: .02 });
  }

  function drawFx() {
    fctx.clearRect(0, 0, W, H);
    if (!parts.length) return;
    fctx.globalCompositeOperation = "lighter";
    for (let i = parts.length - 1; i >= 0; i--) {
      const p = parts[i]; p.life++;
      p.vx *= .975; p.vy = p.vy * .975 + p.g; p.x += p.vx; p.y += p.vy; p.rot += p.vr;
      const k = 1 - p.life / p.max;
      if (k <= 0) { parts.splice(i, 1); continue; }
      const tw = .6 + .4 * Math.sin(p.life * .5 + p.rot * 3);
      glow(fctx, p.x, p.y, p.r * 3, p.c, .28 * k);
      fctx.fillStyle = hexA(p.c, k * tw);
      if (p.star) sparklePath(fctx, p.x, p.y, p.r * (.6 + .4 * k), p.rot);
      else { fctx.beginPath(); fctx.arc(p.x, p.y, p.r * .45, 0, 6.3); fctx.fill(); }
    }
    fctx.globalCompositeOperation = "source-over";
  }

  let running = true;
  function loop(t) {
    if (running) { drawSky(t); drawFx(); }
    requestAnimationFrame(loop);
  }
  document.addEventListener("visibilitychange", () => { running = !document.hidden; });

  let lastTrail = 0;
  addEventListener("pointermove", (e) => {
    const now = performance.now();
    if (now - lastTrail < 28) return;
    lastTrail = now; trail(e.clientX, e.clientY);
  }, { passive: true });
  addEventListener("pointerdown", (e) => { if (!reduce) burst(e.clientX, e.clientY, 7, .45); }, { passive: true });


  /* ---------- Voice ---------- */
  let ruVoice = null;
  function pickVoice() {
    if (!("speechSynthesis" in window)) return;
    const vs = speechSynthesis.getVoices();
    const ru = vs.filter((v) => /^ru[-_]RU/i.test(v.lang));
    const pref = ["Milena", "Yuri", "Katya", "Google русский", "Svetlana", "Dariya", "Dmitry"];
    ruVoice = pref.map((n) => ru.find((v) => v.name.includes(n))).find(Boolean) || ru.find((v) => v.localService) || ru[0] || vs.find((v) => /^ru/i.test(v.lang)) || null;
  }
  if ("speechSynthesis" in window) { pickVoice(); speechSynthesis.onvoiceschanged = pickVoice; }
  function speak(text, btn) {
    if (!("speechSynthesis" in window)) { toast("Speech is not available in this browser"); return; }
    speechSynthesis.cancel();
    const u = new SpeechSynthesisUtterance(text);
    u.lang = "ru-RU"; if (ruVoice) u.voice = ruVoice; u.rate = .8;
    $$(".talking").forEach((b) => b.classList.remove("talking"));
    if (btn) { btn.classList.add("talking"); u.onend = u.onerror = () => btn.classList.remove("talking"); }
    speechSynthesis.speak(u);
  }
  const ICON_SPEAK = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 9.5v5h3.5L12 18.5v-13L7.5 9.5z"/><path d="M15.5 9a4.5 4.5 0 0 1 0 6"/><path d="M18 6.5a8 8 0 0 1 0 11"/></svg>';
  const ICON_X = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg>';
  const ICON_L = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M15 5l-7 7 7 7"/></svg>';
  const ICON_R = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9 5l7 7-7 7"/></svg>';

  let toastT;
  function toast(msg) {
    const t = $("#toast"); t.textContent = msg; t.classList.add("show");
    clearTimeout(toastT); toastT = setTimeout(() => t.classList.remove("show"), 2600);
  }

  /* ---------- Constellation: a spiral galaxy of 33 stars ---------- */
  const CX = 150, CY = 118;
  const MAP_PTS = L.map((_, i) => {
    const u = (35 - i) / 35, th = 3.3 * Math.PI * Math.sqrt(u) + .5, r = 6 + 9.2 * th;
    return [CX + r * Math.cos(th), CY + r * Math.sin(th) * .92];
  });
  function renderMap() {
    const svg = $("#map"), all = state.learned.length === L.length;
    let h = '<defs><radialGradient id="halo"><stop offset="0" stop-color="#d2b3db" stop-opacity=".55"/><stop offset="1" stop-color="#d2b3db" stop-opacity="0"/></radialGradient></defs>';
    h += `<path class="guide" d="M${MAP_PTS.map((p) => p.map((n) => n.toFixed(1)).join(",")).join(" L")}"/>`;
    for (let i = 0; i < L.length - 1; i++) {
      if (isLearned(i) && isLearned(i + 1)) {
        const [a, b] = [MAP_PTS[i], MAP_PTS[i + 1]];
        h += `<path class="link" style="animation-delay:${i * 30}ms" d="M${a[0].toFixed(1)},${a[1].toFixed(1)} L${b[0].toFixed(1)},${b[1].toFixed(1)}"/>`;
      }
    }
    MAP_PTS.forEach(([x, y], i) => {
      const on = isLearned(i);
      if (on) h += `<circle class="halo" cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="9"/>`;
      h += `<circle class="pt ${on ? "on" : ""}" style="animation-delay:${(i * .37) % 3}s" cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="${on ? 3 : 2}"/>`;
      const dx = x - CX, dy = y - CY, d = Math.hypot(dx, dy) || 1;
      h += `<text class="lbl ${on ? "on" : ""}" x="${(x + dx / d * 8).toFixed(1)}" y="${(y + dy / d * 8 + 2.2).toFixed(1)}">${L[i].u}</text>`;
    });
    const r = all ? 13 : 9;
    if (all) h += `<circle class="halo" cx="${CX}" cy="${CY}" r="30"/>`;
    h += `<path class="apex ${all ? "on" : ""}" d="M${CX},${CY - r} Q${CX},${CY} ${CX + r},${CY} Q${CX},${CY} ${CX},${CY + r} Q${CX},${CY} ${CX - r},${CY} Q${CX},${CY} ${CX},${CY - r}Z"/>`;
    svg.innerHTML = h;
    const n = state.learned.length, best = Math.max(0, ...Object.values(state.best));
    $("#stat-learned").textContent = `${n} of 33 learned`;
    $("#stat-best").textContent = `★ best ${best} / 10`;
    footer();
  }

  /* ---------- Letter groups ---------- */
  function renderGroups() {
    $("#groups").innerHTML = GROUPS.map((g) => `
      <section class="sec grp">
        <h3 class="sec-h">${esc(g.title)}</h3>
        <p class="grp-note">${esc(g.note)}</p>
        <div class="alpha">${L.map((x, i) => x.g !== g.id ? "" : `
          <button class="lt ${isLearned(i) ? "on" : ""}" data-i="${i}" style="--d:${((i * .61) % 3).toFixed(2)}s" aria-label="${x.u}, ${esc(x.say)}${isLearned(i) ? ", learned" : ""}">
            <span class="lt-u">${x.u}</span><span class="lt-l">${x.l}</span>
            <span class="lt-s">${esc(x.say)}</span><span class="badge">★</span>
          </button>`).join("")}</div>
      </section>`).join("");
  }
  $("#groups").addEventListener("click", (e) => {
    const b = e.target.closest(".lt");
    if (!b || currentLetter >= 0) return;
    burstAt(b, 16, .6);
    openLetter(+b.dataset.i);
  });

  /* ---------- Letter sheet ---------- */
  const sheet = $("#sheet"), sheetIn = $("#sheet-in");
  let currentLetter = -1;
  const hl = (word, x) => [...word].map((ch) => ch === x.l || ch === x.u ? `<b>${ch}</b>` : esc(ch)).join("");

  function fillLetter(i) {
    const x = L[i], on = isLearned(i);
    sheetIn.innerHTML = `
      <div class="sheet-top">
        <button class="round" id="close" aria-label="Close">${ICON_X}</button>
        <span class="date">Letter ${i + 1} of 33</span>
        <span style="width:44px"></span>
      </div>
      <div class="lhero">
        <div class="big-l" aria-hidden="true"><span>${x.u}</span><span>${x.l}</span></div>
        <h2 id="letter-title" class="sr">${x.u} ${x.l}</h2>
        <div class="lmeta"><span class="pill">called «${esc(x.name)}»</span><span class="pill gold">${esc(x.say)}</span></div>
        <p class="lhint">${esc(x.hint)}</p>
        <button class="btn main" id="say-letter">${ICON_SPEAK} Listen</button>
      </div>
      <section class="sec">
        <h3 class="sec-h">Words with ${x.u}</h3>
        <div class="words">${x.words.map((w) => `
          <div class="word">
            <span class="w-e" aria-hidden="true">${w[3]}</span>
            <span class="w-t"><span class="w-ru">${hl(w[0], x)}</span><span class="w-say">${esc(w[2])}</span><span class="w-en">${esc(w[1])}</span></span>
            <button class="speak" data-say="${esc(w[0])}" aria-label="Listen to ${esc(w[0])}">${ICON_SPEAK}</button>
          </div>`).join("")}
        </div>
      </section>
      <section class="sec">
        <h3 class="sec-h">Remember it</h3>
        <div class="live"><p class="tip">${esc(x.tip)}</p></div>
      </section>
      <div class="lnav">
        <button class="round" id="prev" aria-label="Previous letter" ${i === 0 ? "disabled" : ""}>${ICON_L}</button>
        <button class="btn ${on ? "ghost" : "main"}" id="learn">${on ? "★ Learned" : "Got it! Light the star ✦"}</button>
        <button class="round" id="next" aria-label="Next letter" ${i === L.length - 1 ? "disabled" : ""}>${ICON_R}</button>
      </div>`;

    $("#close").onclick = () => history.back();
    $("#say-letter").onclick = (e) => { speak(x.name, e.currentTarget); burstAt($(".big-l"), 24, .8); };
    $(".words").onclick = (e) => { const b = e.target.closest(".speak"); if (b) speak(b.dataset.say, b); };
    $("#prev").onclick = () => go(i - 1);
    $("#next").onclick = () => go(i + 1);
    $("#learn").onclick = (e) => {
      const b = e.currentTarget;
      if (isLearned(i)) { go(i + 1 < L.length ? i + 1 : i); return; }
      state.learned.push(i); save();
      b.className = "btn ghost"; b.textContent = "★ Learned";
      burstAt(b, 50, 1.1);
      speak(state.learned.length === L.length ? "Молодец!" : "Отлично!");
      if (state.learned.length === L.length) { celebrate(); toast("All 33 stars are lit ✦"); }
      else toast(`${state.learned.length} of 33 stars are lit ✦`);
      renderMap(); renderGroups();
    };
  }
  function go(i) {
    if (i < 0 || i >= L.length) return;
    history.replaceState({ letter: i }, "", "#l-" + (i + 1));
    currentLetter = i; fillLetter(i); sheet.scrollTop = 0;
    const big = $(".big-l"); big.classList.add("enter");
  }
  function openLetter(i, fromHistory) {
    currentLetter = i;
    fillLetter(i);
    sheet.hidden = false; sheet.scrollTop = 0;
    requestAnimationFrame(() => requestAnimationFrame(() => sheet.classList.add("show")));
    document.body.classList.add("noscroll");
    if (!fromHistory) history.pushState({ letter: i }, "", "#l-" + (i + 1));
    setTimeout(() => speak(L[i].name), 500);
  }
  function closeLetter() {
    if (currentLetter < 0) return;
    currentLetter = -1;
    if ("speechSynthesis" in window) speechSynthesis.cancel();
    sheet.classList.remove("show");
    document.body.classList.remove("noscroll");
    setTimeout(() => { if (currentLetter < 0) { sheet.hidden = true; sheetIn.innerHTML = ""; } }, 700);
    renderGroups(); renderMap(); startPractice(mode);
  }
  addEventListener("popstate", (e) => {
    const i = e.state && Number.isInteger(e.state.letter) ? e.state.letter : -1;
    if (i >= 0) openLetter(i, true); else closeLetter();
  });
  addEventListener("keydown", (e) => {
    if (currentLetter < 0) return;
    if (e.key === "Escape") history.back();
    if (e.key === "ArrowRight") go(currentLetter + 1);
    if (e.key === "ArrowLeft") go(currentLetter - 1);
  });

  /* ---------- Practice ---------- */
  const ROUNDS = 10;
  let mode = "hear";
  const MODES = {
    hear: "Listen and tap the letter you hear",
    sound: "Which sound does this letter make?",
    read: "Read the word. What does it mean?"
  };
  $("#modes").addEventListener("click", (e) => {
    const b = e.target.closest(".mode"); if (!b) return;
    mode = b.dataset.mode;
    $$(".mode").forEach((m) => m.classList.toggle("on", m === b));
    startPractice(mode);
  });

  function prog(n, i) { return `<div class="gprog">${Array.from({ length: n }, (_, k) => `<i class="${k < i ? "on" : k === i ? "cur" : ""}"></i>`).join("")}</div>`; }
  function wrong(el) { el.classList.remove("wrong"); void el.offsetWidth; el.classList.add("wrong"); if (navigator.vibrate) navigator.vibrate(30); }

  function makeRound(m, pool) {
    const ti = pick(pool), t = L[ti];
    const others = (key, n) => shuffle(L.filter((x, k) => k !== ti && key(x) !== key(t))).reduce((acc, x) => {
      if (acc.length < n && !acc.some((y) => key(y) === key(x))) acc.push(x); return acc;
    }, []);
    if (m === "hear") {
      const opts = shuffle([t, ...others((x) => x.u, 3)]).map((x) => ({ label: `${x.u} ${x.l}`, ok: x === t }));
      return { say: t.name, head: `<button class="play" id="play" aria-label="Play the sound">${ICON_SPEAK}</button>`, opts, after: t.name };
    }
    if (m === "sound") {
      const opts = shuffle([t, ...others((x) => x.say, 3)]).map((x) => ({ label: x.say, ok: x === t }));
      return { head: `<div class="q-letter">${t.u}<span>${t.l}</span></div>`, opts, after: t.name };
    }
    const w = pick(t.words);
    const pool2 = shuffle(L.flatMap((x) => x.words).filter((v) => v[1] !== w[1]));
    const wrongs = [];
    for (const v of pool2) { if (wrongs.length < 3 && !wrongs.includes(v[1])) wrongs.push(v[1]); }
    const opts = shuffle([{ label: w[1], ok: true }, ...wrongs.map((s) => ({ label: s, ok: false }))]);
    return { head: `<div class="q-word">${esc(w[0])}</div><p class="q-say" id="q-say">${esc(w[2])} ${w[3]}</p>`, opts, after: w[0] };
  }

  function startPractice(m) {
    const box = $("#game");
    const focused = state.learned.length >= 4;
    const pool = focused ? state.learned.slice() : L.map((_, i) => i);
    let i = 0, score = 0;
    const show = () => {
      const r = makeRound(m, pool);
      let missed = false, locked = false;
      box.innerHTML = prog(ROUNDS, i) +
        `<p class="g-label">${MODES[m]}${i === 0 ? ` · ${focused ? `your ${pool.length} learned letters` : "all 33 letters"}` : ""}</p>` +
        `<div class="q-head">${r.head}</div>` +
        `<div class="opts">${r.opts.map((o, k) => `<button class="opt ${m === "sound" || m === "read" ? "" : "big"}" data-k="${k}">${esc(o.label)}</button>`).join("")}</div>`;
      const play = $("#play", box);
      if (play) { play.onclick = () => speak(r.say, play); if (i > 0 || box.dataset.started) speak(r.say, play); }
      $$(".opt", box).forEach((b) => b.onclick = () => {
        if (locked) return;
        const o = r.opts[+b.dataset.k];
        if (o.ok) {
          locked = true; b.classList.add("right"); burstAt(b, 30, .9);
          if (!missed) score++;
          const qs = $("#q-say", box); if (qs) qs.classList.add("show");
          speak(r.after);
          setTimeout(() => { i++; i < ROUNDS ? show() : done(); }, m === "read" ? 1500 : 1100);
        } else { missed = true; wrong(b); }
      });
    };
    const done = () => {
      const prev = state.best[m] || 0;
      state.best[m] = Math.max(prev, score); save(); renderMap();
      box.innerHTML = `<div class="result">
        <span class="big">★</span>
        <h4>${score} / ${ROUNDS}${score > prev ? " · new best!" : ""}</h4>
        <p>${score === ROUNDS ? "Perfect. Молодец!" : score >= 7 ? "Great reading. Отлично!" : "Keep going, every round helps. Хорошо!"}</p>
        <button class="btn ghost" id="again">Play again</button></div>`;
      if (score >= 7) celebrate(); else burstAt($(".result .big", box), 30, .9);
      speak(score === ROUNDS ? "Молодец!" : score >= 7 ? "Отлично!" : "Хорошо!");
      $("#again").onclick = () => { box.dataset.started = "1"; startPractice(m); };
    };
    show();
  }

  /* ---------- Install ---------- */
  function setupInstall() {
    const box = $("#install");
    if (matchMedia("(display-mode: standalone)").matches || navigator.standalone) return;
    const ios = /iphone|ipad|ipod/i.test(navigator.userAgent) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
    if (ios) { box.innerHTML = "<span>Add Азбука to your screen: tap Share, then Add to Home Screen ✦</span>"; box.hidden = false; }
    let deferred;
    addEventListener("beforeinstallprompt", (e) => {
      e.preventDefault(); deferred = e;
      box.innerHTML = '<span>Install Азбука as an app ✦</span><button class="btn main" style="flex:none" id="inst">Install</button>';
      box.hidden = false;
      $("#inst").onclick = async () => { deferred.prompt(); await deferred.userChoice; box.hidden = true; };
    });
  }
  function footer() {
    $("#foot").textContent = state.learned.length === L.length
      ? "All 33 stars are lit. You know the whole alphabet. Молодец!"
      : "Your progress is saved on this device.";
  }

  /* ---------- Start ---------- */
  resize();
  renderGroups(); renderMap(); setupInstall(); startPractice(mode);
  requestAnimationFrame(loop);
  let rt;
  addEventListener("resize", () => { clearTimeout(rt); rt = setTimeout(resize, 150); });

  const m = location.hash.match(/^#l-(\d+)$/);
  if (m && +m[1] >= 1 && +m[1] <= L.length) {
    history.replaceState(null, "", location.pathname + location.search);
    history.pushState({ letter: +m[1] - 1 }, "", "#l-" + m[1]);
    openLetter(+m[1] - 1, true);
  }

  if ("serviceWorker" in navigator && location.protocol.startsWith("http")) {
    addEventListener("load", () => navigator.serviceWorker.register("sw.js").catch(() => {}));
  }
})();
