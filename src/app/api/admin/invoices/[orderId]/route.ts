import { NextResponse } from "next/server";
import fs from "fs";
import path from "path";
import chromium from "@sparticuz/chromium";
import puppeteer from "puppeteer-core";
import { prisma } from "@/server/db";
import { getCurrentAdmin } from "@/server/auth/admin";
import { DEPOSIT_LEGAL_NOTICE, ORDER_STATUS_META } from "@/lib/status";
import { formatArabicDate, formatEGP, toArabicDigits } from "@/lib/format";
import type { OrderStatus } from "@/types/domain";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 30;

let cachedFontCss: string | null = null;

function getBundledCairoFontCss(): string {
  if (cachedFontCss !== null) return cachedFontCss;
  try {
    const fontsDir = path.join(process.cwd(), "src/server/pdf/fonts");
    const arabicPath = path.join(fontsDir, "cairo-arabic.woff2");
    const latinPath = path.join(fontsDir, "cairo-latin.woff2");
    const blocks: string[] = [];

    if (fs.existsSync(arabicPath)) {
      const b64 = fs.readFileSync(arabicPath).toString("base64");
      blocks.push(`@font-face {
        font-family: 'Cairo';
        font-style: normal;
        font-weight: 200 1000;
        font-display: block;
        src: url(data:font/woff2;base64,${b64}) format('woff2');
        unicode-range: U+0600-06FF, U+0750-077F, U+0870-0891, U+0897-08E1, U+08E3-08FF, U+200C-200E, U+2010-2011, U+204F, U+2E41, U+FB50-FDFF, U+FE70-FE74, U+FE76-FEFC;
      }`);
    }
    if (fs.existsSync(latinPath)) {
      const b64 = fs.readFileSync(latinPath).toString("base64");
      blocks.push(`@font-face {
        font-family: 'Cairo';
        font-style: normal;
        font-weight: 200 1000;
        font-display: block;
        src: url(data:font/woff2;base64,${b64}) format('woff2');
        unicode-range: U+0000-00FF, U+0131, U+0152-0153, U+02BB-02BC, U+02C6, U+02DA, U+02DC, U+2000-206F, U+20AC, U+2122, U+2191, U+2193, U+2212, U+2215, U+FEFF, U+FFFD;
      }`);
    }
    cachedFontCss = blocks.join("\n");
  } catch {
    cachedFontCss = "";
  }
  return cachedFontCss;
}

