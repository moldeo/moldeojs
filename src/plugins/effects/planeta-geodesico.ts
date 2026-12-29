import * as MO from "moldeojs";
import * as THREE from "three";
import { COSTA, colores, costas } from "./planeta-costas";
/**
 * planeta — PARTÍCULAS FRACTALES SOBRE UNA ESFERA GEODÉSICA (FCA 27-dic-2026: la mirada del águila; de lejos un planeta, y al bajar, más partículas donde se mira).
 * Cada división parte un triángulo en DOS por su base, como una célula: la partícula nueva nace en el medio de sus dos madres y va a su lugar.
 * Se divide más lo que se ve más grande; si la vecina es más gruesa, se divide ella primero: por eso no hay grietas. Se rehace de a partes, unos milisegundos por cuadro.
 *
 * .cfg: `tipo` 0 Forest · 1 Tierra · 2 Luna · 3 crestas — `dibujo` 0 piel · 1 red · 2 partículas — `base` 0 icosaedro · 1 octaedro (la grilla N×N plegada) · 2 cubo — `redondez` 0..1 — `relieve` — `generaciones` 0..26 — `detalle` 1 = según la mirada
 * CÁMARA: `alto` (en radios del planeta: 2.1 = águila, .03 = cerca del suelo), `lon`, `lat`, `rumbo` en grados, `giro` grados por segundo. Son funciones: bajar es una función de t.
 * `islas` = cuántas (sólo tipo 0); con setIslas() cada una lleva su altura y su color. `tope` = triángulos como mucho. Aparte del Forest: nadie lo usa si no está en su .mol.
 */
