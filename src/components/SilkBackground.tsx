// Ported from SwiftUI Silk.swift
// Copyright (c) 2026 Saivion Hayes
//
// Permission is hereby granted, free of charge, to any person obtaining a copy
// of this software and associated documentation files (the "Software"), to deal
// in the Software without restriction, including without limitation the rights
// to use, copy, modify, merge, publish, and distribute the Software as part of
// an application, website, or product, subject to the following conditions:
//
// The above copyright notice and this permission notice shall be included in all
// copies or substantial portions of the Software.
//
// Commons Clause Restriction
//
// You may use this Software, including for any commercial purpose, so long as
// you do not sell, sublicense, or redistribute the components themselves, whether
// alone, in a bundle, or as a ported version.
//
// THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
// IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
// FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
// AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
// LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
// OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
// SOFTWARE.

import { useEffect, useRef, useState } from 'react';

export interface SilkStyle {
  tint: string;
  sheen: string;
  /** How dark the shadowed side of a fold gets, 0–1. */
  depth: number;
  /** Specular exponent; higher is a tighter, glossier highlight. */
  shine: number;
}

export const SILK_STYLES = {
  standard: { tint: '#FF0000', sheen: '#FFC1D6', depth: 0.55, shine: 26 },
  stone: { tint: '#E8E8EA', sheen: '#FFFFFF', depth: 0.42, shine: 26 },
  tangerine: { tint: '#4A4A48', sheen: '#FFFFFF', depth: 0.3, shine: 22 },
  sky: { tint: '#9A9A98', sheen: '#FFFFFF', depth: 0.3, shine: 22 },
  butter: { tint: '#D4D4D2', sheen: '#FFFFFF', depth: 0.3, shine: 22 },
  sage: { tint: '#767674', sheen: '#FFFFFF', depth: 0.3, shine: 22 },
  lilac: { tint: '#BCBCBA', sheen: '#FFFFFF', depth: 0.3, shine: 22 },
  sand: { tint: '#E4E4E2', sheen: '#FFFFFF', depth: 0.3, shine: 22 },
  ink: { tint: '#1C1C1C', sheen: '#8C99BF', depth: 0.5, shine: 24 },
  graphite: { tint: '#2A2A2A', sheen: '#B9B9B9', depth: 0.45, shine: 20 },
  paper: { tint: '#E8E8EA', sheen: '#FFFFFF', depth: 0.22, shine: 30 },
  indigo: { tint: '#4C45C7', sheen: '#DBD1FF', depth: 0.55, shine: 28 },
  obsidian: { tint: '#0E1113', sheen: '#1F2A2D', depth: 0.45, shine: 18 },
  darkPaper: { tint: '#141519', sheen: '#3E424D', depth: 0.68, shine: 24 },
} as const satisfies Record<string, SilkStyle>;

export type SilkStyleName = keyof typeof SILK_STYLES;

interface SilkBackgroundProps {
  style?: SilkStyleName | SilkStyle;
  /** Light position in normalized unit coordinates (0–1). Top-left by default. */
  light?: { x: number; y: number };
  /** When true, pointer movement gently glides the light across the folds. */
  tiltLight?: boolean;
  /** Pattern zoom; larger produces finer folds. */
  scale?: number;
  /** Time multiplier. */
  speed?: number;
  className?: string;
}

/**
 * Matches SilkClock's period so the 6 fold rates (0.35, 1, 1.3, 0.7, 0.5, 0.4)
 * per unit of `t = time * 0.3` wrap seamlessly after 40π.
 */
const SILK_PERIOD = (40 * Math.PI) / 0.3;
const FRAME_INTERVAL_MS = 1000 / 30;
const SCROLL_IDLE_MS = 140;
const USER_IDLE_MS = 12000;

const VERTEX_SHADER = `
attribute vec2 a_pos;
void main() {
  gl_Position = vec4(a_pos, 0.0, 1.0);
}
`;

