import * as THREE from "three";
import { SOMBRA } from "./bosque3d-sombra";
import { SOPLO } from "../../app/mo-escena";
import { BRISA, FRENTE } from "./particlesfractalgpu";
/**
 * LA CANOPEA (FCA 27-dic-2026: «encarar el follaje como un modo voxel, como la canopea… quizás follaje y flores sean dos subsistemas de partícula»; «esa imagen alimenta la distribución de cómo se distribuyen las hojas y las flores dentro de cada rama»).
 * Dos subsistemas que brotan del mismo recorrido de Partículas Fractales que dibuja el árbol, y se mueven con el mismo viento: HOJAS y FLORES.
 *  1. brotar: cada hoja elige un punto de una rama fina. Las que quedan cerca de una obra se acomodan sobre el DIBUJO de esa obra; sus flores van del color del proyecto (colorDe), apenas matizadas por el dibujo.
 *  2. la copa como volumen: las hojas llenan una grilla de vóxeles; de ahí sale cuánto sol, cuánta luna y cuánto cielo le llega a cada una.
 *  3. dibujar: una hoja son cuatro triángulos opacos. De lejos se dibujan menos y más grandes: la misma masa.
 * En el .cfg de la especie: follaje (0–1), hojas (cuántas), hoja_tamano (m), flores (por obra).
 */
