/** 수조 단계별 볼거리(2026-11-11) — 화면(Aquarium3D)도 읽으므로 three 를 부르지 않는 작은 파일에 둔다.
 *  7~9 대수족관은 점점 깊어지고(고래 9 — 정어리 떼(8)는 2026-11-18 걷었다), 터널은 10단계(해저 터널 수족관), 돔은 11단계(심연 돔 궁전 — 가장 높은 단계) */
export const WHALE_TIER = 9, TUNNEL_TIER = 10, DOME_TIER = 11;
/** 모래사장이 있는 단계(habitat 의 BEACH_TIER 와 같다) — 화면의 '해변 보기' 단추 */
export const BEACH_VIEW_TIER = 8;

/** 수조 크기(2026-11-14) [사용자: "수조가 너무 작다 업그레이드 하면 드라마틱하게 넓어져야함"] — 예전엔 단계가 올라도 가로는 그대로(넓히기 1 ~ 1.5배만)
 *  · 높이 10%씩 · 깊이는 7단계부터라, 6단계 수조가 1단계와 거의 같은 방이었다. 이제 단계마다 수조 자체가 커진다 — 가로 1 → 2.5배(6단계) → 2.9배(9단계 위),
 *  앞뒤 · 위아래도 그 일부만큼(바위가 너무 납작하거나 길쭉해지지 않게 세 축이 같이 큰다). 물고기 · 장식은 그대로라 방이 넓어진 만큼 보인다.
 *  11단계는 3.6 → 4.7(2026-12-30) — 10단계와 폭이 같아 돔으로 올려도 방이 그대로였다. 옆과 안쪽만 넓히고 물 높이(TALL_CAP)와 몸 크기(bodyShare)는 10단계에 둔다 — 같이 키우면 카메라가 물러나 물고기가 작아지거나, 몸이 같이 커져 넓어진 티가 안 난다.
 *  저장 · 경제는 안 바뀐다(그리기 공간만). 세로 화면에 다 넣으면 물고기가 점이 되니 카메라는 일부만 담고 옆으로 끌어 둘러본다(scene.ts) */
export const TANK_SIZE = [1, 1.3, 1.6, 1.9, 2.2, 2.5, 2.6, 3.2, 3.5, 3.6, 4.7] as const;
export const tankSize = (tier: number) => TANK_SIZE[Math.max(1, Math.min(TANK_SIZE.length, Math.round(tier) || 1)) - 1];
/** 단계 크기를 세 축으로 — x 는 그대로, 높이는 30%, 앞뒤는 60% 만큼(앞뒤는 대수족관의 깊이 배율이 더 크면 그것) */
const TALL_CAP = 3.6;
/** 몸 크기를 재는 폭의 몫 — 10단계보다 넓은 만큼은 뺀다(11단계의 몸은 10단계와 같은 크기) */
export const bodyShare = (tier: number) => Math.min(1, TALL_CAP / tankSize(tier));
export const tankAxes = (tier: number, tallBase: number, deepBase: number) => {
  const s = tankSize(tier);
  return { x: s, tall: tallBase * (1 + (Math.min(s, TALL_CAP) - 1) * 0.3), deep: Math.max(1 + (s - 1) * 0.6, deepBase) };
};
/** 열린 바다(수조 v2, 2026-12-24) [사용자: "진짜 바다를 형상화 … 너무 개체들이 답답한 느낌 … 서로 부딪치고 많이 돌아다니질 못해"]
 *  유리 상자를 없애고 헤엄치는 물을 옆으로 SEA.x 배 · 안쪽(화면 깊이)으로 SEA.z 배 넓힌다. 높이는 그대로(이미 폭만큼 높았다).
 *  단계 · 넓히기 · 앞뒤 늘리기 · 수심은 예전처럼 그 위에 곱해진다(산 만큼 바다가 더 커진다 — 저장 · 값 · 칸 수는 그대로).
 *  ⚠ 물고기 크기 단위(world.sizeUnitFor)는 이 배율을 뺀 폭으로 잰다 — 바다가 넓어졌다고 몸이 같이 커지면 넓힌 보람이 없다(scene.ts).
 *  화면은 바다 전체가 아니라 창 하나만큼만 담는다(scene.ts 의 창 보기) — 다 담으면 물고기가 점이 된다 */
export const SEA = { x: 1.6, z: 2.6 } as const;
/** 먼 바다(수조 안 좌표 칸) — 헤엄치는 물(가로 ±5 · 앞뒤 ±3) 바깥으로 바닥 · 수면 · 물빛을 이만큼 더 잇는다(옆 x · 뒤 z, 앞은 보는 창이라 잇지 않는다).
 *  벽(먼 물빛 막)이 그 끝에 서서 물속 거리 안개에 다 묻힌다 — 헤엄치는 물 안은 맑고, 상자 끝이 아니라 '멀어서 안 보이는' 바다가 된다. 물고기는 여기로 가지 않는다(길 · 저장 그대로) */
export const SEA_EXT = { x: 5, z: 8 } as const;
export const seaAxes = (tier: number, tallBase: number, deepBase: number) => {
  const a = tankAxes(tier, tallBase, deepBase);
  return { x: a.x * SEA.x, tall: a.tall, deep: a.deep * SEA.z };
};
