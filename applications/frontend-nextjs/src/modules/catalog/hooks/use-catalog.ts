import { useInfiniteQuery, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import type { CatalogCategoryInput, CatalogProduct, CatalogProductInput } from "@/lib/api/generated/types.gen";
import { messages } from "@/lib/i18n/messages";
import { useLocale } from "@/providers/locale-provider";
import { catalogApi, type CategoryListQuery, type ProductListQuery } from "../services/catalog-api";

export function useCatalogText() {
  const locale = useLocale();
  return { locale, t: messages[locale].catalog };
}

const categoryKey = ["catalog", "categories"] as const;
const productKey = ["catalog", "products"] as const;

export function useCategories(query: CategoryListQuery) {
  const locale = useLocale();
  return useQuery({
    queryKey: [...categoryKey, "list", locale, query],
    queryFn: ({ signal }) => catalogApi.listCategories(locale, query, signal),
    retry: false,
    networkMode: "always",
  });
}

export function useCategoryOptions(q: string, enabled: boolean) {
  const locale = useLocale();
  return useInfiniteQuery({
    queryKey: [...categoryKey, "options", locale, q],
    queryFn: ({ signal, pageParam }) => catalogApi.listCategories(locale, { q: q || undefined, page: pageParam, pageSize: 10 }, signal),
    initialPageParam: 1,
    getNextPageParam: ({ page, pageSize, total }) => page * pageSize < total ? page + 1 : undefined,
    enabled,
    retry: false,
    networkMode: "always",
  });
}

export function useCategory(id: string, enabled = true) {
  const locale = useLocale();
  return useQuery({
    queryKey: [...categoryKey, "detail", id, locale],
    queryFn: () => catalogApi.readCategory(locale, id),
    enabled,
    retry: false,
    networkMode: "always",
  });
}

export function useProducts(query: ProductListQuery) {
  const locale = useLocale();
  return useQuery({
    queryKey: [...productKey, "list", locale, query],
    queryFn: ({ signal }) => catalogApi.listProducts(locale, query, signal),
    retry: false,
    networkMode: "always",
  });
}

export function useProduct(id: string) {
  const locale = useLocale();
  return useQuery({
    queryKey: [...productKey, "detail", id, locale],
    queryFn: () => catalogApi.readProduct(locale, id),
    retry: false,
    networkMode: "always",
  });
}

export function useCategoryEditor(id?: string) {
  const locale = useLocale();
  const cache = useQueryClient();
  return useMutation({
    mutationFn: (body: CatalogCategoryInput) =>
      id ? catalogApi.updateCategory(locale, id, body) : catalogApi.createCategory(locale, body),
    onSuccess: async () => {
      await Promise.all([
        cache.invalidateQueries({ queryKey: categoryKey }),
        cache.invalidateQueries({ queryKey: productKey }),
      ]);
    },
    networkMode: "always",
  });
}

export function useProductEditor(id?: string) {
  const locale = useLocale();
  const cache = useQueryClient();
  return useMutation({
    mutationFn: (body: CatalogProductInput) =>
      id ? catalogApi.updateProduct(locale, id, body) : catalogApi.createProduct(locale, body),
    onSuccess: async (product) => {
      cache.setQueryData([...productKey, "detail", product.id, locale], product);
      await Promise.all([
        cache.invalidateQueries({ queryKey: productKey }),
        cache.invalidateQueries({ queryKey: [...categoryKey, "list"] }),
      ]);
    },
    networkMode: "always",
  });
}

export function useCatalogDeletion(type: "category" | "product", id: string) {
  const locale = useLocale();
  const cache = useQueryClient();
  const prefix = type === "category" ? categoryKey : productKey;
  return useMutation({
    mutationFn: () => type === "category" ? catalogApi.deleteCategory(locale, id) : catalogApi.deleteProduct(locale, id),
    onSuccess: async () => {
      await Promise.all([
        cache.invalidateQueries({ queryKey: [...prefix, "list"] }),
        cache.invalidateQueries({ queryKey: [...prefix, "detail", id], refetchType: "none" }),
        cache.invalidateQueries({ queryKey: [...categoryKey, type === "category" ? "options" : "list"] }),
      ]);
    },
    networkMode: "always",
  });
}

export type ImageAction =
  | { type: "upload"; files: File[] }
  | { type: "set-primary" | "delete"; imageId: string };

export function useProductImages(productId: string) {
  const locale = useLocale();
  const cache = useQueryClient();
  return useMutation({
    mutationFn: (action: ImageAction) => {
      if (action.type === "upload") return catalogApi.uploadImages(locale, productId, action.files);
      if (action.type === "set-primary") return catalogApi.setPrimary(locale, productId, action.imageId);
      return catalogApi.deleteImage(locale, productId, action.imageId);
    },
    onSuccess: async (product: CatalogProduct) => {
      cache.setQueryData([...productKey, "detail", productId, locale], product);
      await cache.invalidateQueries({ queryKey: productKey });
    },
    networkMode: "always",
  });
}
