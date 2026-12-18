"use client";

/* 바다에서 만나기 1단계(2026-12-18) — 방 들어가기 · 옮기기 · 칸 넘침 · 위치 보내기 · 받은 사람 목록. 규칙은 lib/searoom(순수), 소켓은 lib/couplebroadcast 의 openBroadcast.
 *  · presence 키와 메시지의 이름표는 무작위 익명 번호(seaTag)다 — 사용자 id · 커플 id 는 이 파일에 들어오지도 않는다.
 *  · 서버 스위치: public/sea.json({ on, budget }) — 끄면 채널을 열지 않는다. 바꾸는 데 배포 한 번(약 1분).
 *  · 화면이 숨으면 바로 떠난다(남의 화면에 멈춘 배가 남지 않게) — 돌아오면 다시 들어간다.
 *  · 보내는 것: 움직일 때만 위치(간격은 칸 사람 수로 늘어난다 — sendEvery), 멈추면 한 번. 낚는 중 · 멈춤은 presence 에 실린 자리로 충분하다. */
import { useEffect, useRef, useState, type RefObject } from "react";
import { asset } from "./base";
import { getSupabase } from "./supabase";
import { openBroadcast, type BroadcastLink } from "./couplebroadcast";
import { BUDGET, SHARD_MAX, SPEED_SEND, TURN_SEND, Track, isTag, newTag, nextRoom, overflow, packPos, quickEvery, readMeta, sendEvery, sentAt, topicOf, unpackPos, writeMeta, type Pos, type SeaMeta } from "./searoom";
import { gameNow } from "./islandsync";
import type { Outfit } from "./voyagewear";
import { EMOTES, HEAR_EVERY_MS, PHRASES, SAY_EVERY_MS, bragText, emoteArtOf, emoteOf, phraseOf, type BragSend, type EmoteFish, type EmoteKey } from "./seaphrases";

/** 같은 칸 사람의 말 · 자랑(2 · 3단계) — 글은 받는 쪽 표에서 찾은 것이다 */
export type SeaHeard = { t: string; n: string; kind: "say" | "brag" | "emote"; short: string; line: string; /** 몸짓이면 그 key */ e?: EmoteKey; /** 물고기 들기면 그 물고기 그림 열쇠(우리 표로 확인한 것) */ a?: string };
export type SeaPeer = { t: string; n: string; l: Outfit; b: string; s: "sail" | "fish"; track: Track; meta: SeaMeta };
/** 지금 내 모습 — 아직 장면이 없거나 옷장 안이면 null */
export type SeaSelf = () => { pos: Pos; s: "sail" | "fish"; boat: string; look: Outfit } | null;

const TAG_KEY = "ourdays:sea:tag", ON_KEY = "ourdays:sea:on";
/** 이 기기의 익명 번호 */
let tagNow: string | null = null;
export function seaTag(): string {
  // 한 번 정하면 이 실행 동안 그대로 — 저장소를 못 쓰는 기기(사파리 개인 정보 보호 등)에서 부를 때마다 새 번호가 되어 대결 · 방 순서가 어긋났다(2026-12-18 리뷰)
  if (tagNow) return tagNow;
  try { const v = localStorage.getItem(TAG_KEY); if (isTag(v)) return (tagNow = v); const n = newTag(); localStorage.setItem(TAG_KEY, n); return (tagNow = n); } catch { return (tagNow = newTag()); }
}
/** '바다에서 만나기' 켜짐(기본 켬) — 이 기기에만 */
export function seaWanted(): boolean { try { return localStorage.getItem(ON_KEY) !== "0"; } catch { return true; } }
export function setSeaWanted(v: boolean) { try { localStorage.setItem(ON_KEY, v ? "1" : "0"); } catch { /* 저장 못 해도 이번엔 따른다 */ } }

