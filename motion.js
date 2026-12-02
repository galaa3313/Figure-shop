/* =====================================================================
   FINN · ХӨДӨЛГӨӨН (motion.js)
   Гүйлгэхэд гарч ирэх, нүүрний parallax, сагс руу нисэх, долгион товч, явцын шугам.
   Сайтын үндсэн код (сагс, төлбөр, нэвтрэх)-ийг хөндөхгүй — зөвхөн ажиглаж, анги нэмнэ.
   ===================================================================== */
(function () {
  "use strict";
  const doc = document.documentElement;
  // Хөдөлгөөн багасгах тохиргоотой бол юу ч хийхгүй (бүх зүйл шууд харагдана)
  const calm = matchMedia("(prefers-reduced-motion: reduce)").matches;
  if (calm) { doc.classList.remove("mo"); return; }
  // Ажиллаж байгааг тэмдэглэнэ (index.html дахь хамгаалалт "mo"-г устгахгүй)
  window.__mo = true;
  doc.classList.add("mo");
  const $ = id => document.getElementById(id);
  const fine = matchMedia("(hover: hover) and (pointer: fine)").matches; // хулгана байгаа эсэх

  // ----- 1. ГҮЙЛГЭХЭД ГАРЧ ИРЭХ -----
  // Дэлгэцэнд орж ирэхэд "in" анги нэмнэ; нэг мөрөнд хамт орсон элементүүд ээлж дараалан гарна
  const io = new IntersectionObserver(entries => {
    let k = 0;
    entries.filter(e => e.isIntersecting).sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top || a.boundingClientRect.left - b.boundingClientRect.left)
      .forEach(e => { e.target.style.setProperty("--mo-d", Math.min(k++ * 0.07, .5) + "s"); e.target.classList.add("in"); io.unobserve(e.target); });
  }, { rootMargin: "0px 0px -8% 0px", threshold: .08 });
  const SEL = ".sechead, .st, .pr, #slider, .faq details, .mo-rv";
  const watch = root => root.querySelectorAll(SEL).forEach(el => { if (!el.classList.contains("in")) io.observe(el); });
  watch(document);

  // ----- 2. БАРААНЫ КАРТ: шүүлтүүр солигдоход л дахин анимейшн хийнэ -----
  // Сагсанд нэмэхэд бүх карт дахин зурагддаг — тэр үед (ижил бараанууд) шууд харуулна
  const grid = $("grid");
  let sig = "";
  const cards = () => {
    if (!grid) return;
    const list = [...grid.querySelectorAll(".card")];
    // Картын жагсаалтын "гарын үсэг": бараануудын дугаараар
    const now = list.map(c => (c.querySelector("[data-open]") || {}).dataset?.open || "").join(",");
    if (now === sig) { list.forEach(c => c.classList.add("in", "now")); return; }
    sig = now;
    list.forEach(c => io.observe(c));
  };
  if (grid) { new MutationObserver(cards).observe(grid, { childList: true }); cards(); }
  // Бусад хэсэг (постер, алхам, асуулт) хожим ачаалагдвал тэднийг ч ажиглана
  new MutationObserver(ms => ms.forEach(m => m.addedNodes.forEach(n => { if (n.nodeType === 1) { if (n.matches?.(SEL)) io.observe(n); watch(n); } })))
    .observe(document.body, { childList: true, subtree: true });
  // Хамгаалалт: ямар нэг шалтгаанаар ажиглагдаагүй элемент 4 секундын дараа заавал харагдана
  setTimeout(() => document.querySelectorAll(SEL + ", #grid .card").forEach(el => el.classList.add("in")), 4000);

  // ----- 3. НҮҮР: гүйлгэхэд зураг удаан, бичиг бүдгэрч дээш (parallax) -----
  const lb = $("lookbook");
  if (lb && !lb.querySelector(".mo-cue")) lb.insertAdjacentHTML("beforeend", '<span class="mo-cue" aria-hidden="true"></span>');
  // Гүйлгэлтийн явцын шугам ба дээш буцах товч
  const prog = document.createElement("div"); prog.className = "mo-prog"; prog.setAttribute("aria-hidden", "true"); document.body.appendChild(prog);
  const up = document.createElement("button"); up.type = "button"; up.className = "mo-top"; up.setAttribute("aria-label", "Дээш буцах");
  up.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M12 19V5M5 12l7-7 7 7"/></svg>';
  up.onclick = () => scrollTo({ top: 0, behavior: "smooth" });
  document.body.appendChild(up);
  let ticking = false;
  const onScroll = () => {
    if (ticking) return; ticking = true;
    requestAnimationFrame(() => {
      ticking = false;
      const y = scrollY, h = innerHeight, max = Math.max(1, doc.scrollHeight - h);
      prog.style.setProperty("--mo-p", (y / max).toFixed(4));
      doc.classList.toggle("mo-scrolled", y > 20);
      up.classList.toggle("on", y > h * 1.4);
      // Нүүр харагдаж байх үед л тооцно
      if (lb && y < lb.offsetHeight + 100) {
        const r = Math.min(1, y / Math.max(1, lb.offsetHeight));
        lb.style.setProperty("--mo-y", (y * .35).toFixed(1) + "px");      // зураг удаан хөдөлнө
        lb.style.setProperty("--mo-ty", (-y * .18).toFixed(1) + "px");    // бичиг бага зэрэг дээш
        lb.style.setProperty("--mo-to", (1 - r * 1.3).toFixed(3));        // бичиг бүдгэрнэ
      }
    });
  };
  addEventListener("scroll", onScroll, { passive: true }); onScroll();

  // ----- 4. ТОВЧ ДАРАХАД ДОЛГИОН (ripple) -----
  document.addEventListener("pointerdown", e => {
    const b = e.target.closest(".add, .btn, .filters button, .primary"); if (!b) return;
    const r = b.getBoundingClientRect(), d = Math.max(r.width, r.height) * 2.2;
    const s = document.createElement("span"); s.className = "mo-rip";
    s.style.cssText = `width:${d}px;height:${d}px;left:${e.clientX - r.left - d / 2}px;top:${e.clientY - r.top - d / 2}px`;
    b.appendChild(s); setTimeout(() => s.remove(), 650);
  }, { passive: true });

  // ----- 5. САГС РУУ НИСЭХ: барааны зураг сагсны товч руу нисч очно -----
  const cartBtn = () => {
    // Утсанд доод мөрийн сагс, компьютерт дээд цэсний сагс
    const m = $("mbar"), c = $("openCart");
    return m && !m.hidden && m.offsetParent && innerWidth < 860 ? m : c;
  };
  const fly = (img) => {
    const to = cartBtn(); if (!img || !to || !img.complete) return;
    const a = img.getBoundingClientRect(), b = to.getBoundingClientRect(); if (!a.width) return;
    const f = img.cloneNode(); f.className = "mo-fly"; f.removeAttribute("loading");
    const size = Math.min(a.width, a.height, 160);
    Object.assign(f.style, { left: a.left + (a.width - size) / 2 + "px", top: a.top + (a.height - size) / 2 + "px", width: size + "px", height: size + "px" });
    document.body.appendChild(f);
    const dx = b.left + b.width / 2 - (a.left + a.width / 2), dy = b.top + b.height / 2 - (a.top + a.height / 2);
    // Нуман замаар (дээш гарч байгаад унана) нисч, жижгэрнэ
    const anim = f.animate([
      { transform: "translate(0,0) scale(1) rotate(0)", opacity: 1 },
      { transform: `translate(${dx * .5}px,${dy * .5 - 120}px) scale(.55) rotate(-8deg)`, opacity: 1, offset: .55 },
      { transform: `translate(${dx}px,${dy}px) scale(.12) rotate(4deg)`, opacity: .3 }
    ], { duration: 760, easing: "cubic-bezier(.5,0,.3,1)" });
    anim.onfinish = () => { f.remove(); to.classList.remove("mo-catch"); void to.offsetWidth; to.classList.add("mo-catch"); };
  };
  // Барааны картын "сагслах" товч: сонголтгүй бараа шууд сагсанд орно (сонголттой бол цонх нээгдэнэ)
  document.addEventListener("click", e => {
    const a = e.target.closest("#grid .add"); if (!a) return;
    try { const p = typeof byId === "function" ? byId(a.dataset.id) : null; if (p && p.options) return; if (a.classList.contains("in") && !(p && p.pre)) return; } catch (x) {}
    fly(a.closest(".card")?.querySelector(".ph img"));
  }, true);
  // Барааны цонхны "Сагсанд нэмэх" товч
  document.addEventListener("click", e => {
    const a = e.target.closest("#mAdd"); if (!a || a.disabled) return;
    // Цонхны зургийн гүйлгэгчээс (car) яг харагдаж буй зургийг олно; 360° бол идэвхтэй кадр
    const car = $("car"), spin = document.querySelector("#stage img.on");
    let im = spin && spin.offsetParent ? spin : null;
    if (!im && car) { const c = car.getBoundingClientRect(), mid = c.left + c.width / 2;
      im = [...car.querySelectorAll("img")].find(x => { const r = x.getBoundingClientRect(); return r.left <= mid && r.right >= mid; }) || car.querySelector("img"); }
    fly(im);
  }, true);

  // ----- 6. НҮҮРНИЙ ТОВЧ: хулгана руу бага зэрэг татагдана (соронзон) -----
  if (fine) document.querySelectorAll(".lookbook .btn").forEach(b => {
    b.addEventListener("pointermove", e => { const r = b.getBoundingClientRect(); b.style.translate = `${((e.clientX - r.left) / r.width - .5) * 10}px ${((e.clientY - r.top) / r.height - .5) * 8}px`; });
    b.addEventListener("pointerleave", () => { b.style.translate = ""; });
  });

  // ----- 7. ДОТООД ХОЛБООС (#shop гэх мэт): зөөлөн гүйлгэнэ -----
  document.addEventListener("click", e => {
    const a = e.target.closest('a[href^="#"]'); if (!a) return;
    const id = a.getAttribute("href").slice(1); if (!id) return;
    const t = document.getElementById(id); if (!t || t.tagName === "DIALOG") return;
    // Зөвхөн хуудасны хэсгүүдэд (бараа, асуулт г.м.) — сайтын бусад #холбоосыг хөндөхгүй
    if (!/^(shop|how|faq|reviews|promos|zones|drops)$/.test(id)) return;
    e.preventDefault(); t.scrollIntoView({ behavior: "smooth", block: "start" });
  });
})();
