import * as THREE from "three";

/**
 * LOS ANIMALES DEL BOSQUE (FCA 26-dic-2026, desde el casco: «que las abejas se parezcan más a abejas, las mariposas a mariposas y un colibrí»,
 * «que tenga sentido geométricamente», «estilizado, no tan dibujo animado», «naturista, Miyazaki, animista»).
 *
 * Una sola gramática para los tres, la misma de los árboles:
 *  - CUERPO: hebras que suben en hélice sobre un perfil (radio según el largo). Cambia el perfil, cambia el animal.
 *  - ALA: un contorno cerrado y nervaduras que salen de la raíz y se dividen en dos hasta llegar a él (`apertura` = cuánto se abren, `generaciones` = cuántas veces).
 *    La del colibrí no se divide: son plumas que nacen del borde de adelante.
 *  - OJOS: una luz suave.
 * Cada célula guarda además su lugar en una nube: `forma` 0 = nube, 1 = cuerpo.
 */
export type Especie = "abeja" | "mariposa" | "colibri";
/** «cómo está hecha / hecho» */
export const HECHO: any = { abeja: "hecha", mariposa: "hecha", colibri: "hecho" };
export const NOMBRE: any = { abeja: "Abeja", mariposa: "Mariposa", colibri: "Colibrí" };
/** cómo se mueve cada una: aleteo por segundo y amplitud (radianes), cuánto se demora la punta del ala, inclinación del cuerpo, balanceo, tamaño */
export const VUELO: any = {
  abeja: { bate: 60, amp: .55, base: .28, flex: .15, alza: .12, sube: .03, tam: .85 },
  mariposa: { bate: 7.5, amp: .72, base: .42, flex: .75, alza: .10, sube: .10, tam: .95 },
  colibri: { bate: 48, amp: .62, base: .10, flex: .35, alza: .62, sube: .015, tam: 1.05 },
};
/** el esquema, en palabras: qué es cada parte, con qué función se hace y qué parámetros la mueven */
export const PARTES: any = {
  cuerpo: { t: "Cuerpo", f: "cuerpo()", d: ["Hebras en hélice sobre un perfil:", "el radio cambia a lo largo del animal.", "Es la misma idea que el tronco de los árboles."], p: ["abeja_generaciones", "abeja_tamano"] },
  pelo: { t: "Pelo", f: "pelo()", d: ["Hilos cortos hacia afuera, repartidos", "con el ángulo de oro, como un girasol."], p: ["abeja_generaciones"] },
  alas: { t: "Alas", f: "ala()", d: ["Un contorno, y nervaduras que se dividen en dos", "hasta llegar a él, como las ramas de un árbol."], p: ["abeja_apertura", "abeja_generaciones", "abeja_aleteo"] },
  borde: { t: "Borde del ala", f: "curva()", d: ["Una sola curva, del hombro a la punta.", "De ella nacen las plumas: acá el ala no se divide."], p: ["abeja_aleteo"] },
  plumas: { t: "Plumas", f: "plumas()", d: ["Nacen del borde de adelante del ala", "y se curvan hacia atrás. En la cola, un abanico."], p: ["abeja_generaciones", "abeja_aleteo"] },
  dibujo: { t: "Dibujo del ala", f: "espiral()", d: ["Espirales que crecen siempre en la misma", "proporción: las mismas de las piezas."], p: ["abeja_tamano"] },
  antenas: { t: "Antenas", f: "hebra()", d: ["Una sola curva por lado."], p: ["abeja_tamano"] },
  pico: { t: "Pico", f: "hebra()", d: ["Tres curvas que se juntan en la punta."], p: ["abeja_tamano"] },
  ojos: { t: "Ojos", f: "ojos()", d: ["Una luz suave: lo que hace que mire."], p: ["abeja_forma"] },
  vuelo: { t: "Vuelo", f: "volar()", d: ["Aleteo, balanceo y ronda. Si se lo mira,", "se frena y toma forma."], p: ["abeja_aleteo", "abeja_forma", "abejas", "mariposas", "colibries"] },
};
const azar = (s: number) => () => { s = (s * 16807) % 2147483647; return s / 2147483647; };
type P3 = [number, number, number];
const mezcla = (a: number[], b: number[], t: number) => a.map((x, i) => x + (b[i] - x) * t), ORO = 2.399963;

