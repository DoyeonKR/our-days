/* 먹물 얼룩 그리기(2026-12-29) — 내 쪽은 화면에 묻고(DuelPlay), 상대 쪽은 그 사람 얼굴에 묻는다(voyage3d/duelstage) */
/** 먹물 얼룩 — 던진 번호로 모양이 정해진다. 가운데 큰 덩이 하나와 둘레에 튄 방울 · 흘러내린 줄 */
export function paintInk(c: HTMLCanvasElement, seed: number, half: { width: number; height: number }, /** 얼룩 한가운데와 크기(px) — 비우면 판 가운데 조금 위(얼굴) */ at?: { x: number; y: number; r: number }) {
  const dpr = Math.min(2, window.devicePixelRatio || 1), W = half.width, H = half.height; c.width = Math.round(W * dpr); c.height = Math.round(H * dpr); const g = c.getContext("2d"); if (!g) return;
  let r = (seed * 2654435761) >>> 0; const rnd = () => { r = (Math.imul(r ^ (r >>> 15), 2246822519) + 0x9e3779b9) >>> 0; return r / 4294967296; };
  g.scale(dpr, dpr); g.globalCompositeOperation = "source-over";
  // 철퍽 튄 모양 — 울퉁불퉁한 몸통에 끝이 뾰족한 갈래가 제멋대로 뻗는다(고른 갈래에 둥근 끝을 달았더니 바이러스 그림이 됐다)
  const INK = "#0e0a1b"; g.fillStyle = INK; const cx = at?.x ?? W * 0.5, cy = at?.y ?? H * 0.42, R = at?.r ?? Math.min(W * 0.4, H * 0.24);
  const wob = Array.from({ length: 4 }, (_, i) => [2 + i, rnd() * 6.28, 0.09 / (1 + i * 0.4)] as const), arms = Array.from({ length: 15 }, () => [rnd() * 6.28, 0.12 + rnd() * rnd() * 0.75, 0.05 + rnd() * 0.09] as const);
  const rim = (t: number) => { let k = 0.8; for (const [n, ph, a] of wob) k += Math.sin(t * n + ph) * a; let spike = 0; for (const [at, h, w] of arms) { const d = Math.abs(Math.atan2(Math.sin(t - at), Math.cos(t - at))) / w; spike = Math.max(spike, h * Math.exp(-Math.pow(d, 1.3))); } return R * (k + spike); };
  g.beginPath(); for (let i = 0; i <= 420; i++) { const t = (i / 420) * Math.PI * 2, r = rim(t); g.lineTo(cx + Math.cos(t) * r, cy + Math.sin(t) * r * 0.94); } g.closePath(); g.fill();
  // 갈래 끝에서 떨어져 나간 물방울 — 튄 쪽으로 길쭉하다
  const drop = (t: number, d: number, r: number, long: number) => { g.beginPath(); g.ellipse(cx + Math.cos(t) * d, cy + Math.sin(t) * d * 0.94, r * long, r, t, 0, 7); g.fill(); };
  for (const [at, h] of arms) if (h > 0.22) { const r = rim(at); drop(at, r + R * (0.07 + rnd() * 0.1), 2.5 + rnd() * 4, 1.9); if (rnd() > 0.4) drop(at + (rnd() - 0.5) * 0.06, r + R * (0.24 + rnd() * 0.22), 1.5 + rnd() * 2.6, 1.6); }
  for (let i = 0; i < 22; i++) { const t = rnd() * 6.28; drop(t, R * (1.05 + rnd() * 0.95), 1 + rnd() * rnd() * 5, 1 + rnd() * 0.7); }
  // 흘러내린 줄 — 아래로 갈수록 가늘다가 끝이 맺힌다
  for (let i = 0; i < 5; i++) { const x = cx + (rnd() - 0.5) * R * 1.2, y = cy + R * 0.45, len = R * (0.55 + rnd() * 0.95), w = 3 + rnd() * 5; g.beginPath(); g.moveTo(x - w, y); g.quadraticCurveTo(x - w * 0.4, y + len * 0.5, x - w * 0.42, y + len); g.arc(x, y + len, w * 0.55, Math.PI, 0, true); g.quadraticCurveTo(x + w * 0.4, y + len * 0.5, x + w, y); g.closePath(); g.fill(); }
  // 젖은 윤기
  g.globalCompositeOperation = "source-atop"; const wet = g.createRadialGradient(cx - R * 0.3, cy - R * 0.4, 0, cx, cy, R * 1.25); wet.addColorStop(0, "rgba(120, 104, 190, .42)"); wet.addColorStop(0.45, "rgba(60, 48, 110, .2)"); wet.addColorStop(1, "rgba(0, 0, 0, 0)"); g.fillStyle = wet; g.fillRect(0, 0, W, H); g.fillStyle = "rgba(225, 220, 255, .3)"; for (const [dx, dy, a, b] of [[-0.42, -0.5, 0.26, 0.06], [-0.08, -0.62, 0.08, 0.035]]) { g.beginPath(); g.ellipse(cx + R * dx, cy + R * dy, R * a, R * b, -0.45, 0, 7); g.fill(); }
}
