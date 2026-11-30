/* 3초 로그 영상 굽기(브라우저 전용) [2026-11-06]
 *
 * - posterFromBlob: 찍은 영상의 첫 장면을 WebP(안 되면 JPEG) 한 장으로. 목록 타일이 영상 대신 이 그림을 먼저 그린다 —
 *   iOS 저전력 · 느린 망에서 preload=metadata 영상은 첫 장면을 안 그려 검은 칸으로 남았다.
 * - composeClips: 여러 클립을 캔버스 + MediaRecorder 로 한 편에(한 달 필름 · 나란히). 서버로 보내지 않는다.
 *   iOS 메모리 때문에 클립은 **한 번에 한 칸씩**만 열고(나란히는 둘) 다 쓰면 바로 놓는다, 녹화는 1초 조각으로 받는다.
 * - shareOrDownload: 파일 공유(Web Share files)가 되면 공유 시트, 아니면 내려받기. */
import { coverRect } from "./logreview.ts";
import { shareFileInApp } from "./nativefile.ts";
import { pickVideoMime } from "./logvideo.ts";

const POSTER_W = 360, POSTER_H = 480;

function waitFor(video: HTMLVideoElement, event: "loadeddata" | "seeked", ms: number, signal?: AbortSignal): Promise<void> {
  return new Promise((resolve, reject) => {
    const done = (fn: () => void) => { clearTimeout(timer); video.removeEventListener(event, ok); video.removeEventListener("error", bad); signal?.removeEventListener("abort", abort); fn(); };
    const ok = () => done(resolve);
    const bad = () => done(() => reject(new Error("영상을 읽을 수 없어요.")));
    const abort = () => done(() => reject(new DOMException("취소됨", "AbortError")));
    const timer = setTimeout(() => done(() => reject(new Error("영상을 읽는 시간이 너무 오래 걸려요."))), ms);
    video.addEventListener(event, ok, { once: true });
    video.addEventListener("error", bad, { once: true });
    signal?.addEventListener("abort", abort, { once: true });
  });
}

function releaseVideo(v: HTMLVideoElement): void {
  try { v.pause(); v.removeAttribute("src"); v.load(); } catch { /* noop */ }
}

/** 첫 장면 한 장 — 실패하면 null(포스터 없이도 영상은 올라간다). */
export async function posterFromBlob(blob: Blob): Promise<Blob | null> {
  if (typeof document === "undefined") return null;
  const url = URL.createObjectURL(blob);
  const v = document.createElement("video");
  v.muted = true; v.playsInline = true; v.preload = "auto";
  try {
    const loaded = waitFor(v, "loadeddata", 8000);
    v.src = url;
    await loaded;
    const seeked = waitFor(v, "seeked", 4000);
    v.currentTime = Math.min(0.1, Number.isFinite(v.duration) ? v.duration / 2 : 0.1);
    await seeked.catch(() => {});
    if (!v.videoWidth || !v.videoHeight) return null;
    const c = document.createElement("canvas");
    c.width = POSTER_W; c.height = POSTER_H;
    const ctx = c.getContext("2d");
    if (!ctx) return null;
    const [sx, sy, sw, sh] = coverRect(v.videoWidth, v.videoHeight, POSTER_W, POSTER_H);
    ctx.drawImage(v, sx, sy, sw, sh, 0, 0, POSTER_W, POSTER_H);
    const as = (type: string) => new Promise<Blob | null>((r) => c.toBlob((b) => r(b), type, 0.72));
    // 사파리는 WebP 인코딩을 못 해 PNG 를 돌려준다(크다) — 그땐 JPEG.
    const webp = await as("image/webp");
    if (webp && webp.type === "image/webp") return webp;
    return await as("image/jpeg");
  } catch {
    return null;
  } finally {
    releaseVideo(v);
    URL.revokeObjectURL(url);
  }
}

export type ComposeSegment = {
  sources: string[];
  /** 아래 자막 한 줄(한 달 필름 — '11월 3일 (월) 오전'). 없으면 안 그린다. */
  caption?: string;
  /** 칸마다 이름표(sources 와 같은 순서). 없으면 안 그린다. */
  labels?: string[];
};
/** 표지 · 맺음 카드 — 녹화를 멈추지 않고 그 시간만큼 같은 그림을 다시 그린다(정지 화면이 길이에서 빠지지 않게). */
export type ComposeCard = { kicker: string; title: string; lines: string[]; ms: number };
const FILM_FONT = `system-ui, -apple-system, "Apple SD Gothic Neo", "Malgun Gothic", "Noto Sans KR", sans-serif`;

