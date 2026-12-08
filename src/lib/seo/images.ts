import { cloudinaryImageUrl } from "@/lib/media/cloudinary";

export function resolveCloudinarySeoImage(
  publicId: string | null | undefined,
  width = 1200,
): string | null {
  if (!publicId?.trim()) return null;
  try {
    return cloudinaryImageUrl(publicId.trim(), width);
  } catch {
    return null;
  }
}