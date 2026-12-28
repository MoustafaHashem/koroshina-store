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
 * Upload a payment receipt as `authenticated` (NEVER publicly accessible).
 */
export async function uploadAuthenticatedReceipt(
  dataUriOrBuffer: string,
  subFolder = "orders"
): Promise<{ publicId: string; format: string }> {
  ensureConfigured();
  const month = new Date().toISOString().slice(0, 7);
  const res = await cloudinary.uploader.upload(dataUriOrBuffer, {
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
 * Upload a public product/content image.
 */
export async function uploadPublicImage(
  dataUri: string,
  folder = "products"
): Promise<{ publicId: string; url: string }> {
  ensureConfigured();
  const res = await cloudinary.uploader.upload(dataUri, {
    folder: `koroshina/${folder}`,
    type: "upload",
    resource_type: "image",
  });
  return { publicId: res.public_id, url: res.secure_url };
}