// Samples the fold height field three times to construct a surface normal,
// then shades with Blinn-Phong so the sheen rides the crests facing the light.
const FRAGMENT_SHADER = `
precision mediump float;

uniform vec2 u_resolution;
uniform float u_time;
uniform vec3 u_tint;
uniform vec3 u_sheen;
uniform float u_scale;
uniform vec2 u_light;
uniform float u_depth;
uniform float u_shine;

float silkHeight(vec2 p, float t) {
  float w1 = sin(p.x * 1.15 + p.y * 0.85 + t * 0.35 + sin(p.y * 1.6 - t * 1.0) * 0.65);
  float w2 = sin(p.x * 1.85 - p.y * 1.10 - t * 1.30 + cos(p.x * 1.25 + t * 0.7) * 0.55);
  float w3 = sin((p.x + p.y) * 0.95 + w1 * 0.95 + t * 0.50);
  float w4 = cos(p.x * 2.40 + p.y * 1.75 - w2 * 0.65 + t * 0.40);
  return (w1 * 0.38 + w2 * 0.28 + w3 * 0.24 + w4 * 0.14);
}

void main() {
  vec2 res = max(u_resolution, vec2(1.0));
  vec2 uv = gl_FragCoord.xy / res;
  // Flip Y to match top-left unit light coordinates from SwiftUI.
  vec2 uvTop = vec2(uv.x, 1.0 - uv.y);

  float aspect = res.x / res.y;
  vec2 p = vec2((uvTop.x - 0.5) * aspect, uvTop.y - 0.5) * u_scale * 2.2;
  float t = u_time * 0.3;

  // Domain warp for soft flowing silk drapes.
  vec2 q = p + 0.36 * vec2(
    sin(p.y * 1.15 + t * 0.70),
    cos(p.x * 1.05 - t * 0.50)
  );

  // Three height samples build the analytic finite-difference normal.
  float eps = 0.035;
  float h  = silkHeight(q, t);
  float hx = silkHeight(q + vec2(eps, 0.0), t);
  float hy = silkHeight(q + vec2(0.0, eps), t);

  vec3 n = normalize(vec3((h - hx) / eps * 0.52, (h - hy) / eps * 0.52, 1.0));

  vec3 lightDir = normalize(vec3(
    (u_light.x - uvTop.x) * 1.35,
    (u_light.y - uvTop.y) * 1.35,
    0.88
  ));
  vec3 viewDir = vec3(0.0, 0.0, 1.0);
  vec3 halfVec = normalize(lightDir + viewDir);

  float ndotl = max(dot(n, lightDir), 0.0);
  float spec = pow(max(dot(n, halfVec), 0.0), u_shine);
  float softSpec = pow(max(dot(n, halfVec), 0.0), max(4.0, u_shine * 0.25));

  // Keep shadowed folds clean and airy while giving depth contrast.
  float shade = mix(1.0 - u_depth * 0.48, 1.0, ndotl * 0.72 + (h * 0.5 + 0.5) * 0.28);
  vec3 base = u_tint * shade;

  // Layer tight Blinn-Phong sheen and a broad satin lift across lit folds.
  vec3 color = mix(base, u_sheen, clamp(softSpec * 0.36 + spec * 0.58, 0.0, 1.0));
  // Subtle micro-dither to eliminate 8-bit banding on smooth pale folds.
  float dither = (fract(sin(dot(gl_FragCoord.xy, vec2(12.9898, 78.233))) * 43758.5453) - 0.5) / 255.0;
  color = clamp(color + dither, 0.0, 1.0);

  gl_FragColor = vec4(color, 1.0);
}
`;

