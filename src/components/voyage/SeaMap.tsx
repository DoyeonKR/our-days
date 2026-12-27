"use client";

/* 바다 지도 — 작은 지도(배가 늘 위를 본다)와 큰 지도(누르면 그리로 물길이 놓인다) */
import { useEffect, useRef, useState } from "react";
import { CrownIcon } from "@/components/FishingIcons";
import { gameNow } from "@/lib/islandsync";
import { EVENT_NAME, WRECKS_A_DAY, eventPos, nextSeaEvent, seaEventAt, type Gate } from "@/lib/sealog";
import { PLACES, lanesOf, placeHeight, type Place } from "@/lib/voyage";
import type { Hud } from "@/lib/voyage3d/scene";

const LAND: Record<string, string> = { ice: "#eef8ff", basalt: "#6f8a5a", abyss: "#5b4a86", temple: "#c9a36b", squid: "#7d8f86", cliff: "#9aa77c", harbor: "#d8b77b" };
/** 섬 하나의 해안선 — 한 번만 잰다 */
const shapes = new Map<string, { land: [number, number][]; shoal: [number, number][] }>();
function shapeOf(p: Place) {
  const had = shapes.get(p.key); if (had) return had;
  const ring = (level: number) => Array.from({ length: 48 }, (_, i): [number, number] => { const a = i / 48 * Math.PI * 2; let r = p.r * 1.7; while (r > 4 && placeHeight(p, p.x + Math.cos(a) * r, p.z + Math.sin(a) * r) < level) r -= 3; return [p.x + Math.cos(a) * r, p.z + Math.sin(a) * r]; });
  const out = { land: ring(0.3), shoal: ring(-6) }; shapes.set(p.key, out); return out;
}
function islands(g: CanvasRenderingContext2D, px: (x: number, z: number) => [number, number], near: (p: Place) => boolean, dim: (p: Place) => boolean) {
  for (const p of PLACES) {
    if (!near(p)) continue;
    const s = shapeOf(p);
    for (const [pts, color] of [[s.shoal, "rgba(120,230,232,.5)"], [s.land, LAND[p.biome] ?? "#7fb069"]] as const) { g.beginPath(); pts.forEach(([x, z], i) => { const [a, b] = px(x, z); if (i) g.lineTo(a, b); else g.moveTo(a, b); }); g.closePath(); g.globalAlpha = dim(p) ? 0.45 : 1; g.fillStyle = color; g.fill(); }
    g.globalAlpha = 1;
  }
}
const ship = (g: CanvasRenderingContext2D, x: number, y: number, a: number, k: number) => { g.save(); g.translate(x, y); g.rotate(a); g.beginPath(); g.moveTo(9 * k, 0); g.lineTo(-6 * k, 5.5 * k); g.lineTo(-3 * k, 0); g.lineTo(-6 * k, -5.5 * k); g.closePath(); g.fillStyle = "#fff"; g.strokeStyle = "#0b2a44"; g.lineWidth = 2; g.stroke(); g.fill(); g.restore(); };

