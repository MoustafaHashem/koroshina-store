import { NextResponse } from "next/server";
import { z } from "zod";
import { auth } from "@/server/auth/customer";
import { prisma } from "@/server/db";
import { calculateQuote } from "@/lib/pricing";
import { loadLiveQuoteContext } from "@/server/orders/place-order";

const quoteSchema = z.object({
  items: z
    .array(
      z.object({
        key: z.string(),
        productId: z.string(),
        colorOptionId: z.string().optional(),
        sizeOptionId: z.string().optional(),
        quantity: z.number().int().min(1).max(20),
        customName: z.string().max(40).optional(),
        notes: z.string().max(300).optional(),
      })
    )
    .default([]),
  governorate: z.string().max(60).optional(),
  area: z.string().max(80).optional(),
  requireGovernorate: z.boolean().optional(),
  couponCode: z.string().max(40).optional(),
  usePoints: z.boolean().optional(),
  paymentChannel: z.enum(["INSTAPAY", "WALLET"]).default("INSTAPAY"),
  paymentPlan: z.enum(["DEPOSIT_COD", "FULL"]).default("DEPOSIT_COD"),
});

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const parsed = quoteSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "بيانات التسعير غير صالحة." },
        { status: 400 }
      );
    }

    const [ctx, session] = await Promise.all([
      loadLiveQuoteContext(),
      auth().catch(() => null),
    ]);

    if (!ctx) {
      return NextResponse.json(
        { error: "إعدادات المتجر غير مهيأة." },
        { status: 500 }
      );
    }

    const user = session?.user?.id
      ? await prisma.user.findUnique({
          where: { id: session.user.id },
          select: { pointsBalance: true },
        })
      : null;

    const quote = calculateQuote(
      {
        ...parsed.data,
        usePoints: Boolean(user && parsed.data.usePoints),
        userPointsBalance: user?.pointsBalance ?? 0,
      },
      ctx
    );

    // Never expose internalMaterialsDeposit to public shoppers
    const { internalMaterialsDeposit: _hidden, ...publicQuote } = quote;
    void _hidden;

    return NextResponse.json({ ok: true, quote: publicQuote });
  } catch (err) {
    console.error("Quote error:", err);
    return NextResponse.json(
      { error: "تعذر حساب الإجمالي حالياً." },
      { status: 500 }
    );
  }
}
