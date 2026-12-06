import { browserApiOptions } from "@/lib/api/browser-client";
import {
  createCategory,
  createProduct,
  deleteCategory,
  deleteProduct,
  deleteProductImage,
  getCategory,
  getProduct,
  listCategories,
  listProducts,
  setPrimaryProductImage,
  updateCategory,
  updateProduct,
  uploadProductImages,
} from "@/lib/api/generated/sdk.gen";
import type { CatalogCategoryInput, CatalogProductInput, ListCategoriesData, ListProductsData } from "@/lib/api/generated/types.gen";
import type { Locale } from "@/lib/i18n/locale";

export class CatalogRequestError extends Error {
  constructor(readonly status: number, readonly detail?: string) {
    super(detail ?? `Catalog request failed: ${status}`);
  }
}

function readErrorDetail(error: unknown) {
  if (!error || typeof error !== "object" || !("message" in error)) return undefined;
  if (typeof error.message === "string") return error.message;
  if (Array.isArray(error.message)) {
    const messages = error.message.filter((value): value is string => typeof value === "string");
    return messages.length > 0 ? messages.join(" ") : undefined;
  }
}

function assertResponse(result: { response?: Response; error?: unknown }, status: number) {
  if (result.response?.status === status) return;
  if (result.response?.status === 401) {
    window.location.replace("/login");
  }
  throw new CatalogRequestError(result.response?.status ?? 0, result.response ? readErrorDetail(result.error) : undefined);
}

function unwrap<T>(result: { data?: T; response?: Response; error?: unknown }, status = 200): T {
  assertResponse(result, status);
  if (result.data === undefined) throw new CatalogRequestError(0);
  return result.data;
}

export type CategoryListQuery = NonNullable<ListCategoriesData["query"]>;
export type ProductListQuery = NonNullable<ListProductsData["query"]>;

function listOptions(locale: Locale, signal?: AbortSignal) {
  const options = browserApiOptions(locale);
  return { ...options, signal: signal ? AbortSignal.any([options.signal, signal]) : options.signal };
}

export const catalogApi = {
  listCategories: async (locale: Locale, query: CategoryListQuery, signal?: AbortSignal) =>
    unwrap(await listCategories({ ...listOptions(locale, signal), query })),
  readCategory: async (locale: Locale, id: string) =>
    unwrap(await getCategory({ ...browserApiOptions(locale), path: { id } })),
  createCategory: async (locale: Locale, body: CatalogCategoryInput) =>
    unwrap(await createCategory({ ...browserApiOptions(locale), body }), 201),
  updateCategory: async (locale: Locale, id: string, body: CatalogCategoryInput) =>
    unwrap(await updateCategory({ ...browserApiOptions(locale), path: { id }, body })),
  deleteCategory: async (locale: Locale, id: string) =>
    assertResponse(await deleteCategory({ ...browserApiOptions(locale), path: { id } }), 204),
  listProducts: async (locale: Locale, query: ProductListQuery, signal?: AbortSignal) =>
    unwrap(await listProducts({ ...listOptions(locale, signal), query })),
  readProduct: async (locale: Locale, id: string) =>
    unwrap(await getProduct({ ...browserApiOptions(locale), path: { id } })),
  createProduct: async (locale: Locale, body: CatalogProductInput) =>
    unwrap(await createProduct({ ...browserApiOptions(locale), body }), 201),
  updateProduct: async (locale: Locale, id: string, body: CatalogProductInput) =>
    unwrap(await updateProduct({ ...browserApiOptions(locale), path: { id }, body })),
  deleteProduct: async (locale: Locale, id: string) =>
    assertResponse(await deleteProduct({ ...browserApiOptions(locale), path: { id } }), 204),
  uploadImages: async (locale: Locale, id: string, images: File[]) =>
    unwrap(await uploadProductImages({
      ...browserApiOptions(locale),
      signal: AbortSignal.timeout(60_000),
      path: { id },
      body: { images },
    }), 201),
  setPrimary: async (locale: Locale, id: string, imageId: string) =>
    unwrap(await setPrimaryProductImage({ ...browserApiOptions(locale), path: { id, imageId } })),
  deleteImage: async (locale: Locale, id: string, imageId: string) =>
    unwrap(await deleteProductImage({ ...browserApiOptions(locale), path: { id, imageId } })),
};