/** others — 같은 바다의 다른 사람들(2026-12-18) · 이어 그린 자리에 분홍 점 */
export function drawMini(c: HTMLCanvasElement, h: Hud, range: number, others?: ReadonlyMap<string, { track: { shown: { x: number; z: number } } }>) {
  const g = c.getContext("2d"); if (!g) return; const W = c.width, R = W / 2, k = R / range, rot = -h.heading - Math.PI / 2, cs = Math.cos(rot), sn = Math.sin(rot);
  const px = (x: number, z: number): [number, number] => { const dx = (x - h.x) * k, dz = (z - h.z) * k; return [R + dx * cs - dz * sn, R + dx * sn + dz * cs]; };
  g.clearRect(0, 0, W, W); g.save(); g.beginPath(); g.arc(R, R, R - 1, 0, 7); g.clip(); g.fillStyle = "#12689c"; g.fillRect(0, 0, W, W); g.strokeStyle = "rgba(255,255,255,.13)"; g.lineWidth = 1.5; for (const q of [0.36, 0.7]) { g.beginPath(); g.arc(R, R, R * q, 0, 7); g.stroke(); }
  islands(g, px, (p) => Math.hypot(p.x - h.x, p.z - h.z) < range + p.r * 2, () => false);
  g.strokeStyle = "rgba(150,255,250,.75)"; g.lineWidth = 4; g.lineCap = "round"; for (const l of lanesOf()) { if (Math.hypot(l.x - h.x, l.z - h.z) > range + l.r) continue; g.beginPath(); l.pts.forEach((p, i) => { const [x, y] = px(p.x, p.z); if (i) g.lineTo(x, y); else g.moveTo(x, y); }); g.stroke(); const a = px(l.pts[22].x, l.pts[22].z), b = px(l.pts[25].x, l.pts[25].z), r = Math.atan2(b[1] - a[1], b[0] - a[0]); g.beginPath(); for (const q of [2.5, -2.5]) { g.moveTo(b[0], b[1]); g.lineTo(b[0] + Math.cos(r + q) * 11, b[1] + Math.sin(r + q) * 11); } g.stroke(); }
  for (const s of h.shoals) { const [x, y] = px(s.x, s.z); g.fillStyle = "#b9fff0"; for (const a of [0, 2.1, 4.2]) { g.beginPath(); g.arc(x + Math.cos(a) * 5, y + Math.sin(a) * 5, 3.4, 0, 7); g.fill(); } }
  for (const s of h.crates) { const [x, y] = px(s.x, s.z); g.fillStyle = "#ffcf5a"; g.strokeStyle = "#7a4a10"; g.lineWidth = 1.5; g.fillRect(x - 4.5, y - 4.5, 9, 9); g.strokeRect(x - 4.5, y - 4.5, 9, 9); }
  if (h.bottle) { const [bx, by] = px(h.bottle.x, h.bottle.z), d = Math.hypot(bx - R, by - R) || 1, c = Math.min(1, (R - 15) / d); g.fillStyle = "#ff8fc0"; g.strokeStyle = "#fff"; g.lineWidth = 3; g.beginPath(); g.arc(R + (bx - R) * c, R + (by - R) * c, 6.5, 0, 7); g.stroke(); g.fill(); }
  if (h.dest) { const a = h.destAngle - Math.PI / 2, d = Math.min(R - 13, h.destDist * k), x = R + Math.cos(a) * d, y = R + Math.sin(a) * d; g.fillStyle = "#ff5a67"; g.strokeStyle = "#fff"; g.lineWidth = 3; g.beginPath(); g.arc(x, y, 7, 0, 7); g.stroke(); g.fill(); }
  if (others) for (const o of others.values()) { const p = o.track.shown, [x, y] = px(p.x, p.z), d = Math.hypot(x - R, y - R), c2 = Math.min(1, (R - 9) / (d || 1)); g.fillStyle = "#ff9ec7"; g.strokeStyle = "#fff"; g.lineWidth = 2; g.beginPath(); g.arc(R + (x - R) * c2, R + (y - R) * c2, 5, 0, 7); g.fill(); g.stroke(); }
  ship(g, R, R, -Math.PI / 2, W / 110); g.restore();
}