type Flag = { on: boolean; budget: number; duel: boolean };
/** 서버 스위치 — 못 읽으면 끈다(오프라인이면 어차피 못 만난다) */
async function seaFlag(): Promise<Flag & { failed?: boolean }> {
  try {
    const r = await fetch(`${asset("/sea.json")}?t=${Date.now()}`, { cache: "no-store" }); if (!r.ok) return { on: false, budget: BUDGET, duel: false, failed: r.status >= 500 };
    const j = (await r.json()) as { on?: unknown; budget?: unknown; duel?: unknown };
    return { on: j.on === true, budget: typeof j.budget === "number" && j.budget >= 2 && j.budget <= 60 ? j.budget : BUDGET, duel: j.duel === true };
  } catch { return { on: false, budget: BUDGET, duel: false, failed: true }; }
}

/** 확인용 — 보낸 · 받은 메시지 수(개발 빌드의 window.__seaStats) */
export const seaStats = { sent: 0, got: 0, tracked: 0, since: Date.now(), room: "" };
const TICK_MS = 250, MOVING = 0.8; /* 키를 돌린 걸 빨리 알아채려고 400 → 250ms(2026-12-18) */

export function useSea({ on, nick, self, peers, onHear, onDuel }: { on: boolean; nick: string; self: SeaSelf; /** 받은 사람 — 장면이 프레임마다 읽는다 */ peers: RefObject<Map<string, SeaPeer>>; onHear?: (h: SeaHeard) => void; /** 같은 칸에서 받은 대결 신청 · 답(lib/seaduel 이 모양을 본다) */ onDuel?: (m: unknown) => void }) {
  const [list, setList] = useState<readonly SeaPeer[]>([]), [state, setState] = useState<"off" | "wait" | "on">("off"), [duelOn, setDuelOn] = useState(false);
  const selfRef = useRef(self), nickRef = useRef(nick), hearRef = useRef(onHear), duelRef = useRef(onDuel);
  useEffect(() => { selfRef.current = self; nickRef.current = nick; hearRef.current = onHear; duelRef.current = onDuel; });
  /** 말하기 · 자랑하기 — 같은 칸에만. 말은 3초에 한 번(못 보내면 false) */
  const api = useRef<{ say: (i: number) => "sent" | "wait" | "off"; /** 몸짓 번호(seaphrases.EMOTES) — 말과 따로 3초에 한 번 */ emote: (i: number, fish?: EmoteFish | null) => "sent" | "wait" | "off"; brag: (b: BragSend) => boolean; /** 대결 신청 · 답을 같은 칸에 */ duel: (m: object) => boolean; /** 지금 칸에서 대결할 수 있는 사람(presence 에 있는 이름표) */ here: (t: string) => boolean }>({ say: () => "off", emote: () => "off", brag: () => false, duel: () => false, here: () => false });
  useEffect(() => {
    if (!on) { peers.current.clear(); setList([]); setState("off"); setDuelOn(false); return; }
    let dead = false, link: BroadcastLink<unknown> | null = null, room: string | null = null, shard = 0, budget = BUDGET, timer = 0, flagOn = false;
    /** 이 칸에 들어온 때 — 칸 차례(overflow)는 앱을 켠 때가 아니라 칸에 온 때로 센다(오래 켜 둔 사람이 들어오며 먼저 있던 사람을 밀어내지 않게) */
    let sentH = 0, sentV = 0, joined = Date.now(), lastSend = 0, moving = false, trackKey = "", trackAt = 0, trackPos: Pos | null = null, all: SeaMeta[] = [];
    const tag = seaTag(), map = peers.current, heard = new Map<string, number>(), heardB = new Map<string, number>(), heardE = new Map<string, number>(); let saidAt = 0, movedAt = 0;
    /** 칸 전체에서 받아 보여 주는 말 · 자랑 · 몸짓 — 1초에 ROOM_HEAR_PER_S 개까지(이름표를 여럿 써서 한 사람 간격을 피해도 화면이 덮이지 않게) */
    const ROOM_HEAR_PER_S = 4; let roomHeard: number[] = [];
    const roomRoom = (now: number) => { roomHeard = roomHeard.filter((t) => now - t < 1000); if (roomHeard.length >= ROOM_HEAR_PER_S) return false; roomHeard.push(now); return true; };
    api.current = {
      say: (i) => { const now = Date.now(); if (!link || !map.size || !phraseOf(i)) return "off"; if (now - saidAt < SAY_EVERY_MS) return "wait"; if (!link.send({ k: "s", t: tag, i })) return "off"; saidAt = now; seaStats.sent++; return "sent"; },
      emote: (i, fish) => { const now = Date.now(), e = emoteOf(i); if (!link || !map.size || !e || (e === "fish" && !fish)) return "off"; if (now - movedAt < SAY_EVERY_MS) return "wait"; if (!link.send(e === "fish" && fish ? { k: "e", t: tag, i, f: fish.f, st: fish.st, ...(fish.s ? { s: fish.s } : {}) } : { k: "e", t: tag, i })) return "off"; movedAt = now; seaStats.sent++; return "sent"; },
      brag: (b) => { if (!link || !map.size) return false; const ok = link.send({ ...b, t: tag }); if (ok) seaStats.sent++; return ok; },
      duel: (m) => { if (!link) return false; const ok = link.send(m); if (ok) seaStats.sent++; return ok; },
      here: (t) => map.has(t),
    };
    const publish = () => setList([...map.values()]);
    const leave = () => { link?.close(); link = null; room = null; shard = 0; trackKey = ""; all = []; if (map.size) { map.clear(); publish(); } };
    const listener = {
      message: (m: unknown) => {
        if (!m || typeof m !== "object") return; const o = m as { k?: unknown; t?: unknown; p?: unknown; i?: unknown };
        // 대결 신청 · 답 — 아는 사람(presence)이 보낸 것만 넘긴다(모양은 seaduel.readRoom 이 본다)
        if (o.k === "d") { if (isTag(o.t) && map.has(o.t)) { seaStats.got++; duelRef.current?.(m); } return; }
        if (o.k === "e" && isTag(o.t) && o.t !== tag) {
          // 몸짓 — 말과 따로 센다(축하할 때 말 + 박수를 같이 보낸다)
          const peer = map.get(o.t), now = Date.now(), e = emoteOf(o.i); if (!peer || !e || now - (heardE.get(o.t) ?? 0) < HEAR_EVERY_MS) return;
          // 물고기 들기는 우리 표에 있는 물고기일 때만(그림 열쇠를 받는 쪽이 만든다 — 보낸 글자를 그대로 주소에 넣지 않는다)
          const a = e === "fish" ? emoteArtOf(o) : undefined; if (a === null || !roomRoom(now)) return; // 칸 몫은 모양이 맞는 것만 쓴다(잘못된 몸짓으로 남의 말을 막지 못하게)
          heardE.set(o.t, now); seaStats.got++; const name = EMOTES[o.i as number].name;
          hearRef.current?.({ t: peer.t, n: peer.n, kind: "emote", short: name, line: name, e, a });
          return;
        }
        if ((o.k === "s" || o.k === "b") && isTag(o.t) && o.t !== tag) {
          // 말 · 자랑 — 아는 사람(presence)이 보낸 것만, 한 사람 1.2초에 하나(말과 자랑은 따로 센다 — 자랑이 막 낚은 말을 먹지 않게)
          const peer = map.get(o.t), now = Date.now(), seen = o.k === "s" ? heard : heardB; if (!peer || now - (seen.get(o.t) ?? 0) < HEAR_EVERY_MS) return;
          const said = o.k === "s" ? phraseOf(o.i) : null, b = o.k === "b" ? bragText(o) : null; if (!said && !b) return;
          if (!roomRoom(now)) return; seen.set(o.t, now); seaStats.got++;
          hearRef.current?.({ t: peer.t, n: peer.n, kind: o.k === "s" ? "say" : "brag", short: said ?? b!.short, line: said ?? b!.line });
          return;
        }
        if (o.k !== "p" || !isTag(o.t) || o.t === tag) return; const pos = unpackPos(o.p), peer = map.get(o.t); if (!pos || !peer) return;
        seaStats.got++; peer.track.push(pos, sentAt(Date.now(), (o as { w?: unknown }).w, gameNow()));
      },
      presence: (raw: unknown[]) => {
        const now = Date.now(), seen = new Set<string>(); all = [];
        for (const v of raw) {
          const m = readMeta(v); if (!m) continue; all.push(m); if (m.t === tag || seen.has(m.t)) continue; seen.add(m.t);
          const had = map.get(m.t);
          if (!had) map.set(m.t, { t: m.t, n: m.n, l: m.l, b: m.b, s: m.s, track: new Track(m.p, now), meta: m });
          else { if (had.meta.p.x !== m.p.x || had.meta.p.z !== m.p.z) had.track.push(m.p, now); Object.assign(had, { n: m.n, l: m.l, b: m.b, s: m.s, meta: m }); }
        }
        for (const k of [...map.keys()]) if (!seen.has(k)) map.delete(k);
        publish();
        // 칸이 넘쳤으면 늦게 온 사람부터 다음 칸으로
        if (all.some((p) => p.t === tag) && overflow(all, tag) && shard + 1 < SHARD_MAX) { shard++; join(); }
      },
    };
    const join = () => {
      if (!room) return; const old = link; trackKey = ""; all = [];
      joined = Date.now(); link = openBroadcast<unknown>(topicOf(room, shard), tag, listener); seaStats.room = topicOf(room, shard);
      old?.close(); if (map.size) { map.clear(); publish(); }
      tick();
    };
    function tick() {
      if (dead || !flagOn) return;
      if (document.hidden) { if (link) leave(); return; }
      const me = selfRef.current(); if (!me) return;
      const r = nextRoom(room, me.pos.x, me.pos.z);
      if (r !== room || !link) { room = r; shard = 0; join(); return; }
      const now = Date.now(), meta: SeaMeta = { t: tag, n: nickRef.current, l: me.look, b: me.boat, s: me.s, a: joined, p: me.pos };
      const go = me.s === "sail" && me.pos.v > MOVING, key = `${me.s}|${me.boat}|${nickRef.current}|${JSON.stringify(me.look)}`;
      const strayed = !go && trackPos && Math.hypot(trackPos.x - me.pos.x, trackPos.z - me.pos.z) > 6;
      // presence 는 모습이 바뀌었을 때 · 멈춘 자리가 달라졌을 때만(움직이는 동안은 위치 메시지로)
      if (key !== trackKey || (strayed && now - trackAt > 4000)) { trackKey = key; trackAt = now; trackPos = { ...me.pos }; link.track(writeMeta(meta)); seaStats.tracked++; }
      if (!map.size) { moving = go; return; }
      // 정해진 간격이 됐거나, 키 · 빠르기를 바꿨으면 예산 안에서 바로(받는 쪽이 늦게 알아 엉뚱한 쪽으로 예측하지 않게). 보낸 때(gameNow)를 같이 싣는다
      const turned = Math.abs(Math.atan2(Math.sin(me.pos.h - sentH), Math.cos(me.pos.h - sentH))) > TURN_SEND || Math.abs(me.pos.v - sentV) > SPEED_SEND;
      if (go && (now - lastSend >= sendEvery(map.size + 1, budget) || (turned && now - lastSend >= quickEvery(map.size + 1, budget)))) { if (link.send({ k: "p", t: tag, p: packPos(me.pos), w: Math.round(gameNow()) })) { seaStats.sent++; lastSend = now; sentH = me.pos.h; sentV = me.pos.v; } }
      else if (!go && moving) { if (link.send({ k: "p", t: tag, p: packPos({ ...me.pos, v: 0 }), w: Math.round(gameNow()) })) { seaStats.sent++; sentV = 0; } }
      moving = go;
    }
    const onVis = () => { if (document.hidden) leave(); else tick(); };
    setState("wait");
    // 서버가 없는 로컬 모드 · 연결 설정이 없는 빌드는 만날 곳이 없다 — '이 바다 1명' 대신 쉬는 중으로
    // 스위치를 못 읽었으면(연결 · 서버 탓) 끈 채로 두지 않는다 — 연결이 돌아올 때 · 15 · 30 · 60초 … 5분마다 다시 읽는다(2026-12-18 리뷰)
    let flagTry = 0, flagTimer = 0;
    const boot = () => {
      window.clearTimeout(flagTimer); flagTimer = 0;
      void seaFlag().then((f) => {
        if (dead || flagOn) return; if (!getSupabase()) f = { ...f, on: false, failed: false };
        if (f.failed) { setState("off"); flagTimer = window.setTimeout(boot, Math.min(300_000, 15_000 * 2 ** flagTry++)); return; }
        window.removeEventListener("online", boot);
        flagOn = f.on; budget = f.budget; setState(f.on ? "on" : "off"); setDuelOn(f.on && f.duel); if (!f.on) return;
        document.addEventListener("visibilitychange", onVis); timer = window.setInterval(tick, TICK_MS); tick();
      });
    };
    window.addEventListener("online", boot); boot();
    // 개발 손잡이 — 혼자 화면을 볼 때 가짜 사람이 내 둘레를 돈다
    const dev = process.env.NODE_ENV !== "production" && typeof window !== "undefined";
    if (dev) (window as unknown as { __seaFake?: (n: number) => void; __seaStats?: () => typeof seaStats }).__seaFake = (n: number) => fake(n);
    if (dev) (window as unknown as { __seaStats?: () => typeof seaStats }).__seaStats = () => ({ ...seaStats });
    let fakeT = 0;
    function fake(n: number) {
      window.clearInterval(fakeT); for (const k of [...map.keys()]) if (k.startsWith("zz")) map.delete(k);
      const me = selfRef.current(); if (!me || n <= 0) { publish(); return; }
      const boats = ["raft", "rowboat", "tongtong", "fisher", "yacht", "speed", "explorer", "cruise"], cx = me.pos.x, cz = me.pos.z, h0 = me.pos.h, t0 = Date.now();
      const at = (i: number, t: number): Pos => { const r = 28 + i * 22, w = (i % 2 ? 1 : -1) * (4 + i) / r, a = h0 + i * 0.5 + w * t; return { x: cx + Math.cos(a) * r, z: cz + Math.sin(a) * r, h: a + Math.sign(w) * Math.PI / 2, v: i % 3 === 2 ? 0 : Math.abs(w) * r }; };
      for (let i = 0; i < n; i++) {
        const t = `zz${String(i).padStart(6, "0")}`, p = at(i, 0), look = me.look;
        const m: SeaMeta = { t, n: `가짜 ${i + 1}`, l: { ...look, body: i % 2 ? "f" : "m" }, b: boats[i % boats.length], s: i % 3 === 2 ? "fish" : "sail", a: 0, p };
        map.set(t, { t, n: m.n, l: m.l, b: m.b, s: m.s, track: new Track(p, t0), meta: m });
      }
      publish(); setState("on"); setDuelOn(true);
      fakeT = window.setInterval(() => { const s = (Date.now() - t0) / 1000; const one = map.get(`zz${String(Math.floor(Math.random() * n)).padStart(6, "0")}`); if (one && Math.random() < 0.4) { const em = EMOTES[Math.floor(Math.random() * EMOTES.length)]; hearRef.current?.({ t: one.t, n: one.n, kind: "emote", short: em.name, line: em.name, e: em.key, a: em.key === "fish" ? "juv_goldfish" : undefined }); } else if (one) { const i = Math.floor(Math.random() * PHRASES.length), big = Math.random() < 0.25; hearRef.current?.({ t: one.t, n: one.n, kind: big ? "brag" : "say", short: big ? "전설 산갈치!" : PHRASES[i], line: big ? "전설 산갈치 낚았어요" : PHRASES[i] }); } for (let i = 0; i < n; i++) { const pe = map.get(`zz${String(i).padStart(6, "0")}`); if (pe && pe.s === "sail") { const p = at(i, s); pe.track.push(p, Date.now()); pe.meta.p = p; } } }, 3000);
    }
    return () => { dead = true; window.clearInterval(timer); window.clearInterval(fakeT); window.clearTimeout(flagTimer); window.removeEventListener("online", boot); document.removeEventListener("visibilitychange", onVis); leave(); api.current = { say: () => "off", emote: () => "off", brag: () => false, duel: () => false, here: () => false }; setState("off"); setDuelOn(false); };
  }, [on, peers]);
  return { list, state, api, duelOn };
}
