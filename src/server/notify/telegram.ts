import "server-only";

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");
}

export async function sendTelegramAlert(htmlMessage: string): Promise<boolean> {
  const token = process.env.TELEGRAM_BOT_TOKEN;
  const chatId = process.env.TELEGRAM_CHAT_ID;
  if (!token || !chatId) return false;

  const url = `https://api.telegram.org/bot${token}/sendMessage`;
  for (let attempt = 0; attempt < 2; attempt++) {
    try {
      const res = await fetch(url, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          chat_id: chatId,
          text: htmlMessage,
          parse_mode: "HTML",
          disable_web_page_preview: true,
        }),
      });
      if (res.ok) return true;
    } catch {
      // retry once
    }
  }
  return false;
}

export async function notifyNewOrder(params: {
  orderNumber: string;
  customerName: string;
  phone: string;
  governorate: string;
  totalEgp: string;
  dueNowEgp: string;
  itemsSummary: string;
  paymentLabel: string;
}) {
  const siteUrl = process.env.NEXT_PUBLIC_SITE_URL || "http://localhost:3000";
  const msg = [
    `🛍️ <b>طلب جديد — ${escapeHtml(params.orderNumber)}</b>`,
    `👤 العميلة: ${escapeHtml(params.customerName)}`,
    `📱 الموبايل: <code>${escapeHtml(params.phone)}</code>`,
    `📍 المحافظة: ${escapeHtml(params.governorate)}`,
    `🧶 المنتجات: ${escapeHtml(params.itemsSummary)}`,
    `💰 الإجمالي: <b>${escapeHtml(params.totalEgp)}</b>`,
    `💳 المحوّل الآن: <b>${escapeHtml(params.dueNowEgp)}</b> (${escapeHtml(params.paymentLabel)})`,
    `🔗 <a href="${siteUrl}/admin/orders">مراجعة الطلب والإيصال في لوحة التحكم</a>`,
  ].join("\n");

  await sendTelegramAlert(msg);
}

export async function notifyNewCourseRegistration(params: {
  registrationNumber: string;
  name: string;
  phone: string;
  preferredStart: string;
  depositEgp: string;
}) {
  const siteUrl = process.env.NEXT_PUBLIC_SITE_URL || "http://localhost:3000";
  const msg = [
    `🎓 <b>حجز جديد في Koroshina Classes — ${escapeHtml(params.registrationNumber)}</b>`,
    `👤 الاسم: ${escapeHtml(params.name)}`,
    `📱 واتساب: <code>${escapeHtml(params.phone)}</code>`,
    `📅 الدفعة: ${escapeHtml(params.preferredStart)}`,
    `💳 عربون الحجز: <b>${escapeHtml(params.depositEgp)}</b>`,
    `🔗 <a href="${siteUrl}/admin/reviews">مراجعة الحجز في لوحة التحكم</a>`,
  ].join("\n");

  await sendTelegramAlert(msg);
}
