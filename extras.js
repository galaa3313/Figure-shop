/* =====================================================================
   FINN · НЭМЭЛТ БОЛОМЖУУД (extras.js)
   1. Өдөр/шөнийн горимын тойрог шилжилт     5. Хуваалцах товч (барааны цонхонд)
   2. Төлбөр амжилттай үеийн өнгөт цаас      6. Хэмжээний заавар (админаас)
   3. Зураг томруулагч (хоёр хуруу, дугуй)    7. Хайлтын санал (зурагтай)
   4. Саяхан үзсэн бараа                       8. Утсанд апп шиг суулгах (PWA)
   Сайтын үндсэн кодыг (сагс, төлбөр) хөндөхгүй — дээр нь нэмэгдэнэ.
   ===================================================================== */
(function () {
  "use strict";
  const $ = id => document.getElementById(id);
  const calm = matchMedia("(prefers-reduced-motion: reduce)").matches;
  // Сайтын туслах функцууд (index.html-д тодорхойлсон) — байхгүй бол аюулгүй орлуулга
  const E = s => (typeof esc === "function" ? esc(s) : String(s).replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c])));
  const F = n => (typeof fmt === "function" ? fmt(n) : n + "₮");
  const T = m => (typeof toast === "function" ? toast(m) : null);
  const P = id => (typeof byId === "function" ? byId(id) : null);
  const store = { get(k, d) { try { return JSON.parse(localStorage.getItem(k)) ?? d; } catch (e) { return d; } }, set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} } };

  // =================================================================
  // 1. ӨДӨР/ШӨНИЙН ГОРИМ: товчноос тойрог тэлж өнгө солигдоно
  // =================================================================
  const tb = $("themeBtn");
  if (tb && document.startViewTransition && !calm) {
    // Сайтын үндсэн товчны үйлдлээс өмнө барьж авна (capture)
    tb.addEventListener("click", e => {
      e.stopImmediatePropagation(); e.preventDefault();
      const r = tb.getBoundingClientRect(), x = r.left + r.width / 2, y = r.top + r.height / 2;
      // Дэлгэцийн хамгийн алс булан хүртэлх зай = тойргийн радиус
      const R = Math.hypot(Math.max(x, innerWidth - x), Math.max(y, innerHeight - y));
      const vt = document.startViewTransition(() => {
        const t = document.documentElement.getAttribute("data-theme") === "dark" ? "light" : "dark";
        document.documentElement.setAttribute("data-theme", t);
        try { localStorage.setItem("finn-theme", t); } catch (err) {}
      });
      vt.ready.then(() => document.documentElement.animate(
        { clipPath: [`circle(0px at ${x}px ${y}px)`, `circle(${R}px at ${x}px ${y}px)`] },
        { duration: 650, easing: "cubic-bezier(.4,0,.2,1)", pseudoElement: "::view-transition-new(root)" }));
    }, true);
  }

  // =================================================================
  // 2. ӨНГӨТ ЦААС (confetti): төлбөр амжилттай болоход
  // =================================================================
  window.finnConfetti = function () {
    if (calm) return;
    const c = document.createElement("canvas"); c.className = "fx-confetti"; document.body.appendChild(c);
    const dpr = Math.min(devicePixelRatio || 1, 2), W = innerWidth, H = innerHeight;
    c.width = W * dpr; c.height = H * dpr; const g = c.getContext("2d"); g.scale(dpr, dpr);
    // FINN-ий өнгө: улаан, хар, цагаан, саарал
    const COL = ["#e5172f", "#111111", "#ffffff", "#9aa0a6", "#e5172f"];
    // Хоёр буланаас дээш цацна
    const parts = Array.from({ length: 160 }, (_, i) => {
      const left = i % 2 === 0, a = (left ? -60 : -120) * Math.PI / 180 + (Math.random() - .5) * .9, v = 9 + Math.random() * 9;
      return { x: left ? 0 : W, y: H * .75, vx: Math.cos(a) * v, vy: Math.sin(a) * v, w: 6 + Math.random() * 6, h: 8 + Math.random() * 8,
        r: Math.random() * 6, vr: (Math.random() - .5) * .35, c: COL[i % COL.length] };
    });
    const t0 = performance.now();
    const step = t => {
      const k = (t - t0) / 2600; g.clearRect(0, 0, W, H);
      parts.forEach(p => {
        p.vy += .32; p.vx *= .99; p.x += p.vx; p.y += p.vy; p.r += p.vr;
        g.save(); g.translate(p.x, p.y); g.rotate(p.r); g.globalAlpha = Math.max(0, 1 - k * k);
        g.fillStyle = p.c; g.strokeStyle = "rgba(0,0,0,.15)";
        g.fillRect(-p.w / 2, -p.h / 2 * Math.abs(Math.cos(p.r * 2)), p.w, p.h * Math.abs(Math.cos(p.r * 2)) + 1);
        g.restore();
      });
      if (k < 1) requestAnimationFrame(step); else c.remove();
    };
    requestAnimationFrame(step);
  };

  // =================================================================
  // 3. ЗУРАГ ТОМРУУЛАГЧ: хоёр хуруугаар / хулганы дугуйгаар томруулж, чирж харна
  // =================================================================
  window.finnZoom = function (src, list) {
    list = (list && list.length ? list : [src]).filter(Boolean);
    let i = Math.max(0, list.indexOf(src)), s = 1, tx = 0, ty = 0;
    const z = document.createElement("div"); z.className = "fx-zoom"; z.setAttribute("role", "dialog"); z.setAttribute("aria-label", "Зураг томруулж харах");
    z.innerHTML = `<img alt="" draggable="false">
      <button type="button" class="fz-x" aria-label="Хаах">×</button>
      ${list.length > 1 ? `<button type="button" class="fz-p" aria-label="Өмнөх">‹</button><button type="button" class="fz-n" aria-label="Дараах">›</button><span class="fz-c"></span>` : ""}
      <span class="fz-h">${matchMedia("(pointer:coarse)").matches ? "Хоёр хуруугаар томруулна · хоёр товшвол 2.5×" : "Дугуйгаар томруулна · хоёр дарвал 2.5× · чирж харна"}</span>`;
    document.body.appendChild(z);
    const im = z.querySelector("img");
    const apply = () => { im.style.transform = `translate(${tx}px,${ty}px) scale(${s})`; z.classList.toggle("zoomed", s > 1.01); };
    // Хэт хол чирэгдэхээс сэргийлнэ (зураг дэлгэцээс гарахгүй)
    const clampT = () => { const mx = (im.offsetWidth * (s - 1)) / 2 + 40, my = (im.offsetHeight * (s - 1)) / 2 + 40; tx = Math.max(-mx, Math.min(mx, tx)); ty = Math.max(-my, Math.min(my, ty)); };
    const show = k => { i = (k + list.length) % list.length; s = 1; tx = ty = 0; im.src = list[i]; apply(); const c = z.querySelector(".fz-c"); if (c) c.textContent = `${i + 1} / ${list.length}`; };
    const close = () => { z.classList.add("out"); setTimeout(() => z.remove(), 200); removeEventListener("keydown", key); };
    const key = e => { if (e.key === "Escape") close(); if (e.key === "ArrowRight" && list.length > 1) show(i + 1); if (e.key === "ArrowLeft" && list.length > 1) show(i - 1); };
    addEventListener("keydown", key);
    z.querySelector(".fz-x").onclick = close;
    if (list.length > 1) { z.querySelector(".fz-p").onclick = e => { e.stopPropagation(); show(i - 1); }; z.querySelector(".fz-n").onclick = e => { e.stopPropagation(); show(i + 1); }; }
    // Хулганы дугуй: курсорын цэг рүү томруулна
    z.addEventListener("wheel", e => {
      e.preventDefault();
      const r = im.getBoundingClientRect(), ns = Math.min(5, Math.max(1, s * (e.deltaY < 0 ? 1.15 : 1 / 1.15)));
      const cx = e.clientX - (r.left + r.width / 2), cy = e.clientY - (r.top + r.height / 2);
      tx -= cx * (ns / s - 1); ty -= cy * (ns / s - 1); s = ns; if (s === 1) tx = ty = 0; clampT(); apply();
    }, { passive: false });
    // Хоёр дарах / товших: 1× ↔ 2.5×
    let lastTap = 0;
    const dbl = (x, y) => { if (s > 1) { s = 1; tx = ty = 0; } else { const r = im.getBoundingClientRect(); s = 2.5; tx = -(x - (r.left + r.width / 2)) * 1.5; ty = -(y - (r.top + r.height / 2)) * 1.5; clampT(); } apply(); };
    // Хуруу / хулгана: нэг хуруу = чирэх (томорсон үед) эсвэл шударч дараагийн зураг; хоёр хуруу = томруулах
    const pts = new Map(); let start = null;
    z.addEventListener("pointerdown", e => {
      if (e.target.closest("button")) return;
      z.setPointerCapture(e.pointerId); pts.set(e.pointerId, { x: e.clientX, y: e.clientY });
      if (pts.size === 1) start = { x: e.clientX, y: e.clientY, tx, ty, t: Date.now() };
      if (pts.size === 2) { const [a, b] = [...pts.values()]; start = { d: Math.hypot(a.x - b.x, a.y - b.y), s }; }
    });
    z.addEventListener("pointermove", e => {
      if (!pts.has(e.pointerId)) return; pts.set(e.pointerId, { x: e.clientX, y: e.clientY });
      if (pts.size === 2 && start && start.d) { const [a, b] = [...pts.values()]; s = Math.min(5, Math.max(1, start.s * Math.hypot(a.x - b.x, a.y - b.y) / start.d)); clampT(); apply(); }
      else if (pts.size === 1 && start && s > 1) { tx = start.tx + e.clientX - start.x; ty = start.ty + e.clientY - start.y; clampT(); apply(); }
    });
    const up = e => {
      if (!pts.has(e.pointerId)) return;
      const st = start; pts.delete(e.pointerId);
      if (pts.size) return;
      if (st && st.t !== undefined && s <= 1.01) {
        const dx = e.clientX - st.x, dy = e.clientY - st.y, quick = Date.now() - st.t < 300;
        // Шударвал дараагийн/өмнөх зураг, доош шударвал хаана
        if (list.length > 1 && Math.abs(dx) > 60 && Math.abs(dx) > Math.abs(dy)) show(i + (dx < 0 ? 1 : -1));
        else if (dy > 90 && Math.abs(dy) > Math.abs(dx)) close();
        else if (quick && Math.abs(dx) < 8 && Math.abs(dy) < 8) {
          // Хоёр товшилт эсэх
          if (Date.now() - lastTap < 320) { dbl(e.clientX, e.clientY); lastTap = 0; } else { lastTap = Date.now(); if (e.target === z) setTimeout(() => { if (lastTap && s <= 1.01) close(); }, 330); }
        }
      } else if (st && st.t !== undefined && Math.hypot(e.clientX - st.x, e.clientY - st.y) < 8) {
        if (Date.now() - lastTap < 320) { dbl(e.clientX, e.clientY); lastTap = 0; } else lastTap = Date.now();
      }
      start = null;
    };
    z.addEventListener("pointerup", up); z.addEventListener("pointercancel", up);
    show(i);
  };

  // =================================================================
  // 4–6. БАРААНЫ ЦОНХ: саяхан үзсэнд нэмэх, хуваалцах товч, хэмжээний заавар
  // =================================================================
  const RECENT = "finn-recent";
  if (typeof window.openModal === "function") {
    const orig = window.openModal;
    window.openModal = function (id) {
      const r = orig.apply(this, arguments);
      try { afterModal(id); } catch (e) {}
      return r;
    };
  }
  function afterModal(id) {
    const p = P(id), m = $("modal"); if (!p || !m || m.hidden) return;
    // Саяхан үзсэн: эхэнд нь нэмнэ, 12 хүртэл хадгална
    const list = [id, ...store.get(RECENT, []).filter(x => x !== id)].slice(0, 12);
    store.set(RECENT, list); renderRecent();
    // Хуваалцах товч (зүрхний хажууд)
    const fav = $("mFav");
    if (fav && !m.querySelector(".pd-share")) {
      fav.insertAdjacentHTML("afterend", `<button type="button" class="pd-share" id="mShare"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" aria-hidden="true"><path d="M12 15V3M7 8l5-5 5 5M5 13v6a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-6"/></svg>Хуваалцах</button>`);
      $("mShare").onclick = () => share(p);
    }
    // Хэмжээний заавар: хэмжээний сонголттой бараанд, админ хүснэгт оруулсан бол
    const sg = window.FINN_SG || {};
    if (p.options) {
      const si = p.options.findIndex(o => /хэмжээ|size|размер/i.test(o.label));
      if (si > -1) {
        const vals = p.options[si].values || [];
        // Гутал: хэмжээ нь 30–50 хоорондын тоо
        const shoe = vals.length && vals.every(v => /^\d{2}(\.5)?$/.test(v) && +v >= 30 && +v <= 50);
        const table = (shoe ? sg.shoes : sg.clothes) || "";
        const opt = m.querySelectorAll(".opt")[si];
        if (table.trim() && opt && !opt.querySelector(".sg-link")) {
          opt.querySelector("span").insertAdjacentHTML("afterend", `<button type="button" class="sg-link">📏 Хэмжээний заавар</button>`);
          opt.querySelector(".sg-link").onclick = () => sizeGuide(table, shoe ? "Гутлын хэмжээ" : "Хувцасны хэмжээ");
        }
      }
    }
  }
  // Хуваалцах: утсан дээр Messenger/Instagram г.м. сонгох цонх, компьютер дээр холбоос хуулна
  async function share(p) {
    const url = location.origin + "/#p/" + encodeURIComponent(p.id);
    const data = { title: p.name + " · FINN", text: `${p.name} — ${F(p.price)}`, url };
    try {
      if (navigator.share) { await navigator.share(data); return; }
      await navigator.clipboard.writeText(url); T("Холбоос хуулагдлаа ✓ — Messenger-т буулгаж илгээнэ үү");
    } catch (e) {
      if (e && e.name === "AbortError") return;
      // Хуулах боломжгүй бол холбоосыг харуулна
      prompt("Энэ холбоосыг хуулж илгээнэ үү:", url);
    }
  }
  // Хэмжээний хүснэгт: "a | b | c" мөрүүдээс хүснэгт үүсгэж доод хуудсаар харуулна
  function sizeGuide(text, title) {
    const rows = text.split("\n").map(r => r.split("|").map(c => c.trim())).filter(r => r.some(Boolean));
    if (!rows.length) return;
    const d = document.createElement("div"); d.className = "fx-sg"; d.setAttribute("role", "dialog");
    d.innerHTML = `<div class="fx-sg-box"><div class="fx-sg-h"><b>📏 ${E(title)}</b><button type="button" aria-label="Хаах">×</button></div>
      <div class="fx-sg-t"><table><thead><tr>${rows[0].map(c => `<th>${E(c)}</th>`).join("")}</tr></thead>
      <tbody>${rows.slice(1).map(r => `<tr>${r.map(c => `<td>${E(c)}</td>`).join("")}</tr>`).join("")}</tbody></table></div>
      <p>Хэмжээ эргэлзээтэй бол бидэнд мессеж бичээрэй — тохирохыг нь зөвлөнө.</p></div>`;
    document.body.appendChild(d);
    const close = () => { d.classList.add("out"); setTimeout(() => d.remove(), 220); };
    d.onclick = e => { if (e.target === d || e.target.closest(".fx-sg-h button")) close(); };
  }

  // Саяхан үзсэн барааны мөр: "Бүх бараа"-ны доор
  function renderRecent() {
    const shop = $("shop"); if (!shop) return;
    let sec = $("recent");
    const items = store.get(RECENT, []).map(P).filter(p => p && p.img).slice(0, 10);
    if (items.length < 2) { if (sec) sec.hidden = true; return; }   // 1-ээс олон үзсэн үед л
    if (!sec) {
      sec = document.createElement("section"); sec.className = "wrap fx-recent"; sec.id = "recent"; sec.setAttribute("aria-label", "Саяхан үзсэн");
      shop.insertAdjacentElement("afterend", sec);
      sec.addEventListener("click", e => {
        const b = e.target.closest("[data-rid]"); if (b) return window.openModal(b.dataset.rid);
        if (e.target.closest(".fx-rclear")) { store.set(RECENT, []); renderRecent(); }
      });
    }
    sec.hidden = false;
    sec.innerHTML = `<div class="fx-rh"><h2>Саяхан үзсэн</h2><button type="button" class="fx-rclear">Цэвэрлэх</button></div>
      <div class="fx-rrow">${items.map(p => `<button type="button" class="fx-ri" data-rid="${E(p.id)}"><img src="${E(p.img)}" alt="" loading="lazy"><b>${E(p.name)}</b><span>${F(p.price)}</span></button>`).join("")}</div>`;
  }
  // Бараа мэдээллийн сангаас ирсний дараа (жагсаалт зурагдахад) мөрийг шинэчилнэ
  const grid = $("grid");
  if (grid) { let t = 0; new MutationObserver(() => { clearTimeout(t); t = setTimeout(renderRecent, 300); }).observe(grid, { childList: true }); }

  // =================================================================
  // 7. ХАЙЛТЫН САНАЛ: бичих зуураа зурагтай бараа гарч ирнэ
  // =================================================================
  const q = $("q");
  if (q) {
    const box = document.createElement("div"); box.className = "fx-sugg"; box.hidden = true; box.setAttribute("role", "listbox");
    (q.closest(".search") || q.parentElement).appendChild(box);
    let sel = -1, hits = [];
    const norm = s => String(s || "").toLowerCase();
    const draw = () => {
      const v = norm(q.value.trim());
      if (v.length < 1 || typeof PRODUCTS === "undefined") { box.hidden = true; return; }
      const all = PRODUCTS.filter(p => p.id !== "qpaytest" && norm(p.name + " " + p.series + " " + (p.line || "")).includes(v));
      // Нэр нь хайлтаар эхэлсэн нь эхэнд
      hits = all.sort((a, b) => (norm(b.name).startsWith(v) ? 1 : 0) - (norm(a.name).startsWith(v) ? 1 : 0)).slice(0, 6); sel = -1;
      // Тохирох хэсгийг тодруулна
      const mark = s => { const t = String(s), k = norm(t).indexOf(v); return k < 0 ? E(t) : E(t.slice(0, k)) + "<mark>" + E(t.slice(k, k + v.length)) + "</mark>" + E(t.slice(k + v.length)); };
      box.innerHTML = hits.length ? hits.map((p, k) => `<button type="button" role="option" data-sid="${E(p.id)}" data-k="${k}">
          <img src="${E(p.img)}" alt=""><span><b>${mark(p.name)}</b><small>${E(p.series || "")}</small></span><em>${F(p.price)}</em></button>`).join("")
          + (all.length > hits.length ? `<div class="fx-smore">Бүх ${all.length} үр дүнг доор харуулж байна ↓</div>` : "")
        : `<div class="fx-snone">“${E(q.value.trim())}” олдсонгүй</div>`;
      box.hidden = false;
    };
    q.addEventListener("input", draw);
    q.addEventListener("focus", () => { if (q.value.trim()) draw(); });
    // Сум товчоор сонгож, Enter дарахад нээнэ
    q.addEventListener("keydown", e => {
      if (box.hidden || !hits.length) return;
      if (e.key === "ArrowDown" || e.key === "ArrowUp") { e.preventDefault(); sel = (sel + (e.key === "ArrowDown" ? 1 : -1) + hits.length) % hits.length;
        box.querySelectorAll("[data-k]").forEach(b => b.classList.toggle("on", +b.dataset.k === sel)); }
      if (e.key === "Enter" && sel > -1) { e.preventDefault(); box.hidden = true; window.openModal(hits[sel].id); }
      if (e.key === "Escape") box.hidden = true;
    });
    box.addEventListener("mousedown", e => e.preventDefault());   // дарахад талбар фокусаа алдахгүй
    box.addEventListener("click", e => { const b = e.target.closest("[data-sid]"); if (b) { box.hidden = true; window.openModal(b.dataset.sid); } });
    document.addEventListener("click", e => { if (!e.target.closest(".fx-sugg") && e.target !== q) box.hidden = true; });
  }

  // =================================================================
  // 8. УТСАНД АПП ШИГ СУУЛГАХ (PWA)
  // =================================================================
  if ("serviceWorker" in navigator && (location.protocol === "https:" || location.hostname === "localhost") && !/preview/.test(location.search)) {
    addEventListener("load", () => navigator.serviceWorker.register("/sw.js").catch(() => {}));
  }
  const DISMISS = "finn-install-off";
  const standalone = matchMedia("(display-mode: standalone)").matches || navigator.standalone;
  const banner = (html, onOk) => {
    if (store.get(DISMISS, 0) > Date.now() || standalone || document.querySelector(".fx-inst")) return;
    const b = document.createElement("div"); b.className = "fx-inst"; b.setAttribute("role", "dialog");
    b.innerHTML = `<img src="/brand/icon-192.png" alt=""><div>${html}</div>${onOk ? '<button type="button" class="ok">Суулгах</button>' : ""}<button type="button" class="no" aria-label="Хаах">×</button>`;
    document.body.appendChild(b); requestAnimationFrame(() => b.classList.add("on"));
    const hide = () => { b.classList.remove("on"); setTimeout(() => b.remove(), 300); };
    b.querySelector(".no").onclick = () => { store.set(DISMISS, Date.now() + 14 * 864e5); hide(); };   // 14 хоног асуухгүй
    if (onOk) b.querySelector(".ok").onclick = () => { hide(); onOk(); };
  };
  // Android/Chrome: хөтөч суулгах боломжтойг мэдэгдвэл 25 секундийн дараа санал болгоно
  let deferred = null;
  addEventListener("beforeinstallprompt", e => {
    e.preventDefault(); deferred = e;
    setTimeout(() => banner("<b>FINN-ийг утсандаа суулгах</b><span>Нүүр дэлгэцээс апп шиг нэг товшилтоор нээнэ</span>", async () => {
      if (!deferred) return; deferred.prompt(); const r = await deferred.userChoice.catch(() => null); deferred = null;
      if (r && r.outcome === "accepted") T("FINN нүүр дэлгэцэд нэмэгдлээ ✓");
    }), 25000);
  });
  // iPhone (Safari): суулгах товч байхгүй тул заавар харуулна (40 секундийн дараа, нэг удаа)
  const ios = /iPhone|iPad|iPod/.test(navigator.userAgent) && /Safari/.test(navigator.userAgent) && !/CriOS|FxiOS|FBAN|Instagram/.test(navigator.userAgent);
  if (ios && !standalone) setTimeout(() => banner("<b>FINN-ийг нүүр дэлгэцэндээ нэмэх</b><span>Доод талын <b>Хуваалцах ⬆</b> → <b>Add to Home Screen</b> дарна</span>"), 40000);
})();
