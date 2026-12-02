/* =====================================================================
   FINN · Service Worker (утсанд апп шиг суулгах, интернэт тасарсан үед)
   - Хуудас (HTML): эхлээд интернэтээс (шинэ хувилбар), тасарвал хадгалснаас
   - Зураг, лого: хадгалснаас шууд (хурдан), ар талд шинэчилнэ
   - /api/, админ, төлбөр: ХЭЗЭЭ Ч хадгалахгүй (үргэлж шинэ)
   ===================================================================== */
const V = "finn-v1";                               // хувилбар: солиход хуучин кэш устна
const PAGES = V + "-pages", ASSETS = V + "-assets";

self.addEventListener("install", e => {
  // Интернэтгүй үед харуулах нүүр хуудсыг урьдчилан хадгална
  e.waitUntil(caches.open(PAGES).then(c => c.add("/")).catch(() => {}));
  self.skipWaiting();
});
self.addEventListener("activate", e => {
  // Хуучин хувилбарын кэшийг устгана
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => !k.startsWith(V)).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});

self.addEventListener("fetch", e => {
  const r = e.request, u = new URL(r.url);
  // Зөвхөн өөрийн сайтын GET хүсэлт; бусдыг (Supabase, QPay, API) хөндөхгүй
  if (r.method !== "GET" || u.origin !== location.origin) return;
  if (u.pathname.startsWith("/api/") || /admin|privacy/.test(u.pathname)) return;
  // Хуудас: интернэтээс, тасарвал хадгалснаас
  if (r.mode === "navigate") {
    e.respondWith(fetch(r).then(res => { const c = res.clone(); caches.open(PAGES).then(x => x.put(r, c)); return res; })
      .catch(() => caches.match(r).then(m => m || caches.match("/"))));
    return;
  }
  // Зураг, лого: хадгалснаас шууд, ар талд шинэчилнэ
  if (/^\/(img|brand|sbimg)\//.test(u.pathname)) {
    e.respondWith(caches.open(ASSETS).then(async c => {
      const hit = await c.match(r);
      const net = fetch(r).then(res => { if (res.ok) c.put(r, res.clone()); return res; }).catch(() => hit);
      return hit || net;
    }));
  }
  // Бусад (css, js): хөтчийн ердийн дүрмээр (шинэ хувилбар шууд ирнэ)
});
