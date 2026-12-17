/* 소품 모델 — propdata.ts(실물을 재서 만든 모델을 깎은 것)를 도형으로 푼다. 색은 꼭짓점에 실려 있어 Kit.add(prop("drum"), "own") 로 넣는다. */
import * as T from "three";
import { PROPS } from "./propdata.ts";

const bytes = (s: string) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0)).buffer;
const made = new Map<string, T.BufferGeometry>();
/** 새 도형을 돌려준다(받는 쪽이 버려도 된다). boulder 는 바위빛을 섬이 정하게 색 대신 명암만 남긴다 */
export function prop(key: keyof typeof PROPS): T.BufferGeometry {
  let g = made.get(key);
  if (!g) {
    const d = PROPS[key], p = Float32Array.from(new Int16Array(bytes(d.p)), (v) => v / 32767 * d.big), n = Float32Array.from(new Int8Array(bytes(d.n)), (v) => v / 127), b = new Uint8Array(bytes(d.c)), c = new Float32Array(b.length), q = new T.Color(); let sum = 0;
    for (let i = 0; i < b.length; i += 3) { q.setRGB(b[i] / 255, b[i + 1] / 255, b[i + 2] / 255, T.SRGBColorSpace).toArray(c, i); sum += c[i] * 0.3 + c[i + 1] * 0.6 + c[i + 2] * 0.1; }
    if (key === "boulder") { const mean = sum / (c.length / 3); for (let i = 0; i < c.length; i += 3) c.fill(Math.max(0.5, Math.min(1.3, (c[i] * 0.3 + c[i + 1] * 0.6 + c[i + 2] * 0.1) / mean)), i, i + 3); }
    g = new T.BufferGeometry(); g.setAttribute("position", new T.BufferAttribute(p, 3)); g.setAttribute("normal", new T.BufferAttribute(n, 3)); g.setAttribute("color", new T.BufferAttribute(c, 3)); g.setIndex(new T.BufferAttribute(new Uint16Array(bytes(d.i)), 1)); made.set(key, g);
  }
  return g.clone();
}
