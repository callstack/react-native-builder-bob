export default function sortObjectKeys<T extends Record<string, unknown>>(
  obj: T
): T {
  // oxlint-disable-next-line typescript/require-array-sort-compare
  return (Object.keys(obj) as (keyof T)[]).sort().reduce((acc, key) => {
    acc[key] = obj[key];
    return acc;
    // oxlint-disable-next-line typescript/no-unsafe-type-assertion
  }, {} as T);
}
