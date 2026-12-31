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
import { BUDGET, HEAR_RANGE, LINK_SLOW_MS, PRESENCE_TRUST_MS, SEA_ROOM, SHARD_CAP, SHARD_MAX, SendGate, Track, actDue, budgetOf, isTag, newTag, overflow, packAct, packPos, readAct, readMeta, readSink, readSurge, seaDiag, seaNow, topicOf, unpackPos, writeMeta, type Pos, type SeaAct, type SeaConn, type SeaMeta } from "./searoom";
import { SINK_S, type OtherAct } from "./voyage3d/others";
import type { Outfit } from "./voyagewear";
import { BOSSES, cmRange } from "./fishingworld";
import { boatHp, fireFair, fireHearMs, fireSendMs, hpPct, packFire, readFire, readPct } from "./seacannon";
import { readWounds } from "./seawreck.ts";
import { Riders } from "./seacrew.ts";
import { RAM_FAR, RAM_HEAR_MS, RAM_SEND_MS, packRam, readRam } from "./seabump.ts";
import { BASE_GUN, GUNS, gunKey, gunOf } from "./seaguns";
import { EMOTES, HEAR_EVERY_MS, KICK_BRAG, PHRASES, SAY_EVERY_MS, SMALL_BRAG_MS, bragText, chatShort, cleanChat, emoteArtOf, emoteOf, isSmallBrag, phraseOf, type BragSend, type EmoteFish, type EmoteKey } from "./seaphrases";

/** 같은 칸 사람의 말 · 자랑(2 · 3단계) — 글은 받는 쪽 표에서 찾은 것이다 */
export type SeaHeard = { t: string; n: string; kind: "say" | "brag" | "emote" | "chat"; short: string; line: string; /** 자랑한 사람이 말이 안 닿을 만큼 멀다(HEAR_RANGE 밖) — 축하 단추를 띄우지 않는다 */ far?: boolean; /** 몸짓이면 그 key */ e?: EmoteKey; /** 물고기 들기면 그 물고기 그림 열쇠(우리 표로 확인한 것) */ a?: string };
export type SeaPeer = { t: string; n: string; l: Outfit; b: string; /** 단 대포 — 처음 대포면 없다 */ g?: string; /** 남은 체력(백분율 — 위치 소식의 q). 옛 화면은 안 보낸다: 없으면 막대를 그리지 않는다 */ hp?: number; /** 구멍 자리(위치 소식의 d · lib/seawreck) */ wd?: string; s: "sail" | "fish"; track: Track; meta: SeaMeta; /** 남의 배에 탔으면 그 배를 모는 사람 */ on: () => string | null; /** 지금 있는 자리 — 남의 배에 탔으면 그 배의 자리(탄 사람은 자리를 보내지 않는다) */ at: () => Pos;
  /** 낚시하는 몸짓 · 가라앉기(2026-12-18 화면 맞추기) — 받은 소식(mo · sk)을 장면이 프레임마다 읽는다. at 은 이 폰 시계로 그 일이 시작된 때 */
  mo?: { a: SeaAct; at: number; fish: boolean; heard: number }; sk?: { at: number; roll: 1 | -1 }; act: () => OtherAct | null;
  /** presence 에서 빠진 때 · 마지막으로 소식이 온 때 — presence 가 잠깐 빠져도(서버가 거둠 · 재연결) PEER_GRACE_MS 동안은 남긴다(2026-12-19 대결 화면이 끊기던 것) */
  lost?: number; heard: number; /** 고리를 넷 넘게 이어 돌고래가 붙었나(위치 소식의 c) */ podOn?: boolean; pod: () => boolean;
  /** 낚시 중인가 — presence 값이 늦거나 빠져도 낚시 몸짓 소식(6초 안)으로 안다 */ fishing: () => boolean; sink: () => { t: number; roll: number; gone: boolean } | null };
/** 같은 바다 사람에게서 온 큰 파도 — age 는 그 파도가 생긴 뒤 흐른 초 */
export type SeaSurge = { t: string; x: number; z: number; from: number; age: number };
/** 같은 바다 사람이 쏜 대포(2026-12-23) — to 는 겨눈 사람 이름표(mine 이면 나, null 이면 허공), age 는 쏜 뒤 흐른 초 */
export type SeaShot = { from: string; n: string; to: string | null; mine: boolean; hit: boolean; /** 쏜 대포(seaguns) */ gun: string; age: number };
/** 배끼리 부딪혔다(2026-12-30, lib/seabump) — to 는 받힌 사람(me 면 나) · into 다가오던 빠르기 · a 받힌 배가 밀리는 쪽 */
export type SeaRam = { from: string; to: string; me: boolean; into: number; a: number };
/** 대포에 가라앉은 사람 — by 는 쏜 사람 이름(내가 쏜 것이면 null) */
export type SeaSunk = { t: string; n: string; by: string | null };
/** 누가 누구 배에 탔나(같이 타기, lib/seacrew) — 이 앱에 바다는 하나라 하나만 둔다 */
export const seaRiders = new Riders();
function makePeer(m: SeaMeta, track: Track, find: (t: string) => Pos | null | undefined): SeaPeer {
  const p: SeaPeer = { t: m.t, n: m.n, l: m.l, b: m.b, g: m.g, s: m.s, track, meta: m, heard: Date.now(),
    on: () => seaRiders.driverOf(p.t, seaNow()), at: () => { const d = p.on(); return (d && find(d)) || p.track.shown; },
    pod: () => !!p.podOn && p.s === "sail",
    fishing: () => p.s === "fish" || (!!p.mo && p.mo.fish && Date.now() - p.mo.heard < 6000),
    act: () => { const o = p.mo; if (!o || o.a.phase === "idle") return null; return { ...o.a, t: Math.max(0, (Date.now() - o.at) / 1000) }; },
    sink: () => { const k = p.sk; if (!k) return null; const now = Date.now(), t = (now - k.at) / 1000; if (t < SINK_S) return { t, roll: k.roll, gone: false };
      // 다 가라앉았다 — 집 앞바다에서 다시 나온 자리가 올 때까지(또는 8초) 숨긴다
      if (p.track.at > k.at + SINK_S * 1000 || t > SINK_S + 8) { p.sk = undefined; return null; } return { t, roll: k.roll, gone: true }; } };
  return p;
}
/** 지금 내 모습 — 아직 장면이 없거나 옷장 안이면 null */
export type SeaSelf = () => { pos: Pos; s: "sail" | "fish"; boat: string; look: Outfit; /** 낚는 몸짓과 그 단계에 들어선 때(Date.now) — 낚시 중이 아니면 없다 */ act?: { a: SeaAct; since: number } | null; /** 남의 배에 타고 있다 — 자리 · 체력은 배를 모는 화면이 보낸다 */ rider?: boolean; /** 고리를 넷 넘게 이어 돌고래가 붙었다 */ pod?: boolean; /** 싸우는 중인 주인 key */ raid?: string | null; /** 단 대포(seaguns) */ gun?: string; /** 내 배의 남은 체력(백분율 · seacannon.hullPct) */ hp?: number; /** 구멍 자리(lib/seawreck) */ wd?: string } | null;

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