const L3 = 26;
const COMUN_VS = SOPLO + BRISA + SOMBRA + `
uniform sampler2D tHist, uPadre; uniform float uCol, uJoven, uPobla, uHojaC, uOtono, t, uAncho, uFilas, uGira, uEsc, uSube, uTalla, uHoja, uBrota; uniform vec3 uSolDir, uLunaDir, uSolCol, uLunaCol, uAmbiente, uHorizonte;` + FRENTE + `
attribute vec4 iA, iO, iN; attribute vec3 iL; varying vec3 luz, atras, base; varying float z;
/** el punto de la rama del que cuelga, ya en el mundo, con el viento del árbol */
/** el árbol joven (uJoven = pasos de memoria): las hojas van en las puntas de ESE ciclo, tantas como puntas hay. Cada hoja sube por la rama de sus antepasados hasta llegar a su lugar */
vec3 paso(float i) { float y = (i + 0.5) / uJoven; vec4 q = texture2D(uPadre, vec2(iA.x, y)); return texture2D(tHist, vec2((floor(q.r * 255.0 + 0.5) * 256.0 + floor(q.g * 255.0 + 0.5) + 0.5) * uCol, y)).xyz; }
vec3 rama(out float crece) { float va = frente(iA.x), c = cos(uGira), d = sin(uGira);
  if (uJoven > 0.5) { float h = fract(iA.z * 7.31 + iA.w * 3.17);
    // la hoja nace donde la punta acaba de pasar, se abre y se queda ahí mientras la rama sigue (FCA #240: «nace la rama, de la rama nacen las hojas»). Cuando ese tramo ya es madera se cae, y brota otra más adelante; la última queda
    float D = 0.13, n = floor(va / D - h), y = max(0.01, (n + h) * D), fin = min(y + D, iA.y), abre; if (va >= iA.y) { y = iA.y; abre = smoothstep(0.0, min(0.045, max(0.004, (1.0 - iA.y) * 0.9)), va - iA.y); } else abre = n < 0.0 ? 0.0 : smoothstep(0.0, 0.30, (va - y) / max(1e-4, fin - y)) * smoothstep(1.0, 0.86, (va - y) / max(1e-4, fin - y));
    float i = clamp(y * uJoven - 0.5, 0.0, uJoven - 1.001), l = length(iO.xyz); vec3 m = mix(paso(floor(i)), paso(floor(i) + 1.0), fract(i)) * uAncho * uEsc; m = vec3(m.x * c - m.z * d, m.y + uSube, m.x * d + m.z * c);
    crece = abre * uBrota * uHojaC * smoothstep(-0.03, 0.03, uPobla - fract(iA.w * 5.77 + iA.z * 2.39) * 0.97) * smoothstep(0.02, 0.06, va); return m + brisa(m, t, y) + iO.xyz * uTalla * mix(min(1.0, 0.22 / max(l, 1e-3)), 1.0, smoothstep(0.0, 0.08, va - iA.y)); }
  vec3 m = texture2D(tHist, iA.xy).xyz * uAncho * uEsc; m = vec3(m.x * c - m.z * d, m.y + uSube, m.x * d + m.z * c); crece = smoothstep(0.0, 0.05, va - iA.y) * uBrota; return m + brisa(m, t, iA.y) + iO.xyz * uTalla * crece; }
/** luz de adelante y luz que atraviesa */
/** con sombras, la luz de cada hoja la decide el mapa; la de la copa como volumen queda debajo */
vec2 llega(vec3 p) { if (uSombra + uNubS < 0.004) return iL.xy; vec3 P = (modelMatrix * vec4(p, 1.0)).xyz; float s = sombraVA(P), q = uSomLuna > 0.5 ? iL.y : iL.x; float r = mix(q, s * mix(1.0, q, 0.4), uSombra) * nublado(P); return uSomLuna > 0.5 ? vec2(iL.x, r) : vec2(r, iL.y); }
void alumbra(vec3 N, vec3 V, vec3 p) { vec2 iS = llega(p); float s = dot(N, uSolDir), l = dot(N, uLunaDir); luz = uAmbiente * (0.75 + 0.95 * iL.z) * (0.75 + 0.25 * N.y) + uSolCol * iS.x * (0.12 + 0.88 * max(0.0, s)) + uLunaCol * iS.y * (0.12 + 0.88 * max(0.0, l)); atras = uSolCol * iS.x * max(0.0, -s) * 1.15 + uLunaCol * iS.y * max(0.0, -l) * 0.7;
  luz += (uSolCol * iS.x * pow(max(0.0, dot(N, normalize(uSolDir + V))), 28.0) + uLunaCol * iS.y * pow(max(0.0, dot(N, normalize(uLunaDir + V))), 28.0)) * 1.1; }
vec3 aLaVista(vec3 p) { vec3 o = -vec3(dot(viewMatrix[0].xyz, viewMatrix[3].xyz), dot(viewMatrix[1].xyz, viewMatrix[3].xyz), dot(viewMatrix[2].xyz, viewMatrix[3].xyz)); return normalize(o - (modelMatrix * vec4(p, 1.0)).xyz); }
`;
/** hoja: nace en el punto de la rama, cuelga un poco, tiembla con el viento */
const HOJA_VS = COMUN_VS + `
void main() {
  float cr; vec3 m = rama(cr), T = iN.xyz, a = vec3(sin(t * (1.6 + iA.w) + iA.z * 6.28), sin(t * 2.3 + iA.z * 11.0), cos(t * 1.9 + iA.z * 17.0)) * (0.04 + 0.22 * viento); T = normalize(T + a * 0.5);
  vec3 S = normalize(cross(T, vec3(0.15, 1.0, 0.1) + a * 0.6)), N = cross(S, T); if (N.y < 0.0) { N = -N; S = -S; } float l = uHoja * iO.w * cr;
  vec3 p = m + (T * position.y + S * position.x * 0.62 + N * position.z) * l, V = aLaVista(p), n = normalize(N + S * position.x * 0.7); if (dot(n, V) < 0.0) n = -n;
  alumbra(n, V, p); float h = iN.w; base = mix(mix(vec3(0.052, 0.098, 0.028), vec3(0.125, 0.190, 0.048), h), vec3(0.260, 0.270, 0.065), smoothstep(0.86, 1.0, h)) * (0.85 + 0.35 * position.y); base = mix(base, mix(vec3(0.42, 0.20, 0.03), vec3(0.36, 0.07, 0.03), h), uOtono * smoothstep(0.0, 0.5, uOtono - 0.5 * iA.w));
  vec4 q = modelViewMatrix * vec4(p, 1.0); z = -q.z; gl_Position = projectionMatrix * q;
}`;
/** flor: cinco pétalos abiertos hacia afuera */
const FLOR_VS = COMUN_VS + `
attribute vec3 iC;
void main() {
  float cr; vec3 m = rama(cr), N = normalize(iN.xyz + vec3(sin(t * 1.3 + iA.z * 6.28), 0.0, cos(t * 1.1 + iA.z * 9.0)) * 0.12 * viento), S = normalize(cross(N, vec3(0.1, 1.0, 0.2))), T = cross(N, S); float l = uHoja * iO.w * cr;
  vec3 p = m + (S * position.x + T * position.y + N * (position.z + 0.12)) * l, V = aLaVista(p), n = dot(N, V) < 0.0 ? -N : N; alumbra(n, V, p); float r = length(position.xy); base = mix(vec3(0.95, 0.70, 0.22), iC, smoothstep(0.10, 0.34, r)) * (0.62 + 0.38 * r); atras *= 0.6;
  vec4 q = modelViewMatrix * vec4(p, 1.0); z = -q.z; gl_Position = projectionMatrix * q;
}`;
const FS = `precision highp float; uniform vec3 uHorizonte, tinte; uniform float niebla, uReal, uPasa; varying vec3 luz, atras, base; varying float z;
void main() { vec3 c = (base * luz + base * mix(vec3(1.0), vec3(2.3, 2.2, 0.7), uPasa) * atras) * tinte * 1.35; gl_FragColor = vec4(mix(uHorizonte, c, exp(-max(0.0, z * 0.8 - 6.0) * niebla * 0.6)), uReal); }`;