export class Geodesica {
  [k: string]: any;
  constructor(base: string, maxV = 260000, maxT = 520000) { this.maxV = maxV; this.maxT = maxT; this.P = new Float32Array(maxV * 3); this.M = new Float32Array(maxV * 6); this.N = new Float32Array(maxV); this.G = new Uint8Array(maxV); this.V = new Int32Array(maxT * 3); this.E = new Int32Array(maxT * 3); this.H = new Int32Array(maxT); this.L = new Uint8Array(maxT); this.ya = new Uint8Array(maxT); this.pila = new Int32Array(maxT * 2); this.hk = new Float64Array(1 << 20); this.hv = new Int32Array(1 << 20); this.sembrar(base); }
  vert(x: number, y: number, z: number, a: any, b: number, t: number, g: number) { const i = this.nv++; this.P.set([x, y, z], i * 3); this.M.set(a === undefined ? [x, y, z, x, y, z] : [this.P[a * 3], this.P[a * 3 + 1], this.P[a * 3 + 2], this.P[b * 3], this.P[b * 3 + 1], this.P[b * 3 + 2]], i * 6); this.N[i] = t; this.G[i] = g; return i; }
  sembrar(base) {
    this.base = base; this.nv = 0; this.hk.fill(0); const V: any[] = [], F: any[] = [], f = (1 + Math.sqrt(5)) / 2;
    if (base == 'icosaedro') { V.push([-1, f, 0], [1, f, 0], [-1, -f, 0], [1, -f, 0], [0, -1, f], [0, 1, f], [0, -1, -f], [0, 1, -f], [f, 0, -1], [f, 0, 1], [-f, 0, -1], [-f, 0, 1]); F.push([0, 11, 5], [0, 5, 1], [0, 1, 7], [0, 7, 10], [0, 10, 11], [1, 5, 9], [5, 11, 4], [11, 10, 2], [10, 7, 6], [7, 1, 8], [3, 9, 4], [3, 4, 2], [3, 2, 6], [3, 6, 8], [3, 8, 9], [4, 9, 5], [2, 4, 11], [6, 2, 10], [8, 6, 7], [9, 8, 1]); }
    else if (base == 'octaedro') { V.push([0, 1, 0], [1, 0, 0], [0, 0, 1], [-1, 0, 0], [0, 0, -1], [0, -1, 0]); for (let i = 0; i < 4; i++) { const a = 1 + i, b = 1 + (i + 1) % 4; F.push([0, b, a], [5, a, b]); } }
    else { for (const x of [-1, 1]) for (const y of [-1, 1]) for (const z of [-1, 1]) V.push([x, y, z]); const c = (a, b, d, e) => F.push([a, b, d], [e, d, b]); c(4, 6, 5, 7); c(0, 1, 2, 3); c(2, 3, 6, 7); c(0, 4, 1, 5); c(1, 5, 3, 7); c(0, 2, 4, 6); }
    for (const v of V) { const l = Math.hypot(...v); this.vert(v[0] / l, v[1] / l, v[2] / l, undefined, 0, -9, 0); }
    // cada triángulo comparte su base con UNO: se busca un reparto de a pares (en el icosaedro, 10 rombos)
    const cara = F.map(x => x.slice()), par = this.aparear(cara); this.raiz = cara.map((x, i) => { const y = cara[par[i]], a = x.find(v => !y.includes(v)), k = x.indexOf(a), t = [a, x[(k + 1) % 3], x[(k + 2) % 3]]; return this.afuera(t) ? t : [t[0], t[2], t[1]]; }); this.limpia();
  }
  afuera(t) { const p = i => [0, 1, 2].map(k => this.P[t[i] * 3 + k]), a = p(0), b = p(1), c = p(2), u = b.map((v, k) => v - a[k]), w = c.map((v, k) => v - a[k]); return (u[1] * w[2] - u[2] * w[1]) * a[0] + (u[2] * w[0] - u[0] * w[2]) * a[1] + (u[0] * w[1] - u[1] * w[0]) * a[2] > 0; }
  aparear(C) {
    const n = C.length, ec = C.map((x, i) => C.map((y, j) => j).filter(j => j != i && x.filter(v => C[j].includes(v)).length == 2)), pa = Array(n).fill(-1);
    const d = (i, j) => { const e = C[i].filter(v => C[j].includes(v)), p = k => [0, 1, 2].map(q => this.P[e[k] * 3 + q]), a = p(0), b = p(1); return Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]); }, largo = i => Math.max(...ec[i].map(j => d(i, j)));
    const va = () => { const i = pa.indexOf(-1); if (i < 0) return true; for (const j of ec[i]) if (pa[j] < 0 && (this.base == 'icosaedro' ? true : this.base == 'octaedro' ? C[i].concat(C[j]).filter(v => v == 0 || v == 5).length == 2 && C[i].includes(0) != C[j].includes(0) : d(i, j) > largo(i) - 1e-6)) { pa[i] = j; pa[j] = i; if (va()) return true; pa[i] = pa[j] = -1; } return false; }; va(); return pa;
  }
  limpia() { const n = this.raiz.length; this.nt = n; for (let i = 0; i < n; i++) { this.V.set(this.raiz[i], i * 3); this.H[i] = -1; this.L[i] = 0; } const lado = (a, b, yo) => { for (let j = 0; j < n; j++) if (j != yo && this.raiz[j].includes(a) && this.raiz[j].includes(b)) return j; return -1; }; for (let i = 0; i < n; i++) { const [a, p, q] = this.raiz[i]; this.E.set([lado(a, p, i), lado(q, a, i), lado(p, q, i)], i * 3); } }
  cambia(t, de, a) { if (t < 0) return; const E = this.E, o = t * 3; if (E[o] == de) E[o] = a; else if (E[o + 1] == de) E[o + 1] = a; else if (E[o + 2] == de) E[o + 2] = a; }
  medio(p, q, t, g) { const a = p < q ? p : q, b = p < q ? q : p, k = a * 1048576 + b + 1, H = this.hk; let h = (Math.imul(a, 73856093) ^ Math.imul(b, 19349663)) >>> 12; while (H[h] != 0) { if (H[h] == k) return this.hv[h]; h = (h + 1) & 1048575; } const P = this.P, i = this.vert((P[p * 3] + P[q * 3]) / 2, (P[p * 3 + 1] + P[q * 3 + 1]) / 2, (P[p * 3 + 2] + P[q * 3 + 2]) / 2, p, q, t, g); H[h] = k; this.hv[h] = i; return i; }
  uno(t, m) {
    const V = this.V, E = this.E, o = t * 3, a = V[o], p = V[o + 1], q = V[o + 2], c = this.nt; this.nt += 2; this.H[t] = c; const x = c * 3; V[x] = m; V[x + 1] = a; V[x + 2] = p; V[x + 3] = m; V[x + 4] = q; V[x + 5] = a;
    E[x] = c + 1; E[x + 1] = -1; E[x + 2] = E[o]; E[x + 3] = -1; E[x + 4] = c; E[x + 5] = E[o + 1]; this.H[c] = this.H[c + 1] = -1; this.L[c] = this.L[c + 1] = this.L[t] + 1; this.cambia(E[o], t, c); this.cambia(E[o + 1], t, c + 1); return c;
  }
  dividir(t, ahora) {
    if (this.H[t] >= 0) return; let b = this.E[t * 3 + 2]; if (b >= 0 && this.E[b * 3 + 2] != t) { this.dividir(b, ahora); b = this.E[t * 3 + 2]; }
    const m = this.medio(this.V[t * 3 + 1], this.V[t * 3 + 2], ahora, this.L[t] + 1), c = this.uno(t, m); if (b < 0) { this.nuevos.push(c, c + 1); return; } const d = this.uno(b, m); this.E[c * 3 + 1] = d + 1; this.E[d * 3 + 3] = c; this.E[c * 3 + 3] = d; this.E[d * 3 + 1] = c + 1; this.nuevos.push(c, c + 1, d, d + 1);
  }
  /** rehace la malla. `quiere(t)` = ¿este triángulo se divide? */
  armar(quiere, ahora) { const g = this.partes(quiere, ahora); let r; do r = g.next(); while (!r.done); return r.value; }
  /** lo mismo, de a partes: cada 256 triángulos deja seguir a otro. Lo que se ve no cambia hasta que termina */
  *partes(quiere: any, ahora: number): any {
    this.limpia(); this.nuevos = []; const S = this.pila, ya = this.ya; ya.fill(0); let n = 0; for (let i = 0; i < this.raiz.length; i++) S[n++] = i; let lleno = false, k = 0;
    while (n) { if ((++k & 255) == 0) yield; const t = S[--n]; if (ya[t]) continue; if (this.H[t] < 0) { if (this.nt > this.maxT - 400 || this.nv > this.maxV - 400) { lleno = true; continue; } if (!quiere(t)) continue; this.dividir(t, ahora); } ya[t] = 1; S[n++] = this.H[t]; S[n++] = this.H[t] + 1; for (const x of this.nuevos) if (n < S.length - 8) S[n++] = x; this.nuevos.length = 0; }
    return lleno;
  }
  hojas(I) { let n = 0; for (let t = 0; t < this.nt; t++) if (this.H[t] < 0) { I[n++] = this.V[t * 3]; I[n++] = this.V[t * 3 + 1]; I[n++] = this.V[t * 3 + 2]; } return n; }
  /** prueba: en una superficie cerrada cada arista la usan exactamente dos triángulos */
  grietas() { const m = new Map(), I = new Uint32Array(this.maxT * 3), n = this.hojas(I); for (let i = 0; i < n; i += 3) for (const [a, b] of [[I[i], I[i + 1]], [I[i + 1], I[i + 2]], [I[i + 2], I[i]]]) { const k = Math.min(a, b) * 1048576 + Math.max(a, b); m.set(k, (m.get(k) || 0) + 1); } let mal = 0; m.forEach(v => { if (v != 2) mal++; }); const vs = new Set(I.subarray(0, n)).size; return { mal, triangulos: n / 3, vertices: vs, euler: vs - m.size + n / 3 }; }
}
// ---- el ruido: la misma tabla para la placa y para medir el suelo
const tabla = () => { const n = 64, v = new Float32Array(n * n), d = new Float32Array(n * n * 4); let s = 20261227; for (let i = 0; i < v.length; i++) { s = (s * 48271) % 2147483647; v[i] = s / 2147483647; } for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { const X = (x + 1) % n, Y = (y + 1) % n; d.set([v[y * n + x], v[y * n + X], v[Y * n + x], v[Y * n + X]], (y * n + x) * 4); } const t = new THREE.DataTexture(d, n, n, THREE.RGBAFormat, THREE.FloatType); t.minFilter = t.magFilter = THREE.NearestFilter; t.needsUpdate = true; return t; };
const TERRENO = (NP: number) => `precision highp float; ${COSTA} uniform sampler2D tR; uniform float uTipo, uRel, uRed, uCol; uniform vec4 uP[${NP}]; uniform vec4 uQ[${NP}];
/* EL RELIEVE DEL BOSQUE ES EL DEL PLANETA (FCA 29-dic-2026): alrededor de donde está parado, la altura sale de la misma textura que usan el pasto y las raíces. uBo = (sí o no, ancho de la textura, radio en metros, a cuántos radios está el suelo) · uBoA = ancho del bosque · uMarco = del planeta al bosque */
uniform sampler2D tBo; uniform vec4 uBo; uniform float uBoA, uBoC; uniform mat3 uMarco;
float alB(vec2 m) { vec2 u = (vec2(m.x, -m.y) / uBo.y + 0.5) * 256.0 - 0.5, i = floor(u), f = u - i, e = vec2(1.0 / 256.0, 0.0); i = (i + 0.5) / 256.0; float r = length(m), k = min(0.9, r * uBoC);
  return mix(mix(texture2D(tBo, i).r, texture2D(tBo, i + e.xy).r, f.x), mix(texture2D(tBo, i + e.yx).r, texture2D(tBo, i + e.xx).r, f.x), f.y) - (1.0 - sqrt(1.0 - k * k)) / uBoC * smoothstep(9.0, 26.0, r); }
/** x, z = metros desde el centro del bosque · y = altura, en radios · w = cuánto manda el bosque */
vec4 bosque(vec3 d) { vec3 q = uMarco * d; if (uBo.x < 0.5 || q.y < 0.8) return vec4(0.0); q.xz /= q.y; float R = uBo.z * uBo.w; vec2 m = q.xz * R; float l = length(m) / uBoA; if (l > 0.56) return vec4(0.0); float H = alB(m); m = q.xz * (R + H); H = alB(m); m = q.xz * (R + H);
  return vec4(m.x, length(vec3(m.x, R + H, m.y)) / uBo.z - 1.0, m.y, 1.0 - smoothstep(0.41, 0.54, l)); }
/** ruido 3D: x = valor 0..1, yzw = hacia dónde sube */
vec4 no(vec3 x) { x += 40.0; vec3 i = floor(x), f = x - i, u = f * f * f * (f * (f * 6.0 - 15.0) + 10.0), du = 30.0 * f * f * (f * (f - 2.0) + 1.0); vec2 p = i.xy + i.z * vec2(37.0, 17.0), q = p + vec2(37.0, 17.0); vec4 A = texture2D(tR, (mod(p, 64.0) + 0.5) / 64.0), B = texture2D(tR, (mod(q, 64.0) + 0.5) / 64.0);
  float a = A.r, b = A.g, c = A.b, d = A.a, e = B.r, g = B.g, h = B.b, k = B.a, k1 = b - a, k2 = c - a, k3 = e - a, k4 = a - b - c + d, k5 = a - c - e + h, k6 = a - b - e + g, k7 = -a + b + c - d + e - g - h + k;
  return vec4(a + k1 * u.x + k2 * u.y + k3 * u.z + k4 * u.x * u.y + k5 * u.y * u.z + k6 * u.z * u.x + k7 * u.x * u.y * u.z, du * vec3(k1 + k4 * u.y + k6 * u.z + k7 * u.y * u.z, k2 + k5 * u.z + k4 * u.x + k7 * u.z * u.x, k3 + k6 * u.x + k5 * u.y + k7 * u.x * u.y)); }
vec4 por(vec4 a, vec4 b) { return vec4(a.x * b.x, a.x * b.yzw + b.x * a.yzw); }
vec4 suave4(float a, float b, vec4 v) { float t = clamp((v.x - a) / (b - a), 0.0, 1.0); return vec4(t * t * (3.0 - 2.0 * t), v.yzw * 6.0 * t * (1.0 - t) / (b - a)); }
/** octavas: cada una es una escala más fina; las que no entran en un punto de la imagen (px) se apagan solas */
vec4 oct(vec3 p, float f, float px, int n) { vec4 s = vec4(0.0); float a = 0.5; for (int i = 0; i < 14; i++) { if (i >= n) break; float w = a * smoothstep(1.2, 0.4, px * f); if (w <= 0.0) break; vec4 r = no(p * f + float(i) * 3.7); s += w * vec4(r.x - 0.5, r.yzw * f); a *= 0.5; f *= 2.03; } return s; }
vec4 crestas(vec3 p, float f, float px, int n) { vec4 s = vec4(0.0), an = vec4(1.0, 0.0, 0.0, 0.0); float a = 0.5; for (int i = 0; i < 13; i++) { if (i >= n) break; float w = a * smoothstep(1.2, 0.4, px * f); if (w <= 0.0) break; vec4 r = no(p * f + float(i) * 5.1); float q = 2.0 * r.x - 1.0, g = 1.0 - abs(q); r = vec4(g * g, -4.0 * g * sign(q) * f * r.yzw); r = por(r, an); s += w * r; an = vec4(clamp(r.x * 1.6, 0.0, 1.0), r.yzw * 1.6 * step(r.x * 1.6, 1.0)); a *= 0.5; f *= 2.07; } return s; }
vec4 crater(vec3 p, float f, float am) { vec3 x = p * f + 20.0, i = floor(x), fr = x - i; vec4 s = vec4(0.0); for (int k = 0; k < 8; k++) { vec3 o = vec3(mod(float(k), 2.0), mod(floor(float(k) / 2.0), 2.0), floor(float(k) / 4.0)); o = mix(o - 1.0, o, step(0.5, fr)); vec3 c = i + o; vec4 h = texture2D(tR, (mod(c.xy + c.z * vec2(37.0, 17.0), 64.0) + 0.5) / 64.0); vec3 d = fr - o - 0.3 - 0.4 * h.rgb; float ra = 0.12 + 0.24 * h.a * h.a, l = length(d) / ra; if (l > 1.6) continue; float z, dz; if (l < 1.0) { z = 1.3 * l * l - 0.9; dz = 2.6 * l; } else { float t = (1.6 - l) / 0.6; z = 0.4 * t * t * t; dz = -2.0 * t * t; } s += am * ra * vec4(z, dz * f / ra * d / (length(d) + 1e-5)); } return s; }
/** la altura del planeta en la dirección p, y hacia dónde sube */
float delBosque = 0.0;   // cuánto manda el bosque en el último punto que se midió
vec4 altura(vec3 p, float px) {
  vec4 B = bosque(normalize(p)); delBosque = B.w; if (B.w > 0.999) return vec4(B.y, 0.0, 0.0, 0.0); vec4 h; if (uTipo > 2.5) { h = 0.12 * crestas(p, 1.7, px, 12); h.x -= 0.02; }
  else if (uTipo > 1.5) h = 0.02 * oct(p, 2.0, px, 12) + crater(p, 2.2, 0.10) + crater(p, 5.0, 0.055) + (px * 14.0 < 1.0 ? crater(p, 13.0, 0.022) : vec4(0.0)) + (px * 40.0 < 1.0 ? crater(p, 37.0, 0.008) : vec4(0.0));
  else { vec4 c, al = vec4(0.0);
    if (uTipo > 0.5) { if (uCosta > 0.5) { c = 0.42 * costa(p, al); if (c.x > -0.40) c += 0.10 * oct(p, 11.0, px, 9); } else c = vec4(-0.3, 0.0, 0.0, 0.0); } else { c = vec4(-0.42, 0.0, 0.0, 0.0); for (int i = 0; i < ${NP}; i++) { vec3 d = p - uP[i].xyz; float w = uP[i].w, g = exp(-dot(d, d) / (w * w)); c += vec4(g, -2.0 * g * d / (w * w)) * 0.72; } c += 0.55 * oct(p, 3.1, px, 11); }
    vec4 m; if (uTipo > 0.5) { if (al.x < 0.0005) h = (c.x < 0.0 ? 0.055 : 0.022) * c; else { m = crestas(p, 14.0, px, 10); m.x += 0.62; h = c.x < 0.0 ? 0.055 * c : 0.022 * c + 0.070 * por(al, m); } }   // en el mar no hay montañas que calcular else { m = por(suave4(0.03, 0.24, c), crestas(p, 5.0, px, 11)); h = 0.055 * c + 0.075 * m; }
    if (uTipo < 0.5) for (int i = 0; i < ${NP}; i++) { vec3 d = p - uP[i].xyz; float w = uP[i].w * 0.42, g = exp(-dot(d, d) / (w * w)) * uQ[i].x; h += vec4(g, -2.0 * g * d / (w * w)) * (0.65 + m.x); } }
  h *= uRel; return B.w > 0.0 ? vec4(mix(h.x, B.y, B.w), h.yzw * (1.0 - B.w) * step(0.0, h.x)) : h; }
vec3 forma(vec3 P, float px) { vec3 d = normalize(P); float h = altura(d, px).x; if (uTipo < 1.5) h = max(h, 0.0); return mix(P * 1.25, d, uRed) * (1.0 + h); }
`;
const VS = (T: string) => T + `uniform float uT, uPx, uPunto; uniform vec3 uOjo; attribute vec3 A, B; attribute vec2 n; varying vec3 vP, vW; varying float nace;
void main() { float k = clamp((uT - n.x) / 0.7, 0.0, 1.0); k = k * k * (3.0 - 2.0 * k); nace = 1.0 - k; vec3 P = position; vP = P; float px = max(1e-6, distance(uOjo, normalize(P)) * uPx); vec3 w = forma(P, px); if (k < 1.0) w = mix(0.5 * (forma(A, px) + forma(B, px)), w, k);   // nace en el medio de sus dos madres y va a su lugar
  vW = w; gl_Position = projectionMatrix * modelViewMatrix * vec4(w, 1.0); gl_Position.z = min(gl_Position.z, gl_Position.w * 0.99999);   // más lejos de lo que alcanza la cámara también se ve
  gl_PointSize = uPunto * mix(1.0, 2.6, nace) * clamp(2.6 - 0.10 * n.y, 0.7, 2.6); }`;