/** curva suave que pasa por los puntos (Catmull-Rom) */
function curva(P: number[][], u: number): number[] {
  const n = P.length - 1, x = Math.max(0, Math.min(.99999, u)) * n, i = Math.floor(x), t = x - i, a = P[Math.max(0, i - 1)], b = P[i], c = P[i + 1], d = P[Math.min(n, i + 2)];
  return b.map((_, k) => .5 * (2 * b[k] + (c[k] - a[k]) * t + (2 * a[k] - 5 * b[k] + 4 * c[k] - d[k]) * t * t + (3 * b[k] - a[k] - 3 * c[k] + d[k]) * t * t * t));
}

/** no dibujar lo que queda fuera de la vista: `r` = hasta dónde llega la forma con todo su movimiento (lo hace el sombreador, three no lo sabe), `y` = altura del centro. En el valle, flores, polen y abejas eran más de 300 dibujos por cuadro, la mayoría a la espalda */
export function acota(o: any, r = 0, y = 0) { const g = o.geometry; if (!g.boundingSphere) { if (!r) for (const k of ["position", "nube"]) { const a = g.attributes[k]; if (a) for (let i = 0; i < a.count; i++) r = Math.max(r, Math.hypot(a.getX(i), a.getY(i), a.getZ(i))); } g.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, y, 0), r * 1.1 + .13); } o.frustumCulled = true; }
export function animal(tipo: Especie, apertura: number, gens: number): any {
  const r = azar(tipo == "abeja" ? 77 : tipo == "mariposa" ? 1331 : 4242), S: any[] = [], G = Math.max(2, Math.min(8, Math.round(gens))), ab = apertura / 28;
  const nube = () => { const a = r() * 6.283, h = 2 * r() - 1, d = .42 * Math.pow(r(), .5), q = Math.sqrt(1 - h * h); return [Math.cos(a) * q * d, h * d * .8, Math.sin(a) * q * d]; };
  /** una hebra: puntos seguidos; `luz` = si cada célula lleva además un punto de luz */
  const hebra = (parte: string, L: P3[], ala: number, col: (u: number, q: P3) => number[], luz = 0, ge0 = 0, ge1 = 1) => {
    let n = nube(); for (let i = 1; i < L.length; i++) { const u = i / (L.length - 1), m = nube(); S.push({ parte, p: L[i - 1], q: L[i], n, m, ala, ge: ge0 + (ge1 - ge0) * u, f: r(), c: col(u, L[i]), pt: luz && (luz > 1 || i == L.length - 1) }); n = m; }
  };
  /** cuerpo: `perfil` = [z, radio, alto del eje] de la cola a la cabeza */
  const cuerpo = (perfil: number[][], hebras: number, pasos: number, giro: number, col: (z: number, q: P3) => number[]) => {
    for (let h = 0; h < hebras; h++) { const L: P3[] = []; for (let i = 0; i <= pasos; i++) { const u = i / pasos, k = curva(perfil, u), a = h * 6.2832 / hebras + giro * u * (h % 2 ? 1 : -1), R = Math.max(.004, k[1]); L.push([Math.cos(a) * R, k[2] + Math.sin(a) * R, k[0]]); } hebra("cuerpo", L, 0, (u, q) => col(q[2], q), 1); }
  };
  const pelo = (n: number, z: number, R: number, y: number, largo: number, c: number[]) => { for (let i = 0; i < n; i++) { const h = 1 - 2 * (i + .5) / n, a = i * ORO, q = Math.sqrt(1 - h * h), d = [Math.cos(a) * q, Math.sin(a) * q, h * 1.05], l = largo * (.7 + .6 * r()); hebra("pelo", [[d[0] * R, y + d[1] * R, z + d[2] * R], [d[0] * (R + l), y + d[1] * (R + l) - l * .15, z + d[2] * (R + l) - l * .35]], 0, () => c); } };
  const ojos = (x: number, y: number, z: number, R: number, c: number[]) => { for (const s of [-1, 1]) for (let i = 0; i < 7; i++) { const a = i * 6.283 / 7, b = a + 6.283 / 7; hebra("ojos", [[s * x + Math.cos(a) * R * .5, y + Math.sin(a) * R, z + Math.cos(a) * R * s * -.6], [s * x + Math.cos(b) * R * .5, y + Math.sin(b) * R, z + Math.cos(b) * R * s * -.6]], 0, () => c, 1); } };
  /** ala de nervaduras. `C` = contorno [ancho, fondo], de la raíz a la raíz; `cae` = curvatura */
  const ala = (s: number, y: number, C: number[][], N: number, cae: number, col: (u: number) => number[]) => {
    const en = (q: number[]): P3 => [s * q[0], y - cae * q[0] * q[0], q[1]], raiz = [(C[0][0] + C[C.length - 1][0]) / 2, (C[0][1] + C[C.length - 1][1]) / 2], borde: P3[] = [], lejos = Math.max.apply(null, C.map((q) => Math.hypot(q[0] - raiz[0], q[1] - raiz[1]))), tinte = (_: number, q: P3) => col(Math.min(1, Math.hypot(q[0] * s - raiz[0], q[2] - raiz[1]) / lejos));
    for (let i = 0; i <= 36; i++) borde.push(en(curva(C, i / 36))); hebra("alas", borde, s, tinte, 2, .5, 1);
    const niveles = Math.max(0, Math.min(3, G - 4));
    // de `a` hasta el contorno en `u`; a mitad de camino se divide
    const nervio = (a: number[], d: number[], u: number, du: number, g: number) => {
      const b = curva(C, u), l = Math.hypot(b[0] - a[0], b[1] - a[1]), m = [a[0] + d[0] * l * .5, a[1] + d[1] * l * .5], Q = (t: number) => a.map((x, k) => x * (1 - t) * (1 - t) + 2 * m[k] * t * (1 - t) + b[k] * t * t), hasta = g < niveles ? .55 : 1, n = g ? 3 : 5, L: P3[] = [];
      for (let i = 0; i <= n; i++) L.push(en(Q(hasta * i / n))); hebra("alas", L, s, tinte, 1, g / 4, (g + 1) / 4);
      if (g < niveles) { const c = Q(hasta), e = Q(hasta - .06), w = Math.hypot(c[0] - e[0], c[1] - e[1]) || 1, dd = [(c[0] - e[0]) / w, (c[1] - e[1]) / w]; for (const k of [-1, 1]) nervio(c, dd, Math.max(.02, Math.min(.98, u + k * du)), du * .5, g + 1); }
    };
    for (let i = 0; i < N; i++) { const u = .12 + .76 * (i + .5) / N, b = curva(C, u), l = Math.hypot(b[0] - raiz[0], b[1] - raiz[1]) || 1; nervio(raiz, [(b[0] - raiz[0]) / l + .12, (b[1] - raiz[1]) / l + .10], u, .19 * ab / N * 2, 0); }
  };
  const espiral = (s: number, y: number, cae: number, x: number, z: number, R: number, c: number[]) => { const L: P3[] = []; for (let i = 0; i <= 22; i++) { const a = i * .62, k = R * Math.exp((i - 22) * .115); const q = x + Math.cos(a) * k; L.push([s * q, y + .004 - cae * q * q, z + Math.sin(a) * k]); } hebra("dibujo", L, s, () => c, 1, .7, 1); };
  const D = 8 + 2 * G;   // más generaciones, tejido más fino

  if (tipo == "abeja") {
    const miel = [1, .66, .20], noche = [.20, .11, .06];
    cuerpo([[-.44, .004, -.06], [-.41, .070, -.055], [-.31, .150, -.035], [-.18, .172, -.01], [-.05, .125, .01], [.0, .055, .02]], D, 15, .9, (z) => mezcla(noche, miel, Math.pow(.5 + .5 * Math.sin(z * 50), .6)));
    cuerpo([[-.01, .05, .02], [.06, .12, .03], [.14, .135, .03], [.22, .10, .02], [.26, .04, .01]], D - 6, 6, .5, () => [.70, .42, .14]);
    pelo(26 + 12 * G, .13, .125, .03, .055, [.95, .70, .34]);
    cuerpo([[.24, .03, .0], [.29, .085, -.005], [.35, .085, -.02], [.41, .03, -.05]], D - 8, 5, .3, () => [.55, .32, .12]);
    ojos(.068, .015, .355, .026, [.95, .92, .78]);
    for (const s of [-1, 1]) {
      hebra("antenas", [[s * .03, .05, .38], [s * .05, .12, .42], [s * .08, .15, .49], [s * .11, .13, .55]], 0, () => [.85, .60, .28], 1);
      const c = (u: number) => mezcla([.80, .72, .48], [.42, .74, .74], u);
      ala(s, .13, [[.03, .17], [.18, .25], [.40, .28], [.54, .20], [.50, .07], [.30, .03], [.12, .07], [.03, .12]], 6, .10, c);
      ala(s, .125, [[.03, .09], [.16, .03], [.32, -.02], [.36, -.12], [.26, -.17], [.12, -.08], [.03, .03]], 4, .10, c);
    }
  } else if (tipo == "mariposa") {
    cuerpo([[-.40, .004, -.03], [-.32, .022, -.025], [-.16, .032, -.01], [-.03, .022, .0], [.05, .044, .01], [.13, .040, .01], [.18, .016, .0]], D - 6, 14, 1.4, (z) => mezcla([.50, .34, .30], [.85, .68, .50], .5 + .5 * Math.sin(z * 60)));
    pelo(14 + 4 * G, .08, .038, .01, .026, [.85, .70, .55]);
    cuerpo([[.16, .012, .0], [.20, .034, .0], [.24, .012, -.005]], 6, 4, .2, () => [.75, .56, .42]); ojos(.028, .008, .212, .011, [1, .95, .85]);
    for (const s of [-1, 1]) {
      const A: P3[] = []; for (let i = 0; i <= 7; i++) { const t = i / 7; A.push([s * (.012 + .17 * t - .03 * t * t), .02 + .10 * t, .23 + .24 * t - .06 * t * t]); } hebra("antenas", A, 0, () => [.80, .66, .52], 1);
      const c = (u: number) => u < .55 ? mezcla([.98, .84, .62], [.92, .58, .55], u / .55) : mezcla([.92, .58, .55], [.60, .46, .86], (u - .55) / .45);
      ala(s, .02, [[.02, .10], [.22, .28], [.50, .48], [.72, .50], [.74, .36], [.62, .16], [.46, .02], [.24, -.01], [.02, .03]], 8, .06, c);
      ala(s, .012, [[.02, .02], [.24, -.02], [.44, -.08], [.53, -.24], [.46, -.38], [.34, -.46], [.29, -.62], [.23, -.48], [.13, -.32], [.02, -.06]], 7, .06, c);
      espiral(s, .02, .06, .55, .33, .062, [1, .90, .66]); espiral(s, .012, .06, .39, -.27, .050, [1, .90, .66]);
    }
  } else {
    const lomo = (z: number, q: P3) => { const y = q[1], g = z > .20 && z < .36 && y < .0 ? 1 : 0; return g ? [.95, .30, .50] : mezcla([.72, .80, .66], [.12, .78, .52], Math.max(0, Math.min(1, .5 + y * 7))); };
    cuerpo([[-.32, .018, -.02], [-.22, .055, -.02], [-.06, .098, -.015], [.08, .108, -.01], [.20, .080, .01], [.28, .062, .035], [.36, .070, .05], [.43, .045, .045], [.47, .012, .035]], D + 2, 17, 1.1, lomo);
    ojos(.056, .068, .385, .014, [1, 1, .92]);
    for (const k of [-1, 0, 1]) hebra("pico", [[k * .012, .040, .46], [k * .009, .042, .58], [k * .005, .036, .70], [0, .022, .82]], 0, (u) => mezcla([.75, .62, .45], [.95, .80, .55], u), 1);
    const pluma = (a: number[], b: number[], comba: number[], y: number, ala_: number, cae: number, c0: number[], c1: number[], n: number, ancho: number) => { for (const k of ancho ? [-1, 0, 1] : [0]) { const L: P3[] = []; for (let i = 0; i <= n; i++) { const t = i / n, w = Math.sin(Math.PI * Math.min(1, t * 1.02)) * ancho * k, x = a[0] + (b[0] - a[0]) * t + comba[0] * 4 * t * (1 - t) + w, z = a[1] + (b[1] - a[1]) * t + comba[1] * 4 * t * (1 - t); L.push([x, y - cae * x * x, z]); } hebra("plumas", L, ala_, (u) => mezcla(c0, c1, u), k ? 0 : 1); } };
    for (let i = 0; i < 7; i++) { const a = (i - 3) * .14, l = .34 + .03 * Math.abs(i - 3); pluma([Math.sin(a) * .03, -.29], [Math.sin(a) * l, -.29 - Math.cos(a) * l], [0, 0], -.02 - .006 * Math.abs(i - 3), 0, 0, [.16, .62, .48], [.30, .42, .80], 6, .018); }
    for (const s of [-1, 1]) {
      const B = [[.05, .15], [.20, .25], [.42, .24], [.66, .10], [.92, -.16]], L: P3[] = []; for (let i = 0; i <= 16; i++) { const q = curva(B, i / 16); L.push([s * q[0], .06 - .05 * q[0] * q[0], q[1]]); } hebra("borde", L, s, (u) => mezcla([.40, .85, .60], [.45, .70, .95], u), 2);
      const N = 10 + 2 * G; for (let i = 0; i < N; i++) { const u = (i + .6) / N, a = curva(B, u), l = .15 + .10 * Math.sin(u * 2.4) + .14 * u * u, g = -1.45 + .95 * u; pluma([s * a[0], a[1]], [s * (a[0] + Math.cos(g) * l), a[1] + Math.sin(g) * l], [s * .012, -.006], .06, s, .05, [.30, .80, .58], [.50, .66, .92], 5, 0); }
    }
  }
  const at = (o: any[], ambos: boolean) => { const g = new THREE.BufferGeometry(), F: any = { position: [], nube: [], c: [], ala: [], ge: [], f: [] }; for (const x of o) for (const k of ambos ? [0, 1] : [1]) { const q = k ? x.q : x.p, n = k ? x.m : x.n; F.position.push(q[0], q[1], q[2]); F.nube.push(n[0], n[1], n[2]); F.c.push(x.c[0], x.c[1], x.c[2]); F.ala.push(x.ala); F.ge.push(x.ge); F.f.push(x.f); } for (const n of Object.keys(F)) g.setAttribute(n, new THREE.BufferAttribute(new Float32Array(F[n]), /position|nube|^c$/.test(n) ? 3 : 1)); return g; };
  const partes: any = {}; for (const x of S) partes[x.parte] = (partes[x.parte] || 0) + 1;
  return { tipo, hilos: at(S, true), puntas: at(S.filter((x) => x.pt), false), celulas: S.length, partes, trazos: S.map((x) => ({ parte: x.parte, p: x.p, q: x.q, c: x.c })) };
}
