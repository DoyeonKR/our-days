/** 켜는 스위치 — 2026-11-14 그림 9 · 모델 9 승인 뒤 켰다(README §14.4.6) */
export const SHRIMP_ON = true;
/** 바닥을 기며 더듬이로 살피다가, 놀라면 꼬리를 배 쪽으로 튕겨 뒤로 휙 달아난다(dart) — 몸은 바닥에 붙는다 */
const crawl = (more) => ({ lo: -5, hi: -3.6, speed: 0.07, reach: 0.6, depth: 1.2, hug: 0.12, tilt: 0, rest: 0.55, hop: 0.6, dart: 0.25, pace: 1.3, idle: 0.4, ...more });
export const SHRIMP_FAMILIES = [
    // 관상 체리새우 — 생태원 열대관의 흔한 관상어 무리 뒤(지렁이로 문다)
    { key: "cherry_shrimp", name: "체리새우", grade: "흔함", price: 340, hours: 24.8, minTank: 1, size: 10, cm: 3, fresh: true, ornamental: true,
        spots: [["jungle", 1.5, "guppy"]], habit: crawl({ lane: 0.5, school: true }) },
    // 서해 대하 — 통영 항구의 흔한 새 계열 자리(민물새우부터 고급까지 흔하다)
    { key: "fleshy_prawn", name: "대하", grade: "고급", price: 2350, hours: 74, minTank: 2, size: 20, cm: 25, fresh: false, ornamental: false,
        spots: [["harbor", 2, "starfish"]], habit: crawl({ lane: 0.8, speed: 0.06, school: true }) },
    // 동해 독도새우(도화새우) — 울릉도 앞바다의 귀한 몫(미끼 한 단계에 약 1%)
    { key: "dokdo_shrimp", name: "독도새우", grade: "희귀", price: 3500, hours: 91, minTank: 2, size: 18, cm: 22, fresh: false, ornamental: false,
        spots: [["ocean", 8, "skate"]], habit: crawl({ lane: 0.7, speed: 0.05, rest: 0.65 }) },
];
/** 켜졌을 때만 — 다른 표가 펼쳐 넣는다 */
export const ACTIVE_SHRIMP = SHRIMP_ON ? SHRIMP_FAMILIES : [];
/** 낚시터 pool 에 켜진 새우를 끼운다(정해진 계열 바로 뒤 — 대표 물고기 자리는 그대로) */
export function withShrimp(spot, pool, list = ACTIVE_SHRIMP) {
    const out = pool.map((x) => [x[0], x[1]]);
    for (const f of list)
        for (const [sp, w, after] of f.spots) {
            if (sp !== spot)
                continue;
            const i = out.findIndex(([k]) => k === after);
            out.splice(i < 0 ? out.length : i + 1, 0, [f.key, w]);
        }
    return out;
}