function drawCard(ctx: CanvasRenderingContext2D, w: number, h: number, card: ComposeCard, alpha: number): void {
  const g = ctx.createLinearGradient(0, 0, 0, h);
  g.addColorStop(0, "#2a1530");
  g.addColorStop(1, "#0f0a12");
  ctx.globalAlpha = 1;
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, w, h);
  ctx.globalAlpha = Math.max(0, Math.min(1, alpha));
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillStyle = "#ffb3c7";
  ctx.font = `700 ${Math.round(w * 0.045)}px ${FILM_FONT}`;
  ctx.fillText(card.kicker, w / 2, h * 0.38);
  ctx.fillStyle = "#ffffff";
  ctx.font = `800 ${Math.round(w * 0.075)}px ${FILM_FONT}`;
  ctx.fillText(card.title, w / 2, h * 0.46, w * 0.9);
  ctx.fillStyle = "rgba(255,255,255,0.78)";
  ctx.font = `600 ${Math.round(w * 0.042)}px ${FILM_FONT}`;
  card.lines.forEach((line, i) => ctx.fillText(line, w / 2, h * 0.55 + i * w * 0.065, w * 0.9));
  ctx.globalAlpha = 1;
}

function drawTag(ctx: CanvasRenderingContext2D, text: string, x: number, y: number, size: number, align: "left" | "right"): void {
  ctx.font = `700 ${size}px ${FILM_FONT}`;
  const tw = ctx.measureText(text).width;
  const padX = size * 0.6, bh = size * 1.6;
  const bx = align === "left" ? x : x - tw - padX * 2;
  ctx.fillStyle = "rgba(15,10,18,0.55)";
  ctx.beginPath();
  if (typeof ctx.roundRect === "function") ctx.roundRect(bx, y, tw + padX * 2, bh, bh / 2);
  else ctx.rect(bx, y, tw + padX * 2, bh);
  ctx.fill();
  ctx.fillStyle = "#ffffff";
  ctx.textAlign = "left";
  ctx.textBaseline = "middle";
  ctx.fillText(text, bx + padX, y + bh / 2);
}

function drawCaption(ctx: CanvasRenderingContext2D, w: number, h: number, text: string): void {
  const band = h * 0.12;
  const g = ctx.createLinearGradient(0, h - band, 0, h);
  g.addColorStop(0, "rgba(0,0,0,0)");
  g.addColorStop(1, "rgba(0,0,0,0.6)");
  ctx.fillStyle = g;
  ctx.fillRect(0, h - band, w, band);
  ctx.fillStyle = "#ffffff";
  ctx.font = `700 ${Math.round(w * 0.042)}px ${FILM_FONT}`;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(text, w / 2, h - band * 0.42, w * 0.9);
}

/** 클립들을 한 편으로. sources 가 둘이면 layout 대로 — "side"(기본, 좌우 나란히 · 칸마다 cover) 또는
 *  "pip"(첫 영상이 화면 가득, 둘째는 오른쪽 위 작은 창 — 한 달 필름). intro · outro 는 앞뒤 카드. */
