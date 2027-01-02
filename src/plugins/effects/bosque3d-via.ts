import * as THREE from "three";
import { ESPACIO } from "./bosque3d-planetas";
/**
 * LA VÍA LÁCTEA (FCA 2-ene-2027, #422: «en modo realista se ve sutilmente, dependiendo de la luz que hay… en modo no realista que se vea mucho más, trabajada como textura»).
 * Está donde está de verdad a esa hora y en ese lugar: el centro en Sagitario, más ancho y claro; la grieta oscura que la parte del Cisne al Centauro; el Saco de Carbón al lado de la Cruz del Sur; la Nube Mayor y la Menor de Magallanes.
 * La textura es un cálculo, no una foto: longitud galáctica a lo ancho, latitud a lo alto. R = luz · G = estrellas sueltas · B = hilos del flujo · A = calor (las zonas del centro).
 * Una franja alrededor del cielo en lugar de la cúpula entera: en el casco cuesta la parte del cielo que ocupa.
 */
const G = Math.PI / 180, W = 1024, H = 256, ALTO = 50;   // ±50° de latitud: entran las nubes de Magallanes
/** en coordenadas de la eclíptica (J2000): el centro de la galaxia y su polo norte */
const CENTRO = [266.84, -5.54], POLO = [180.02, 29.81];
const azar = (x: number, y: number, s: number) => { let h = (x * 374761393 + y * 668265263 + s * 1274126177) | 0; h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
/** ruido que se cierra sobre sí mismo cada `n` casillas: la franja da la vuelta entera sin costura */
function ruido(x: number, y: number, n: number, s: number): number { const i = Math.floor(x), j = Math.floor(y), f = x - i, g = y - j, a = f * f * (3 - 2 * f), b = g * g * (3 - 2 * g), m = (k: number) => ((k % n) + n) % n, p = azar(m(i), j, s), q = azar(m(i + 1), j, s), r = azar(m(i), j + 1, s), t = azar(m(i + 1), j + 1, s); return p + (q - p) * a + (r - p) * b + (p - q - r + t) * a * b; }
function capas(l: number, b: number, n: number, s: number, c: number): number { let v = 0, k = .5, t = 0; for (let i = 0; i < c; i++) { v += k * ruido(l / 360 * n, b / 360 * n + 64, n, s + i); t += k; k *= .55; n *= 2; } return v / t; }
const dif = (a: number, b: number) => ((a - b + 540) % 360) - 180, gota = (x: number, y: number, r: number) => Math.exp(-(x * x + y * y) / (r * r)), pasa = (a: number, b: number, x: number) => { const k = Math.max(0, Math.min(1, (x - a) / (b - a))); return k * k * (3 - 2 * k); };
/** un renglón de la textura: latitud `b`, las W longitudes */
export function renglon(D: Uint8Array, j: number) {
  const b = ((j + .5) / H * 2 - 1) * ALTO; for (let i = 0; i < W; i++) {
    const l = (i + .5) / W * 360, c = Math.abs(dif(l, 0)), hacia = Math.exp(-c * c / 3200), n = capas(l, b, 24, 3, 5), g = capas(l + 9 * n, b, 48, 21, 4), on = b - 1.8 * Math.sin((l + 40) * G) - 5 * (n - .5);
    const ancho = 7.5 + 7 * hacia, banda = Math.exp(-Math.pow(Math.abs(on) / ancho, 1.5)) * (.46 + .34 * hacia) * (.15 + 1.6 * n), bulto = gota(dif(l, 1), b * 1.25, 12) * (.10 + .5 * n);
    const largo = pasa(-62, -48, dif(l, 0)) * (1 - pasa(78, 96, dif(l, 0))), grieta = largo * Math.exp(-Math.pow((b - 1.2 - 1.6 * Math.sin(dif(l, 0) * 2.3 * G) - 15 * (g - .5)) / (1.7 + 2.4 * hacia), 2)) * (.35 + .65 * pasa(.30, .60, capas(l + 70, b, 36, 61, 4))), saco = gota(dif(l, 303), b + .5, 3.4), polvo = Math.max(grieta * .86, saco * .8);
    const mayor = gota(dif(l, 280.5), b + 32.9, 4.2) * (.55 + .6 * g), menor = gota(dif(l, 302.8), b + 44.3, 2.2) * .5, luz = Math.min(1, (1 - Math.exp(-1.35 * (banda + bulto))) * 1.1 * (1 - polvo) + mayor * .8 + menor);
    const e = azar(i, j, 91), es = e > 1 - .012 - .075 * luz ? .35 + .65 * azar(i, j, 92) : 0, h = Math.abs(ruido(l / 360 * 40, (b + 12 * g) / 5 + 50, 40, 51) - .5) * 2, hilo = Math.pow(1 - h, 7) * pasa(.02, .30, luz);
    const k = (j * W + i) * 4; D[k] = luz * 255; D[k + 1] = es * 255; D[k + 2] = hilo * 255; D[k + 3] = 255 * Math.min(1, hacia * .8 + bulto);
  }
}
const VS = `uniform vec3 uX, uY, uZ; varying vec2 u; varying float y;
void main() { u = uv; vec3 d = uX * position.x + uY * position.y + uZ * position.z; y = d.y; vec4 q = projectionMatrix * vec4(mat3(modelViewMatrix) * d * 100.0, 1.0); gl_Position = vec4(q.xy, q.w * 0.99998, q.w); }`;
const FS = `precision highp float; uniform sampler2D tVia; uniform float uVer, uReal, uEsp, t; varying vec2 u; varying float y;
void main() {
  vec4 a = texture2D(tVia, u); float borde = smoothstep(0.0, 0.08, u.y) * smoothstep(1.0, 0.92, u.y), suelo = max(uEsp, smoothstep(-0.02, 0.28, y));   // cerca del horizonte hay más aire, y se apaga
  vec3 cierta = mix(vec3(0.60, 0.68, 0.86), vec3(0.95, 0.84, 0.68), a.a) * (a.r * a.r * 0.9 + 0.1 * a.r + a.g * 0.30 * (0.3 + a.r)), c = cierta;
  if (uReal < 0.999) { float h = texture2D(tVia, vec2(u.x + t * 0.0006, u.y)).b, k = texture2D(tVia, vec2(u.x - t * 0.0009, u.y * 0.97 + 0.015)).b;   // los hilos corren a lo largo, unos para cada lado
    vec3 f = mix(vec3(0.20, 0.55, 0.85), vec3(1.0, 0.58, 0.26), a.a) * (a.r * 0.55 + h * 1.0) + vec3(0.62, 0.34, 0.95) * k * 0.55 + vec3(0.95, 0.98, 1.0) * a.g * a.g * (0.1 + a.r) * 0.8; c = mix(f, cierta, uReal); }
  gl_FragColor = vec4(c * uVer * borde * mix(max(uEsp, smoothstep(-0.03, 0.06, y)), suelo, uReal), 1.0);
}`;
export class Via {
  malla: any; private U: any; private D = new Uint8Array(W * H * 4); private j = 0; private tx: any;
  constructor(t: any, real: any) {
    this.tx = new THREE.DataTexture(this.D, W, H, THREE.RGBAFormat); this.tx.wrapS = THREE.RepeatWrapping; this.tx.magFilter = THREE.LinearFilter; this.tx.minFilter = THREE.LinearMipMapLinearFilter; this.tx.generateMipmaps = true;
    this.U = { tVia: { value: this.tx }, uVer: { value: 0 }, uReal: real, uEsp: ESPACIO, t, uX: { value: new THREE.Vector3(1, 0, 0) }, uY: { value: new THREE.Vector3(0, 1, 0) }, uZ: { value: new THREE.Vector3(0, 0, 1) } };
    const nl = 64, nb = 10, P: number[] = [], V: number[] = [], I: number[] = []; for (let i = 0; i <= nl; i++) for (let j = 0; j <= nb; j++) { const l = i / nl * 2 * Math.PI, b = (j / nb * 2 - 1) * ALTO * G; P.push(Math.cos(b) * Math.cos(l), Math.cos(b) * Math.sin(l), Math.sin(b)); V.push(i / nl, j / nb); if (i < nl && j < nb) { const o = i * (nb + 1) + j; I.push(o, o + 1, o + nb + 1, o + 1, o + nb + 2, o + nb + 1); } }
    const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.BufferAttribute(new Float32Array(P), 3)); g.setAttribute("uv", new THREE.BufferAttribute(new Float32Array(V), 2)); g.setIndex(I);
    this.malla = new THREE.Mesh(g, new THREE.ShaderMaterial({ vertexShader: VS, fragmentShader: FS, uniforms: this.U, side: THREE.DoubleSide, transparent: true, depthTest: true, depthWrite: false, blending: THREE.AdditiveBlending })); this.malla.frustumCulled = false; this.malla.renderOrder = -59.9; this.malla.name = "via-lactea"; this.malla.visible = false;
  }
  /** dónde está, a esa hora y en ese lugar. `aca` = de la eclíptica a la dirección en el bosque */
  poner(aca: (lon: number, lat: number) => number[]) { const x = this.U.uX.value.fromArray(aca(CENTRO[0], CENTRO[1])).normalize(), z = this.U.uZ.value.fromArray(aca(POLO[0], POLO[1])); z.addScaledVector(x, -z.dot(x)).normalize(); this.U.uY.value.crossVectors(z, x); if (this.espejo === null) { const p = aca(90, 0), q = aca(0, 0), n = aca(0, 90), v = new THREE.Vector3().fromArray(q).cross(new THREE.Vector3().fromArray(p)).dot(new THREE.Vector3().fromArray(n)); this.espejo = v < 0; } if (this.espejo) this.U.uY.value.negate(); }
  private espejo: boolean = null;
  /** cada cuadro. Mientras se calcula la textura, unos renglones por vez: no se nota */
  cuadro(ver: number) { if (this.j < H && ver > .002) { for (let k = 0; k < 4 && this.j < H; k++) renglon(this.D, this.j++); if (this.j == H) this.tx.needsUpdate = true; } this.U.uVer.value = ver; this.malla.visible = ver > .002 && this.j == H; }
}
/** cuánto se ve. En realista manda la luz que hay: nada de día ni al atardecer, poco con la luna alta y llena. `fase` = parte de la luna iluminada */
export function cuantoSeVe(real: number, dia: number, ocaso: number, fase: number, altoLuna: number, espacio: number): number { const aire = 1 - espacio, noche = Math.pow(Math.max(0, 1 - dia * aire), 3) * (1 - .9 * Math.min(1, ocaso) * aire) * (1 - .8 * fase * pasa(-.05, .35, altoLuna) * aire); return (1 - real) * .8 * (1 - real * dia * aire) + real * .42 * noche; }
