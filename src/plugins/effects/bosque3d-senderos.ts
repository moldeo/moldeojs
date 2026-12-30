// @ts-nocheck
/* tslint:disable */
// Senderos del bosque (funciones puras: mismos datos ⇒ mismo rizoma) y huella de quien camina.
// Concepto: .roots/moldeolab/conceptos/forest-en-realidad-mixta.md § «Senderos». Un sendero EXISTE porque la conexión es posible y se MARCA al usarse.
import { azar } from "./bosque3d-arbol";

export const COLOR_SENDERO = [0.60, 0.92, 0.20];   // musgo: ni la raíz (naranja), ni la copa (aguamarina), ni quien colabora (rosa)
const MITAD = 30 * 864e5;   // la huella pierde la mitad cada 30 días
const par = (a, b) => a < b ? a + "-" + b : b + "-" + a;

/** la red: PRINCIPAL = el camino más corto que une a todos (compartir gente acorta); LATERAL = los dos vecinos más cercanos y los vínculos.
 *  T = árboles sembrados [{ d, x, z }]. Devuelve tramos [{ a, b, clave, principal, base }] (a, b = índices) */
export function red(T, vinculos) {
  const n = T.length, dist = (i, j) => Math.hypot(T[i].x - T[j].x, T[i].z - T[j].z), V = {}, R = [], hay = {};
  (vinculos || []).forEach(v => V[par(v.a, v.b)] = 1);
  const clave = (i, j) => par(T[i].d.proyecto, T[j].d.proyecto), costo = (i, j) => dist(i, j) * (V[clave(i, j)] ? .5 : 1);
  const sumar = (i, j, principal) => { const k = clave(i, j); if (i == j || hay[k]) return; hay[k] = 1; R.push({ a: i, b: j, clave: k, principal, base: 0 }); };
  const dentro = n ? [0] : [];
  while (dentro.length < n) { let m = null; for (const i of dentro) for (let j = 0; j < n; j++) if (dentro.indexOf(j) < 0) { const c = costo(i, j); if (!m || c < m.c) m = { i, j, c }; } sumar(m.i, m.j, true); dentro.push(m.j); }
  for (let i = 0; i < n; i++) { const L = []; for (let j = 0; j < n; j++) if (j != i) L.push(j); L.sort((p, q) => dist(i, p) - dist(i, q)); L.slice(0, 2).forEach(j => sumar(i, j, false)); }
  for (let i = 0; i < n; i++) for (let j = i + 1; j < n; j++) if (V[clave(i, j)]) sumar(i, j, false);
  // lo que pasa entre dos proyectos recorre el sendero principal: cada tramo del camino suma
  for (let i = 0; i < n; i++) for (let j = i + 1; j < n; j++) { const w = V[clave(i, j)] ? 1.5 : .12; ruta(R, i, j).forEach(e => e.base += w); }
  return R;
}
/** tramos del sendero principal que unen dos árboles (es un árbol: hay un solo camino) */
export function ruta(R, a, b) {
  const de = { [a]: null }, cola = [a];
  while (cola.length) { const x = cola.shift(); if (x == b) break; for (const e of R) { if (!e.principal) continue; const y = e.a == x ? e.b : e.b == x ? e.a : -1; if (y >= 0 && !(y in de)) { de[y] = e; cola.push(y); } } }
  const S = []; let x = b; while (de[x]) { S.push(de[x]); x = de[x].a == x ? de[x].b : de[x].a; } return S;
}
/** los hilos de un tramo: un rizoma a ras del suelo que se anuda, larga raicillas y brota. { pos, u, f } en segmentos · nudos [x,y,z…] · eje [[x,z]…] */
export function rizoma(A, B, semilla, hilos) {
  const r = azar(semilla), g = () => (r() + r() + r() - 1.5) / 1.5, dx = B.x - A.x, dz = B.z - A.z, L = Math.hypot(dx, dz) || 1, ux = dx / L, uz = dz / L;
  const N = Math.max(12, Math.round(L * 7)), nudo = Math.max(2, Math.round(L / 1.1)), c1 = g() * L * .16, c2 = g() * L * .10, fa = r() * 6.283, pos = [], u = [], f = [], nudos = [], eje = [];
  const med = v => { const e = Math.sin(v * Math.PI), l = c1 * e + c2 * Math.sin(v * 2 * Math.PI) + .10 * e * Math.sin(v * L * 1.7 + fa); return [A.x + dx * v - uz * l, A.z + dz * v + ux * l]; };
  for (let i = 0; i <= N; i++) eje.push(med(i / N));
  const tira = (P, ph, u0, u1) => { for (let i = 0; i < P.length - 1; i++) for (const j of [i, i + 1]) { pos.push(P[j][0], P[j][1], P[j][2]); u.push(u0 + (u1 - u0) * j / (P.length - 1)); f.push(ph); } };
  // ancho del haz: se aprieta en cada nudo y se abre al pie de los árboles
  const ancho = v => { const b = Math.min(v, 1 - v) * L; return (.10 + .34 * Math.abs(Math.sin(v * nudo * Math.PI))) + .55 * Math.exp(-b * 1.6); };
  for (let k = 0; k < hilos; k++) { const lado = g(), ph = r(), w1 = 1 + 2 * r(), w2 = r() * 6.283, giro = r() * 6.283, P = [];
    for (let i = 0; i <= N; i++) { const v = i / N, m = eje[i], a = ancho(v), t = giro + v * nudo * Math.PI * w1, l = a * (.62 * lado + .5 * Math.sin(t)); P.push([m[0] - uz * l, .03 + .11 * (1 + Math.cos(t)) * (.3 + a) + .012 * Math.sin(v * 40 + w2), m[1] + ux * l]); }
    tira(P, ph, 0, 1); }
  for (let k = 1; k < nudo; k++) { const v = k / nudo, m = med(v); nudos.push(m[0], .06, m[1]);
    for (let q = 0; q < 9; q++) { const a = r() * 6.283, l = .22 + .55 * r(), P = [], ph = r(); for (let i = 0; i <= 8; i++) { const s = i / 8; P.push([m[0] + Math.cos(a + s * g()) * l * s, .05 - .30 * s * s * r(), m[1] + Math.sin(a + s * g()) * l * s]); } tira(P, ph, v, v + .02); }   // raicillas
    const nb = 2 + Math.floor(r() * 3); for (let q = 0; q < nb; q++) { const a = r() * 6.283, h = .14 + .30 * r(), ox = .22 * g(), oz = .22 * g(); for (const s2 of [-1, 1]) for (let y = 0; y < 3; y++) { const P = [], ph = r(); for (let i = 0; i <= 10; i++) { const s = i / 10, c = s2 * h * ((.14 + .13 * y) * Math.sin(s * Math.PI) + .30 * s * s); P.push([m[0] + ox + Math.cos(a) * c, .05 + h * s, m[1] + oz + Math.sin(a) * c]); } tira(P, ph, v, v + .02); } } }   // brote: dos hojas
  return { pos, u, f, nudos, eje, largo: L };
}
/** flor de una señal: `petalos` lazos de hilos alrededor del centro. { pos } en segmentos, mirando a +z, radio 1 */
export function flor(semilla, petalos = 5) {
  const r = azar(semilla), pos = [];
  for (let p = 0; p < petalos; p++) { const a = p / petalos * 6.283; for (let k = 0; k < 7; k++) { const w = .16 + .30 * k / 6, l = .72 + .28 * r(), h = .30 * r(); let q = null;
    for (let i = 0; i <= 18; i++) { const s = i / 18 * 6.283, x = l * (1 - Math.cos(s)) / 2, y = w * Math.sin(s) * (.35 + .65 * x), c = [x * Math.cos(a) - y * Math.sin(a), x * Math.sin(a) + y * Math.cos(a), h * x * x]; if (q) pos.push(...q, ...c); q = c; } } }
  for (let k = 0; k < 10; k++) { const a = k / 10 * 6.283, l = .16 + .12 * r(); pos.push(0, 0, .02, l * Math.cos(a), l * Math.sin(a), .22); }
  return { pos };
}
/** en qué anda lo comentado: 0 sin responder = capullo · 1 respondido o con tarea = flor · 2 resuelto = fruto */
export function estadoDe(L) { return L.some((s) => !s.atendida && !s.resuelta) ? 0 : L.some((s) => !s.resuelta) ? 1 : 2; }
export const COLOR = [[1, .38, .30], [1, .86, .36], [.92, .72, 1.35]], TINTA = ["#ffb3a4", "#ffe59a", "#d6c8ff"];
/** Lo contestado, para leer de un vistazo: de la gente, lo último; lo que se entendió y lo que se hizo (`eq`, #280), cada cosa en su párrafo y entera. */
export function contestado(s, dicho) { const R = s.resp || [], eq = R.filter((r) => r.eq).pop(), G = R.filter((r) => !r.eq).slice(eq ? -1 : -2).map((r) => ({ t: r.q + ": " + dicho(r), eq: false })); return eq ? G.concat(eq.texto.split("\n").map((t) => ({ t, eq: true }))) : G; }
export function comoVa(s) { return s.resuelta ? "Resuelto" : s.tarea ? "Ya tiene una tarea" : s.atendida ? "Respondido" : "Sin responder"; }
/** la flor todavía cerrada: pétalos apretados hacia arriba y el cáliz */
export function capullo(semilla) {
  const r = azar(semilla), pos = [], raya = (n, f) => { let q = null; for (let i = 0; i <= n; i++) { const c = f(i / n); if (q) pos.push(...q, ...c); q = c; } };
  for (let k = 0; k < 11; k++) { const a = (k / 10 - .5) * 2, w = .40 + .05 * r(); raya(16, (s) => [a * w * Math.sin(Math.PI * Math.pow(s, .72)) * (1 - .35 * s), -.42 + 1.30 * s, .1 * (1 - a * a)]); }
  for (const a of [-1, -.4, .4, 1]) raya(8, (s) => [a * .46 * Math.sin(1.9 * s), -.46 + .55 * s * s, .15]);
  return { pos };
}
/** del pie de la flor a la pieza que comenta */
export function tallo(largo) { const pos = []; let q = null; for (let i = 0; i <= 12; i++) { const s = i / 12, c = [.22 * Math.sin(Math.PI * s), -.46 - (largo - .46) * s, 0]; if (q) pos.push(...q, ...c); q = c; } return pos; }
/** el fruto: lo que queda cuando el comentario ya se resolvió */
export function fruto(semilla) {
  const r = azar(semilla), pos = [], raya = (n, f) => { let q = null; for (let i = 0; i <= n; i++) { const c = f(i / n); if (q) pos.push(...q, ...c); q = c; } }, R = .56 + .05 * r();
  for (const k of [1, .72, .4, .08, -.4, -.72, -1]) raya(24, (s) => { const a = s * Math.PI; return [k * R * Math.sin(a), -.08 + R * Math.cos(a), .2 * (1 - k * k)]; });
  for (const y of [-.5, 0, .5]) raya(16, (s) => { const x = (s - .5) * 2 * Math.sqrt(1 - y * y); return [x * R, -.08 + R * (y - .16 * (1 - x * x)), .2]; });
  raya(6, (s) => [.10 * s, -.08 + R + .30 * s, 0]); for (const l of [-1, 1]) raya(12, (s) => [.10 + .42 * s, -.02 + R + .22 + .16 * s + l * .10 * Math.sin(Math.PI * s), 0]);
  return { pos };
}
/** cuánto huele: gente distinta, respuesta y tarea; pierde la mitad cada 30 días. No cuenta mensajes ni largo */
export function perfume(s, hoy) { const t = Date.parse(s.u || s.f); return (.6 + .5 * (s.gente || 1) + (s.atendida ? .4 : 0) + (s.tarea ? .8 : 0)) * (s.resuelta ? .4 : 1) * Math.pow(.5, Math.max(0, hoy - (isNaN(t) ? hoy : t)) / MITAD); }

/** la huella: por dónde anduvo ESTA persona en ESTE navegador. No sale de acá y se puede borrar */
export class Huella {
  private k = ""; private m = {}; private t = 0;
  constructor(quien) { this.k = quien ? "moBosqueHuella:" + quien : ""; try { this.m = JSON.parse((this.k && localStorage.getItem(this.k)) || "{}") || {}; } catch (e) { this.m = {}; } }
  de(clave) { const h = this.m[clave]; return h ? h[0] * Math.pow(.5, Math.max(0, Date.now() - h[1]) / MITAD) : 0; }
  pisar(clave, w) { this.m[clave] = [Math.min(60, this.de(clave) + w), Date.now()]; if (Date.now() - this.t > 3000) this.guardar(); }
  guardar() { this.t = Date.now(); if (this.k) try { localStorage.setItem(this.k, JSON.stringify(this.m)); } catch (e) {} }
  borrar() { this.m = {}; if (this.k) try { localStorage.removeItem(this.k); } catch (e) {} }
  hay() { return Object.keys(this.m).length > 0; }
}
