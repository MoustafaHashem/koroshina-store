import { NextResponse } from "next/server";
import ExcelJS from "exceljs";
import { prisma } from "@/server/db";
import { getCurrentAdmin } from "@/server/auth/admin";
import { ORDER_STATUS_META } from "@/lib/status";
import type { OrderStatus } from "@/types/domain";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  const admin = await getCurrentAdmin();
  if (!admin) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { searchParams } = new URL(req.url);
  const format = (searchParams.get("format") || "xlsx").toLowerCase();
  const status = searchParams.get("status");
  const from = searchParams.get("from");
  const to = searchParams.get("to");

  const orders = await prisma.order.findMany({
    where: {
      ...(status && status !== "ALL" ? { status: status as OrderStatus } : {}),
      ...(from || to
        ? {
            createdAt: {
              ...(from ? { gte: new Date(from) } : {}),
              ...(to ? { lte: new Date(to) } : {}),
            },
          }
        : {}),
    },
    include: { items: true },
    orderBy: { createdAt: "desc" },
  });

  const dateTag = new Date().toISOString().slice(0, 10);

  if (format === "csv") {
    const header = [
      "رقم الطلب",
      "التاريخ",
      "العميل",
      "الموبايل",
      "المحافظة",
      "المنتجات",
      "الإجمالي (ج.م)",
      "العربون (ج.م)",
      "المتبقي (ج.م)",
      "الحالة",
      "المصدر",
    ];
    const rows = orders.map((o) => [
      o.orderNumber,
      o.createdAt.toISOString().slice(0, 10),
      o.customerName,
      o.phone,
      o.governorate,
      o.items.map((i) => `${i.productName} ×${i.quantity}`).join(" + "),
      (o.total / 100).toFixed(0),
      (o.amountDueNow / 100).toFixed(0),
      (o.remainderCOD / 100).toFixed(0),
      ORDER_STATUS_META[o.status as OrderStatus]?.label ?? o.status,
      o.source,
    ]);
    const csv =
      "\uFEFF" +
      [header, ...rows]
        .map((r) => r.map((v) => `"${String(v).replace(/"/g, '""')}"`).join(","))
        .join("\n");

    return new NextResponse(csv, {
      status: 200,
      headers: {
        "Content-Type": "text/csv; charset=utf-8",
        "Content-Disposition": `attachment; filename="koroshina-orders-${dateTag}.csv"`,
        "Cache-Control": "no-store",
      },
    });
  }

  // Excel (.xlsx) with RTL Arabic layout
  const workbook = new ExcelJS.Workbook();
  workbook.creator = "Koroshina Store";
  workbook.created = new Date();

  const sheet = workbook.addWorksheet("الطلبات", {
    views: [{ rightToLeft: true }],
  });

  sheet.columns = [
    { header: "رقم الطلب", key: "orderNumber", width: 14 },
    { header: "التاريخ", key: "date", width: 13 },
    { header: "العميل", key: "customerName", width: 22 },
    { header: "الموبايل", key: "phone", width: 15 },
    { header: "المحافظة", key: "governorate", width: 15 },
    { header: "المنتجات", key: "items", width: 38 },
    { header: "الإجمالي (ج.م)", key: "total", width: 14 },
    { header: "المدفوع/العربون (ج.م)", key: "dueNow", width: 18 },
    { header: "المتبقي (ج.م)", key: "remainder", width: 14 },
    { header: "الحالة", key: "status", width: 22 },
    { header: "المصدر", key: "source", width: 13 },
  ];

  // Style header row in Koroshina Royal Purple
  const headerRow = sheet.getRow(1);
  headerRow.font = { bold: true, color: { argb: "FFFFFFFF" }, size: 11 };
  headerRow.fill = {
    type: "pattern",
    pattern: "solid",
    fgColor: { argb: "FF5B2C6F" },
  };
  headerRow.alignment = { vertical: "middle", horizontal: "center" };
  headerRow.height = 24;

  for (const o of orders) {
    sheet.addRow({
      orderNumber: o.orderNumber,
      date: o.createdAt.toISOString().slice(0, 10),
      customerName: o.customerName,
      phone: o.phone,
      governorate: o.governorate,
      items: o.items.map((i) => `${i.productName} ×${i.quantity}`).join(" + "),
      total: Math.round(o.total / 100),
      dueNow: Math.round(o.amountDueNow / 100),
      remainder: Math.round(o.remainderCOD / 100),
      status: ORDER_STATUS_META[o.status as OrderStatus]?.label ?? o.status,
      source: o.source,
    });
  }

  const buffer = await workbook.xlsx.writeBuffer();
  return new NextResponse(Buffer.from(buffer), {
    status: 200,
    headers: {
      "Content-Type":
        "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      "Content-Disposition": `attachment; filename="koroshina-orders-${dateTag}.xlsx"`,
      "Cache-Control": "no-store",
    },
  });
}
