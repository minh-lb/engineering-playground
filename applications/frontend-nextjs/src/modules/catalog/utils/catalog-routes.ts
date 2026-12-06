export const catalogRoutes = {
  categories: "/categories",
  category: (id: string) => `/categories/${encodeURIComponent(id)}`,
  products: "/products",
  product: (id: string) => `/products/${encodeURIComponent(id)}`,
};

export function productImageUrl(productId: string, imageId: string) {
  return `/api/catalog/products/${encodeURIComponent(productId)}/images/${encodeURIComponent(imageId)}/content`;
}