const FS = (T: string, NP: number) => T + `uniform sampler2D tColor; uniform float uColor; uniform float uPx, uVer, uK, uRe, uCada, uOrg, uVerde, uBru, uLuces; uniform vec3 uHori; uniform vec3 uSol, uOjo, uCurva; uniform vec4 uClaro; varying vec3 vP, vW; varying float nace;
void main() {
  vec3 d = normalize(vP), V = uOjo - vW; float l = length(V); V /= l; if (uVer > 1.5) { vec2 q = gl_PointCoord - 0.5; if (dot(q, q) > 0.25) discard; }
  vec4 h = altura(d, max(1e-7, l * uPx)); bool mar = uTipo < 1.5 && h.x < 0.0; vec3 g = h.yzw - d * dot(h.yzw, d), N0 = d; if (uRed < 0.985) { N0 = normalize(cross(dFdx(vW), dFdy(vW))); if (dot(N0, d) < 0.0) N0 = -N0; N0 = normalize(mix(N0, d, smoothstep(0.75, 0.985, uRed))); }
  vec3 N = mar ? N0 : normalize(N0 - g / (1.0 + h.x)); float pen = 1.0 - clamp(dot(N, d), 0.0, 1.0), a = h.x / max(0.001, uRel), v = no(d * 9.0).x * 0.6 + no(d * 60.0).x * 0.4; vec3 c;
  if (uTipo > 2.5) c = mix(mix(vec3(0.16, 0.07, 0.06), vec3(0.52, 0.24, 0.13), smoothstep(-0.01, 0.045, a)), vec3(0.93, 0.78, 0.58), smoothstep(0.045, 0.10, a)) * (0.75 + 0.5 * v);
  else if (uTipo > 1.5) c = mix(vec3(0.17, 0.165, 0.16), vec3(0.47, 0.45, 0.42), smoothstep(-0.02, 0.016, a) * 0.7 + 0.3 * v);
  else if (mar) c = mix(vec3(0.010, 0.035, 0.085), vec3(0.03, 0.21, 0.26), smoothstep(-0.012, 0.0, a));
  else { c = mix(vec3(0.42, 0.37, 0.22), mix(vec3(0.075, 0.15, 0.045), vec3(0.17, 0.21, 0.07), v), smoothstep(0.0006, 0.003, a)); c = mix(c, vec3(0.25, 0.22, 0.19) * (0.7 + 0.6 * v), max(smoothstep(0.10, 0.30, pen), 0.7 * smoothstep(uTipo < 0.5 ? 0.07 : 0.03, uTipo < 0.5 ? 0.11 : 0.05, a))); c = mix(c, vec3(0.86, 0.89, 0.92), smoothstep(uTipo < 0.5 ? 0.115 : 0.055, uTipo < 0.5 ? 0.15 : 0.075, a + 0.02 * (v - 0.5)) * (1.0 - smoothstep(0.25, 0.5, pen))); }
  if (uTipo > 0.5 && uTipo < 1.5 && uColor > 0.5 && !mar) {   // la Tierra: el color que se ve desde el satélite; el ruido sólo lo hace menos parejo, y en las pendientes asoma la piedra
    vec3 k = pow(texture2D(tColor, vec2(atan(d.x, d.z) / 6.2831853 + 0.5, 0.5 + asin(clamp(d.y, -1.0, 1.0)) / 3.14159265)).rgb, vec3(1.75)) * 1.15 * (0.72 + 0.56 * v); c = mix(mix(k, c, 0.35 * smoothstep(0.12, 0.35, pen)), c, 0.8 * smoothstep(0.055, 0.075, a)); }
  if (uTipo < 0.5 && uCol > -0.5 && !mar) { float s = 0.0, w = 0.0; for (int i = 0; i < ${NP}; i++) { vec3 e = d - uP[i].xyz; float k = exp(-dot(e, e) / (uP[i].w * uP[i].w)); w += k; s += k * uQ[i].y; } s /= max(1e-4, w); vec3 t = mix(vec3(0.20, 0.24, 0.34), mix(vec3(0.80, 0.25, 0.32), vec3(1.0, 0.82, 0.35), smoothstep(0.4, 1.0, s)), smoothstep(0.0, 0.45, s)); c = t * (0.35 + 0.55 * dot(c, vec3(1.2)) + 0.25 * v); }
  if (delBosque > 0.0 && uTipo > 0.5 && uTipo < 1.5 && !mar) c = mix(c, mix(vec3(0.050, 0.090, 0.040), vec3(0.150, 0.170, 0.065), v) * 0.8, smoothstep(0.0, 0.5, delBosque));   // donde el bosque ganó tierra al mar, el satélite no tiene color: va el del bosque, también de lejos
  if (uVerde > 0.0 && uClaro.w > 0.0) { float r = acos(clamp(dot(d, uClaro.xyz), -1.0, 1.0)) / uClaro.w; r += 0.5 * (v - 0.5); if (r < 1.0) mar = false; if (!mar) c = mix(c, mix(vec3(0.050, 0.090, 0.040), vec3(0.150, 0.170, 0.065), v) * 0.8, uVerde * (1.0 - smoothstep(1.0, 1.55, r))); }   // el campo del bosque sigue en el planeta, y se va perdiendo
  float s = dot(N, uSol), luz = max(0.0, s) * smoothstep(-0.12, 0.10, dot(d, uSol)); vec3 col = c * (vec3(2.7, 2.5, 2.2) * luz + vec3(0.10, 0.13, 0.19));
  if (mar) col += vec3(1.0, 0.85, 0.6) * pow(max(0.0, dot(normalize(uSol + V), N0)), 420.0) * 0.6 * luz; bool aire = uTipo < 1.5 || uTipo > 2.5; vec3 ca = uTipo > 2.5 ? vec3(0.75, 0.42, 0.26) : vec3(0.28, 0.48, 0.85);
  if (aire) { float dia = smoothstep(-0.25, 0.35, dot(d, uSol)), bo = pow(1.0 - max(0.0, dot(d, V)), 3.0); col = mix(col, ca * dia, max(0.55 * bo, 0.65 * (1.0 - exp(-l * 1.6)) * smoothstep(0.6, 0.0, length(uOjo) - 1.0))); }
  if (uVer > 0.5) { col = mix(c * 2.0 + 0.10, vec3(1.0, 0.85, 0.5), 0.75 * nace) * (0.35 + 0.65 * smoothstep(-0.3, 0.6, dot(d, uSol))); gl_FragColor = vec4(col, uK); return; }
  col = pow(col / (1.0 + 0.32 * col), vec3(0.80));
  if (uRe < 0.999) {   // EL MISMO DIBUJO QUE EL RELIEVE DEL BOSQUE (FCA #218: «que puedan convivir el render del planeta con este mismo render de este relieve»): curvas de nivel, orgánicas, y nada más. uClaro = el pedazo que ya dibuja el bosque
    float on = no(d * 16.0).x * 0.6 + no(d * 41.0 + 7.0).x * 0.4, ti = uTipo > 0.5 && uTipo < 1.5 ? 1.0 : 0.0, e = (h.x + uOrg * uCada * mix(2.4, 0.5, ti) * (on - 0.5)) / uCada, f = max(fwidth(e), 1e-5), nv = max(0.0, log2(f * 7.0)), e2 = exp2(floor(nv)), pa = fract(nv), go = mix(1.0, 0.5 + 3.2 * pow(no(d * 30.0 + 3.0).x, 2.0), uOrg);
    e /= e2; f /= e2; float di = abs(fract(e - 0.5) - 0.5), d2 = abs(fract(e * 0.5 - 0.5) - 0.5), li = mix(1.0 - smoothstep(go * 0.5, go * 0.5 + 1.0, di / f), 1.0 - smoothstep(go * 0.5, go * 0.5 + 1.0, d2 / (f * 0.5)), pa), hu = uClaro.w > 0.0 ? smoothstep(0.78, 1.0, acos(clamp(dot(d, uClaro.xyz), -1.0, 1.0)) / uClaro.w) : 1.0;
    if (ti > 0.5) { float o = 1.0 - smoothstep(1.0, 2.4, abs(h.x) / max(fwidth(h.x), 1e-6)); li = mar ? o * 1.3 : max(li * 0.7, o * 1.3); if (mar) di = 9.0; }   // la Tierra: el mar liso y la costa marcada, para reconocerla
    col = mix(uCurva * (li * 0.75 + exp(-di * 9.0) * 0.10 * uOrg) * hu * (0.35 + 0.65 * smoothstep(0.0, 0.5, dot(d, V))), col, smoothstep(0.0, 0.8, uRe)); }
  if (uLuces > 0.0 && uTipo > 0.5 && uTipo < 1.5) for (int i = 0; i < ${NP}; i++) { if (uQ[i].z < 0.5) continue; vec3 e = d - uP[i].xyz; float r = 0.014 + 0.09 * uQ[i].x, k = dot(e, e) / (r * r); col += uLuces * vec3(1.0, 0.72, 0.30) * (exp(-k * 9.0) + 0.45 * exp(-k)); }   // cada proyecto, una luz en su lugar
  if (uBru > 0.0) col = mix(uHori, col, exp(-max(0.0, l * uBo.z * 0.8 - 6.0) * uBru));   // la misma bruma que el bosque
  gl_FragColor = vec4(col, uK); }`;