/** 큰 지도의 짧은 이름 — 좁은 화면에서 안 겹치게 */
const SHORT: Record<string, string> = { home: "우리 항구", brook: "청계천", dumulmeori: "두물머리", pond: "우포늪", soyang: "소양호", seomjin: "섬진강", bonghwa: "봉화 계곡", jungle: "생태원", hwacheon: "화천", harbor: "통영항", sanriver: "남한강", reef: "제주 문섬", ocean: "울릉도", palace: "용궁사", sejong: "세종기지", starsea: "거진항", abyss: "심해", galapagos: "갈라파고스" };
export const shortName = (p: Place) => SHORT[p.key] ?? p.name;
/** 가까운 곳은 넓게, 먼 곳은 좁게 편 지도 — 실제 거리 비율이 아니라 방향과 순서를 보여 준다 */
const spread = (x: number, z: number): [number, number] => { const r = Math.hypot(x, z); if (r < 1) return [0.5, 0.5]; const k = 0.46 * Math.min(1.04, (r / 1720) ** 0.66) / r; return [0.5 + x * k, 0.5 + z * k]; };
type Side = "down" | "up" | "right" | "left";
/** 지도 끝의 점은 위아래 이름을 안쪽으로 민다 */
const nudge = (x: number, w: number, W = 290) => Math.max(0, 4 - (x - w / 2)) - Math.max(0, x + w / 2 - (W - 4));
const labelW = (p: Place) => Math.max(34, shortName(p).replace(" ", "").length * 12.5 + 4);
/** 이름 자리 — 앞서 놓은 이름 · 다른 점과 안 겹치는 쪽을 고른다(가장 좁은 폰의 지도 폭 290 기준) */
const LABELS: ReadonlyMap<string, Side> = (() => {
  const W = 290, dots = PLACES.map((p) => { const [x, y] = spread(p.x, p.z); return { p, x: x * W, y: y * W }; }), put = new Map<string, [number, number, number, number]>(), out = new Map<string, Side>();
  // 한 바퀴로는 먼저 놓은 이름이 나중 이름의 자리를 뺏는다 — 네 바퀴 돌며 다시 고른다
  for (let round = 0; round < 4; round++) for (const d of [...dots].sort((a, b) => Math.hypot(a.p.x, a.p.z) - Math.hypot(b.p.x, b.p.z))) {
    put.delete(d.p.key);
    const w = labelW(d.p), box: Record<Side, [number, number, number, number]> = { down: [d.x - w / 2 + nudge(d.x, w), d.y + 9, d.x + w / 2 + nudge(d.x, w), d.y + 37], up: [d.x - w / 2 + nudge(d.x, w), d.y - 37, d.x + w / 2 + nudge(d.x, w), d.y - 9], right: [d.x + 9, d.y - 14, d.x + 9 + w, d.y + 14], left: [d.x - 9 - w, d.y - 14, d.x - 9, d.y + 14] };
    let best: Side = "down", low = Infinity; for (const side of (out.get(d.p.key) ? [out.get(d.p.key)!, "down", "up", "right", "left"] : ["down", "up", "right", "left"]) as Side[]) { const b = box[side], over = [...put.values()].reduce((s, q) => s + Math.max(0, Math.min(b[2], q[2]) - Math.max(b[0], q[0])) * Math.max(0, Math.min(b[3], q[3]) - Math.max(b[1], q[1])), 0) + dots.reduce((s, q) => s + (q !== d && q.x > b[0] - 7 && q.x < b[2] + 7 && q.y > b[1] - 7 && q.y < b[3] + 7 ? 160 : 0), 0) + (b[0] < 2 || b[2] > W - 2 || b[1] < 2 || b[3] > W - 2 ? 900 : 0); if (over < low) { low = over; best = side; } }
    put.set(d.p.key, box[best]); out.set(d.p.key, best);
  }
  return out;
})();

/** 바다 놀거리(2026-12-27) — 지도가 이것들을 하나도 안 보여 줘서 난파선 · 코스를 찾을 길이 없었다 */
export type MapPlay = { /** 오늘 아직 안 건진 난파선 */ wrecks: readonly { x: number; z: number }[]; /** 오늘(또는 도전 중인) 기록 코스의 문 */ gates: readonly Gate[]; armed: boolean; /** 불 켠 등대 */ lit: ReadonlySet<string> };
const clock = (ms: number) => { const d = new Date(ms + 9 * 3600_000); return `${d.getUTCHours()}:${String(d.getUTCMinutes()).padStart(2, "0")}`; };

