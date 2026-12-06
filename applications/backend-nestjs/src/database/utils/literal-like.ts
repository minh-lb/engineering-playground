// For SQL LIKE/ILIKE clauses that declare ESCAPE '!'.
export function literalContains(value: string): string {
  return `%${value.replace(/[!%_]/g, '!$&')}%`;
}