type Flag = { on: boolean; budget: number; duel: boolean; cannon: boolean };
/** 서버 스위치 — 못 읽으면 끈다(오프라인이면 어차피 못 만난다) */
async function seaFlag(): Promise<Flag & { failed?: boolean }> {
  try {
    const r = await fetch(`${asset("/sea.json")}?t=${Date.now()}`, { cache: "no-store" }); if (!r.ok) return { on: false, budget: BUDGET, duel: false, cannon: false, failed: r.status >= 500 };
    const j = (await r.json()) as { on?: unknown; budget?: unknown; duel?: unknown; cannon?: unknown };
    return { on: j.on === true, budget: budgetOf(j.budget), duel: j.duel === true, cannon: j.cannon === true };
  } catch { return { on: false, budget: BUDGET, duel: false, cannon: false, failed: true }; }
}

/** 확인용 — 보낸 · 받은 메시지 수(개발 빌드의 window.__seaStats) */
export const seaStats = { sent: 0, got: 0, tracked: 0, since: Date.now(), room: "", /** 마지막으로 하려던 자랑(보냈든 아니든) */ brag: "" };
const TICK_MS = 100, MOVING = 0.8; /* 키를 돌린 걸 빨리 알아채려고 400 → 250 → 100ms(2026-12-18 — 상대 화면과 1m 안으로) */
/* 낚시 몸짓을 다시 보내는 간격은 searoom.actDue — 단계가 바뀌면 · 힘 모으기 · 힘겨루기 중엔 0.4초 · 그 밖엔 2초마다, 다만 칸 예산(budgetGap)보다 짧지 않게(2026-12-21 리뷰) */
/** 위 칸에서 아래 칸이 비었는지 엿보는 간격 · 엿보고 답을 기다리는 시간(2026-12-21 리뷰 — 넘쳐 올라간 칸에서 영영 못 내려왔다) */
export const SHARD_PROBE_MS = 30_000, PROBE_WAIT_MS = 5000;
/** 가짜 사람(개발 손잡이)의 자랑 — 받는 쪽 검사(bragText)를 그대로 지난다 */
const FAKE_BRAGS: BragSend[] = [KICK_BRAG, { k: "b", f: "guppy", st: 0, c: cmRange("guppy", 0)[1] }, { k: "b", f: "bluefin", st: 2, s: "bluefin_tuna", c: cmRange("bluefin", 2)[1] }, { k: "b", f: BOSSES[0].family, b: BOSSES[0].key }];
/** presence 에서 빠진 사람을 남겨 두는 시간 */
export const PEER_GRACE_MS = 10_000;

