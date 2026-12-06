import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import type { CatalogCategoryInput, CatalogProduct, CatalogProductInput } from "@/lib/api/generated/types.gen";
import { messages } from "@/lib/i18n/messages";
import { useLocale } from "@/providers/locale-provider";
import { catalogApi } from "../services/catalog-api";

export function useCatalogText() {
  const locale = useLocale();
  return { locale, t: messages[locale].catalog };
}

const categoryKey = ["catalog", "categories"] as const;
const productKey = ["catalog", "products"] as const;

export function useCategories(enabled = true) {
  const locale = useLocale();
  return useQuery({
    queryKey: [...categoryKey, "list", locale],
    queryFn: () => catalogApi.listCategories(locale),
    enabled,
    retry: false,
    networkMode: "always",
  });
}

export function useCategory(id: string) {
  const locale = useLocale();
  return useQuery({
    queryKey: [...categoryKey, "detail", id, locale],
    queryFn: () => catalogApi.readCategory(locale, id),
    retry: false,
    networkMode: "always",
  });
}

export function useProducts() {
  const locale = useLocale();
  return useQuery({
    queryKey: [...productKey, "list", locale],
    queryFn: () => catalogApi.listProducts(locale),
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
      await cache.invalidateQueries({ queryKey: productKey });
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
