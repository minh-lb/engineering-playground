export const catalogPageSizes = [5, 10, 20, 50] as const;
export const catalogDefaultPageSize = 10;

export function catalogLastPage(total: number, pageSize: number) {
  return Math.max(1, Math.ceil(total / pageSize));
}

export function catalogPageAfterResponse(page: number, total: number, pageSize: number) {
  return Math.min(page, catalogLastPage(total, pageSize));
}