/** la hoja (doblada por el medio) y la flor, una sola vez */
function hoja(): any { const B = new THREE.InstancedBufferGeometry(); B.setAttribute("position", new THREE.BufferAttribute(new Float32Array([0, 0, 0, .40, .24, .07, .43, .56, .09, 0, 1, -.12, -.43, .56, .09, -.40, .24, .07]), 3)); B.setIndex([0, 1, 2, 0, 2, 3, 0, 3, 4, 0, 4, 5]); return B; }
function flor(): any {
  const P: number[] = [], I: number[] = []; for (let k = 0; k < 5; k++) { const a = k * 1.2566, f = (r: number, d: number, z: number) => P.push(Math.cos(a + d) * r, Math.sin(a + d) * r, z), o = P.length / 3; f(0, 0, 0); f(.34, -.42, .06); f(.34, .42, .06); f(.56, 0, .02); I.push(o, o + 1, o + 3, o, o + 3, o + 2); }
  const B = new THREE.InstancedBufferGeometry(); B.setAttribute("position", new THREE.BufferAttribute(new Float32Array(P), 3)); B.setIndex(I); return B;
}
const azar = (s: number) => () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; };

const deTono = (h: number, s: number, v: number) => [5, 3, 1].map((n) => { const k = (n + h * 6) % 6; return v * (1 - s * Math.max(0, Math.min(k, 4 - k, 1))); });
/** EL COLOR DEL PROYECTO (FCA 29-dic-2026, #269: «el color de las flores según el color del proyecto»): el tono que más pesa en los dibujos de sus obras. El verde no cuenta: es el de las hojas. Sin imágenes, o todas grises, uno propio por su semilla */
export function colorDe(D: any[], semilla: number): number[] {
  const N = 36, B = new Float32Array(N); for (const d of D) if (d && !d.gen) { const n = d.p.length / 2; for (let i = 0; i < n; i++) { const r = d.c[i * 3], g = d.c[i * 3 + 1], b = d.c[i * 3 + 2], M = Math.max(r, g, b), c = M - Math.min(r, g, b); if (c < .12) continue; const h = (M == r ? ((g - b) / c + 6) % 6 : M == g ? (b - r) / c + 2 : (r - g) / c + 4) / 6; if (h > .20 && h < .46) continue; B[Math.floor(h * N) % N] += c / n; } }
  let m = .02, t = -1; for (let i = 0; i < N; i++) { const x = B[i] + .6 * (B[(i + 1) % N] + B[(i + N - 1) % N]); if (x > m) { m = x; t = i; } }
  const h = t >= 0 ? (t + .5) / N : (.46 + .74 * ((semilla * .618034) % 1)) % 1; return deTono(h, .88, .80);   // hondo: el sol lo multiplica por más de uno y, claro, quedaba blanco
}
export class Follaje {
  grupo = new THREE.Group(); private S: any[] = []; private luzDe = new THREE.Vector3(0, 9, 0); private lunaDe = new THREE.Vector3(0, 9, 0); private desde = -1; private brota = 0; private talla0: number; armado = false; cuantas = [0, 0];
  /** `e` = la especie · `q` = el individuo · `m` = su malla (comparte uniformes, posición y viento) · `ramas` = las obras y su punta, en metros · `dibujo(rama)` = { p, c } o null si todavía no está */
  /** cuánto agranda o achica todas las hojas (la perilla «Tamaño de hojas»); las flores no */
  static talla = 1;
  constructor(private R: any, private e: any, private q: any, private m: any, private gira: number, private esc: number, private ramas: any[], private semilla: number, private dibujo: (r: any) => any, private tono: number[] = null) { this.talla0 = esc; m.add(this.grupo); this.grupo.name = "follaje"; }
  /** arma la copa de a pedazos: cada `yield` es un lugar donde puede esperar al cuadro que sigue */
  private *armar(): any {
    const { e, q, esc } = this, a = Math.max(.01, e.num("ancho", 1)) * esc, r = azar(this.semilla * 7919 + 13), c = Math.cos(this.gira), s = Math.sin(this.gira), n2 = q.hist.width, M = q.hist.height, col = e.columnas(M);
    const F = [.70, .77, .83, .88, .92, .955, .985].map((x) => Math.min(M - 1, Math.floor(x * M))), pos: Float32Array[] = []; for (const j of F) { const b = new Float32Array(n2 * 4); this.R.readRenderTargetPixels(q.hist, 0, j, n2, 1, b); pos.push(b); yield; }
    const punto = (f: number, k: number) => { const b = pos[f], x = b[k * 4] * a, z = b[k * 4 + 2] * a; return [x * c - z * s, b[k * 4 + 1] * a, x * s + z * c]; };
    const D = this.ramas.map((o) => this.dibujo(o)), pro = this.color = this.tono && this.tono.length == 3 && this.tono.every((x) => isFinite(x)) ? this.tono : colorDe(D, this.semilla), tinta = (x: number[], u: number) => { const l = .82 + .18 * u; return x.map((y, z) => Math.min(1, (.88 * pro[z] + .12 * y) * l)); }, T: number[][] = this.ramas.map((o) => o.punta), copa = Math.max(1, q.vasto * esc), cerca = Math.min(1.5, .22 * copa + .35);
    const nH = Math.max(0, Math.min(40000, Math.round(e.num("hojas", 14000)))), por = Math.max(0, Math.min(60, Math.round(e.num("flores", 12)))), H: any[] = [], W: any[] = [];
    /** cuelga algo de la rama más próxima al lugar pedido */
    const cuelga = (P: number[]) => { let m = 1e9, f = 0, k = 0; for (let j = 2; j < F.length; j++) for (let i = 0; i < n2; i += 3) { const o = punto(j, i), d = (o[0] - P[0]) ** 2 + (o[1] - P[1]) ** 2 + (o[2] - P[2]) ** 2; if (d < m) { m = d; f = j; k = i; } } return { f, k, o: punto(f, k) }; };
    const nace = (f: number, k: number, O: number[], P: number[], ta: number, extra: any) => Object.assign({ u: (k + .5) / n2, v: (F[f] + .5) / M, o: [P[0] - O[0], P[1] - O[1], P[2] - O[2]], p: P, ta, fa: r() }, extra), bola = () => { const y = r() * 2 - 1, g = r() * 6.2832, h = Math.sqrt(1 - y * y); return [h * Math.cos(g), y, h * Math.sin(g)]; };
    // las que dibujan: alrededor de la punta de cada obra, sobre su dibujo, puesto de frente a quien mira el árbol desde afuera
    const dib = Math.min(nH * .4, T.length * 260); for (let i = 0; i < T.length; i++) { const P = T[i]; yield;
      const d = D[i], g = cuelga(P), an = Math.atan2(P[2], P[0]), X = [-Math.sin(an), 0, Math.cos(an)], Z = [Math.cos(an), 0, Math.sin(an)], ra = cerca * .95, n = Math.floor(dib / T.length), L = d ? d.p.length / 2 : 0, en = (j: number, pro: number) => { const x = d.p[j * 2] * ra, y = d.p[j * 2 + 1] * ra; return [P[0] + X[0] * x + Z[0] * pro, P[1] + y, P[2] + X[2] * x + Z[2] * pro]; };
      if (!L) continue; yield; for (let k = 0; k < n; k++) { const j = Math.floor(r() * L), b = bola(), Q = en(j, (r() - .5) * .35).map((x, w) => x + b[w] * .05); H.push(nace(g.f, g.k, g.o, Q, .62 + .3 * r(), { n: [Z[0] * .7 + b[0] * .8, -.25 + b[1] * .5, Z[2] * .7 + b[2] * .8], h: .35 + .5 * r() })); }
      yield; // flores: en los puntos más vivos del dibujo
      const V = Array.from({ length: por * 6 }, () => Math.floor(r() * L)).map((j) => { const x = d.c.slice(j * 3, j * 3 + 3); return { j, x, w: (Math.max(x[0], x[1], x[2]) - Math.min(x[0], x[1], x[2])) + .1 * r() }; }).sort((x, y) => y.w - x.w).slice(0, por);
      for (const w of V) { const b = bola(), Q = en(w.j, .18 + .1 * r()), m = Math.max(w.x[0], w.x[1], w.x[2], .01), vivo = [0, 1, 2].map((z) => Math.min(1, .25 + .75 * Math.pow(w.x[z] / m, 1.5))); W.push(nace(g.f, g.k, g.o, Q, .8 + .5 * r(), { n: [Z[0] + b[0] * .5, .35 + b[1] * .4, Z[2] + b[2] * .5], c: tinta(d.gen ? [1, .96, .92] : vivo, b[1]) })); }
    }
    // y las demás, por toda la copa: en racimos, más hacia las puntas
    for (let i = H.length; i < nH; i++) { if (i % 300 == 0) yield; const f = Math.min(F.length - 1, Math.floor(Math.pow(r(), .55) * F.length)), k = col(F[f], Math.floor(r() * n2)), O = punto(f, k), b = bola(), l = (.04 + .26 * Math.pow(r(), .7)) * Math.min(1.4, .5 + copa * .12), P = [O[0] + b[0] * l, O[1] + b[1] * l * .8 + .02, O[2] + b[2] * l], q = Math.hypot(O[0], O[2]) + .01; H.push(nace(f, k, O, P, .7 + .6 * r(), { n: [b[0] + .5 * O[0] / q, b[1] * .6 - .15, b[2] + .5 * O[2] / q], h: r() })); }
    // flores sueltas, en ramilletes, en la cara de afuera de la copa: con los colores de la obra más cercana
    yield; const val = new Float32Array(H.length); H.forEach((x, i) => { val[i] = (x.p[0] ** 2 + x.p[2] ** 2 + .6 * x.p[1] ** 2) * (.6 + .4 * x.fa); }); yield; const corte = val.slice().sort()[Math.floor(H.length * .7)]; yield; const afuera = H.filter((_, i) => val[i] >= corte);
    for (let i = 0, n = Math.min(160, T.length ? por * 6 : 0), A = afuera; i < n; i++) {
      if (i % 10 == 0) yield; const h = A[Math.floor(r() * A.length)]; let m = 1e9, w = 0; T.forEach((P, j) => { const d = (P[0] - h.p[0]) ** 2 + (P[1] - h.p[1]) ** 2 + (P[2] - h.p[2]) ** 2; if (d < m) { m = d; w = j; } }); const d = D[w], l = Math.hypot(h.p[0], h.p[1] * .5, h.p[2]) + .01, L = d ? d.p.length / 2 : 0, z = Math.floor(r() * L), x = L && !d.gen ? d.c.slice(z * 3, z * 3 + 3) : [1, .96, .92], v = Math.max(x[0], x[1], x[2], .01), q = [h.p[0] / l, .5 * h.p[1] / l, h.p[2] / l];
      for (let k = 0, c = 2 + Math.floor(r() * 4); k < c; k++) { const b = bola(); W.push(Object.assign({}, h, { o: h.o.map((y: number, a: number) => y + q[a] * .12 + b[a] * .16), p: h.p, ta: .7 + .6 * r(), fa: r(), n: [q[0] + b[0] * .5, q[1] + .3 + b[1] * .4, q[2] + b[2] * .5], c: tinta(x.map((y: number) => Math.min(1, .3 + .7 * Math.pow(y / v, 1.4))), b[1]) })); }
    }
    yield; for (let i = H.length - 1; i > 0; i--) { if (i % 4000 == 0) yield; const j = Math.floor(r() * (i + 1)), x = H[i]; H[i] = H[j]; H[j] = x; }   // barajadas: con la mitad se ve la misma copa
    for (const [A, B, k] of [[H, hoja(), 0], [W, flor(), 1]] as any[]) {
      const n = A.length, at = function* (t: number, f: (x: any) => number[]): any { const D = new Float32Array(n * t); for (let i = 0; i < n; i++) { if (i % 700 == 0) yield; D.set(f(A[i]), i * t); } return new THREE.InstancedBufferAttribute(D, t); }; if (!n) continue;
      B.setAttribute("iA", yield* at(4, (x) => [x.u, x.v, x.fa, r()])); B.setAttribute("iO", yield* at(4, (x) => [...x.o, x.ta])); B.setAttribute("iN", yield* at(4, (x) => { const l = Math.hypot(x.n[0], x.n[1], x.n[2]) || 1; return [x.n[0] / l, x.n[1] / l, x.n[2] / l, x.h || 0]; })); const L = yield* at(3, () => [1, 1, 1]); L.setUsage(THREE.DynamicDrawUsage); B.setAttribute("iL", L); if (k) B.setAttribute("iC", yield* at(3, (x) => x.c));
      const U = Object.assign({}, this.m.material.uniforms, { uTalla: { value: 1 }, uHoja: { value: .2 }, uBrota: { value: 0 }, uPasa: { value: k ? 0 : 1 }, uCol: { value: 1 / n2 } }, k ? { uJoven: { value: 0 } } : {}), o = new THREE.Mesh(B, new THREE.ShaderMaterial({ vertexShader: k ? FLOR_VS : HOJA_VS, fragmentShader: FS, uniforms: U, transparent: true, depthTest: true, depthWrite: true, side: THREE.DoubleSide }));
      o.frustumCulled = false; o.renderOrder = -16; o.name = k ? "flores" : "hojas"; this.S.push({ o, U, A, L, n, k }); this.cuantas[k] = n;
    }
    yield* this.llenar(H); for (const x of this.S) this.grupo.add(x.o); this.armado = true;
  }
  // ---------------------------------------------------------------- la copa como volumen
  private G = new Float32Array(L3 * L3 * L3); private min = [0, 0, 0]; private paso = 1;
  private *llenar(H: any[]): any {
    const mi = [1e9, 1e9, 1e9], ma = [-1e9, -1e9, -1e9]; for (let n = 0; n < H.length; n++) { if (n % 1500 == 0) yield; const h = H[n]; for (let i = 0; i < 3; i++) { mi[i] = Math.min(mi[i], h.p[i]); ma[i] = Math.max(ma[i], h.p[i]); } } this.paso = Math.max(.05, ma[0] - mi[0], ma[1] - mi[1], ma[2] - mi[2]) / (L3 - 1.01); this.min = mi;
    const q = this.paso, ho = Math.max(.02, this.e.num("hoja_tamano", .2)); let i = 0; for (const h of H) { if (i++ % 1000 == 0) yield; this.G[this.celda(h.p)] += .30 * ho * ho * h.ta * h.ta / (q * q); }   // cuánta hoja tapa cada vóxel
  }
  private celda(p: number[]): number { const i = [0, 1, 2].map((k) => Math.floor((p[k] - this.min[k]) / this.paso)); return i[0] < 0 || i[1] < 0 || i[2] < 0 || i[0] >= L3 || i[1] >= L3 || i[2] >= L3 ? -1 : i[0] + L3 * (i[1] + L3 * i[2]); }
  /** cuánta luz llega a cada vóxel desde una dirección */
  private *llega(d: any): any {
    const R = new Float32Array(L3 * L3 * L3), G = this.G; for (let k = 0; k < L3; k++) { yield; for (let j = 0; j < L3; j++) for (let i = 0; i < L3; i++) { let s = 0, x = i + .5, y = j + .5, z = k + .5; for (let n = 0; n < 14; n++) { x += d.x; y += d.y; z += d.z; if (x < 0 || y < 0 || z < 0 || x >= L3 || y >= L3 || z >= L3) break; s += G[(x | 0) + L3 * ((y | 0) + L3 * (z | 0))]; } R[i + L3 * (j + L3 * k)] = Math.exp(-s * .8); } } return R;
  }
  private cielo: Float32Array = null; private tarea: any = null; private lista = false;
  /** la luz de cada hoja, cuando el sol o la luna se movieron */
  private *alumbrar(s: any, l: any): any {
    if (!this.cielo) { const C = new Float32Array(L3 * L3 * L3); for (const d of [[0, 1, 0], [.8, .6, 0], [-.4, .6, .69], [-.4, .6, -.69]]) { const V = yield* this.llega({ x: d[0], y: d[1], z: d[2] }); for (let i = 0; i < C.length; i++) C[i] += V[i] / 4; } this.cielo = C; }
    const sol = yield* this.llega(s), luna = yield* this.llega(l);
    for (const q of this.S) { const D = q.L.array; for (let i = 0; i < q.n; i++) { if (i % 700 == 0) yield; const c = this.celda(q.A[i].p), en = c < 0; D[i * 3] = en ? 1 : sol[c]; D[i * 3 + 1] = en ? 1 : luna[c]; D[i * 3 + 2] = en ? 1 : this.cielo[c]; } }
    for (const q of this.S) q.L.needsUpdate = true; this.lista = true;
  }
  /** adelanta el trabajo pendiente sin pasarse de `ms` en este cuadro */
  private avanzar(ms: number) { if (Follaje.apuro) ms = 12; const f = performance.now() + ms; do { if (this.tarea.next().done) { this.tarea = null; return; } } while (performance.now() < f); }
  /** todavía no se la puede ver con sus hojas (sin follaje no hay nada que esperar) */
  falta(): boolean { return this.grupo.visible && !(this.armado && this.lista); }
  /** hojas ya abiertas, sin brotar a la vista */
  abrir() { this.brota = 1; }
  /** apuro = nadie está mirando todavía (el velo de entrada): se trabaja más por cuadro */
  static apuro = false;
  /** cuántas hojas quisiera dibujar a esa distancia (`nivel` = 0 cerca, 1, 2 lejos) */
  pide(nivel: number, calidad: number): number { return Math.max(0, Math.min(40000, this.e.num("hojas", 14000))) * [1, .5, .22][Math.min(2, nivel)] * calidad; }
  /** cada cuadro. `cuanto` = follaje 0–1 · `reparto` = cuánto de lo que pide le toca · `puede` = este cuadro le toca trabajar. Devuelve si trabajó */
  /** las flores que ya salieron, de 0 a 1: cuando el árbol crece a la vista van después de las hojas (FCA #221) */
  florece = 1; /** el color de sus flores */ color: number[] = null;
  cuadro(dt: number, ahora: number, cuanto: number, calidad: number, nivel: number, E: any, reparto = 1, puede = true): boolean {
    const re = Math.max(0, Math.min(1, this.e.realista || 0)), f = Math.max(0, Math.min(1, cuanto * this.e.num("follaje", 0))); this.grupo.visible = f > .01 && re > .001; if (!this.grupo.visible) return false; let hizo = false;
    if (!this.armado) { if (this.desde < 0) this.desde = ahora; if (ahora - this.desde < 9000 && !this.tarea && this.ramas.some((o) => !this.dibujo(o))) return false; if (!puede) return false; if (!this.tarea) this.tarea = this.armar(); this.avanzar(1.5); return true; }
    const s = E.sol.dir.value, l = E.luna.dir.value; if (!this.tarea && !(this.lista && s.distanceTo(this.luzDe) < .04 && l.distanceTo(this.lunaDe) < .04)) { this.luzDe.copy(s); this.lunaDe.copy(l); this.tarea = this.alumbrar(this.luzDe.clone(), this.lunaDe.clone()); } if (this.tarea && puede) { this.avanzar(1.5); hizo = true; }
    if (this.lista) this.brota += (1 - this.brota) * Math.min(1, dt * .9);
    const g = [1, .5, .22][Math.min(2, nivel)] * calidad * reparto, ta = Math.max(.02, this.e.num("hoja_tamano", .2)), k = this.m.material.uniforms.uEsc.value / this.talla0; for (const q of this.S) { const x = q.k ? this.florece : f * g; q.o.visible = x > .001; q.o.geometry.maxInstancedCount = Math.max(1, Math.floor(q.n * x)); q.U.uHoja.value = ta * k * (q.k ? 1 : Follaje.talla) * (q.k ? 1.75 : 1 / Math.sqrt(g)); q.U.uTalla.value = k; q.U.uBrota.value = this.brota; } return hizo;
  }
  soltar() { this.tarea = null; for (const q of this.S) { q.o.geometry.dispose(); q.o.material.dispose(); } this.S = []; if (this.grupo.parent) this.grupo.parent.remove(this.grupo); }
}
