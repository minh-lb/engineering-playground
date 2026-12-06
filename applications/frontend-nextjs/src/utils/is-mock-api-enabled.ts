export function isMockApiEnabled(flag: string | undefined): boolean {
  return process.env.NODE_ENV === "development" && flag === "true";
}
