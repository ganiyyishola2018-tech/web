import { useEffect, useRef, type RefObject } from "react";
import s from "./HeroRipple.module.css";

const POINTS = 9;
const CENTRE_EASE = 0.075;
const STRENGTH_RISE = 0.07;
const STRENGTH_FALL = 0.028;
const TRAIL_EASE = 0.19;
const TRAIL_EASE_STEP = 0.009;
const POSITION_Y = 0.35; // matches the photo's object-position
const MAX_DPR = 2.25;
const MAX_DT = 64;
const FRAME = 16.667;
const REST = 0.001;
const MEDIA = "(min-width: 1024px) and (hover: hover) and (pointer: fine)";

const VERTEX = `
attribute vec2 position;
varying vec2 vUv;
void main() { vUv = position * 0.5 + 0.5; gl_Position = vec4(position, 0.0, 1.0); }`;

const FRAGMENT = `
precision highp float;
varying vec2 vUv;
uniform sampler2D image;
uniform vec2 resolution, imageSize, mouse;
uniform vec2 trail[${POINTS}];
uniform float strength, time, positionY;

vec2 coverUv(vec2 uv) {
  float rs = resolution.x / resolution.y, is = imageSize.x / imageSize.y;
  vec2 scale = rs < is ? vec2(rs / is, 1.0) : vec2(1.0, is / rs);
  return uv * scale + vec2((1.0 - scale.x) * 0.5, (1.0 - scale.y) * (1.0 - positionY));
}
void main() {
  vec2 uv = vUv;
  vec2 aspect = vec2(resolution.x / resolution.y, 1.0);
  vec2 delta = (uv - mouse) * aspect;
  float dist = length(delta);
  float falloff = smoothstep(0.47, 0.0, dist) * strength;
  vec2 dir = delta / (dist + 0.0001);
  vec2 tangent = vec2(-dir.y, dir.x);
  float wave = sin(dist * 38.0 - time * 2.15) * falloff;
  float secondary = sin(dist * 19.0 + time * 0.7) * falloff;
  vec2 displacement = dir * (wave * 0.00525 + falloff * 0.004) + tangent * secondary * 0.001875;
  vec2 sampleUv = coverUv(uv + displacement);
  vec2 rgbShift = dir * (falloff * 0.0016 + abs(wave) * 0.0012);
  vec3 color = vec3(texture2D(image, sampleUv + rgbShift).r, texture2D(image, sampleUv).g,
                    texture2D(image, sampleUv - rgbShift).b);
  float glow = falloff * (0.10 + 0.08 * (sin(dist * 28.0 - time * 1.5) * 0.5 + 0.5));
  float trailGlow = 0.0;
  for (int i = 0; i < ${POINTS}; i++) {
    float d = length((uv - trail[i]) * aspect);
    float age = 1.0 - float(i) / ${POINTS}.0;
    float shimmer = 0.82 + 0.18 * sin(time * 2.0 - float(i) * 0.72);
    trailGlow += (exp(-d * d * 145.0) * 0.48 + exp(-d * d * 420.0) * 0.28) * age * age * shimmer;
  }
  trailGlow = min(trailGlow, 1.35) * strength * smoothstep(0.035, 0.105, dist);
  color += vec3(1.0, 0.22, 0.025) * glow;
  color += vec3(1.0, 0.31, 0.045) * trailGlow * 0.46;
  color += vec3(1.0, 0.58, 0.20) * pow(trailGlow, 1.65) * 0.11;
  gl_FragColor = vec4(color, 1.0);
}`;

function link(gl: WebGLRenderingContext) {
  const program = gl.createProgram();
  for (const [type, source] of [[gl.VERTEX_SHADER, VERTEX], [gl.FRAGMENT_SHADER, FRAGMENT]] as const) {
    const shader = gl.createShader(type);
    if (!shader) return null;
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    gl.attachShader(program, shader);
    gl.deleteShader(shader);
  }
  gl.linkProgram(program);
  return gl.getProgramParameter(program, gl.LINK_STATUS) ? program : null;
}

type Props = { section: RefObject<HTMLElement | null>; image: HTMLImageElement | null; onUnsupported: () => void };

