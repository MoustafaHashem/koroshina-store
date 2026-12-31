import "server-only";
import { v2 as cloudinary } from "cloudinary";
import { getServerEnv } from "@/env";

let configured = false;

function ensureConfigured() {
  if (configured) return;
  const env = getServerEnv();
  cloudinary.config({
    cloud_name: env.CLOUDINARY_CLOUD_NAME,
    api_key: env.CLOUDINARY_API_KEY,
    api_secret: env.CLOUDINARY_API_SECRET,
    secure: true,
  });
  configured = true;
}

/**
 * Validates raw file bytes against known image magic-byte signatures
 * (JPEG, PNG, WebP, GIF, HEIC/HEIF/AVIF). Rejects disguised PDFs/HTML/scripts.
 */
export function detectImageMimeFromMagicBytes(buf: Buffer): string | null {
  if (buf.length < 12) return null;

  // JPEG: FF D8 FF
  if (buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) {
    return "image/jpeg";
  }
  // PNG: 89 50 4E 47 0D 0A 1A 0A
  if (
    buf[0] === 0x89 &&
    buf[1] === 0x50 &&
    buf[2] === 0x4e &&
    buf[3] === 0x47 &&
    buf[4] === 0x0d &&
    buf[5] === 0x0a &&
    buf[6] === 0x1a &&
    buf[7] === 0x0a
  ) {
    return "image/png";
  }
  // WebP: RIFF....WEBP
  if (
    buf.subarray(0, 4).toString("ascii") === "RIFF" &&
    buf.subarray(8, 12).toString("ascii") === "WEBP"
  ) {
    return "image/webp";
  }
  // GIF: GIF87a or GIF89a
  const gifSig = buf.subarray(0, 6).toString("ascii");
  if (gifSig === "GIF87a" || gifSig === "GIF89a") {
    return "image/gif";
  }
  // ISO BMFF (HEIC / HEIF / AVIF): bytes 4..8 == "ftyp"
  if (buf.subarray(4, 8).toString("ascii") === "ftyp") {
    const brand = buf.subarray(8, 12).toString("ascii");
    if (["heic", "heix", "hevc", "mif1", "msf1", "avif"].includes(brand)) {
      return brand === "avif" ? "image/avif" : "image/heic";
    }
  }

  return null;
}

/**
 * Validates either a raw Buffer or a data:image/...;base64,... URI.
 * Throws a clean Arabic error if invalid or oversized.
 */
export function validateImageInput(
  input: Buffer | string,
  maxBytes: number
): { buffer: Buffer; mime: string; dataUri: string } {
  let buffer: Buffer;
  if (Buffer.isBuffer(input)) {
    buffer = input;
  } else {
    const match = /^data:image\/[a-zA-Z0-9.+-]+;base64,([A-Za-z0-9+/=\r\n]+)$/.exec(
      input.trim()
    );
    if (!match) {
      throw new Error("صيغة الملف غير صالحة. يرجى رفع صورة فقط (JPG/PNG/WebP).");
    }
    buffer = Buffer.from(match[1], "base64");
  }

  if (buffer.length === 0) {
    throw new Error("ملف الصورة فارغ.");
  }
  if (buffer.length > maxBytes) {
    const maxMb = Math.round(maxBytes / (1024 * 1024));
    throw new Error(`الحد الأقصى لحجم الصورة هو ${maxMb} ميجابايت.`);
  }

  const mime = detectImageMimeFromMagicBytes(buffer);
  if (!mime) {
    throw new Error(
      "الملف المرفوع ليس صورة صالحة. يرجى اختيار صورة JPG أو PNG أو WebP."
    );
  }

  return {
    buffer,
    mime,
    dataUri: `data:${mime};base64,${buffer.toString("base64")}`,
  };
}

/**
 * Upload a payment receipt as `authenticated` (NEVER publicly accessible).
 */
export async function uploadAuthenticatedReceipt(
  input: Buffer | string,
  subFolder = "orders",
  maxBytes = 5 * 1024 * 1024
): Promise<{ publicId: string; format: string }> {
  ensureConfigured();
  const validated = validateImageInput(input, maxBytes);
  const month = new Date().toISOString().slice(0, 7);
  const res = await cloudinary.uploader.upload(validated.dataUri, {
    folder: `koroshina/receipts/${subFolder}/${month}`,
    type: "authenticated",
    resource_type: "image",
    overwrite: false,
    unique_filename: true,
  });

  return {
    publicId: res.public_id,
    format: res.format || "jpg",
  };
}

/**
 * Upload a pending review image as `authenticated` so unmoderated uploads are never public.
 */
export async function uploadAuthenticatedReviewImage(
  input: Buffer | string,
  maxBytes = 3 * 1024 * 1024
): Promise<{ publicId: string; url: string; format: string }> {
  ensureConfigured();
  const validated = validateImageInput(input, maxBytes);
  const month = new Date().toISOString().slice(0, 7);
  const res = await cloudinary.uploader.upload(validated.dataUri, {
    folder: `koroshina/reviews/${month}`,
    type: "authenticated",
    resource_type: "image",
    overwrite: false,
    unique_filename: true,
  });
  return {
    publicId: res.public_id,
    url: res.secure_url,
    format: res.format || "jpg",
  };
}

/**
 * Promote an authenticated review image to public (`upload`) upon Admin approval.
 */
export async function promoteReviewImageToPublic(
  publicId: string
): Promise<{ publicId: string; url: string }> {
  ensureConfigured();
  const res = await cloudinary.uploader.rename(publicId, publicId, {
    type: "authenticated",
    to_type: "upload",
    resource_type: "image",
    overwrite: true,
  });
  return { publicId: res.public_id, url: res.secure_url };
}

/**
 * Delete an asset from Cloudinary (used for orphan cleanup and rejected reviews).
 */
export async function deleteCloudinaryAsset(
  publicId: string,
  type: "authenticated" | "upload" = "authenticated"
): Promise<void> {
  ensureConfigured();
  await cloudinary.uploader.destroy(publicId, {
    type,
    resource_type: "image",
    invalidate: true,
  });
}

/**
 * Generate a short-lived signed URL (expires in 5 minutes) for Admin-only viewing.
 */
export function getSignedReceiptUrl(
  publicId: string,
  format = "jpg",
  ttlSeconds = 300
): string {
  ensureConfigured();
  const expiresAt = Math.floor(Date.now() / 1000) + ttlSeconds;
  return cloudinary.utils.private_download_url(publicId, format, {
    type: "authenticated",
    resource_type: "image",
    expires_at: expiresAt,
  });
}

/**
 * Upload a public product/content image (admin-only, magic-byte validated).
 */
export async function uploadPublicImage(
  input: Buffer | string,
  folder = "products",
  maxBytes = 8 * 1024 * 1024
): Promise<{ publicId: string; url: string; width?: number; height?: number }> {
  ensureConfigured();
  const validated = validateImageInput(input, maxBytes);
  const res = await cloudinary.uploader.upload(validated.dataUri, {
    folder: `koroshina/${folder}`,
    type: "upload",
    resource_type: "image",
  });
  return {
    publicId: res.public_id,
    url: res.secure_url,
    width: res.width,
    height: res.height,
  };
}
