import { test } from "node:test";
import assert from "node:assert/strict";
import * as T from "three";
import {
  BIO_OPTICS,
  BIO_OPTICS_FRAGMENT_GLSL,
  BIO_OPTICS_REVISION,
  BIO_OPTICS_UNIFORMS_GLSL,
  bioSssFactor,
  bioWetSheenFactor,
  resetBioOptics,
} from "./biofx.ts";
import { waterLit } from "./waterlight.ts";

const ascii = (s: string) => /^[\x00-\x7f]*$/.test(s);
const shaderOf = () => ({
  uniforms: {} as Record<string, unknown>,
  vertexShader: T.ShaderLib.standard.vertexShader,
  fragmentShader: T.ShaderLib.standard.fragmentShader,
});

test("생물 광학 셰이더 — ASCII 전용 · 생물(rim=true)에만 SSS/젖은 광택 주입 · 장식(rim=false)엔 미주입", () => {
  assert.ok(ascii(BIO_OPTICS_UNIFORMS_GLSL), "BIO_OPTICS_UNIFORMS_GLSL 에 비-ASCII 글자");
  assert.ok(ascii(BIO_OPTICS_FRAGMENT_GLSL), "BIO_OPTICS_FRAGMENT_GLSL 에 비-ASCII 글자");

  const fishMat = new T.MeshStandardMaterial();
  waterLit(fishMat, true);
  const fs = shaderOf();
  fishMat.onBeforeCompile(fs as never, {} as never);
  assert.ok(ascii(fs.fragmentShader), "물고기 프래그먼트 셰이더 ASCII 유지");
  assert.ok(fs.fragmentShader.includes("aquaSssStrength"), "생물 셰이더에 SSS 포함");
  assert.ok(fs.fragmentShader.includes("aquaWetSheen"), "생물 셰이더에 젖은 광택 포함");
  assert.equal(fs.uniforms.aquaSssStrength, BIO_OPTICS.aquaSssStrength);
  assert.equal(fs.uniforms.aquaWetSheen, BIO_OPTICS.aquaWetSheen);
  assert.ok(fishMat.customProgramCacheKey().includes(BIO_OPTICS_REVISION));

  const rockMat = new T.MeshStandardMaterial();
  waterLit(rockMat, false);
  const rs = shaderOf();
  rockMat.onBeforeCompile(rs as never, {} as never);
  assert.ok(ascii(rs.fragmentShader), "장식 프래그먼트 셰이더 ASCII 유지");
  assert.ok(!rs.fragmentShader.includes("aqSssWrap"), "장식엔 생물 SSS 미주입");
  assert.ok(!rs.fragmentShader.includes("aqWetGraz"), "장식엔 생물 광택 미주입");
});

test("생물 광학 물리 방향성 — 가장자리(grazing) · 위를 보는 면 · 얕은 물일수록 강하고 resetBioOptics 가 복원한다", () => {
  // 정면(ndotv=1)보다 가장자리(ndotv=0.1)가 SSS · 젖은 광택 모두 크다
  assert.ok(bioSssFactor(0.1, 0.8, 1, 1) > bioSssFactor(0.95, 0.8, 1, 1) * 5);
  assert.ok(bioWetSheenFactor(0.1, 0.8, 1) > bioWetSheenFactor(0.95, 0.8, 1) * 10);
  // 위를 보는 면(up=0.8)이 아래를 보는 면(up=-0.5)보다 강하다
  assert.ok(bioSssFactor(0.2, 0.8, 1, 1) > bioSssFactor(0.2, -0.5, 1, 1));
  assert.equal(bioWetSheenFactor(0.2, -0.2, 1), 0, "아래를 보는 면엔 상단 젖은 반사 없음");
  // 물속(under=1)이 물 밖(under=0)보다 SSS가 크다
  assert.ok(bioSssFactor(0.2, 0.6, 1, 1) > bioSssFactor(0.2, 0.6, 1, 0));

  BIO_OPTICS.aquaSssStrength.value = 0.9;
  BIO_OPTICS.aquaWetSheen.value = 0.8;
  BIO_OPTICS.aquaCausticBoost.value = 1.7;
  resetBioOptics();
  assert.equal(BIO_OPTICS.aquaSssStrength.value, 0.26);
  assert.equal(BIO_OPTICS.aquaWetSheen.value, 0.22);
  assert.equal(BIO_OPTICS.aquaCausticBoost.value, 1.0);
});
