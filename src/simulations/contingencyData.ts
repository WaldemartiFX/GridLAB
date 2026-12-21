// Public branch data use printed bus numbers. Grid and array indices start at zero.
export type Branch = readonly [number, number, number];
export const branches = [
  [2, 1, 0.1],
  [4, 1, 0.05],
  [3, 2, 0.0625],
  [5, 2, 0.04],
  [5, 3, 0.05],
  [5, 4, 0.08],
] as const;
export const branchNames = branches.map(([m, n]) => m + "→" + n);