function escapeHtml(str: string): string {
  return str
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

async function resolveExecutablePath(): Promise<string> {
  if (process.env.CHROME_EXECUTABLE_PATH) {
    return process.env.CHROME_EXECUTABLE_PATH;
  }
  if (process.platform === "win32") {
    const candidates = [
      "C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe",
      "C:\\Program Files (x86)\\Google\\Chrome\\Application\\chrome.exe",
      "C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe",
      "C:\\Program Files\\Microsoft\\Edge\\Application\\msedge.exe",
    ];
    for (const c of candidates) {
      if (fs.existsSync(c)) return c;
    }
  }
  return chromium.executablePath();
}

export async function GET(
  _req: Request,
  context: { params: Promise<{ orderId: string }> }
) {
  const admin = await getCurrentAdmin();
  if (!admin) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { orderId } = await context.params;
  const [order, settings] = await Promise.all([
    prisma.order.findFirst({
      where: { OR: [{ id: orderId }, { orderNumber: orderId }] },
      include: { items: true },
    }),
    prisma.storeSetting.findUnique({ where: { id: 1 } }),
  ]);

  if (!order) {
    return NextResponse.json({ error: "Order not found" }, { status: 404 });
  }

  // Embed brand logo as data URI so Chromium never depends on network
  let logoDataUri = "";
  try {
    const logoPath = path.join(process.cwd(), "public/images/brand/logo.png");
    if (fs.existsSync(logoPath)) {
      const buf = fs.readFileSync(logoPath);
      logoDataUri = `data:image/png;base64,${buf.toString("base64")}`;
    }
  } catch {
    // ignore
  }

  const paymentLabel =
    order.paymentPlan === "FULL"
      ? `دفع كامل (${order.paymentChannel === "INSTAPAY" ? "InstaPay" : "Vodafone Cash"})`
      : `عربون (${order.paymentChannel === "INSTAPAY" ? "InstaPay" : "Vodafone Cash"}) + الباقي عند الاستلام`;

  const statusLabel =
    ORDER_STATUS_META[order.status as OrderStatus]?.label ?? order.status;

  const itemsRows = order.items
    .map((it) => {
      const details = [
        it.colorLabel ? `اللون: ${escapeHtml(it.colorLabel)}` : "",
        it.sizeLabel ? `المقاس: ${escapeHtml(it.sizeLabel)}` : "",
        it.customName ? `الاسم: ${escapeHtml(it.customName)}` : "",
      ]
        .filter(Boolean)
        .join(" • ");

      return `
        <tr>
          <td>
            <div style="font-weight:700;color:#2B1938;">${escapeHtml(it.productName)}</div>
            ${details ? `<div style="font-size:11px;color:#6E5A7B;margin-top:2px;">${details}</div>` : ""}
          </td>
          <td style="text-align:center;">${toArabicDigits(it.quantity)}</td>
          <td style="text-align:center;">${escapeHtml(formatEGP(it.unitPrice))}</td>
          <td style="text-align:left;font-weight:700;">${escapeHtml(formatEGP(it.lineTotal))}</td>
        </tr>
      `;
    })
    .join("");

  const bundledCairoCss = getBundledCairoFontCss();

  const html = `<!doctype html>
<html lang="ar" dir="rtl">
<head>
  <meta charset="utf-8" />
  <style>
    ${bundledCairoCss}
    * { box-sizing: border-box; }
    body {
      font-family: 'Cairo', 'Segoe UI', Tahoma, Arial, sans-serif;
      margin: 0;
      padding: 28px;
      background: #FFFFFF;
      color: #2B1938;
      direction: rtl;
    }
    .sheet {
      border: 1.5px solid #C9A24D;
      border-radius: 18px;
      overflow: hidden;
    }
    .strip {
      height: 10px;
      background: linear-gradient(270deg, #3B1D4A, #5B2C6F, #C9A24D);
    }
    .inner { padding: 24px 28px; }
    .header {
      display: flex;
      justify-content: space-between;
      align-items: center;
      border-bottom: 2px solid rgba(201,162,77,0.4);
      padding-bottom: 16px;
      margin-bottom: 18px;
    }
    .title { font-size: 22px; font-weight: 800; color: #3B1D4A; margin: 0; }
    .subtitle { font-size: 11px; color: #6E5A7B; margin-top: 2px; }
    .meta { font-size: 12px; line-height: 1.8; }
    .box {
      background: #FAF7F2;
      border: 1px solid #E9DFD1;
      border-radius: 12px;
      padding: 12px 16px;
      margin-bottom: 18px;
      font-size: 12px;
      line-height: 1.8;
    }
    table {
      width: 100%;
      border-collapse: collapse;
      margin-bottom: 18px;
      font-size: 12px;
    }
    th {
      background: #5B2C6F;
      color: #FFFFFF;
      padding: 9px 10px;
      text-align: right;
      font-weight: 700;
    }
    td {
      padding: 9px 10px;
      border-bottom: 1px solid #E9DFD1;
      vertical-align: top;
    }
    .totals {
      width: 300px;
      margin-right: auto;
      background: #FAF7F2;
      border: 1px solid #E9DFD1;
      border-radius: 12px;
      padding: 12px 16px;
      font-size: 12px;
    }
    .row {
      display: flex;
      justify-content: space-between;
      padding: 4px 0;
    }
    .row.grand {
      border-top: 1.5px solid #C9A24D;
      margin-top: 6px;
      padding-top: 8px;
      font-size: 15px;
      font-weight: 800;
      color: #3B1D4A;
    }
    .legal {
      margin-top: 20px;
      padding-top: 12px;
      border-top: 1px dashed #D6C9B8;
      font-size: 10.5px;
      color: #6E5A7B;
      line-height: 1.7;
      text-align: center;
    }
    .tax-note {
      margin-top: 6px;
      font-weight: 700;
      color: #5B2C6F;
    }
  </style>
</head>
<body>
  <div class="sheet">
    <div class="strip"></div>
    <div class="inner">
      <div class="header">
        <div class="meta">
          <div><strong>رقم الفاتورة:</strong> <span dir="ltr">${escapeHtml(order.orderNumber)}</span></div>
          <div><strong>التاريخ:</strong> ${escapeHtml(formatArabicDate(order.createdAt.toISOString()))}</div>
          <div><strong>الحالة:</strong> ${escapeHtml(statusLabel)}</div>
        </div>
        <div style="text-align:center;">
          <h1 class="title">فاتورة مبيعات</h1>
          <div class="subtitle">Koroshina by Dina Omar • Keep It Simple</div>
        </div>
        <div>
          ${logoDataUri ? `<img src="${logoDataUri}" style="height:56px;object-fit:contain;" />` : `<strong style="color:#5B2C6F;">Koroshina</strong>`}
        </div>
      </div>

      <div class="box">
        <div><strong>العميلة:</strong> ${escapeHtml(order.customerName)} &nbsp;|&nbsp; <strong>الموبايل:</strong> <span dir="ltr">${escapeHtml(order.phone)}</span></div>
        <div><strong>العنوان:</strong> ${escapeHtml(order.governorate)} — ${escapeHtml(order.addressLine)}</div>
        <div><strong>طريقة الدفع:</strong> ${escapeHtml(paymentLabel)}</div>
      </div>

      <table>
        <thead>
          <tr>
            <th>المنتج والتفاصيل</th>
            <th style="text-align:center;width:65px;">الكمية</th>
            <th style="text-align:center;width:95px;">سعر الوحدة</th>
            <th style="text-align:left;width:105px;">الإجمالي</th>
          </tr>
        </thead>
        <tbody>${itemsRows}</tbody>
      </table>

      <div class="totals">
        <div class="row"><span>المجموع الفرعي</span><strong>${escapeHtml(formatEGP(order.subtotal))}</strong></div>
        ${order.discountTotal > 0 ? `<div class="row" style="color:#047857;"><span>الخصم ${order.discountLabel ? `(${escapeHtml(order.discountLabel)})` : ""}</span><strong>- ${escapeHtml(formatEGP(order.discountTotal))}</strong></div>` : ""}
        ${order.pointsValue > 0 ? `<div class="row" style="color:#5B2C6F;"><span>نقاط الولاء (${toArabicDigits(order.pointsRedeemed)} نقطة)</span><strong>- ${escapeHtml(formatEGP(order.pointsValue))}</strong></div>` : ""}
        <div class="row"><span>الشحن</span><strong>${order.shippingCharged === 0 ? "مجاني" : escapeHtml(formatEGP(order.shippingCharged))}</strong></div>
        <div class="row grand"><span>الإجمالي النهائي</span><span>${escapeHtml(formatEGP(order.total))}</span></div>
        <div class="row" style="color:#5B2C6F;margin-top:4px;"><span>المدفوع / العربون</span><strong>${escapeHtml(formatEGP(order.amountDueNow))}</strong></div>
        <div class="row"><span>المتبقي عند الاستلام</span><strong>${escapeHtml(formatEGP(order.remainderCOD))}</strong></div>
      </div>

      <div class="legal">
        <div>${escapeHtml(DEPOSIT_LEGAL_NOTICE)}</div>
        <div class="tax-note">فاتورة مبيعات — ليست فاتورة ضريبية إلكترونية</div>
        <div>واتساب: <span dir="ltr">${escapeHtml(settings?.whatsappNumber ?? "")}</span> • koroshina.me</div>
      </div>
    </div>
  </div>
</body>
</html>`;

  let browser;
  try {
    const executablePath = await resolveExecutablePath();
    browser = await puppeteer.launch({
      args: process.platform === "win32" ? ["--no-sandbox"] : chromium.args,
      executablePath,
      headless: true,
    });

    const page = await browser.newPage();
    await page.setContent(html, { waitUntil: "load" });
    const pdfBytes = await page.pdf({
      format: "A4",
      printBackground: true,
      margin: { top: "10mm", right: "10mm", bottom: "10mm", left: "10mm" },
    });

    return new NextResponse(Buffer.from(pdfBytes), {
      status: 200,
      headers: {
        "Content-Type": "application/pdf",
        "Content-Disposition": `inline; filename="invoice-${order.orderNumber}.pdf"`,
        "Cache-Control": "no-store, no-cache, must-revalidate",
      },
    });
  } catch (err) {
    console.error("PDF generation failed, redirecting to print view:", err);
    return NextResponse.redirect(
      new URL(`/admin/invoice/${order.id}`, _req.url)
    );
  } finally {
    if (browser) {
      await browser.close().catch(() => {});
    }
  }
}