export async function composeClips(
  segments: readonly ComposeSegment[],
  opts: {
    width: number;
    height: number;
    perClipMs: number;
    signal: AbortSignal;
    onProgress?: (done: number, total: number) => void;
    layout?: "side" | "pip";
    intro?: ComposeCard;
    outro?: ComposeCard;
  },
): Promise<{ blob: Blob; mime: string }> {
  if (typeof MediaRecorder === "undefined") throw new Error("이 브라우저는 영상 만들기를 지원하지 않아요.");
  const canvas = document.createElement("canvas");
  canvas.width = opts.width; canvas.height = opts.height;
  const ctx = canvas.getContext("2d");
  if (!ctx || typeof canvas.captureStream !== "function") throw new Error("이 브라우저는 영상 만들기를 지원하지 않아요.");
  ctx.fillStyle = "#0f0a12"; ctx.fillRect(0, 0, opts.width, opts.height);
  const W = opts.width, H = opts.height;
  const pip = opts.layout === "pip";
  const stream = canvas.captureStream(24);
  const mime = pickVideoMime((m) => MediaRecorder.isTypeSupported(m));
  const rec = mime ? new MediaRecorder(stream, { mimeType: mime, videoBitsPerSecond: 2_000_000 }) : new MediaRecorder(stream);
  const actual = rec.mimeType || mime || "video/webm";
  const chunks: BlobPart[] = [];
  rec.ondataavailable = (e) => { if (e.data.size) chunks.push(e.data); };
  const stopped = new Promise<void>((resolve) => { rec.onstop = () => resolve(); });
  const canPause = typeof rec.pause === "function" && typeof rec.resume === "function";
  /** 카드 한 장을 ms 동안 — 처음 0.4초에 걸쳐 글자가 떠오른다. */
  const playCard = (card: ComposeCard) => new Promise<void>((resolve, reject) => {
    const t0 = performance.now();
    const tick = setInterval(() => {
      if (opts.signal.aborted) { clearInterval(tick); reject(new DOMException("취소됨", "AbortError")); return; }
      const t = performance.now() - t0;
      drawCard(ctx, W, H, card, t / 400);
      if (t >= card.ms) { clearInterval(tick); resolve(); }
    }, 1000 / 24);
  });
  if (opts.intro) drawCard(ctx, W, H, opts.intro, 0);
  rec.start(1000);
  try {
    if (opts.intro) await playCard(opts.intro);
    for (let i = 0; i < segments.length; i += 1) {
      if (opts.signal.aborted) throw new DOMException("취소됨", "AbortError");
      const seg = segments[i];
      // 다음 칸을 여는 동안은 녹화를 멈춘다(로딩 중 검은 화면이 필름에 끼지 않게).
      if (canPause && rec.state === "recording") rec.pause();
      const videos = seg.sources.map(() => {
        const v = document.createElement("video");
        v.crossOrigin = "anonymous"; // 서명 URL 은 다른 출처 — 없으면 캔버스가 오염돼 녹화가 빈다
        v.muted = true; v.playsInline = true; v.preload = "auto";
        return v;
      });
      try {
        await Promise.all(videos.map((v, k) => { const p = waitFor(v, "loadeddata", 15000, opts.signal); v.src = seg.sources[k]; return p; }));
        await Promise.all(videos.map((v) => v.play().catch(() => {})));
        if (canPause && rec.state === "paused") rec.resume();
        const side = !pip || videos.length < 2;
        const cellW = side ? W / videos.length : W;
        // 작은 창 — 가로 34%, 3:4, 오른쪽 위(이름표 · 자막과 안 겹치게)
        const insetW = Math.round(W * 0.34), insetH = Math.round((insetW * 4) / 3), inset = Math.round(W * 0.04);
        const tag = Math.round(W * 0.038);
        const t0 = performance.now();
        await new Promise<void>((resolve, reject) => {
          const tick = setInterval(() => {
            if (opts.signal.aborted) { clearInterval(tick); reject(new DOMException("취소됨", "AbortError")); return; }
            videos.forEach((v, k) => {
              if (v.readyState < 2 || !v.videoWidth) return;
              if (side || k === 0) {
                const [sx, sy, sw, sh] = coverRect(v.videoWidth, v.videoHeight, cellW, H);
                ctx.drawImage(v, sx, sy, sw, sh, side ? k * cellW : 0, 0, cellW, H);
              } else {
                const x = W - inset - insetW, y = inset;
                ctx.fillStyle = "#ffffff";
                ctx.fillRect(x - 4, y - 4, insetW + 8, insetH + 8);
                const [sx, sy, sw, sh] = coverRect(v.videoWidth, v.videoHeight, insetW, insetH);
                ctx.drawImage(v, sx, sy, sw, sh, x, y, insetW, insetH);
              }
            });
            if (seg.labels?.length) {
              if (side) seg.labels.forEach((l, k) => { if (l) drawTag(ctx, l, k * cellW + inset, inset, tag, "left"); });
              else {
                if (seg.labels[0]) drawTag(ctx, seg.labels[0], inset, inset, tag, "left");
                if (seg.labels[1]) drawTag(ctx, seg.labels[1], W - inset, inset + insetH + tag * 0.6, tag, "right");
              }
            }
            if (seg.caption) drawCaption(ctx, W, H, seg.caption);
            const ended = videos.every((v) => v.ended);
            if (performance.now() - t0 >= opts.perClipMs || ended) { clearInterval(tick); resolve(); }
          }, 1000 / 24);
        });
      } catch (e) {
        if ((e as { name?: string })?.name === "AbortError") throw e;
        // 한 칸이 안 열리면(이미 정리된 영상 등) 그 칸만 건너뛴다.
      } finally {
        videos.forEach(releaseVideo);
      }
      opts.onProgress?.(i + 1, segments.length);
    }
    if (opts.outro) {
      if (canPause && rec.state === "paused") rec.resume();
      await playCard(opts.outro);
    }
  } finally {
    if (rec.state !== "inactive") rec.stop();
    await stopped;
    stream.getTracks().forEach((t) => t.stop());
  }
  if (opts.signal.aborted) throw new DOMException("취소됨", "AbortError");
  const blob = new Blob(chunks, { type: actual });
  if (!blob.size) throw new Error("영상을 만들지 못했어요. 화면을 켜 둔 채 다시 시도해 주세요.");
  return { blob, mime: actual };
}

/** 공유(파일)가 되면 공유 시트, 아니면 내려받기. 공유를 사용자가 취소하면 아무것도 안 한다. */
export async function shareOrDownload(blob: Blob, name: string, title: string): Promise<"shared" | "downloaded" | "cancelled"> {
  if (await shareFileInApp(blob, name, title)) return "shared";
  const file = new File([blob], name, { type: blob.type });
  const nav = navigator as Navigator & { canShare?: (d: ShareData) => boolean };
  if (typeof nav.share === "function" && nav.canShare?.({ files: [file] })) {
    try {
      await nav.share({ files: [file], title });
      return "shared";
    } catch (e) {
      if ((e as { name?: string })?.name === "AbortError") return "cancelled";
    }
  }
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url; a.download = name; a.rel = "noopener";
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 60_000);
  return "downloaded";
}