function hexToRgb(hex: string): [number, number, number] {
  const clean = hex.replace('#', '');
  const full =
    clean.length === 3
      ? clean
          .split('')
          .map((c) => c + c)
          .join('')
      : clean;
  const n = parseInt(full, 16);
  if (!Number.isFinite(n)) return [0.91, 0.91, 0.92];
  return [((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255];
}

function compileShader(gl: WebGLRenderingContext, type: number, source: string) {
  const shader = gl.createShader(type);
  if (!shader) return null;
  gl.shaderSource(shader, source);
  gl.compileShader(shader);
  if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
    gl.deleteShader(shader);
    return null;
  }
  return shader;
}

function shouldDisableWebGLSilk(): boolean {
  if (typeof window === 'undefined') return true;
  return (
    window.matchMedia('(max-width: 768px)').matches ||
    window.matchMedia('(hover: none)').matches ||
    window.matchMedia('(prefers-reduced-motion: reduce)').matches
  );
}

export function SilkBackground({
  style = 'stone',
  light = { x: 0.3, y: 0.2 },
  tiltLight = true,
  scale = 2.0,
  speed = 1.0,
  className = '',
}: SilkBackgroundProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [disableWebGL, setDisableWebGL] = useState<boolean>(() => shouldDisableWebGLSilk());
  const resolved = typeof style === 'string' ? SILK_STYLES[style] : style;
  const lightX = light.x;
  const lightY = light.y;

  // Keep latest target style/speed/light in refs so theme switches never tear down the WebGL context.
  const targetStyleRef = useRef({
    tint: hexToRgb(resolved.tint),
    sheen: hexToRgb(resolved.sheen),
    depth: resolved.depth,
    shine: resolved.shine,
    lightX,
    lightY,
    scale,
    speed,
  });
  const wakeLoopRef = useRef<(() => void) | null>(null);

  useEffect(() => {
    targetStyleRef.current = {
      tint: hexToRgb(resolved.tint),
      sheen: hexToRgb(resolved.sheen),
      depth: resolved.depth,
      shine: resolved.shine,
      lightX,
      lightY,
      scale,
      speed,
    };
    wakeLoopRef.current?.();
  }, [resolved.tint, resolved.sheen, resolved.depth, resolved.shine, lightX, lightY, scale, speed]);

  useEffect(() => {
    const mqWidth = window.matchMedia('(max-width: 768px)');
    const mqHover = window.matchMedia('(hover: none)');
    const mqMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
    const sync = () => setDisableWebGL(shouldDisableWebGLSilk());
    mqWidth.addEventListener('change', sync);
    mqHover.addEventListener('change', sync);
    mqMotion.addEventListener('change', sync);
    return () => {
      mqWidth.removeEventListener('change', sync);
      mqHover.removeEventListener('change', sync);
      mqMotion.removeEventListener('change', sync);
    };
  }, []);

  useEffect(() => {
    if (disableWebGL) return;
    const canvas = canvasRef.current;
    if (!canvas) return;

    const gl = canvas.getContext('webgl', {
      alpha: false,
      antialias: false,
      depth: false,
      stencil: false,
      powerPreference: 'low-power',
      preserveDrawingBuffer: false,
    });
    if (!gl) return;

    const vs = compileShader(gl, gl.VERTEX_SHADER, VERTEX_SHADER);
    const fs = compileShader(gl, gl.FRAGMENT_SHADER, FRAGMENT_SHADER);
    if (!vs || !fs) {
      if (vs) gl.deleteShader(vs);
      if (fs) gl.deleteShader(fs);
      return;
    }

    const program = gl.createProgram();
    if (!program) {
      gl.deleteShader(vs);
      gl.deleteShader(fs);
      return;
    }
    gl.attachShader(program, vs);
    gl.attachShader(program, fs);
    gl.linkProgram(program);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
      gl.deleteProgram(program);
      gl.deleteShader(vs);
      gl.deleteShader(fs);
      return;
    }

    gl.useProgram(program);

    const buffer = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
    gl.bufferData(
      gl.ARRAY_BUFFER,
      new Float32Array([-1, -1, 1, -1, -1, 1, -1, 1, 1, -1, 1, 1]),
      gl.STATIC_DRAW
    );

    const aPos = gl.getAttribLocation(program, 'a_pos');
    gl.enableVertexAttribArray(aPos);
    gl.vertexAttribPointer(aPos, 2, gl.FLOAT, false, 0, 0);

    const uRes = gl.getUniformLocation(program, 'u_resolution');
    const uTime = gl.getUniformLocation(program, 'u_time');
    const uTint = gl.getUniformLocation(program, 'u_tint');
    const uSheen = gl.getUniformLocation(program, 'u_sheen');
    const uScale = gl.getUniformLocation(program, 'u_scale');
    const uLight = gl.getUniformLocation(program, 'u_light');
    const uDepth = gl.getUniformLocation(program, 'u_depth');
    const uShine = gl.getUniformLocation(program, 'u_shine');

    const initial = targetStyleRef.current;
    let curTint: [number, number, number] = [...initial.tint];
    let curSheen: [number, number, number] = [...initial.sheen];
    let curDepth = initial.depth;
    let curShine = initial.shine;
    let curScale = initial.scale;
    gl.uniform3f(uTint, curTint[0], curTint[1], curTint[2]);
    gl.uniform3f(uSheen, curSheen[0], curSheen[1], curSheen[2]);
    gl.uniform1f(uScale, curScale);
    gl.uniform1f(uDepth, curDepth);
    gl.uniform1f(uShine, curShine);

    const reduceMotionQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
    let reduceMotion = reduceMotionQuery.matches;

    let phase = 0;
    let rate = 0;
    let currentLightX = 0;
    let currentLightY = 0;
    let targetLightX = 0;
    let targetLightY = 0;
    let lastTime = performance.now();
    let lastRender = 0;
    let rafId: number | null = null;
    let disposed = false;
    let isScrolling = false;
    let isIdle = false;
    let scrollIdleTimer: number | null = null;
    let userIdleTimer: number | null = null;
    let viewW = Math.max(1, window.innerWidth);
    let viewH = Math.max(1, window.innerHeight);

    const resize = () => {
      viewW = Math.max(1, window.innerWidth);
      viewH = Math.max(1, window.innerHeight);
      const dpr = Math.min(window.devicePixelRatio || 1, 0.75);
      const width = Math.max(1, Math.floor(viewW * dpr));
      const height = Math.max(1, Math.floor(viewH * dpr));
      if (canvas.width !== width || canvas.height !== height) {
        canvas.width = width;
        canvas.height = height;
        gl.viewport(0, 0, width, height);
        gl.uniform2f(uRes, width, height);
      }
    };

    const drawFrame = (now: number) => {
      const dt = Math.min(Math.max((now - lastTime) / 1000, 0), 0.1);
      lastTime = now;

      const tgt = targetStyleRef.current;
      const targetSpeed = reduceMotion ? 0 : tgt.speed;
      rate = reduceMotion ? 0 : rate + (targetSpeed - rate) * (1 - Math.exp(-dt / 0.4));
      phase = (phase + rate * dt) % SILK_PERIOD;

      const k = 1 - Math.exp(-dt / 0.2);
      currentLightX += (targetLightX - currentLightX) * k;
      currentLightY += (targetLightY - currentLightY) * k;

      const tk = reduceMotion ? 1 : 1 - Math.exp(-dt / 0.14);
      for (let i = 0; i < 3; i += 1) {
        curTint[i] += (tgt.tint[i] - curTint[i]) * tk;
        curSheen[i] += (tgt.sheen[i] - curSheen[i]) * tk;
      }
      curDepth += (tgt.depth - curDepth) * tk;
      curShine += (tgt.shine - curShine) * tk;
      curScale += (tgt.scale - curScale) * tk;

      gl.uniform3f(uTint, curTint[0], curTint[1], curTint[2]);
      gl.uniform3f(uSheen, curSheen[0], curSheen[1], curSheen[2]);
      gl.uniform1f(uDepth, curDepth);
      gl.uniform1f(uShine, curShine);
      gl.uniform1f(uScale, curScale);
      gl.uniform1f(uTime, phase);
      gl.uniform2f(uLight, tgt.lightX + currentLightX, tgt.lightY + currentLightY);
      gl.drawArrays(gl.TRIANGLES, 0, 6);
    };

    const needsAnimation = () => {
      if (document.hidden) return false;
      const tgt = targetStyleRef.current;
      if (!reduceMotion && tgt.speed !== 0) return true;
      const colorDiff =
        Math.abs(tgt.tint[0] - curTint[0]) +
        Math.abs(tgt.tint[1] - curTint[1]) +
        Math.abs(tgt.tint[2] - curTint[2]) +
        Math.abs(tgt.sheen[0] - curSheen[0]) +
        Math.abs(tgt.sheen[1] - curSheen[1]) +
        Math.abs(tgt.sheen[2] - curSheen[2]);
      if (
        colorDiff > 0.005 ||
        Math.abs(tgt.depth - curDepth) > 0.005 ||
        Math.abs(targetLightX - currentLightX) > 0.0015 ||
        Math.abs(targetLightY - currentLightY) > 0.0015 ||
        Math.abs(rate) > 0.001
      ) {
        return true;
      }
      return false;
    };

    const tick = (now: number) => {
      rafId = null;
      if (disposed || document.hidden || isScrolling || isIdle) return;
      if (now - lastRender >= FRAME_INTERVAL_MS - 1) {
        lastRender = now;
        drawFrame(now);
      }
      if (needsAnimation()) {
        rafId = window.requestAnimationFrame(tick);
      }
    };

    const ensureLoop = () => {
      if (disposed || document.hidden || isScrolling || isIdle || rafId !== null) return;
      lastTime = performance.now();
      rafId = window.requestAnimationFrame(tick);
    };

    const resetUserIdle = () => {
      const wasIdle = isIdle;
      isIdle = false;
      if (userIdleTimer !== null) {
        window.clearTimeout(userIdleTimer);
      }
      userIdleTimer = window.setTimeout(() => {
        userIdleTimer = null;
        isIdle = true;
        if (rafId !== null) {
          window.cancelAnimationFrame(rafId);
          rafId = null;
        }
      }, USER_IDLE_MS);
      if (wasIdle) {
        ensureLoop();
      }
    };

    wakeLoopRef.current = () => {
      if (disposed) return;
      resetUserIdle();
      if (reduceMotion) {
        drawFrame(performance.now());
      } else {
        ensureLoop();
      }
    };

    const onPointerMove = (e: PointerEvent) => {
      if (!tiltLight || e.pointerType === 'touch') return;
      resetUserIdle();
      const nx = e.clientX / viewW - 0.5;
      const ny = e.clientY / viewH - 0.5;
      // Mirrors TiltSource's soft tanh falloff.
      targetLightX = 0.42 * Math.tanh(nx * 1.6);
      targetLightY = 0.42 * Math.tanh(ny * 1.6);
      ensureLoop();
    };

    const onPointerLeave = () => {
      if (!tiltLight) return;
      targetLightX = 0;
      targetLightY = 0;
      ensureLoop();
    };

    const onResize = () => {
      resize();
      resetUserIdle();
      drawFrame(performance.now());
      ensureLoop();
    };

    const onVisibilityChange = () => {
      if (document.hidden) {
        if (rafId !== null) {
          window.cancelAnimationFrame(rafId);
          rafId = null;
        }
      } else {
        lastTime = performance.now();
        drawFrame(lastTime);
        ensureLoop();
      }
    };

    const onReduceMotionChange = (e: MediaQueryListEvent) => {
      reduceMotion = e.matches;
      drawFrame(performance.now());
      ensureLoop();
    };

    const onScroll = () => {
      resetUserIdle();
      if (!isScrolling) {
        isScrolling = true;
        if (rafId !== null) {
          window.cancelAnimationFrame(rafId);
          rafId = null;
        }
      }
      if (scrollIdleTimer !== null) {
        window.clearTimeout(scrollIdleTimer);
      }
      scrollIdleTimer = window.setTimeout(() => {
        scrollIdleTimer = null;
        isScrolling = false;
        lastTime = performance.now();
        ensureLoop();
      }, SCROLL_IDLE_MS);
    };

    const onActivity = () => {
      resetUserIdle();
    };

    resize();
    resetUserIdle();
    drawFrame(performance.now());
    ensureLoop();

    window.addEventListener('resize', onResize, { passive: true });
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('keydown', onActivity, { passive: true });
    window.addEventListener('pointerdown', onActivity, { passive: true });
    document.addEventListener('visibilitychange', onVisibilityChange);
    reduceMotionQuery.addEventListener('change', onReduceMotionChange);
    if (tiltLight) {
      window.addEventListener('pointermove', onPointerMove, { passive: true });
      window.addEventListener('pointerleave', onPointerLeave, { passive: true });
    }

    return () => {
      disposed = true;
      wakeLoopRef.current = null;
      if (rafId !== null) window.cancelAnimationFrame(rafId);
      if (scrollIdleTimer !== null) window.clearTimeout(scrollIdleTimer);
      if (userIdleTimer !== null) window.clearTimeout(userIdleTimer);
      window.removeEventListener('resize', onResize);
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('keydown', onActivity);
      window.removeEventListener('pointerdown', onActivity);
      document.removeEventListener('visibilitychange', onVisibilityChange);
      reduceMotionQuery.removeEventListener('change', onReduceMotionChange);
      if (tiltLight) {
        window.removeEventListener('pointermove', onPointerMove);
        window.removeEventListener('pointerleave', onPointerLeave);
      }
      gl.deleteBuffer(buffer);
      gl.deleteProgram(program);
      gl.deleteShader(vs);
      gl.deleteShader(fs);
    };
  }, [disableWebGL, tiltLight]);

  if (disableWebGL) {
    return (
      <div
        aria-hidden="true"
        className={`fixed inset-0 z-0 pointer-events-none overflow-hidden bg-[var(--bg-page)] ${className}`}
        style={{
          background: `radial-gradient(circle at ${lightX * 100}% ${lightY * 100}%, ${resolved.sheen}, ${resolved.tint} 72%)`,
        }}
      />
    );
  }

  return (
    <div
      aria-hidden="true"
      className={`fixed inset-0 z-0 pointer-events-none overflow-hidden bg-[var(--bg-page)] ${className}`}
      style={{
        background: `radial-gradient(circle at ${lightX * 100}% ${lightY * 100}%, ${resolved.sheen}, ${resolved.tint} 72%)`,
      }}
    >
      <canvas ref={canvasRef} className="block w-full h-full" />
    </div>
  );
}
