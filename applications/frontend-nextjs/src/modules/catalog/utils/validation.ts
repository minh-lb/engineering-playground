export const maxImages = 5;
const maxImageSize = 5 * 1024 * 1024;
export const acceptedImageTypes = ["image/png", "image/jpeg", "image/webp"];

export function isCatalogImage(file: Pick<File, "type" | "size">) {
  return acceptedImageTypes.includes(file.type) && file.size > 0 && file.size <= maxImageSize;
}

export function isPrice(value: string) {
  return /^(?:0|[1-9]\d{0,16})(?:\.\d{1,2})?$/.test(value);
}

export function isSku(value: string) {
  return /^[a-z0-9][a-z0-9._-]{0,99}$/i.test(value);
}
