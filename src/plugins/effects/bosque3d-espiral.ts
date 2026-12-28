import { ESPACIO } from "./bosque3d-planetas";
import * as THREE from "three";
/**
 * QUIÉN ESTÁ CONECTADO CON QUIÉN (FCA 27-dic-2026: «esté la gráfica del campo magnético de los planetas… todo funciona en base a ondas y ritmo»).
 * El Sol gira y sopla: su campo se abre en espiral (Parker). Dos planetas sobre la misma línea quedan unidos, aunque estén lejísimos; así llegan a la Tierra electrones de Júpiter cada unos 13 meses.
 * La otra conexión es la cola: cuando un planeta queda justo detrás de otro, entra en la suya (Saturno en la de Júpiter, cada 19 o 20 años).
 * Se dibuja sobre la cúpula del cielo: tenue y siempre, la línea que une a la Tierra con el Sol; y una por cada par conectado. La ondulación es ilustrativa (la hoja de corriente se ondula de verdad, pero no con esta forma).
 */
const G = Math.PI / 180, GIRO = 2.865e-6 * 1.495979e8 / 400;   // radianes que se atrasa la línea por cada unidad astronómica: giro del Sol visto desde las estrellas, viento de 400 km/s
export interface Astro { n: string; t: string; p: number[]; luz: number[]; }
export interface Union { a: Astro; b: Astro; k: number; cola: boolean; }
const pasa = (a: number, b: number, x: number) => { const k = Math.max(0, Math.min(1, (x - a) / (b - a))); return k * k * (3 - 2 * k); };
const vuelta = (x: number) => Math.abs(((x + Math.PI) % (2 * Math.PI) + 2 * Math.PI) % (2 * Math.PI) - Math.PI) / G;
/** los pares conectados, el más fuerte primero. `p` = posición respecto del Sol, en unidades astronómicas */
export function uniones(L: Astro[]): Union[] {
  const R: Union[] = []; for (let i = 0; i < L.length; i++) for (let j = i + 1; j < L.length; j++) {
    let a = L[i], b = L[j]; const r = (o: Astro) => Math.hypot(o.p[0], o.p[1]), f = (o: Astro) => Math.atan2(o.p[1], o.p[0]); if (r(a) > r(b)) { a = L[j]; b = L[i]; }
    const linea = pasa(18, 6, vuelta(f(a) - f(b) - GIRO * (r(b) - r(a)))), cola = pasa(8, 2, vuelta(f(a) - f(b))), k = Math.max(linea, cola); if (k > .01) R.push({ a, b, k, cola: cola >= linea });
  }
  return R.sort((x, y) => y.k - x.k);
}
const N = 120, TOPE = 6;
const VS = `
attribute vec3 lado, tono; attribute vec4 dato; uniform float uAncho, uEsp; varying vec3 c; varying vec4 q; varying float arriba;
void main() { vec3 d = normalize(position + lado * dato.y * uAncho); arriba = max(uEsp, smoothstep(-0.02, 0.06, d.y)); c = tono; q = dato; vec4 v = projectionMatrix * vec4(mat3(modelViewMatrix) * d * 100.0, 1.0); gl_Position = vec4(v.xy, v.w * 0.999985, v.w); }`;
const FS = `precision highp float;
uniform float t, uFuerza; varying vec3 c; varying vec4 q; varying float arriba;
void main() { float y = abs(q.y), hilo = exp(-y * y * 90.0), halo = exp(-y * y * 7.0) * 0.30, va = smoothstep(0.75, 1.0, sin(q.x * 9.0 - t * 1.3)); gl_FragColor = vec4(c * (hilo + halo) * (0.45 + 1.1 * va) * q.z * arriba * uFuerza * (1.0 - smoothstep(0.8, 1.0, y)), 1.0); }`;
export class Espiral {
  malla: any; unidos: Union[] = []; private U: any; private A: { [k: string]: any } = {};
  constructor(E: any) {
    const g = new THREE.BufferGeometry(), at = (n: string, k: number) => { const a = new THREE.BufferAttribute(new Float32Array(TOPE * N * 2 * k), k); a.setUsage ? a.setUsage(THREE.DynamicDrawUsage) : ((a as any).dynamic = true); if (g.setAttribute) g.setAttribute(n, a); else (g as any).addAttribute(n, a); this.A[n] = a; };
    at("position", 3); at("lado", 3); at("tono", 3); at("dato", 4); const X: number[] = []; for (let l = 0; l < TOPE; l++) for (let i = 0; i < N - 1; i++) { const v = (l * N + i) * 2; X.push(v, v + 1, v + 2, v + 1, v + 3, v + 2); } g.setIndex(X);
    this.U = { t: E.t, uFuerza: { value: 0 }, uAncho: { value: .022 } };
    this.malla = new THREE.Mesh(g, new THREE.ShaderMaterial({ vertexShader: VS, fragmentShader: FS, uniforms: Object.assign(this.U, { uEsp: ESPACIO }), transparent: true, depthTest: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide })); this.malla.frustumCulled = false; this.malla.renderOrder = -59.5; this.malla.name = "espiral"; this.malla.visible = false;
  }
  /** `L[0]` = la Tierra · `donde` = de un punto (respecto del Sol) a la dirección en que se lo ve */
  poner(L: Astro[], donde: (p: number[]) => number[]) {
    this.unidos = uniones(L); const T = L[0], sol: Astro = { n: "sol", t: "Sol", p: [0, 0, 0], luz: [1, .72, .35] }; let l = 0; this.linea(l++, sol, T, .32, false, T, donde); for (const u of this.unidos.slice(0, TOPE - 1)) this.linea(l++, u.a, u.b, u.k, u.cola, T, donde);
    for (; l < TOPE; l++) for (let i = 0; i < N * 2; i++) this.A.dato.setXYZW(l * N * 2 + i, 0, 0, 0, 0); for (const n of Object.keys(this.A)) this.A[n].needsUpdate = true;
  }
  private linea(l: number, a: Astro, b: Astro, k: number, cola: boolean, T: Astro, donde: (p: number[]) => number[]) {
    const ra = Math.hypot(a.p[0], a.p[1]), rb = Math.hypot(b.p[0], b.p[1]), fb = Math.atan2(b.p[1], b.p[0]), fa = ra > 1e-6 ? Math.atan2(a.p[1], a.p[0]) : fb + GIRO * rb; let falta = fa - fb - GIRO * (rb - ra); falta = Math.atan2(Math.sin(falta), Math.cos(falta)); let gira = fa - fb; gira = Math.atan2(Math.sin(gira), Math.cos(gira));
    const D: any[] = [], c0 = new THREE.Vector3(), c1 = new THREE.Vector3(), s = new THREE.Vector3();
    for (let i = 0; i < N; i++) { const u = Math.max(b === T ? .004 : 0, Math.min(a === T ? .996 : 1, 1 - i / (N - 1))), v = a === T ? 1 - Math.pow(1 - u, 2) * .999 : b === T ? u * u : u, r = rb + (ra - rb) * v, f = cola ? fb + gira * v : fb + GIRO * (rb - r) + falta * v, z = b.p[2] + (a.p[2] - b.p[2]) * v + r * .07 * Math.sin(v * Math.PI) * Math.sin(f * 2 + 1); D.push(new THREE.Vector3().fromArray(donde([r * Math.cos(f), r * Math.sin(f), z])).normalize()); }
    for (let i = 0; i < N; i++) {
      c0.copy(D[Math.max(0, i - 1)]); c1.copy(D[Math.min(N - 1, i + 1)]); const salto = Math.max(c0.distanceTo(D[i]), c1.distanceTo(D[i])); s.crossVectors(D[i], c1.sub(c0)); if (s.length() < 1e-7) s.set(0, 1, 0); s.normalize(); const x = i / (N - 1), punta = (a === T ? pasa(0, .12, x) : 1) * (b === T ? pasa(1, .88, x) : 1);
      for (let e = 0; e < 2; e++) { const j = (l * N + i) * 2 + e; this.A.position.setXYZ(j, D[i].x, D[i].y, D[i].z); this.A.lado.setXYZ(j, s.x, s.y, s.z); this.A.tono.setXYZ(j, a.luz[0] + (b.luz[0] - a.luz[0]) * x, a.luz[1] + (b.luz[1] - a.luz[1]) * x, a.luz[2] + (b.luz[2] - a.luz[2]) * x); this.A.dato.setXYZW(j, x * (1 + Math.abs(rb - ra)), e ? 1 : -1, k * punta * pasa(.9, .4, salto), 0); }
    }
  }
  cuadro(fuerza: number) { this.malla.visible = fuerza > .001; this.U.uFuerza.value = fuerza; }
  /** con quién está unido, dicho en la ficha del astro. Junto al nombre no se entendía (FCA #232: «dice Marte unido a Saturno, no entiendo por qué») */
  frase(n: string): string { const u = this.unidos.filter((x) => x.k > .3 && (x.a.n == n || x.b.n == n))[0]; return !u ? "" : !u.cola ? "Comparte con " + (u.a.n == n ? u.b.t : u.a.t) + " una línea del viento solar" : u.a.n == n ? "Su cola apunta a " + u.b.t + ", que está detrás" : "Está en la cola de " + u.a.t + ", que va delante"; }
  /** con quién está unido y cuánto */
  con(n: string): { k: number; t: string } { const u = this.unidos.filter((x) => x.a.n == n || x.b.n == n)[0]; return u ? { k: u.k, t: (u.cola ? (u.b.n == n ? "en la cola de " : "su cola llega a ") : "unido a ") + (u.a.n == n ? u.b.t : u.a.t) } : { k: 0, t: "" }; }
}
