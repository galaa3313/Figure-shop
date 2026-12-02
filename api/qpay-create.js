// Захиалгад QPay нэхэмжлэх үүсгэж, QR болон банкны холбоосыг буцаана.
// Туслах функцууд
const L = require("./_lib.js");
// Supabase: нэвтэрсэн хэрэглэгч, захиалгын хүснэгт
const SB = require("./_sb.js");
// FINN Fit гишүүний дэлгүүрийн хөнгөлөлт
const F = require("./_fit.js");

// Сайтаас "Захиалга үүсгэх" дарахад энд ирнэ
module.exports = async (req, res) => {
  if (req.method !== "POST") return res.status(405).json({ ok: false });
  // QPay тохируулаагүй бол сайт дансаар шилжүүлэх хувилбар руу шилжинэ
  if (!L.qpayReady()) return res.status(503).json({ ok: false, error: "qpay_not_configured" });
  // Нэг хүнээс богино хугацаанд хэт олон захиалга ирвэл (спам) татгалзана
  // 10 минутад нэг хаягаас 10 хүртэл захиалга (нэг сүлжээнд олон хүн байж болох тул арай өргөн)
  if (L.limited(req, 10)) return res.status(429).json({ ok: false, error: "too_many" });
  // Захиалгыг шалгаж, үнийг сервер дээр бодно
  const o = await L.order(L.body(req));
  // Нэвтэрсэн хэрэглэгч бол түүний id-г захиалгад холбоно (зочин бол null)
  const user = await SB.userFrom(req).catch(() => null);
  if (!o) return res.status(400).json({ ok: false, error: "invalid" });
  // FINN Fit гишүүн бол дэлгүүрийн хөнгөлөлт (сайтынхтай ижил томьёо: бүхэлдээ бөөрөнхийлнө)
  const disc = await F.discount(user && user.id);
  if (disc) { o.total = Math.round(o.total * (100 - disc) / 100); o.items += `; FINN Fit гишүүний хөнгөлөлт −${disc}%`; }
  try {
    // Төлбөр ормогц QPay мэдэгдэх хаяг
    // Аюулгүй байдал: ижил дугаартай захиалга аль хэдийн байвал шинэ нэхэмжлэх үүсгэхгүй
    // (хуурамч хүсэлтээр бусад/хуучин захиалгыг хямд нэхэмжлэхээр "төлөгдсөн" болгохоос сэргийлнэ)
    if (await SB.orderByCode(o.code)) return res.status(409).json({ ok: false, error: "code_used" });
    // Үлдэгдэл хасна: дууссан бараа байвал нэхэмжлэх үүсгэхгүй, аль нь дууссаныг буцаана
    const st = await SB.stockTake(o.code, o.stock);
    if (!st || !st.ok) return res.status(409).json({ ok: false, error: st && st.error || "sold_out", items: (st && st.items) || [] });
    // Нэхэмжлэх үүсгэж чадахгүй бол хассан үлдэгдлийг буцаана
    var stHeld = !st.skip;
    // Буцах хаяг: хүсэлтийн толгойгоос биш, тохиргооны SITE_URL-аас (хуурамч host-оос хамгаална)
    const host = (process.env.SITE_URL || "").replace(/^https?:\/\//, "").replace(/\/.*$/, "") || req.headers.host;
    // QPay-ээс тухайн дүнтэй нэхэмжлэх үүсгэнэ
    const inv = await L.qpay("/v2/invoice", {
      invoice_code: process.env.QPAY_INVOICE_CODE,
      sender_invoice_no: o.code,
      invoice_receiver_code: o.phone.replace(/\D/g, ""),
      invoice_description: `FINN ${o.code}`,
      amount: o.total,
      callback_url: `https://${host}/api/qpay-callback?code=${o.code}`
    });
    // Танд Telegram мэдэгдэл, Sheets-д мөр нэмнэ
    // Telegram, Sheets удаан хариулбал (Google Sheets заримдаа 10+ сек) QR-ыг хүлээлгэхгүй — 5 секундээс илүү хүлээхгүй
    await Promise.allSettled([
      L.within(L.telegram(L.orderText(o, "🕐 Шинэ захиалга (QPay төлбөр хүлээгдэж байна)")), 5000, null),
      L.within(L.sheets({ ...o, status: "QPay хүлээгдэж байна", invoice: inv.invoice_id }), 5000, null),
      // Supabase-д хадгална
      SB.saveOrder(o, user && user.id, "qpay", "QPay хүлээгдэж байна", inv.invoice_id)
    ]);
    // Сайтад QR, банкны холбоос, гарын үсэг буцаана
    return res.json({
      ok: true, invoice_id: inv.invoice_id, sig: L.sign(inv.invoice_id, o.code),
      qr_image: inv.qr_image, urls: inv.urls || [], short: inv.qPay_shortUrl, total: o.total,
      // ct: захиалгыг цуцлах түлхүүр (нэвтрээгүй хүн ч төлөхөөс өмнө цуцалж болно)
      ct: L.cancelToken(o.code)
    });
  } catch (e) {
    // Нэхэмжлэх үүсээгүй: энэ захиалгад хассан үлдэгдлийг буцаана
    if (typeof stHeld !== "undefined" && stHeld) await SB.stockRelease(o.code);
    return res.status(502).json({ ok: false, error: "qpay_error" });
  }
};
