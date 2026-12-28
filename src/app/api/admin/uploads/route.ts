import { NextResponse } from "next/server";
import { getCurrentAdmin } from "@/server/auth/admin";
import { uploadPublicImage } from "@/server/media/cloudinary";

const MAX_SIZE_BYTES = 8 * 1024 * 1024; // 8 MB

export async function POST(req: Request) {
  const admin = await getCurrentAdmin();
  if (!admin) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const formData = await req.formData();
    const file = formData.get("file");
    const folder = String(formData.get("folder") || "products");

    if (!(file instanceof File)) {
      return NextResponse.json(
        { error: "يرجى اختيار ملف صورة." },
        { status: 400 }
      );
    }

    if (!file.type.startsWith("image/")) {
      return NextResponse.json(
        { error: "يُسمح برفع ملفات الصور فقط (JPG / PNG / WebP)." },
        { status: 400 }
      );
    }

    if (file.size > MAX_SIZE_BYTES) {
      return NextResponse.json(
        { error: "الحد الأقصى لحجم الصورة هو ٨ ميجابايت." },
        { status: 400 }
      );
    }

    const arrayBuffer = await file.arrayBuffer();
    const base64 = Buffer.from(arrayBuffer).toString("base64");
    const dataUri = `data:${file.type};base64,${base64}`;

    const uploaded = await uploadPublicImage(dataUri, folder);
    return NextResponse.json({
      ok: true,
      url: uploaded.url,
      publicId: uploaded.publicId,
    });
  } catch (err) {
    console.error("Admin image upload error:", err);
    return NextResponse.json(
      { error: "تعذر رفع الصورة إلى Cloudinary حالياً." },
      { status: 500 }
    );
  }
}