export function useSea({ on, nick, self, peers, onHear, onDuel, onSurge, onShot, onSunk, onRam, onCrew }: { /** 같이 타기 소식 */ onCrew?: (m: unknown) => void; /** 배끼리 부딪힌 소식 */ onRam?: (r: SeaRam) => void; /** 같은 칸 사람의 큰 파도 */ onSurge?: (s: SeaSurge) => void; /** 같은 바다 사람의 대포 · 대포에 가라앉은 사람 */ onShot?: (s: SeaShot) => void; onSunk?: (s: SeaSunk) => void; on: boolean; nick: string; self: SeaSelf; /** 받은 사람 — 장면이 프레임마다 읽는다 */ peers: RefObject<Map<string, SeaPeer>>; onHear?: (h: SeaHeard) => void; /** 같은 칸에서 받은 대결 신청 · 답(lib/seaduel 이 모양을 본다) */ onDuel?: (m: unknown) => void }) {
  const [list, setList] = useState<readonly SeaPeer[]>([]), [state, setState] = useState<"off" | "wait" | "on">("off"), [duelOn, setDuelOn] = useState(false), [cannonOn, setCannonOn] = useState(false);
  /** 내 자리가 방 명단에 실렸나 · 지금 방(낚시터 key 또는 먼바다 칸) — 사람 수 칩이 '혼자'와 '연결 안 됨'을 가르게(2026-12-22) */
  const [conn, setConn] = useState<SeaConn>("wait"), [diag, setDiag] = useState("");
  const selfRef = useRef(self), nickRef = useRef(nick), hearRef = useRef(onHear), duelRef = useRef(onDuel), surgeRef = useRef(onSurge), shotRef = useRef(onShot), sunkRef = useRef(onSunk), ramRef = useRef(onRam), crewRef = useRef(onCrew);
  useEffect(() => { selfRef.current = self; nickRef.current = nick; hearRef.current = onHear; duelRef.current = onDuel; surgeRef.current = onSurge; shotRef.current = onShot; sunkRef.current = onSunk; ramRef.current = onRam; crewRef.current = onCrew; });
  /** 말하기 · 자랑하기 — 같은 칸에만. 말은 3초에 한 번(못 보내면 false) */
  const api = useRef<{ say: (i: number) => "sent" | "wait" | "off"; /** 직접 쓴 한마디 — 말과 같은 3초 간격을 쓴다. 온 바다에 들린다 */ chat: (text: string) => "sent" | "wait" | "off"; /** 몸짓 번호(seaphrases.EMOTES) — 말과 따로 3초에 한 번 */ emote: (i: number, fish?: EmoteFish | null) => "sent" | "wait" | "off"; brag: (b: BragSend) => boolean; /** 큰 파도가 왔다 · 가라앉기 시작했다 — 같은 칸 사람들이 같은 순간부터 그린다 */ share: (e: { k: "g"; x: number; z: number; f: number } | { k: "k"; r: 1 | -1; b?: string } | { k: "f"; v: string | null; h: boolean; g?: string } | ReturnType<typeof packRam>) => boolean; /** 대결 신청 · 답을 같은 칸에 */ duel: (m: object) => boolean; /** 지금 칸에서 대결할 수 있는 사람(presence 에 있는 이름표) */ here: (t: string) => boolean }>({ say: () => "off", chat: () => "off", emote: () => "off", brag: () => false, duel: () => false, here: () => false, share: () => false });
  useEffect(() => {
    if (!on) { peers.current.clear(); setList([]); setState("off"); setDuelOn(false); setCannonOn(false); setConn("wait"); setDiag(""); return; }
    let dead = false, link: BroadcastLink<unknown> | null = null, room: string | null = null, shard = 0, budget = BUDGET, timer = 0, flagOn = false;
    /** 이 칸에 들어온 때 — 칸 차례(overflow)는 앱을 켠 때가 아니라 칸에 온 때로 센다(오래 켜 둔 사람이 들어오며 먼저 있던 사람을 밀어내지 않게) */
    const gate = new SendGate(); let actSent = { ph: "idle" as string, at: 0 }, podSent = false, hpSent = "", hpAt = -1e9; let joined = Date.now(), moving = false, trackKey = "", trackAt = 0, trackPos: Pos | null = null, all: SeaMeta[] = [];
    const tag = seaTag(), map = peers.current, heard = new Map<string, number>(), heardB = new Map<string, number>(), heardE = new Map<string, number>(), heardC = new Map<string, number>(), heardF = new Map<string, number>(), heardX = new Map<string, number>(), fakeHit = new Map<string, number>(); let firedAt = -1e9, ramAt = -1e9, gunOn = false, faking = false; let saidAt = 0, movedAt = 0, kickAt = -SMALL_BRAG_MS, sizeAt = -SMALL_BRAG_MS;
    /** 칸 전체에서 받아 보여 주는 말 · 자랑 · 몸짓 — 1초에 ROOM_HEAR_PER_S 개까지(이름표를 여럿 써서 한 사람 간격을 피해도 화면이 덮이지 않게) */
    const ROOM_HEAR_PER_S = 4; let roomHeard: number[] = [];
    const roomRoom = (now: number) => { roomHeard = roomHeard.filter((t) => now - t < 1000); if (roomHeard.length >= ROOM_HEAR_PER_S) return false; roomHeard.push(now); return true; };
    api.current = {
      say: (i) => { const now = seaNow(); if (!link || !map.size || !phraseOf(i)) return "off"; if (now - saidAt < SAY_EVERY_MS) return "wait"; if (!link.send({ k: "s", t: tag, i })) return "off"; saidAt = now; seaStats.sent++; return "sent"; },
      chat: (text) => { const now = seaNow(), x = cleanChat(text); if (!link || !map.size || !x) return "off"; if (now - saidAt < SAY_EVERY_MS) return "wait"; if (!link.send({ k: "c", t: tag, x })) return "off"; saidAt = now; seaStats.sent++; return "sent"; },
      emote: (i, fish) => { const now = seaNow(), e = emoteOf(i); if (!link || !map.size || !e || (e === "fish" && !fish)) return "off"; if (now - movedAt < SAY_EVERY_MS) return "wait"; if (!link.send(e === "fish" && fish ? { k: "e", t: tag, i, f: fish.f, st: fish.st, ...(fish.s ? { s: fish.s } : {}) } : { k: "e", t: tag, i })) return "off"; movedAt = now; seaStats.sent++; return "sent"; },
      // 크기 기록 · 바나나킥은 자주 나올 수 있어 저마다 SMALL_BRAG_MS 에 한 번(바나나킥이 드문 크기 기록을 막지 않게 따로 센다) — 영웅 이상 · 주인은 늘 보낸다
      brag: (b) => { const now = seaNow(), small = isSmallBrag(b), kick = "p" in b; seaStats.brag = JSON.stringify(b); if (!link || !map.size || (small && now - (kick ? kickAt : sizeAt) < SMALL_BRAG_MS)) return false; const ok = link.send({ ...b, t: tag }); if (ok) { seaStats.sent++; if (kick) kickAt = now; else if (small) sizeAt = now; } return ok; },
      // 막 떠난 칸(parting)으로도 — 숨김 · 닫힘 순간 대결 화면이 보내는 '그만둠'이 같은 순간 닫힌 링크에 막혔다(2026-12-21 리뷰)
      duel: (m) => { const l = link ?? parting; if (!l) return false; const ok = l.send(m); if (ok) seaStats.sent++; return ok; },
      // presence 에서 빠지고(lost) 소식도 끊긴 사람은 그림으로만 남긴다 — 대결 상대로는 세지 않는다(2026-12-21 리뷰: 떠난 사람에게 신청하면 15초 뒤 '거절').
      // 빠졌어도 소식(위치 · 몸짓)이 오면 아직 있다 — presence 를 잠깐 거둔 것(속도 제한, 2026-12-19)이라 그동안 단추가 깜빡이지 않게
      here: (t) => { const p = map.get(t); return !!p && stillHere(p, Date.now()); },
      share: (e) => { if (faking && e.k === "f") { /* 확인용 가짜 사람 — 보낸 셈 치고, 세 번 맞으면 가라앉은 소식이 온 것처럼 */ const v = e.v, K = gunOf(e.g); if (v && e.h) { const one = map.get(v), max = boatHp(one?.b), n = (fakeHit.get(v) ?? 0) + K.dmg, down = n >= max; fakeHit.set(v, down ? 0 : n); /* 가짜 배도 제 배의 체력만큼 버틴다 · 맞은 뒤 제 체력을 알린 것처럼 */ window.setTimeout(() => { if (one) one.hp = down ? 0 : hpPct(max - n, max); if (down) { listener.message({ k: "k", t: v, r: 1, w: Date.now(), e: 0, b: tag }); window.setTimeout(() => { if (one) one.hp = 100; }, 6000); } }, K.fly * 1000 + 150); } return true; } if (e.k === "x") { const mono = seaNow(); if (faking) return true; if (!link || !map.size || mono - ramAt < RAM_SEND_MS) return false; const ok = link.send({ ...e, t: tag, w: Date.now() }); if (ok) { ramAt = mono; seaStats.sent++; } return ok; } if (!link || !map.size) return false; if (e.k === "f") { /* 대포 — 장전 간격보다 빨리는 못 보낸다(화면이 지키지만 여기서도 한 번 더) */ const now = seaNow(); if (!gunOn || now - firedAt < fireSendMs(gunOf(e.g))) return false; const ok = link.send({ ...packFire(e.v, e.h, e.g), t: tag, w: Date.now(), e: 0 }); if (ok) { firedAt = now; seaStats.sent++; } return ok; } const m = e.k === "g" ? { k: "g", t: tag, x: Math.round(e.x * 10) / 10, z: Math.round(e.z * 10) / 10, f: Math.round(e.f * 1000) / 1000, w: Date.now(), e: 0 } : { k: "k", t: tag, r: e.r, w: Date.now(), e: 0, ...(e.b && isTag(e.b) ? { b: e.b } : {}) }; const ok = link.send(m); if (ok) seaStats.sent++; return ok; },
    };
    const publish = () => setList([...map.values()]);
    /** 접속 표시 — 방에 들어가려는 때(linkAt)부터 LINK_SLOW_MS 안에 내 자리가 명단에 안 실리면 slow */
    let connNow: SeaConn = "wait", linkAt = seaNow(); const setC = (c: SeaConn) => { if (c !== connNow) { connNow = c; setConn(c); } note(); };
    /** 연결 정보 한 줄(searoom.seaDiag) — 바뀔 때만 올린다. dRaw < 0 은 이 방의 명단을 아직 못 받았다 */
    let dTopic = "", dRaw = -1, dOk = 0, dSelf = true, dLast = "";
    function note() { const s = seaDiag({ topic: dTopic, raw: dRaw, ok: dOk, self: dSelf, mine: connNow === "ok", tag }); if (s !== dLast) { dLast = s; setDiag(s); } }
    const waitLink = () => { linkAt = seaNow(); setC("wait"); };
    const stillHere = (p: SeaPeer, now: number) => !p.lost || now - p.heard < PRESENCE_TRUST_MS;
    /** 말 · 몸짓이 안 들릴 만큼 먼 사람인가 — 한 방이 되어 바다 건너편 말까지 뜨지 않게(내 자리를 모르면 듣는다) */
    const tooFar = (p: SeaPeer) => { const me = selfRef.current(); const q = p.at(); return !!me && Math.hypot(q.x - me.pos.x, q.z - me.pos.z) > HEAR_RANGE; };
    const find = (t: string) => (t === tag ? selfRef.current()?.pos : map.get(t)?.track.shown);
    /* 막 떠난 칸 링크(2026-12-21 리뷰) — useSea 의 숨김 처리 · 정리가 대결 훅보다 먼저 돌아 대결의 '그만둠'(room no)이 닫힌 링크에 막혔다.
       한 박자(setTimeout 0) 늦게 닫아 같은 순간의 대결 말까지 나가게 한다. 다시 들어갈 땐 먼저 닫는다(같은 이름이면 공유 listener 를 지우지 않게) */
    let parting: BroadcastLink<unknown> | null = null;
    const dropParting = () => { const l = parting; parting = null; l?.close(); };
    /* 아래 칸 엿보기(2026-12-21 리뷰) — 넘쳐서 위 칸으로 간 사람은 방을 옮기기 전까지 영영 아래 칸으로 못 돌아와, 아래 칸이 비어도
       새로 온 사람(늘 0번 칸)과 갈라져 있었다. presence 를 싣지 않고 아래 칸을 잠깐 열어 사람 수를 보고, 지금 칸 사람까지 다 들어가면 내려간다 */
    let probe: BroadcastLink<unknown> | null = null, probeAt = 0, probeTimer = 0;
    const dropProbe = () => { window.clearTimeout(probeTimer); const p = probe; probe = null; p?.close(); };
    const leave = () => {
      dropProbe(); const l = link; link = null; room = null; shard = 0; trackKey = ""; all = []; dTopic = ""; dRaw = -1; dOk = 0; waitLink();
      if (l) { dropParting(); parting = l; window.setTimeout(() => { if (parting === l) dropParting(); }, 0); }
      if (map.size) { map.clear(); publish(); }
    };
    const listener = {
      message: (m: unknown) => {
        if (!m || typeof m !== "object") return; const o = m as { k?: unknown; t?: unknown; p?: unknown; i?: unknown; x?: unknown };
        // 대결 신청 · 답 — 아는 사람(presence)이 보낸 것만 넘긴다(모양은 seaduel.readRoom 이 본다)
        if (o.k === "d") { if (isTag(o.t) && map.has(o.t)) { seaStats.got++; duelRef.current?.(m); } return; }
        // 같이 타기 — 아는 사람이 보낸 것만. 남의 일이어도 누가 누구 배에 탔는지는 듣는다(그림)
        if (o.k === "r") { if (!isTag(o.t) || o.t === tag) return; const peer = map.get(o.t); if (!peer) return; seaStats.got++; peer.heard = Date.now(); seaRiders.hear(m, seaNow()); crewRef.current?.(m); return; }
        if (o.k === "e" && isTag(o.t) && o.t !== tag) {
          // 몸짓 — 말과 따로 센다(축하할 때 말 + 박수를 같이 보낸다)
          const peer = map.get(o.t), now = seaNow(), e = emoteOf(o.i); if (!peer || !e || tooFar(peer) || now - (heardE.get(o.t) ?? 0) < HEAR_EVERY_MS) return;
          // 물고기 들기는 우리 표에 있는 물고기일 때만(그림 열쇠를 받는 쪽이 만든다 — 보낸 글자를 그대로 주소에 넣지 않는다)
          const a = e === "fish" ? emoteArtOf(o) : undefined; if (a === null || !roomRoom(now)) return; // 칸 몫은 모양이 맞는 것만 쓴다(잘못된 몸짓으로 남의 말을 막지 못하게)
          heardE.set(o.t, now); seaStats.got++; const name = EMOTES[o.i as number].name;
          hearRef.current?.({ t: peer.t, n: peer.n, kind: "emote", short: name, line: name, e, a });
          return;
        }
        if (o.k === "c" && isTag(o.t) && o.t !== tag) {
          // 직접 쓴 한마디(2026-12-23) — 아는 사람이 보낸 것만 · 한 사람 1.2초에 하나 · 받은 글도 다시 다듬는다. 거리와 상관없이 온 바다에 들린다(채팅은 멀리 있는 사람과 하려는 것)
          const peer = map.get(o.t), now = seaNow(), x = cleanChat(o.x); if (!peer || !x || now - (heardC.get(o.t) ?? 0) < HEAR_EVERY_MS) return;
          if (!roomRoom(now)) return; heardC.set(o.t, now); seaStats.got++;
          hearRef.current?.({ t: peer.t, n: peer.n, kind: "chat", short: chatShort(x), line: x });
          return;
        }
        if ((o.k === "s" || o.k === "b") && isTag(o.t) && o.t !== tag) {
          // 말 · 자랑 — 아는 사람(presence)이 보낸 것만, 한 사람 1.2초에 하나(말과 자랑은 따로 센다 — 자랑이 막 낚은 말을 먹지 않게)
          const peer = map.get(o.t), now = seaNow(), seen = o.k === "s" ? heard : heardB; if (!peer || now - (seen.get(o.t) ?? 0) < HEAR_EVERY_MS) return;
          const said = o.k === "s" ? phraseOf(o.i) : null, b = o.k === "b" ? bragText(o) : null; if ((!said && !b) || (said && tooFar(peer))) return;
          if (!roomRoom(now)) return; seen.set(o.t, now); seaStats.got++;
          hearRef.current?.({ t: peer.t, n: peer.n, kind: o.k === "s" ? "say" : "brag", short: said ?? b!.short, line: said ?? b!.line, ...(b && tooFar(peer) ? { far: true } : {}) });
          return;
        }
        // 낚시 몸짓 · 큰 파도 · 가라앉기 — 아는 사람이 보낸 것만. 보낸 때(w)를 그 사람의 LagMeter 로 이 폰 시계에 옮기고 e(ms)만큼 앞당긴다
        // 대포(2026-12-23) — 아는 사람이 · 아는 사람(또는 나)에게 · 말이 되는 거리에서 · 장전 간격을 지켜 쏜 것만 그린다
        if (o.k === "f") {
          if (!gunOn || !isTag(o.t) || o.t === tag) return; const peer = map.get(o.t), ob = o as Record<string, unknown>, r = readFire(ob); if (!peer || !r) return;
          const mono = seaNow(), K = gunOf(r.gun); if (mono - (heardF.get(o.t) ?? -1e9) < fireHearMs(K)) return;
          const mine = r.to === tag, aim = r.to && !mine ? map.get(r.to) : null; if (r.to && !mine && !aim) return;
          const at = mine ? selfRef.current()?.pos : aim?.at(), from = peer.at(); if (at && !fireFair(Math.hypot(at.x - from.x, at.z - from.z), K.range)) return;
          const now = Date.now(), sent = peer.track.lag.at(now, ob.w); heardF.set(o.t, mono); peer.heard = now; seaStats.got++;
          shotRef.current?.({ from: peer.t, n: peer.n, to: r.to, mine, hit: r.hit, gun: K.key, age: Math.max(0, (now - sent) / 1000) }); return;
        }
        // 배끼리 부딪힌 소식(2026-12-30) — 아는 사람 둘(또는 나) 사이에, 말이 되는 거리일 때만. 늦게 온 것(3초)은 버린다
        if (o.k === "x") {
          if (!isTag(o.t) || o.t === tag) return; const peer = map.get(o.t), ob = o as Record<string, unknown>, r = readRam(ob); if (!peer || !r || r.to === o.t || !isTag(r.to)) return;
          const mono = seaNow(); if (mono - (heardX.get(o.t) ?? -1e9) < RAM_HEAR_MS) return; const me = r.to === tag, at = me ? selfRef.current()?.pos : map.get(r.to)?.track.shown; if (!at || Math.hypot(at.x - peer.track.shown.x, at.z - peer.track.shown.z) > RAM_FAR) return;
          const now = Date.now(); heardX.set(o.t, mono); peer.heard = now; seaStats.got++; if (now - peer.track.lag.at(now, ob.w) > 3000) return;
          ramRef.current?.({ from: peer.t, to: r.to, me, into: r.into, a: r.a }); return;
        }
        if ((o.k === "a" || o.k === "g" || o.k === "k") && isTag(o.t) && o.t !== tag) {
          const peer = map.get(o.t); if (!peer) return; const ob = o as Record<string, unknown>, now = Date.now(), sent = peer.track.lag.at(now, ob.w); peer.heard = now;
          if (o.k === "a") { const r = readAct(ob); if (!r) return; seaStats.got++; const at = sent - r.e, fish = ob.f === 1, keep = peer.mo && peer.mo.a.phase === r.act.phase && Math.abs(peer.mo.at - at) <= 150; peer.mo = { a: r.act, at: keep ? peer.mo!.at : at, fish, heard: now }; return; }
          if (o.k === "g") { const r = readSurge(ob); if (!r) return; seaStats.got++; surgeRef.current?.({ t: peer.t, x: r.x, z: r.z, from: r.f, age: Math.max(0, (now - (sent - r.e)) / 1000) }); return; }
          const r = readSink(ob); if (!r) return; seaStats.got++; peer.sk = { at: sent - r.e, roll: r.r }; peer.hp = 0;
          // 대포에 가라앉았다(b = 쏜 사람) — 아는 사람이 쏜 것만 알린다
          if (gunOn && isTag(ob.b) && ob.b !== o.t && (ob.b === tag || map.has(ob.b))) sunkRef.current?.({ t: peer.t, n: peer.n, by: ob.b === tag ? null : map.get(ob.b)!.n });
          return;
        }
        if (o.k !== "p" || !isTag(o.t) || o.t === tag) return; const pos = unpackPos(o.p), peer = map.get(o.t); if (!pos || !peer) return;
        seaStats.got++; peer.heard = Date.now(); const ox = o as { w?: unknown; r?: unknown; c?: unknown; q?: unknown; d?: unknown }; peer.podOn = ox.c === 1; peer.track.hear(pos, Date.now(), ox.w, ox.r); { const q = readPct(ox.q); if (q !== null) { peer.hp = q; peer.wd = q >= 100 ? "" : readWounds(ox.d) ?? ""; } }
      },
      presence: (raw: unknown[]) => {
        const now = Date.now(), seen = new Set<string>(); all = [];
        for (const v of raw) {
          const m = readMeta(v); if (!m) continue; all.push(m); if (m.t === tag || seen.has(m.t)) continue; seen.add(m.t);
          const had = map.get(m.t);
          if (!had) { map.set(m.t, makePeer(m, new Track(m.p, now), find)); hpSent = ""; /* 새로 온 사람도 내 체력을 알게 한 번 더 보낸다 */ }
          else { if (had.meta.p.x !== m.p.x || had.meta.p.z !== m.p.z) had.track.seat(m.p, now); Object.assign(had, { n: m.n, l: m.l, b: m.b, g: m.g, s: m.s, meta: m, lost: undefined, heard: now }); }
        }
        // presence 에서 빠진 사람은 바로 지우지 않는다 — 서버가 presence 를 잠깐 거두거나(속도 제한) 재연결하는 사이 대결 상대가 사라졌다 나타났다
        // 위 칸에서 누가 빠지면(아래 칸으로 내려갔을 수 있다) 곧 아래 칸을 엿본다 — 따라 내려가게(2026-12-21 리뷰)
        if (shard > 0) for (const [k, p] of map) if (!seen.has(k) && !p.lost) probeAt = 0;
        for (const [k, p] of map) if (!seen.has(k) && !p.lost) p.lost = now;
        sweep(now);
        publish();
        // 내 자리가 명단에 실렸다 — 이제 남도 나를 본다. 실렸다가 빠지면(서버가 거둠 · 재연결) 다시 기다린다
        dRaw = raw.length; dOk = all.length;
        if (all.some((p) => p.t === tag)) setC("ok"); else if (connNow === "ok") waitLink(); else note();
        // 칸이 넘쳤으면 늦게 온 사람부터 다음 칸으로
        if (all.some((p) => p.t === tag) && overflow(all, tag) && shard + 1 < SHARD_MAX) { shard++; join(); }
      },
    };
    const join = () => {
      if (!room) return; dropProbe(); dropParting(); probeAt = seaNow(); const old = link; trackKey = ""; all = []; // 칸을 옮긴 직후엔 엿보지 않는다(넘쳐 올라온 칸에서 바로 되돌아가 보지 않게)
      joined = Date.now(); link = openBroadcast<unknown>(topicOf(room, shard), tag, listener); seaStats.room = topicOf(room, shard); dTopic = seaStats.room; dRaw = -1; dOk = 0; waitLink();
      old?.close(); if (map.size) { map.clear(); publish(); }
      tick();
    };
    /** 빠진 지 PEER_GRACE_MS 넘고 그동안 소식도 없으면 지운다 */
    function sweep(now: number) { let gone = false; for (const [k, p] of map) if (p.lost && now - p.lost > PEER_GRACE_MS && now - p.heard > PEER_GRACE_MS) { map.delete(k); gone = true; } if (gone) publish(); }
    function probeDown(mono: number) {
      if (shard === 0 || probe || !room || !link || mono - probeAt < SHARD_PROBE_MS) return;
      probeAt = mono; const r = room, s = shard - 1;
      const p = openBroadcast<unknown>(topicOf(r, s), tag, {
        message: () => {},
        presence: (raw) => {
          if (probe !== p) return;
          const below = new Set<string>(); for (const v of raw) { const m = readMeta(v); if (m && m.t !== tag) below.add(m.t); }
          let mine = 0; for (const q of map.values()) if (!q.lost) mine++;
          // 지금 칸 사람이 모두 따라와도 넘치지 않을 때만 — 그래야 늦게 엿본 사람도 같은 칸으로 모인다
          if (room === r && shard === s + 1 && below.size + mine + 1 <= SHARD_CAP) { shard = s; join(); } else dropProbe();
        },
      });
      probe = p; window.clearTimeout(probeTimer); probeTimer = window.setTimeout(() => { if (probe === p) dropProbe(); }, PROBE_WAIT_MS);
    }
    function tick() {
      if (dead || !flagOn) return; sweep(Date.now());
      if (document.hidden) { if (link) leave(); return; }
      if (connNow === "wait" && seaNow() - linkAt > LINK_SLOW_MS) setC("slow");
      const me = selfRef.current(); if (!!me !== dSelf) { dSelf = !!me; note(); } if (!me) return;
      const r = SEA_ROOM; // 바다 전체가 한 방 — 어디에 있든 같은 방에 들어간다(searoom.SEA_ROOM)
      if (r !== room || !link) { room = r; shard = 0; join(); return; }
      // now 는 남에게 싣는 '보낸 때(w)'(Date.now), mono 는 이 폰의 간격 시계 — 폰 시계가 뒤로 가도 보내기가 멈추지 않게(2026-12-21 리뷰)
      const now = Date.now(), mono = seaNow(); probeDown(mono);
      const gk = gunKey(me.gun), meta: SeaMeta = { t: tag, n: nickRef.current, l: me.look, b: me.boat, s: me.s, a: joined, p: me.pos, ...(me.raid ? { w: me.raid } : {}), ...(gk !== BASE_GUN ? { g: gk } : {}) };
      const go = !me.rider && me.s === "sail" && me.pos.v > MOVING, key = `${me.s}|${me.boat}|${nickRef.current}|${JSON.stringify(me.look)}|${me.raid ?? ""}|${gk}`;
      const strayed = !go && trackPos && Math.hypot(trackPos.x - me.pos.x, trackPos.z - me.pos.z) > 6;
      // presence 는 모습이 바뀌었을 때 · 멈춘 자리가 달라졌을 때만(움직이는 동안은 위치 메시지로)
      if (key !== trackKey || (strayed && mono - trackAt > (me.rider ? 20_000 : 4000))) { trackKey = key; trackAt = mono; trackPos = { ...me.pos }; link.track(writeMeta(meta)); seaStats.tracked++; }
      if (!map.size) { moving = go; return; }
      // 예산의 사람 수 — presence 에서 빠진 사람(받지 않는다)은 빼고, 칸 상한까지(넘친 사람은 곧 다른 칸으로 간다)
      let live = 0; for (const p of map.values()) if (stillHere(p, now)) live++;
      const n = Math.min(SHARD_CAP, live + 1);
      // 정해진 간격이 됐거나, 받는 쪽이 예측할 자리와 실제가 어긋나면(키 · 빠르기를 바꿈 · 회전이 끝남) 예산 안에서 바로(SendGate).
      // 보낸 때(이 폰 시계)와 도는 빠르기를 같이 싣는다 — 받는 쪽이 지연만큼 앞을 예측하고 호를 그린다
      // 낚시 몸짓 — 단계가 바뀌면 바로, 힘을 모으거나 힘겨루기 중엔 0.4초마다, 그 밖엔 2초마다 다시
      // 낚시 중이면 손을 놓고 있어도 2초마다 한 번(f: 1) — 받는 쪽이 presence 값을 기다리지 않고 '낚는 사람'으로 그린다
      const fishing = me.s === "fish", act = fishing ? me.act ?? null : null, ph = `${fishing ? "f" : "s"}${act?.a.phase ?? "idle"}`, busy = act?.a.phase === "power" || act?.a.phase === "fight";
      if (actDue({ changed: ph !== actSent.ph, busy, fishing }, mono - actSent.at, n, budget)) {
        const a = act?.a ?? { phase: "idle" as const, power: 0, tension: 0, hold: false, lean: 0 };
        if (link.send({ ...packAct(a, act ? now - act.since : 0), t: tag, w: now, f: fishing ? 1 : 0 })) { seaStats.sent++; actSent = { ph, at: mono }; }
      }
      const w = gate.turn(me.pos, mono);
      // 내 배 체력(q · 백분율) — 위치 소식에 얹는다. 바뀌면(맞음 · 고쳐짐 · 되살아남) 서 있어도 0.8초 안에 한 번 보낸다(닻 내린 배는 위치 소식이 없다)
      const q = gunOn && !me.rider && typeof me.hp === "number" ? me.hp : undefined, d = q !== undefined && q < 100 ? me.wd ?? "" : "", mark = q === undefined ? "" : `${q}${d}`;
      const hpDue = q !== undefined && mark !== hpSent && mono - hpAt > 800, qq = q !== undefined ? { q, ...(d ? { d } : {}) } : {};
      if (go && (gate.due(me.pos, mono, n, budget) || !!me.pod !== podSent || hpDue)) { if (link.send({ k: "p", t: tag, p: packPos(me.pos), w: now, r: Math.round(w * 1000) / 1000, c: me.pod ? 1 : 0, ...qq })) { seaStats.sent++; gate.sent(me.pos, w, mono); podSent = !!me.pod; if (q !== undefined) { hpSent = mark; hpAt = mono; } } }
      else if (!go && !me.rider && (moving || hpDue)) { const p0 = { ...me.pos, v: 0 }; if (link.send({ k: "p", t: tag, p: packPos(p0), w: now, r: 0, c: 0, ...qq })) { seaStats.sent++; gate.sent(p0, 0, mono); podSent = false; if (q !== undefined) { hpSent = mark; hpAt = mono; } } }
      moving = go;
    }
    const onVis = () => { if (document.hidden) leave(); else { if (connNow !== "ok") waitLink(); tick(); } };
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
        flagOn = f.on; budget = f.budget; gunOn = f.on && f.cannon; setState(f.on ? "on" : "off"); setDuelOn(f.on && f.duel); setCannonOn(gunOn); if (!f.on) return;
        document.addEventListener("visibilitychange", onVis); timer = window.setInterval(tick, TICK_MS); tick();
      });
    };
    window.addEventListener("online", boot); boot();
    // 개발 손잡이 — 혼자 화면을 볼 때 가짜 사람이 내 둘레를 돈다
    const dev = process.env.NODE_ENV !== "production" && typeof window !== "undefined";
    if (dev) (window as unknown as { __seaFake?: (n: number, w?: string) => void; __seaStats?: () => typeof seaStats }).__seaFake = (n: number, w?: string) => fake(n, w);
    /* 확인용 — 가짜 사람 i 가 직접 쓴 글을 보낸 것처럼(로컬에는 실시간 서버가 없다). 받는 쪽과 같은 다듬기를 거친다 */
    /* 확인용 — 가짜 사람을 이 자리로(끌려가는 대물에서 짝이 모는 배) */
    if (dev) (window as unknown as { __seaPut?: (t: string, p: Pos) => void }).__seaPut = (t, p) => { const one = map.get(t); if (one) { put.add(t); one.track.push(p, Date.now()); one.meta.p = p; } };
    if (dev) (window as unknown as { __seaChat?: (i: number, text: string) => boolean }).__seaChat = (i: number, text: string) => { const one = map.get(`zz${String(i).padStart(6, "0")}`), x = cleanChat(text); if (!one || !x) return false; hearRef.current?.({ t: one.t, n: one.n, kind: "chat", short: chatShort(x), line: x }); return true; };
    /* 확인용 — 가짜 사람 i 가 대포를 쏜 · 대포에 가라앉은 것처럼. 진짜 받는 길(listener.message)을 그대로 지난다(검사 · 간격까지) */
    const zz = (i: number) => `zz${String(i).padStart(6, "0")}`;
    if (dev) (window as unknown as { __seaFire?: (i: number, at?: number | "me" | null, hit?: boolean, gun?: string) => void }).__seaFire = (i, at = "me", hit = true, gun) => listener.message({ ...packFire(at === null ? null : at === "me" ? tag : zz(at), hit, gun ?? map.get(zz(i))?.g), t: zz(i), w: Date.now(), e: 0 });
    if (dev) (window as unknown as { __seaRam?: (i: number, to?: number | "me", into?: number, a?: number) => void }).__seaRam = (i, to = "me", into = 14, a = 0) => listener.message({ ...packRam(to === "me" ? tag : zz(to), into, a), t: zz(i), w: Date.now() });
    if (dev) (window as unknown as { __seaSunk?: (i: number, by?: number | "me") => void }).__seaSunk = (i, by = "me") => listener.message({ k: "k", t: zz(i), r: 1, w: Date.now(), e: 0, b: by === "me" ? tag : zz(by) });
    if (dev) (window as unknown as { __seaStats?: () => typeof seaStats }).__seaStats = () => ({ ...seaStats }); if (dev) (window as unknown as { __seaHurt?: (i: number, pct: number, wd?: string) => void }).__seaHurt = (i, pct, wd) => { const p = map.get(`zz${String(i).padStart(6, "0")}`); if (p) { p.hp = pct; p.wd = wd ?? ""; } }; /* 가짜 배 부수기 — 확인용 */
    let fakeT = 0;
    /** w — 낚시 중인 가짜 사람이 싸우는 중인 주인 key(예: "dolsoe") */
    const put = new Set<string>();
    function fake(n: number, w?: string) {
      window.clearInterval(fakeT); for (const k of [...map.keys()]) if (k.startsWith("zz")) map.delete(k);
      const me = selfRef.current(); if (!me || n <= 0) { publish(); return; }
      const boats = ["raft", "rowboat", "tongtong", "fisher", "yacht", "speed", "explorer", "cruise", "duck", "rib", "catamaran", "galleon", "turtle", "snowman", "giftboat", "ginger", "sleigh", "treeship", "market"], cx = me.pos.x, cz = me.pos.z, h0 = me.pos.h, t0 = Date.now();
      const at = (i: number, t: number): Pos => { const r = 28 + i * 22, w = (i % 2 ? 1 : -1) * (4 + i) / r, a = h0 + i * 0.5 + w * t; return { x: cx + Math.cos(a) * r, z: cz + Math.sin(a) * r, h: a + Math.sign(w) * Math.PI / 2, v: i % 3 === 2 ? 0 : Math.abs(w) * r }; };
      for (let i = 0; i < n; i++) {
        const t = `zz${String(i).padStart(6, "0")}`, p = at(i, 0), look = me.look;
        const m: SeaMeta = { t, n: `가짜 ${i + 1}`, l: { ...look, body: i % 2 ? "f" : "m" }, b: boats[i % boats.length], s: i % 3 === 2 ? "fish" : "sail", a: 0, p, ...(w && i % 3 === 2 ? { w } : {}), ...(i % GUNS.length ? { g: GUNS[i % GUNS.length].key } : {}) };
        const pe = makePeer(m, new Track(p, t0), find); pe.hp = 100; map.set(t, pe);
      }
      publish(); setState("on"); setDuelOn(true); gunOn = true; faking = true; setCannonOn(true); setC("ok");
      fakeT = window.setInterval(() => { const s = (Date.now() - t0) / 1000; const one = map.get(`zz${String(Math.floor(Math.random() * n)).padStart(6, "0")}`); if (one && Math.random() < 0.4) { const em = EMOTES[Math.floor(Math.random() * EMOTES.length)]; hearRef.current?.({ t: one.t, n: one.n, kind: "emote", short: em.name, line: em.name, e: em.key, a: em.key === "fish" ? "juv_goldfish" : undefined }); } else if (one) { const i = Math.floor(Math.random() * PHRASES.length), b = Math.random() < 0.35 ? bragText(FAKE_BRAGS[Math.floor(Math.random() * FAKE_BRAGS.length)]) : null; hearRef.current?.({ t: one.t, n: one.n, kind: b ? "brag" : "say", short: b?.short ?? PHRASES[i], line: b?.line ?? PHRASES[i] }); } for (let i = 0; i < n; i++) { const pe = map.get(`zz${String(i).padStart(6, "0")}`); if (pe && pe.s === "sail" && !put.has(pe.t)) { const p = at(i, s); pe.track.push(p, Date.now()); pe.meta.p = p; } } }, 3000);
    }
    return () => { dead = true; window.clearInterval(timer); window.clearInterval(fakeT); window.clearTimeout(flagTimer); window.removeEventListener("online", boot); document.removeEventListener("visibilitychange", onVis); leave(); api.current = { say: () => "off", chat: () => "off", emote: () => "off", brag: () => false, duel: (m) => !!parting && parting.send(m), here: () => false, share: () => false }; setState("off"); setDuelOn(false); setCannonOn(false); setConn("wait"); setDiag(""); };
  }, [on, peers]);
  return { list, state, api, duelOn, cannonOn, conn, diag };
}
