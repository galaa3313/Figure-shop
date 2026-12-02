// =====================================================================
// ЗУРГИЙН ДАМЖУУЛАГЧ: /sbimg/<bucket>/<файл> → Supabase Storage-ийн зураг
// Зургийг Cloudflare-ийн кэшээр (үнэгүй, хязгааргүй) дамжуулж, Supabase-ийн
// "Cached Egress" (сард 5 GB) хязгаарыг бараг зарцуулахгүй болгоно.
// Нэг зураг Cloudflare-ийн серверт нэг л удаа Supabase-ээс татагдана, дараа нь кэшээс.
// =====================================================================

// Зөвхөн эдгээр нийтийн хавтаснаас (bucket) зураг дамжуулна
const BUCKETS = ["products", "reviews"];

export async function onRequestGet(context) {
  const { request, env, params } = context;
  // /sbimg/products/a/b.webp → "products/a/b.webp"
  const path = Array.isArray(params.path) ? params.path.join("/") : String(params.path || "");
  // Аюулгүй байдал: зөвшөөрөгдсөн хавтас, ".." болон хачин тэмдэгтгүй зам
  if (!BUCKETS.includes(path.split("/")[0]) || path.includes("..") || !/^[\w\-./]+$/.test(path)) {
    return new Response("Not found", { status: 404 });
  }
  const base = String(env.SUPABASE_URL || "").replace(/\/$/, "");
  if (!base) return new Response("Not configured", { status: 503 });

  // 1) Cloudflare-ийн кэшээс хайна
  const cache = caches.default;
  const key = new Request(new URL(request.url).origin + "/sbimg/" + path, { method: "GET" });
  const hit = await cache.match(key);
  if (hit) return hit;

  // 2) Байхгүй бол Supabase-ээс нэг удаа татна
  const up = await fetch(`${base}/storage/v1/object/public/${path}`, { cf: { cacheEverything: true, cacheTtl: 31536000 } });
  if (!up.ok) return new Response("Not found", { status: up.status === 400 ? 404 : up.status });

  // 3) Хөтөч болон Cloudflare 1 жил хадгална (файлын нэр бүр давтагдашгүй тул солигдохгүй)
  const res = new Response(up.body, {
    status: 200,
    headers: {
      "Content-Type": up.headers.get("Content-Type") || "application/octet-stream",
      "Cache-Control": "public, max-age=31536000, immutable",
      "X-Content-Type-Options": "nosniff"
    }
  });
  context.waitUntil(cache.put(key, res.clone()));
  return res;
}
