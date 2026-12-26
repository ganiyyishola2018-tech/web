import { useEffect, useRef, type RefObject } from 'react'
import { prefersCalm } from '../lib/motion'
import s from './HeroRipple.module.css'

const DROPS = 28 // how many ripples can be alive at once
const LIFE = 1.8 // seconds a ripple lasts
const SPACING = 0.035 // pointer travel (share of the height) between two ripples

const VERT = `attribute vec2 p; varying vec2 v; void main(){ v = p*.5+.5; gl_Position = vec4(p,0.,1.); }`
const FRAG = `precision highp float;
varying vec2 v; uniform sampler2D tex; uniform vec2 res, img; uniform vec4 drops[${DROPS}];
void main(){
  vec2 a = vec2(res.x/res.y, 1.), push = vec2(0.); float glow = 0.;
  for(int i=0;i<${DROPS};i++){
    float t = drops[i].z; if(t < 0.) continue;
    vec2 d = (v - drops[i].xy)*a; float r = length(d), fade = pow(1. - t/${LIFE.toFixed(1)}, 2.);
    float front = r - t*.34;
    push += (d/max(r,.001)) * sin(front*62.) * exp(-front*front*150.) * fade * drops[i].w;
    glow += exp(-r*r*55.) * fade * .55 * drops[i].w;
  }
  push = push/a * .02;
  vec2 scale = res.x/res.y > img.x/img.y ? vec2(1.,(img.x/img.y)/(res.x/res.y)) : vec2((res.x/res.y)/(img.x/img.y),1.);
  vec2 uv = (v-.5)*scale+.5, sp = push*scale;
  vec3 c = vec3(texture2D(tex, uv-sp*1.6).r, texture2D(tex, uv-sp).g, texture2D(tex, uv-sp*.4).b);
  float lum = dot(c, vec3(.3,.6,.1));
  c += vec3(.12,1.,.4) * (1. - exp(-glow)) * (.8 + lum) + vec3(.5,1.,.65)*length(push)*9.;
  gl_FragColor = vec4(c,1.);
}`

type Drop = { x: number; y: number; at: number; power: number }

/** Redraws the hero picture in WebGL so it ripples, splits and glows under the pointer. */
export function HeroRipple({ ready, area, photo }: {
  ready: boolean; area: RefObject<HTMLElement | null>; photo: RefObject<HTMLImageElement | null>
}) {
  const host = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const zone = area.current, box = host.current, image = photo.current
    if (!ready || !zone || !box || !image || prefersCalm()) return
    // Without WebGL a soft CSS glow follows the pointer instead.
    const follow = (e: PointerEvent) => { box.style.setProperty('--x', `${e.clientX}px`); box.style.setProperty('--y', `${e.clientY}px`) }
    const fallback = () => {
      box.dataset.fallback = ''
      zone.addEventListener('pointermove', follow)
      return () => { delete box.dataset.fallback; zone.removeEventListener('pointermove', follow) }
    }

    const canvas = document.createElement('canvas')
    const gl = canvas.getContext('webgl', { antialias: false, alpha: false })
    if (!gl) return fallback()
    const program = gl.createProgram()
    for (const [type, src] of [[gl.VERTEX_SHADER, VERT], [gl.FRAGMENT_SHADER, FRAG]] as const) {
      const sh = gl.createShader(type)!
      gl.shaderSource(sh, src); gl.compileShader(sh); gl.attachShader(program, sh)
    }
    gl.linkProgram(program)
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) return fallback()
    gl.useProgram(program)
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer())
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW)
    gl.enableVertexAttribArray(0)
    gl.vertexAttribPointer(gl.getAttribLocation(program, 'p'), 2, gl.FLOAT, false, 0, 0)
    const at = (n: string) => gl.getUniformLocation(program, n)
    const uRes = at('res'), uImg = at('img'), uDrops = at('drops')

    const upload = () => {
      gl.bindTexture(gl.TEXTURE_2D, gl.createTexture())
      gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true)
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, image)
      for (const k of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, k, gl.CLAMP_TO_EDGE)
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR)
      gl.uniform2f(uImg, image.naturalWidth, image.naturalHeight)
    }

    let drops: Drop[] = [], raf = 0
    const data = new Float32Array(DROPS * 4)
    const draw = () => {
      const now = performance.now() / 1000
      drops = drops.filter((d) => now - d.at < LIFE)
      data.fill(-1)
      drops.forEach((d, i) => data.set([d.x, d.y, now - d.at, d.power], i * 4))
      gl.uniform4fv(uDrops, data)
      gl.drawArrays(gl.TRIANGLES, 0, 3)
      // The plain picture underneath takes over once the last ripple has died.
      canvas.style.opacity = drops.length ? '1' : '0'
      raf = drops.length ? requestAnimationFrame(draw) : 0
    }
    const size = () => {
      const dpr = Math.min(window.devicePixelRatio, 1.5)
      canvas.width = Math.round(zone.clientWidth * dpr); canvas.height = Math.round(zone.clientHeight * dpr)
      gl.viewport(0, 0, canvas.width, canvas.height)
      gl.uniform2f(uRes, canvas.width, canvas.height)
    }
    try { upload() } catch { return fallback() }
    size()
    box.append(canvas)

    const add = (e: PointerEvent, power: number) => {
      const r = zone.getBoundingClientRect()
      const x = (e.clientX - r.left) / r.width, y = 1 - (e.clientY - r.top) / r.height
      const last = drops[drops.length - 1]
      if (power < 1 && last && Math.hypot((x - last.x) * (r.width / r.height), y - last.y) < SPACING) return
      drops = [...drops, { x, y, at: performance.now() / 1000, power }].slice(-DROPS)
      if (!raf) raf = requestAnimationFrame(draw)
    }
    const move = (e: PointerEvent) => add(e, 0.7)
    const down = (e: PointerEvent) => add(e, 1.8)
    zone.addEventListener('pointermove', move)
    zone.addEventListener('pointerdown', down)
    image.addEventListener('load', upload) // the picture swaps between its desktop and phone crop
    const ro = new ResizeObserver(size)
    ro.observe(zone)
    return () => {
      cancelAnimationFrame(raf); ro.disconnect()
      zone.removeEventListener('pointermove', move); zone.removeEventListener('pointerdown', down)
      image.removeEventListener('load', upload)
      canvas.remove(); gl.getExtension('WEBGL_lose_context')?.loseContext()
    }
  }, [ready, area, photo])

  return <div ref={host} className={s.host} />
}