/** el suelo del bosque, sobre los mismos triángulos */
const SUELO_VS = (T: string) => T + `uniform float uT, uPx; uniform vec3 uOjo; attribute vec3 A, B; attribute vec2 n; varying vec2 w; varying float z;
void main() { float k = clamp((uT - n.x) / 0.7, 0.0, 1.0); k = k * k * (3.0 - 2.0 * k); vec3 P = position; float px = max(1e-6, distance(uOjo, normalize(P)) * uPx); vec3 v = forma(P, px); if (k < 1.0) v = mix(0.5 * (forma(A, px) + forma(B, px)), v, k);
  vec4 b = bosque(normalize(v)); w = vec2(b.x, -b.z) / uBoA; vec4 q = modelViewMatrix * vec4(v, 1.0); z = -q.z; gl_Position = b.w > 0.0 ? projectionMatrix * q : vec4(2.0, 2.0, 2.0, 1.0); }`;
const BASES = ["icosaedro", "octaedro", "cubo"], V3 = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z), HALO_FS = "precision highp float;uniform vec3 uOjo,uSol,c;varying vec3 w;void main(){vec3 d=normalize(w-uOjo);float b=dot(uOjo,d);vec3 q=uOjo-b*d;float r=length(q),h=exp(-max(0.,r-1.)*26.);float den=1.-smoothstep(1.12,1.32,length(uOjo));vec3 z=normalize(uOjo);float al=max(0.,dot(d,z));h=mix(h,.55+.75*exp(-al*5.),den);float s=smoothstep(-.35,.5,mix(dot(normalize(q),uSol),dot(z,uSol),den));gl_FragColor=vec4(c*h*s*.85,1.);}";
/** borra la profundidad. Si lo último que se dibujó no la escribía, la placa ignora el borrado: en el casco quedaba un ojo sin tapar */
const limpia = (R: any) => { R.state.buffers.depth.setMask(true); R.clearDepth(); };
export interface moIsla { alto: number; color: number; }
/** el planeta, de radio 1, en `grupo`. Quien lo usa le dice cada cuadro desde dónde se lo mira */
export class Planeta {
  grupo: any = new THREE.Group(); G: Geodesica; U: any; lugares: any[] = []; info: any = null; private piso = 1; private t = 0; private cielo: any = null; peor = 0; listas = 0;
  tipo = 0; dibujo = 0; base = 0; generaciones = 26; detalle = true; tope = 66000; ms = 3;
  private I: Uint32Array; private IL: Uint32Array; private n2: Float32Array; private a: any = {}; private M: any[]; private negro: any; private halo: any; private encima: any; private hace: any = null; private enPlaca = 0; private umbral = 1; private otra = false; private k = ""; private ult = V3(9, 9, 9); private ultT = 0; private ojo = V3(0, 0, 3); private medir: any = null;
  constructor(public islas: moIsla[], cabe = 260000) {
    const NP = Math.max(1, islas.length), T = TERRENO(NP), G = this.G = new Geodesica(BASES[0], cabe, cabe * 2), t = tabla();
    const lc = { value: 0 }, lk = { value: 0 }; this.U = { tCosta: { value: costas(lc) }, uCosta: lc, tColor: { value: colores(lk) }, uColor: lk, tR: { value: t }, uTipo: { value: 0 }, uRel: { value: 1 }, uRed: { value: 1 }, uCol: { value: -1 }, uP: { value: [] }, uQ: { value: [] }, uT: { value: 0 }, uPx: { value: .001 }, uSol: { value: V3(.55, .45, .7).normalize() }, uVer: { value: 0 }, uOjo: { value: this.ojo }, uPunto: { value: 2 }, uK: { value: 1 }, uRe: { value: 1 }, uCada: { value: .008 }, uOrg: { value: 1 }, uCurva: { value: V3(.3, .8, .75) }, uClaro: { value: new THREE.Vector4(0, 1, 0, 0) }, uVerde: { value: 0 }, uBru: { value: 0 }, uLuces: { value: 1 }, uHori: { value: V3(0, 0, 0) }, tBo: { value: null }, uBo: { value: new THREE.Vector4(0, 60, 110, 1) }, uBoA: { value: 60 }, uBoC: { value: 1 / 110 }, uMarco: { value: new THREE.Matrix3() } };
    this.I = new Uint32Array(G.maxT * 3); this.IL = new Uint32Array(G.maxT * 3); this.n2 = new Float32Array(G.maxV * 2);
    const din = (x: any) => { x.setUsage(THREE.DynamicDrawUsage); return x; }, AB = din(new THREE.InterleavedBuffer(G.M, 6)), A: any = this.a = { P: din(new THREE.BufferAttribute(G.P, 3)), N: din(new THREE.BufferAttribute(this.n2, 2)), AB, i: [this.I, this.IL, new Uint32Array(G.maxV)].map((x) => din(new THREE.BufferAttribute(x, 1))) };
    const con = (i: any) => { const g = new THREE.BufferGeometry(); g.setAttribute("position", A.P); g.setAttribute("n", A.N); g.setAttribute("A", new THREE.InterleavedBufferAttribute(AB, 3, 0)); g.setAttribute("B", new THREE.InterleavedBufferAttribute(AB, 3, 3)); g.setIndex(i); g.setDrawRange(0, 0); return g; };
    const m = new THREE.ShaderMaterial({ uniforms: this.U, vertexShader: VS(T), fragmentShader: FS(T, NP), extensions: { derivatives: true } as any }); this.M = [new THREE.Mesh(con(A.i[0]), m), new THREE.LineSegments(con(A.i[1]), m), new THREE.Points(con(A.i[2]), m)];
    this.negro = new THREE.Mesh(this.M[0].geometry, new THREE.ShaderMaterial({ uniforms: this.U, vertexShader: VS(T), fragmentShader: "void main(){gl_FragColor=vec4(0.02,0.03,0.045,1.);}", polygonOffset: true, polygonOffsetFactor: 2, polygonOffsetUnits: 2 })); this.negro.renderOrder = -1;   // tapa lo de atrás cuando se ve la red
    this.todo = con(A.i[0]); this.T = T; this.con = con; this.encima = new THREE.Mesh(this.todo, new THREE.ShaderMaterial({ uniforms: Object.assign({}, this.U, { uK: { value: 0 }, uClaro: { value: new THREE.Vector4(0, 1, 0, 0) }, uVerde: { value: 0 } }), vertexShader: VS(T), fragmentShader: FS(T, NP), extensions: { derivatives: true } as any, transparent: true })); this.encima.renderOrder = 19; this.encima.visible = false; this.encima.onBeforeRender = limpia;
    this.halo = new THREE.Mesh(new THREE.SphereBufferGeometry(1.4, 96, 64), new THREE.ShaderMaterial({ side: THREE.BackSide, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: Object.assign({}, this.U, { c: { value: V3(.3, .5, .95) } }), vertexShader: "varying vec3 w;void main(){w=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);gl_Position.z=min(gl_Position.z,gl_Position.w*.99999);}", fragmentShader: HALO_FS }));
    for (const x of this.M.concat(this.negro, this.halo, this.encima)) { x.frustumCulled = false; this.grupo.add(x); } this.setIslas(islas);
    const u = Object.assign({}, this.U, { p: { value: V3(0, 1, 0) } }), q = new THREE.Mesh(new THREE.PlaneBufferGeometry(2, 2), new THREE.ShaderMaterial({ depthTest: false, uniforms: u, vertexShader: "void main(){gl_Position=vec4(position.xy,0.,1.);}", fragmentShader: T + "uniform vec3 p;void main(){gl_FragColor=vec4(length(forma(p,1e-5)),0.,0.,1.);}" })); q.frustumCulled = false; const e = new THREE.Scene(); e.add(q); this.medir = { e, u, q, c: new THREE.Camera(), b: new Float32Array(4), rt: new THREE.WebGLRenderTarget(1, 1, { type: THREE.FloatType, depthBuffer: false }) };
  }
  /** alto y color de cada isla, de 0 a 1. La cantidad no cambia: para otra cantidad, otro Planeta */
  setIslas(L: moIsla[], donde: any[] = null) {   // `donde` = el lugar de cada una (la Tierra); sin eso, repartidas
    const n = L.length; this.islas = L; this.lugares = donde ? donde : L.map((_, i) => { const y = .72 - 1.44 * (i + .5) / n, a = i * 2.39996 + .5, q = Math.sqrt(1 - y * y); return V3(q * Math.cos(a), y, q * Math.sin(a)); });
    this.U.uP.value = n ? this.lugares.map((v, i) => new THREE.Vector4(v.x, v.y, v.z, .30 + .16 * Math.sqrt(L[i].alto))) : [new THREE.Vector4(0, 1, 0, .01)]; this.U.uQ.value = n ? L.map((x) => new THREE.Vector4(.115 * Math.sqrt(x.alto), x.color, donde ? 1 : 0, 0)) : [new THREE.Vector4()];
  }
  /** radio del suelo en la dirección `d`: la misma cuenta que dibuja, leyendo un punto de la placa */
  suelo(R: any, d: any): number { const m = this.medir, v = R.getRenderTarget(); m.u.p.value.copy(d); R.setRenderTarget(m.rt); R.render(m.e, m.c); R.readRenderTargetPixels(m.rt, 0, 0, 1, 1, m.b); R.setRenderTarget(v); return m.b[0]; }
  /** `k` = cuánto se ve, sobre lo que ya está dibujado: 1 = macizo, y entonces va primero, como cualquier cuerpo */
  fundir(k: number) {
    this.bajo = false; if (this.encima) this.encima.visible = false;
    this.U.uK.value = this.k1 = k; const t = k < 1; for (const m of this.M.concat(this.negro)) { m.material.transparent = t; m.renderOrder = (t ? 19 : -1000) - (m == this.negro ? 1 : 0) * .1; if (!m.userData.f) { m.userData.f = 1; m.onBeforeRender = (R: any) => { if (this.k1 < 1 && m == this.M[this.dibujo]) limpia(R); }; } } this.halo.renderOrder = t ? 19.1 : -50; this.grupo.visible = k > 0;
  }
  private k1 = 1; private todo: any = null; private T = ""; private con: any; private suelos: any[] = null; private cerca: any = null; private corte = [0, 0, 0]; private ultSi = false; /** cuánto aire se ve en el borde */ aire = 1; /** ya hay triángulos para el suelo del bosque */ get listoSuelo(): boolean { return this.corte[1] > 0; }
  /** el suelo del bosque lo dibuja esta misma malla. `piso` = el de Partículas Fractales (sus uniformes y sus dos materiales) · `si` = ahora */
  bosque(piso: any, si: boolean) {
    if (si && (!this.suelos || this.suelos[0].userData.de != piso)) { if (this.suelos) for (const x of this.suelos) { this.grupo.remove(x); x.material.dispose(); } if (!this.cerca) this.cerca = this.con(this.a.i[0]); const u = Object.assign({}, this.U, piso.U), VSs = SUELO_VS(this.T), m = (f: string, x: any) => new THREE.Mesh(this.cerca, new THREE.ShaderMaterial(Object.assign({ vertexShader: VSs, fragmentShader: f, uniforms: u, transparent: true, depthTest: true }, x)));
      this.suelos = [m(piso.tierra, { depthWrite: true }), m(piso.piel, { depthWrite: false, blending: THREE.AdditiveBlending, extensions: { derivatives: true } })]; this.suelos.forEach((x, i) => { x.renderOrder = [-19, -11][i]; x.frustumCulled = false; x.name = "suelo-planeta"; x.userData.de = piso; this.grupo.add(x); }); }
    if (this.suelos) { const ve = piso && piso.ve || [true, false]; this.suelos.forEach((x, i) => x.visible = si && ve[i] && this.dibujo == 0); } this.rangos(si && !!piso && !!piso.macizo);   // en líneas de nivel el planeta va entero: es lo oscuro que tapa lo de atrás, y las líneas van encima
  }
  /** adentro sólo se ve el bosque; en el borde, los dos; afuera, sólo el planeta */
  private rangos(si: boolean) { const c = this.corte, d = si && this.dibujo == 0 ? c[0] : 0; this.ultSi = si; this.M[0].geometry.setDrawRange(d, c[2] - d); this.todo.setDrawRange(0, c[2]); if (this.cerca) this.cerca.setDrawRange(0, c[1]); }
  /** el planeta DEBAJO de lo que ya hay (`k` = cuánto se ve) y, más arriba, también por encima (`tapa` = cuánto lo cubre). Con tapa 1 es el único cuerpo */
  /** `mismo` = el planeta y el bosque están en el mismo mundo y a la misma escala: su profundidad vale, y tapa las nubes que están detrás de una loma */
  debajo(k: number, tapa: number, mismo = false) {
    if (tapa >= 1) { this.fundir(1); this.encima.visible = false; return; } this.fundir(k); for (const m of this.M.concat(this.negro)) { m.renderOrder = -58 - (m == this.negro ? 1 : 0) * .1; m.onBeforeRender = () => {}; m.userData.f = 0; m.onAfterRender = (R: any) => { if (this.bajo) limpia(R); }; m.material.transparent = true; m.material.polygonOffset = mismo; m.material.polygonOffsetFactor = 1.5; m.material.polygonOffsetUnits = 4; } this.bajo = !mismo; this.halo.renderOrder = -59;   // el aire, detrás: el cuerpo lo tapa
    this.encima.visible = tapa > .001; this.encima.material.uniforms.uK.value = tapa;
  }
  private bajo = false;
  /** las estrellas, alrededor del ojo `o` y no del planeta. `l` = a cuántos radios · `v` = cuánto se ven */
  alrededor(o: any, l: number, v: number) { if (!this.cielo) return; this.cielo.position.copy(o); this.cielo.scale.setScalar(l / 90); this.cielo.visible = v > .01; this.cielo.material.transparent = true; this.cielo.material.opacity = v; this.cielo.renderOrder = -55; }
  /** las estrellas de fondo, cuando no las pone mirar() */
  conCielo(si: boolean) { if (!this.cielo) this.cielo = this.estrellas(); this.cielo.visible = si; }
  private estrellas(): any { const p: number[] = [], a = ((s) => () => (s = s * 16807 % 2147483647) / 2147483647)(7); for (let i = 0; i < 1400; i++) { const z = a() * 2 - 1, t = a() * 6.283, q = Math.sqrt(1 - z * z); p.push(q * Math.cos(t) * 90, z * 90, q * Math.sin(t) * 90); } const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.BufferAttribute(new Float32Array(p), 3)); const e = new THREE.Points(g, new THREE.PointsMaterial({ color: 0x8fa3b5, size: 1.3, sizeAttenuation: false, depthWrite: false })); e.name = "estrellas"; this.grupo.add(e); return e; }
  /** la cámara a `h` radios sobre la dirección `d`, con `no` = hacia dónde es adelante. Arriba mira al centro; al bajar levanta la vista hacia el horizonte. `al` = alto de la imagen */
  mirar(R: any, c: any, d: any, no: any, h: number, dt: number, al: number) {
    const q = h < 1 ? this.suelo(R, d) : 1; this.piso += (q - this.piso) * Math.min(1, dt * 7); if (this.piso + h < q + .002) this.piso = q + .002 - h; const ojo = d.clone().multiplyScalar(this.piso + h), k = 1 - Math.min(1, Math.max(0, (h - .02) / .5)), b = k * k * (3 - 2 * k) * 1.27, U = this.U, pr = R.getPixelRatio();
    c.near = Math.max(.0004, h * .12); c.position.copy(ojo); c.up.copy(no).multiplyScalar(Math.cos(b)).addScaledVector(d, Math.sin(b)); c.lookAt(ojo.clone().addScaledVector(d, -Math.cos(b)).addScaledVector(no, Math.sin(b))); c.updateProjectionMatrix(); c.updateMatrixWorld(true);
    U.uSol.value.copy(d).multiplyScalar(.75).add(no.clone().cross(d).multiplyScalar(.55)).addScaledVector(no, .4 - .75 * b).normalize(); U.uPunto.value = 2.3 * pr; if (!this.cielo) this.cielo = this.estrellas(); this.cielo.visible = h > .2 || this.tipo == 2; this.t += dt; this.cuadro(ojo, 2 * Math.tan(c.fov * Math.PI / 360) / (al * pr), h, this.piso, this.t);
  }
  /** cada cuadro. `ojo` = desde dónde se mira, en radios · `px` = cuánto mide un punto de la imagen a distancia 1 · `alto` = altura sobre el suelo */
  cuadro(ojo: any, px: number, alto: number, piso: number, t: number) {
    const U = this.U; this.ojo.copy(ojo); U.uPx.value = px; U.uT.value = t; U.uTipo.value = this.tipo; U.uVer.value = this.dibujo; this.M.forEach((m, i) => m.visible = i == this.dibujo); this.negro.visible = this.dibujo > 0;
    this.halo.visible = this.tipo != 2 && U.uRed.value > .97 && this.generaciones > 5; const c = this.halo.material.uniforms.c.value; if (this.tipo == 3) c.set(.85, .45, .25); else c.set(.3, .5, .95); if (this.k1 < 1) c.multiplyScalar(this.bajo ? this.k1 ** 4 : this.k1); c.multiplyScalar(this.aire);
    if (this.G.base != BASES[this.base]) { this.hace = null; this.enPlaca = 0; this.umbral = 1; this.G.sembrar(BASES[this.base]); }
    const k = [this.base, this.dibujo, Math.round(this.generaciones), this.detalle, U.uRed.value, this.tope].join(), va = this.detalle && this.ult.distanceTo(ojo) / Math.max(.004, alto) > .05;
    if (!this.hace && (k != this.k || va || this.otra) && performance.now() - this.ultT > 60) { this.k = k; this.ult.copy(ojo); this.ultT = performance.now(); this.hace = this.rehacer(piso); }
    if (this.hace) { const a = performance.now(); let r: any; do r = this.hace.next(); while (!r.done && performance.now() - a < this.ms); this.peor = Math.max(this.peor, performance.now() - a); if (r.done) this.hace = null; }
  }
  /** quién se divide: lo que se ve grande desde acá y no está del otro lado. Lo que se ve no cambia hasta que está listo */
  /* si no entra en el tope (`otra`), se vuelve a hacer aunque nadie se mueva */
  private *rehacer(su: number): any {
    const G = this.G; if (G.nv > G.maxV * .7) { G.sembrar(G.base); this.enPlaca = 0; } const P = G.P, V = G.V, L = G.L, c = this.ojo.clone(), r = c.length(), hz = Math.sqrt(Math.max(0, r * r - .92)) + .42, cr = this.U.uRed.value, tope = Math.round(this.generaciones), ver = this.dibujo, fin = this.U.uBo.value.x > .5 ? .30 / this.U.uBo.value.z : 0, lado = (t: number) => { const o = V[t * 3 + 1] * 3, w = V[t * 3 + 2] * 3; return Math.hypot(P[o] - P[w], P[o + 1] - P[w + 1], P[o + 2] - P[w + 2]); }, um = .042 * this.umbral * [.5, 1.3, .28][ver], n0 = this.enPlaca, I = this.I, IL = this.IL;
    /* el suelo del bosque y las lomas que lo rodean tienen siempre los mismos triángulos, esté donde esté la persona: si dependieran de la distancia, las lomas cambiarían de altura al caminar (FCA #259) */ const B0 = this.U.uBo.value, Me = this.U.uMarco.value.elements, fijo = B0.x > .5, met = B0.z * B0.w, cerca = Math.cos(Math.atan(.55 * this.U.uBoA.value / met)), lomas = Math.cos(Math.atan(Math.min(1.2, 1.15 * this.U.uBoA.value / met)));
    const q = this.detalle ? (t: number) => { if (L[t] >= tope) return false; if (L[t] < 5) return true; if (L[t] > 14 && fin && lado(t) < fin) return false; const o = V[t * 3 + 1] * 3, w = V[t * 3 + 2] * 3, ax = P[o], ay = P[o + 1], az = P[o + 2], bx = P[w], by = P[w + 1], bz = P[w + 2]; let x = (ax + bx) / 2, y = (ay + by) / 2, z = (az + bz) / 2; const l = Math.sqrt(x * x + y * y + z * z), e = Math.sqrt((ax - bx) ** 2 + (ay - by) ** 2 + (az - bz) ** 2), an = fijo ? (x * Me[1] + y * Me[4] + z * Me[7]) / l : -1, k = su * ((1 - cr) * 1.25 + cr / l); x = x * k - c.x; y = y * k - c.y; z = z * k - c.z; if (an > lomas && e / l * met > (an > cerca ? 2 : 4)) return true; const d = Math.sqrt(x * x + y * y + z * z); if (d - e > hz) return false; return e / l > Math.max(d - e * .5, .0015) * um; } : (t: number) => L[t] < Math.min(12, tope);
  yield* G.partes(q, this.U.uT.value); let h = 0; const bo = this.U.uBo.value, me = this.U.uMarco.value.elements, mx = me[1], my = me[4], mz = me[7], ra = this.U.uBoA.value / bo.z / bo.w, c0 = Math.cos(Math.atan(.165 * ra)), c1 = Math.cos(Math.atan(.44 * ra)), corte = [0, 0, 0];   // primero lo de adentro del bosque, después el borde, después el resto del planeta
  const an = (i: number) => (P[i * 3] * mx + P[i * 3 + 1] * my + P[i * 3 + 2] * mz) / Math.hypot(P[i * 3], P[i * 3 + 1], P[i * 3 + 2]); for (let zo = 0; zo < 3; zo++) { if (bo.x < .5 && zo < 2) continue; for (let t = 0; t < G.nt; t++) { if ((t & 2047) == 0) yield; if (G.H[t] < 0) { if (bo.x > .5) { const a = an(V[t * 3]), b = an(V[t * 3 + 1]), e = an(V[t * 3 + 2]), z = Math.min(a, b, e) > c0 ? 0 : Math.max(a, b, e) > c1 ? 1 : 2; if (z != zo) continue; } I[h++] = V[t * 3]; I[h++] = V[t * 3 + 1]; I[h++] = V[t * 3 + 2]; } } corte[zo] = h; } if (bo.x < .5) corte[0] = corte[1] = 0;
  const us = new Uint8Array(G.nv), ip = this.a.i[2].array; let m = 0, gm = 0, k = 0; for (let i = 0; i < h; i++) { if ((i & 4095) == 0) yield; const v = I[i]; if (!us[v]) { us[v] = 1; ip[m++] = v; if (G.G[v] > gm) gm = G.G[v]; } } if (ver == 1) for (let i = 0; i < h; i += 3) { if (i % 3072 == 0) yield; const a = I[i], b = I[i + 1], d = I[i + 2]; if (a < b) { IL[k++] = a; IL[k++] = b; } if (b < d) { IL[k++] = b; IL[k++] = d; } if (d < a) { IL[k++] = d; IL[k++] = a; } }
  // las nuevas nacen ahora, cuando se las va a ver; a la placa van sólo ellas
  const T = this.U.uT.value; for (let i = n0; i < G.nv; i++) { this.n2[i * 2] = G.N[i] < 0 ? -9 : T; this.n2[i * 2 + 1] = G.G[i]; } yield;
  const A = this.a, pone = (a: any, o: number, n: number) => { if (n > 0) { const u = a.updateRange; if (u.count > 0) { const f = Math.max(o + n, u.offset + u.count); o = Math.min(o, u.offset); n = f - o; } u.offset = o; u.count = n; a.needsUpdate = true; }   /* si lo anterior todavía no se subió (no se dibujó), se suben los dos */ }, d = G.nv - n0; pone(A.P, n0 * 3, d * 3); pone(A.N, n0 * 2, d * 2); pone(A.AB, n0 * 6, d * 6); this.enPlaca = G.nv; pone(A.i[ver], 0, [h, k, m][ver]); if (ver) pone(A.i[0], 0, h); this.corte = corte; this.rangos(this.ultSi); this.M[1].geometry.setDrawRange(0, k); this.M[2].geometry.setDrawRange(0, m);
  const n = h / 3; if (this.detalle) { const u = this.umbral; this.umbral = n > this.tope ? u * Math.max(1.05, Math.sqrt(n / this.tope) * 1.04) : n < this.tope * .68 && u > 1 ? Math.max(1, u * .93) : u; this.otra = u != this.umbral; } else this.otra = false; this.info = { particulas: m, triangulos: n, generacion: gm, nuevas: d }; this.listas++;
  }
  soltar() { for (const x of this.M.concat(this.negro, this.halo, this.encima, this.cielo || [])) { x.geometry.dispose(); x.material.dispose(); } this.U.tR.value.dispose(); this.medir.rt.dispose(); this.medir.q.geometry.dispose(); this.medir.q.material.dispose(); if (this.grupo.parent) this.grupo.parent.remove(this.grupo); }
}
const NUM: { [k: string]: string } = { tipo: "0", dibujo: "0", base: "0", redondez: "1", relieve: "1", generaciones: "26", detalle: "1", alto: "2.1", lon: "0", lat: "15", rumbo: "0", giro: "3", campo: "45", islas: "7", color: "-1", tope: "66000" };
export class moEffectPlaneta extends MO.moEffect {
  RM: MO.moRenderManager; Scene: any = null; cam: any = null; planeta: Planeta = null; private vuelta = 0; private antes = 0; private lista = false;
  constructor() { super(); this.SetName("planeta"); }
  Init(callback?: any): boolean { this.RM = this.m_pResourceManager.GetRenderMan(); return this.PreInit((res) => { if (callback) callback(res); }) != false; }
  private num(n: string): number { const d = Number(NUM[n]), P = this.m_Config && this.m_Config.m_ParamsByName; if (!P || !P[n]) return d; try { const v = Number(this.m_Config.Eval(n)); return isNaN(v) ? d : v; } catch (e) { return d; } }
  Draw(p_tempo: MO.moTempo, p_parentstate: MO.moEffectState = null): void {
    this.BeginDraw(p_tempo, p_parentstate); if (!this.RM) { this.EndDraw(); return; }
    const R: any = this.RM.m_Renderer, now = performance.now(), dt = this.antes ? Math.min(.05, (now - this.antes) / 1000) : 0, en = (n: string, a: number, b: number) => Math.max(a, Math.min(b, Math.round(this.num(n)))), g = Math.PI / 180; this.antes = now;
    if (((window as any).moTransport || "play") == "play") { this.vuelta += dt * this.num("giro"); }
    if (!this.Scene) { this.Scene = new MO.moSceneNode(); this.cam = new THREE.PerspectiveCamera(45, 1, .01, 200); }
    const n = en("islas", 0, 24); if (!this.planeta || this.planeta.islas.length != n) { if (this.planeta) this.planeta.soltar(); this.planeta = new Planeta(Array.from({ length: n }, (_, i) => ({ alto: ((i * .618 + .35) % 1), color: ((i * .382 + .2) % 1) }))); this.Scene.add(this.planeta.grupo); }
    const P = this.planeta, U = P.U; P.tipo = en("tipo", 0, 3); P.dibujo = en("dibujo", 0, 2); P.base = en("base", 0, 2); P.generaciones = Math.max(0, Math.min(26, this.num("generaciones"))); P.detalle = this.num("detalle") > .5; P.tope = Math.max(2000, Math.min(300000, this.num("tope"))); U.uRed.value = Math.max(0, Math.min(1, this.num("redondez"))); U.uRel.value = Math.max(0, this.num("relieve")); U.uCol.value = this.num("color");
    const lo = (this.num("lon") + this.vuelta) * g, la = Math.max(-89, Math.min(89, this.num("lat"))) * g, d = V3(Math.cos(la) * Math.sin(lo), Math.sin(la), Math.cos(la) * Math.cos(lo)), no = V3(-Math.sin(la) * Math.sin(lo), Math.cos(la), -Math.sin(la) * Math.cos(lo)).applyAxisAngle(d, -this.num("rumbo") * g), c = this.cam, s: any = new MO.moVector2(); R.getSize(s); const w = s.width || s.x, al = Math.max(1, s.height || s.y);
    c.fov = Math.max(5, Math.min(150, this.num("campo"))); c.aspect = w / al; P.mirar(R, c, d, no, Math.max(.004, Math.min(20, this.num("alto"))), dt, al); try { R.clearDepth(); } catch (e) {} this.RM.Render(this.Scene, c); if (P.listas && !this.lista) { this.lista = true; const f = (window as any).moEntrada; if (f) f("listo"); } this.EndDraw();
  }
  /** para la prueba */
  estado(): any { const P = this.planeta; return P ? Object.assign({ peor: P.peor, listas: P.listas, grietas: P.G.grietas() }, P.info) : null; }
  Update(p_Event: MO.moEventList): void { super.Update(p_Event); }
  GetDefinition(d?: MO.moConfigDefinition): MO.moConfigDefinition { d = super.GetDefinition(d); let i = 7; d.Add("blending", MO.moParamType.MO_PARAM_BLENDING, i++, new MO.moValue("0", "NUM")); for (const n of Object.keys(NUM)) d.Add(n, MO.moParamType.MO_PARAM_FUNCTION, i++, new MO.moValue(NUM[n], "FUNCTION")); return this.m_Config.GetConfigDefinition(); }
}
