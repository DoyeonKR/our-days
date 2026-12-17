/* scripts/voyage-photos.mjs 가 굽는다 — 손으로 고치지 않는다. mean 은 칸의 평균색(제곱 근사 선형) */
export const PHOTO = { cols: 4, rows: 3, size: 512 } as const;
export const LAYERS = [
  { key: "cliff", mean: [0.236, 0.1064, 0.0392] },
  { key: "moss", mean: [0.0838, 0.069, 0.0326] },
  { key: "sand", mean: [0.2524, 0.1968, 0.1266] },
  { key: "grass", mean: [0.1406, 0.1031, 0.0217] },
  { key: "wood", mean: [0.181, 0.157, 0.127] },
  { key: "tile", mean: [0.1097, 0.036, 0.0113] },
  { key: "plaster", mean: [0.2789, 0.4116, 0.3881] },
  { key: "shingle", mean: [0.1208, 0.1173, 0.1078] },
  { key: "paint", mean: [0.0563, 0.0835, 0.0381] },
  { key: "denim", mean: [0.0796, 0.1587, 0.2423] },
] as const;
