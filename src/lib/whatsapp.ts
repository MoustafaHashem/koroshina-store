import { formatEGP, normalizeEgyptPhone } from "@/lib/format";
import type { Order } from "@/types/domain";

export function buildWhatsAppLink(phone: string, message: string): string {
  const normalized = normalizeEgyptPhone(phone);
  const intl = normalized.startsWith("0") ? `2${normalized}` : normalized;
  return `https://wa.me/${intl}?text=${encodeURIComponent(message)}`;
}

export function buildCustomerOrderMessage(order: Order): string {
  return [
    `أهلاً Koroshina 💜`,
    `قمت بتأكيد طلب رقم ${order.orderNumber}`,
    `الاسم: ${order.customerName}`,
    `الإجمالي: ${formatEGP(order.total)}`,
    `المبلغ المحوّل: ${formatEGP(order.amountDueNow)}`,
    order.remainderCOD > 0
      ? `الباقي عند الاستلام: ${formatEGP(order.remainderCOD)}`
      : `تم الدفع بالكامل`,
  ].join("\n");
}

export function buildAdminStatusWhatsApp(order: Order): string {
  const templates: Partial<Record<Order["status"], string>> = {
    CONFIRMED: `أهلاً ${order.customerName} 💜\nتم تأكيد طلبك رقم ${order.orderNumber} من Koroshina بنجاح! مرفق فاتورة الطلب وسنبدأ في تجهيزه بكل حب 🧶`,
    IN_PRODUCTION: `أهلاً ${order.customerName} 🧶\nطلبك رقم ${order.orderNumber} الآن قيد التصنيع اليدوي في Koroshina وسنبلغك فور جاهزيته للشحن 💜`,
    SHIPPED: `أهلاً ${order.customerName} 📦\nتم شحن طلبك رقم ${order.orderNumber} من Koroshina!${
      order.trackingNumber ? `\nرقم التتبع: ${order.trackingNumber}` : ""
    }${
      order.remainderCOD > 0
        ? `\nالمبلغ المطلوب عند الاستلام: ${formatEGP(order.remainderCOD)}`
        : ""
    }\nنتمنى يعجبك جداً 💜`,
    DELIVERED: `أهلاً ${order.customerName} ✨\nسعدنا جداً بوصول طلبك رقم ${order.orderNumber} من Koroshina! شاركينا رأيك وتقييمك على الموقع 💜`,
  };

  return (
    templates[order.status] ??
    `أهلاً ${order.customerName} 💜 بخصوص طلبك رقم ${order.orderNumber} من Koroshina.`
  );
}
