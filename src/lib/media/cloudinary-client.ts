/** Client-safe Cloudinary thumbnail URL builder (no server-only imports). */
export function cloudinaryImageUrl(publicId: string, width = 800) {
  const cloud = process.env.NEXT_PUBLIC_CLOUDINARY_CLOUD_NAME ?? "demo";
  return `https://res.cloudinary.com/${cloud}/image/upload/c_fill,w_${width},q_auto,f_auto/${publicId}`;
}