export function HeroRipple({ section, image, onUnsupported }: Props) {
  const host = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const hero = section.current;
    const parent = host.current;
    if (!image || !hero || !parent) return;

    const start = () => {
      const canvas = document.createElement("canvas");
      canvas.className = s.canvas;
      parent.append(canvas);
      const gl = canvas.getContext("webgl", { alpha: false, antialias: false });
      const program = gl && link(gl);
      if (!gl || !program) {
        canvas.remove();
        onUnsupported();
        return () => {};
      }
      const buffer = gl.createBuffer();
      const texture = gl.createTexture();
      const destroy = () => {
        gl.deleteProgram(program);
        gl.deleteTexture(texture);
        gl.deleteBuffer(buffer);
        gl.getExtension("WEBGL_lose_context")?.loseContext();
        canvas.remove();
      };

      gl.useProgram(program);
      gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
      gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, -1, 1, 1, -1, 1, 1]), gl.STATIC_DRAW);
      const position = gl.getAttribLocation(program, "position");
      gl.enableVertexAttribArray(position);
      gl.vertexAttribPointer(position, 2, gl.FLOAT, false, 0, 0);
      gl.bindTexture(gl.TEXTURE_2D, texture);
      gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
      try {
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, image);
      } catch (error) {
        console.error(error);
        destroy();
        onUnsupported();
        return () => {};
      }

      const at = (name: string) => gl.getUniformLocation(program, name);
      const uniform = {
        resolution: at("resolution"), mouse: at("mouse"), trail: at("trail"), strength: at("strength"), time: at("time"),
      };
      gl.uniform2f(at("imageSize"), image.naturalWidth, image.naturalHeight);
      gl.uniform1f(at("positionY"), POSITION_Y);

      const target = { x: 0.5, y: 0.5, strength: 0 };
      const centre = { x: 0.5, y: 0.5 };
      const trail = new Float32Array(POINTS * 2).fill(0.5);
      let strength = 0;
      let visible = true;
      let frame = 0;
      let last = 0;

      const draw = (now: number) => {
        gl.viewport(0, 0, canvas.width, canvas.height);
        gl.uniform2f(uniform.resolution, canvas.width, canvas.height);
        gl.uniform2f(uniform.mouse, centre.x, centre.y);
        gl.uniform2fv(uniform.trail, trail);
        gl.uniform1f(uniform.strength, strength);
        gl.uniform1f(uniform.time, now / 1000);
        gl.drawArrays(gl.TRIANGLES, 0, 6);
      };

      const tick = () => {
        const now = performance.now();
        const dt = Math.min(MAX_DT, now - last);
        last = now;
        const k = (a: number) => 1 - (1 - a) ** (dt / FRAME);
        centre.x += (target.x - centre.x) * k(CENTRE_EASE);
        centre.y += (target.y - centre.y) * k(CENTRE_EASE);
        strength += (target.strength - strength) * k(target.strength > strength ? STRENGTH_RISE : STRENGTH_FALL);
        for (let i = 0; i < POINTS; i++) {
          const ease = k(TRAIL_EASE - i * TRAIL_EASE_STEP);
          const toX = i ? trail[i * 2 - 2] : centre.x;
          const toY = i ? trail[i * 2 - 1] : centre.y;
          trail[i * 2] += (toX - trail[i * 2]) * ease;
          trail[i * 2 + 1] += (toY - trail[i * 2 + 1]) * ease;
        }
        const active = target.strength === 1 || strength > REST;
        if (!active) strength = 0;
        draw(now);
        frame = active && visible ? requestAnimationFrame(tick) : 0;
      };
      const wake = () => {
        if (frame || !visible) return;
        last = performance.now();
        frame = requestAnimationFrame(tick);
      };

      const onMove = (event: PointerEvent) => {
        if (event.pointerType !== "mouse") return;
        const box = canvas.getBoundingClientRect();
        target.x = (event.clientX - box.left) / box.width;
        target.y = 1 - (event.clientY - box.top) / box.height;
        target.strength = 1;
        wake();
      };
      const onLeave = () => {
        target.strength = 0;
        wake();
      };

      const resize = new ResizeObserver(() => {
        const dpr = Math.min(devicePixelRatio, MAX_DPR);
        canvas.width = Math.max(1, Math.round(canvas.clientWidth * dpr));
        canvas.height = Math.max(1, Math.round(canvas.clientHeight * dpr));
        draw(performance.now());
        canvas.style.opacity = "1"; // a WebGL canvas is black before its first draw
      });
      resize.observe(canvas);
      const visibility = new IntersectionObserver(([entry]) => {
        visible = entry.isIntersecting;
        if (visible && (target.strength === 1 || strength > REST)) wake();
      });
      visibility.observe(hero);
      // The browser can drop the context (GPU reset, too many tabs). The canvas would stay black, so uncover the photo.
      const onLost = () => {
        cancelAnimationFrame(frame);
        visible = false;
        canvas.remove();
        onUnsupported();
      };
      canvas.addEventListener("webglcontextlost", onLost);
      hero.addEventListener("pointermove", onMove);
      hero.addEventListener("pointerleave", onLeave);

      return () => {
        cancelAnimationFrame(frame);
        canvas.removeEventListener("webglcontextlost", onLost);
        resize.disconnect();
        visibility.disconnect();
        hero.removeEventListener("pointermove", onMove);
        hero.removeEventListener("pointerleave", onLeave);
        destroy();
      };
    };

    const media = matchMedia(MEDIA);
    let stop: (() => void) | null = null;
    const sync = () => {
      if (media.matches && !stop) stop = start();
      else if (!media.matches && stop) {
        stop();
        stop = null;
      }
    };
    sync();
    media.addEventListener("change", sync);
    return () => {
      media.removeEventListener("change", sync);
      stop?.();
    };
  }, [section, image, onUnsupported]);

  return <div ref={host} className={s.host} />;
}