export default function SeaMap({ at, level, found, crowns, dest, spots, onPick, people, follow, onPerson, schools, play }: { play?: MapPlay; /** 지금 물고기 떼가 떠 있는 낚시터(2026-12-23) — 하늘색 고리 */ schools?: ReadonlySet<string>; /** 바다의 다른 사람들(2026-12-22) — 분홍 핀. 누르면 따라간다 */ people?: readonly { t: string; n: string; x: number; z: number }[]; follow?: string | null; onPerson?: (t: string) => void; /** 오늘 겨룰 수 있는 주인이 나와 있는 곳 */ crowns?: ReadonlySet<string>; at: { x: number; z: number; heading: number }; level: number; found: ReadonlySet<string>; dest: string | null; spots: ReadonlyMap<string, number>; onPick: (key: string) => void }) {
  const ref = useRef<HTMLCanvasElement>(null);
  /* 이벤트(유령선 · 고래 떼)는 움직인다 — 지도를 연 동안 1초마다 자리를 다시 잰다 */
  const [now, setNow] = useState(() => gameNow()); useEffect(() => { const id = window.setInterval(() => setNow(gameNow()), 1000); return () => window.clearInterval(id); }, []);
  const ev = play ? seaEventAt(now) : null, evAt = ev && ev.kind !== "stars" ? eventPos(ev, now) : null, nx = play && !ev ? nextSeaEvent(now) : null;
  useEffect(() => {
    const c = ref.current, g = c?.getContext("2d"); if (!c || !g) return;
    const W = c.width, px = (x: number, z: number): [number, number] => { const [a, b] = spread(x, z); return [a * W, b * W]; };
    const sea = g.createRadialGradient(W / 2, W / 2, 40, W / 2, W / 2, W * 0.62); sea.addColorStop(0, "#1c86b8"); sea.addColorStop(1, "#0c3f6e"); g.fillStyle = sea; g.fillRect(0, 0, W, W);
    g.strokeStyle = "rgba(255,255,255,.12)"; g.lineWidth = 2; for (const r of [300, 700, 1250, 1800]) { const R = Math.abs(px(r, 0)[0] - W / 2); g.beginPath(); g.arc(W / 2, W / 2, R, 0, 7); g.stroke(); }
    islands(g, px, () => true, (p) => (spots.get(p.key) ?? 1) > level);
    if (play) {
      for (const p of PLACES) if (play.lit.has(p.key)) { const [x, y] = px(p.x, p.z), gl = g.createRadialGradient(x, y, 4, x, y, 44); gl.addColorStop(0, "rgba(255,224,122,.75)"); gl.addColorStop(1, "rgba(255,224,122,0)"); g.fillStyle = gl; g.beginPath(); g.arc(x, y, 44, 0, 7); g.fill(); }
      if (play.gates.length) { g.globalAlpha = play.armed ? 1 : 0.6; g.strokeStyle = "#ffd65c"; g.lineWidth = 3; g.setLineDash([4, 9]); g.beginPath(); play.gates.forEach((q, i) => { const [x, y] = px(q.x, q.z); if (i) g.lineTo(x, y); else g.moveTo(x, y); }); g.stroke(); g.setLineDash([]); play.gates.forEach((q, i) => { const [x, y] = px(q.x, q.z); g.fillStyle = "#ffd65c"; g.strokeStyle = "#4a3800"; g.lineWidth = 2.5; g.beginPath(); g.arc(x, y, i ? 6 : 11, 0, 7); g.fill(); g.stroke(); }); g.globalAlpha = 1; }
      for (const w of play.wrecks) { const [x, y] = px(w.x, w.z); g.save(); g.translate(x, y); g.rotate(Math.PI / 4); g.fillStyle = "#62f0dc"; g.strokeStyle = "#06323a"; g.lineWidth = 3; g.shadowColor = "#62f0dc"; g.shadowBlur = 14; g.fillRect(-9, -9, 18, 18); g.shadowBlur = 0; g.strokeRect(-9, -9, 18, 18); g.restore(); }
    }
    const to = PLACES.find((p) => p.key === dest), [sx, sy] = px(at.x, at.z); if (to) { const [x, y] = px(to.x, to.z); g.setLineDash([10, 10]); g.strokeStyle = "#ffe07a"; g.lineWidth = 4; g.beginPath(); g.moveTo(sx, sy); g.lineTo(x, y); g.stroke(); g.setLineDash([]); } ship(g, sx, sy, at.heading, 2.4);
  }, [at, dest, found, level, spots, play]);
  const evXY = evAt ? spread(evAt.x, evAt.z) : null;
  return (
    <>
    <div className="voy-map">
      <canvas ref={ref} width={760} height={760} aria-hidden />
      {/* 사람 핀은 낚시터 핀보다 먼저(아래에) 둔다 — 낚시터에서 낚는 사람의 핀이 그 낚시터 핀을 덮어, 낚시터를 눌러도 따라가기가 됐다(2026-12-22). 겹친 사람은 목록에서 따라간다 */}
      {ev && evXY && <span className={`voy-mark is-${ev.kind}`} style={{ left: `${evXY[0] * 100}%`, top: `${evXY[1] * 100}%` }}><i aria-hidden />{EVENT_NAME[ev.kind]}</span>}
      {people?.map((p) => { const [x, y] = spread(p.x, p.z); return (
        <button key={p.t} type="button" onClick={() => onPerson?.(p.t)} className={`voy-pin is-person ${x > 0.7 ? "is-left" : "is-right"} ${follow === p.t ? "is-on" : ""}`} style={{ left: `${x * 100}%`, top: `${y * 100}%` }} aria-label={`${p.n}님${follow === p.t ? ", 따라가는 중 — 누르면 멈춰요" : ", 누르면 따라가요"}`} aria-pressed={follow === p.t}><i aria-hidden /><span>{p.n}</span></button>); })}
      {PLACES.map((p) => { const need = spots.get(p.key) ?? 1, locked = need > level, seen = found.has(p.key), [x, y] = spread(p.x, p.z); return (
        <button key={p.key} type="button" onClick={() => onPick(p.key)} className={`voy-pin is-${LABELS.get(p.key)} ${dest === p.key ? "is-dest" : ""} ${locked ? "is-locked" : ""} ${seen ? "is-seen" : ""} ${schools?.has(p.key) ? "is-school" : ""}`} style={{ left: `${x * 100}%`, top: `${y * 100}%` }} aria-label={`${p.name}${locked ? `, 낚시는 레벨 ${need}부터` : ""}${schools?.has(p.key) ? ", 물고기 떼가 떠 있어요" : ""}${crowns?.has(p.key) ? ", 주인이 나와 있어요" : ""}${seen ? "" : ", 아직 안 가 봤어요"}`}>
          <i aria-hidden /><span style={/down|up/.test(LABELS.get(p.key) ?? "") ? { marginLeft: nudge(x * 290, labelW(p)) } : undefined}>{shortName(p)}{locked && <small>Lv.{need}</small>}</span>{crowns?.has(p.key) && <em><CrownIcon /></em>}
        </button>); })}
    </div>
    {play && <ul className="voy-map-key" aria-label="바다 놀거리">
      <li className="is-wreck"><i aria-hidden />난파선 {play.wrecks.length ? `${play.wrecks.length}곳 남음` : `오늘 ${WRECKS_A_DAY}척 다 건짐`}</li>
      {play.gates.length > 0 && <li className="is-course"><i aria-hidden />{play.armed ? "도전 중인 코스" : "오늘의 기록 코스"} · 큰 점이 출발</li>}
      <li className="is-lit"><i aria-hidden />켠 등대 {play.lit.size}/{PLACES.length}</li>
      <li className="is-event"><i aria-hidden />{ev ? (ev.kind === "stars" ? "지금 별똥별이 쏟아져요" : `지금 ${EVENT_NAME[ev.kind]}`) : nx ? `${clock(nx.start)} ${EVENT_NAME[nx.kind]}` : "이벤트"}</li>
    </ul>}
    </>
  );
}
