import { NextResponse } from "next/server";
import { getCurrentAdmin } from "@/server/auth/admin";
import { uploadPublicImage } from "@/server/media/cloudinary";

const MAX_SIZE_BYTES = 8 * 1024 * 1024; // 8 MB
const ALLOWED_FOLDERS = new Set(["products", "hero", "categories", "content"]);

export async function POST(req: Request) {
  const admin = await getCurrentAdmin();
  if (!admin) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const formData = await req.formData();
    const file = formData.get("file");
    const rawFolder = String(formData.get("folder") || "products");
    const folder = ALLOWED_FOLDERS.has(rawFolder) ? rawFolder : "products";

    if (!(file instanceof File)) {
      return NextResponse.json(
        { error: "يرجى اختيار ملف صورة." },
        { status: 400 }
      );
    }

    const buffer = Buffer.from(await file.arrayBuffer());
    const uploaded = await uploadPublicImage(buffer, folder, MAX_SIZE_BYTES);
    return NextResponse.json({
      ok: true,
      url: uploaded.url,
      publicId: uploaded.publicId,
      width: uploaded.width,
      height: uploaded.height,
    });
  } catch (err) {
    console.error("Admin image upload error:", err);
    return NextResponse.json(
      {
        error:
          err instanceof Error && err.message.startsWith("الملف")
            ? err.message
            : "تعذر رفع الصورة إلى Cloudinary حالياً.",
      },
      { status: 400 }
    );
  }
}
