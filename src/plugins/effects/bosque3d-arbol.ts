// @ts-nocheck
/* tslint:disable */
// Generador del bosque (función pura: mismos datos ⇒ mismo bosque). COPIA de .roots/moldeolab/bosque/arbol-hilos.js: se edita allá y se trae.
// Especie «moldeolab»: el árbol es un haz de HILOS. Cada hilo nace en la punta de una raíz (tarea), sube por el tronco
// y termina en una rama (pieza). Función pura y determinista: mismos datos ⇒ mismo árbol. Sin dependencias (se porta a moldeojs).
// tronco = proporción del tronco respecto del árbol (alto desnudo y grosor). 1 = el primer dibujo; FCA 22-dic: «achicaría un poco el tronco».
export const ESPECIE = { tronco: 0.7, hilosPorPieza: 110, ramitas: 9, pasos: 90, altoForma: 4.85, altoBase: 1.7, torsion: 2.6, apertura: 2.9, caida: 0.3,
  colorRaiz: [0.95, 0.62, 0.30], colorTronco: [0.20, 0.62, 0.78], colorHoja: [0.62, 0.95, 0.86], colorViva: [1.0, 0.82, 0.55] };
// PORTE (FCA 22-dic): «la altura representa una combinación entre la especie y la edad… o el ancho del tronco (anillos)».
// alto = hasta dónde llega · dias = qué tan rápido (a ese plazo hizo el 63 %) · grosor = cuánto engrosa por año · tronco/copa = silueta
export const PORTES = { arbusto: { alto: 2.1, dias: 120, grosor: 0.5, tronco: 0.25, copa: 1.25 }, mediano: { alto: 5, dias: 500, grosor: 0.85, tronco: 1, copa: 1 },
  // álamo (FCA 22-dic: «los clientes del suite meli como álamos… crecen rápido pero no escalan mucho… finos y altos»): ramas desde abajo, pegadas al tronco y hacia arriba
  alamo_negro: { alto: 8, dias: 240, grosor: 0.38, tronco: 1.4, copa: 0.27, desde: 0.17, sube: 2.4, mata: 0.5 },
  // blanco: copa ancha, corteza clara, hoja plateada · temblón: fino, hojas que tiemblan; de UNA raíz salen muchos troncos (colonia)
  alamo_blanco: { alto: 7, dias: 320, grosor: 0.75, tronco: 1.15, copa: 0.8, desde: 0.3, sube: 1.0, hoja: [0.86, 0.93, 0.97], corteza: [0.56, 0.64, 0.70], tiembla: 0.35 },
  alamo_temblon: { alto: 5.5, dias: 260, grosor: 0.3, tronco: 1.4, copa: 0.36, desde: 0.45, sube: 1.3, mata: 0.7, hoja: [1.0, 0.80, 0.30], corteza: [0.66, 0.72, 0.62], tiembla: 1, colonia: true },
  grande: { alto: 10, dias: 1500, grosor: 1.25, tronco: 1.35, copa: 0.9 } };
const DIA = 864e5;
// vida de un proyecto: del inicio (el que pone el autor, o el registro) a su última actividad. Detenido ⇒ no crece más.
// sin «Empezó en» ni especie no se sabe la edad ⇒ null = el árbol de siempre (tamaño por cantidad de piezas)
export function vida(d) { if (!d.inicio && !d.porte) return null; const P = PORTES[d.porte] || PORTES.mediano, ini = Date.parse(d.inicio || d.creado), f = d.piezas.flatMap(p => [Date.parse(p.c), Date.parse(p.w)]).concat(Date.parse(d.fin || d.creado)).filter(Number.isFinite);
  const dias = Math.max(0, (Math.max(...f) - ini) / DIA), largo = dias > 1095 ? 365.25 : 30.44, n = Math.min(40, Math.max(1, Math.ceil(dias / largo)));
  const act = d.actividad || Array.from({ length: n }, (_, i) => f.filter(t => Math.min(n - 1, Math.max(0, Math.floor((t - ini) / DIA / largo))) === i).length);   // anillo = período; ancho = actividad
  const w = Array.from({ length: n }, (_, i) => 0.35 + Math.sqrt(act[i] || 0)), tot = w.reduce((a, b) => a + b, 0); let c = 0;
  return { P, dias, unidad: largo > 100 ? 'año' : 'mes', alto: P.alto * (0.14 + 0.86 * (1 - Math.exp(-dias / P.dias))), radio: 0.03 + 0.10 * P.grosor * Math.pow(dias / 365.25, 0.65), anillos: w.map(x => c += x / tot) }; }
export function azar(s) { let a = s >>> 0; return () => { a = (a + 0x6D2B79F5) >>> 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
const mix = (a, b, t) => a + (b - a) * t, suave = t => t * t * (3 - 2 * t);
// a qué distancia del centro sube el hilo: elige un anillo según su área y se pega a su borde
function anillo(A, a, b) { const t = Math.sqrt(a), i = A.findIndex(x => t <= x + 1e-9), hi = A[i < 0 ? A.length - 1 : i], lo = i > 0 ? A[i - 1] : 0; return hi - (hi - lo) * 0.45 * b * b; }
/** `a` = cuánto a lo ancho, si no es lo mismo que a lo alto */
export function escalar(A, k, a = k) { const e = p => p.map((x, i) => x * (i == 1 ? k : a)); A.hilos.forEach(h => { for (let i = 0; i < h.pts.length; i++) if (i % 4 < 3) h.pts[i] *= i % 4 == 1 ? k : a; });
  A.ramas.forEach(q => { q.punta = e(q.punta); q.L *= a; }); A.raices.forEach(q => { q.punta = e(q.punta); q.L *= a; }); A.trepadoras.forEach(q => q.pts = e(q.pts)); A.alto *= k; A.radio *= a; return A; }
export function arbol(d, E = ESPECIE) {
  if (!d.piezas.length) {   // proyecto sin piezas todavía = BROTE: el mismo árbol, chiquito y con dos hojas sin nombre
    const h = { n: '', c: d.creado, w: d.creado }, B = arbol({ ...d, piezas: [h, h] }, { ...E, hilosPorPieza: 45, ramitas: 2 }); escalar(B, B.vida ? Math.min(1, 1.1 / B.alto) : 0.27); B.ramas = []; return { ...B, brote: true }; }
  const V = vida(d), P = V ? V.P : { tronco: 1, copa: 1 }, tronco = Math.min(1.4, E.tronco * P.tronco);
  const r = azar(d.semilla * 7919), g = () => (r() + r() + r() - 1.5) / 1.5;
  const nP = d.piezas.length, nR = Math.max(1, d.raices.length);
  const altoN = V ? E.altoForma : E.altoBase + 0.85 * Math.log2(1 + nP), baja = altoN * 0.40 * (1 - tronco), alto = altoN - baja, k = V ? V.alto / alto : 1, radio = V ? V.radio / k : (0.13 + 0.05 * Math.sqrt(nP)) * mix(0.35, 1, tronco);   // se arma a tamaño fijo y se escala al final: la cantidad de piezas da ramas, no altura
  const t0 = Date.parse(d.creado), tm = Math.max(1, ...d.piezas.map(p => Date.parse(p.w) - t0));
  const ramas = d.piezas.map((p, i) => { const a = i / nP * Math.PI * 2 + 0.25 * g(), h = mix(P.desde || 0.40, 0.92, (i * 0.618 + 0.13) % 1);
    const L = E.apertura * P.copa * mix(0.85, 1.15, r()) * mix(1.25, 0.62, h); const viva = (Date.parse(p.w) - t0) / tm;
    return { ...p, a, h, L, viva, punta: [Math.cos(a) * L, altoN * h - baja + L * (P.sube || 0.62) - E.caida * r(), Math.sin(a) * L] }; });
  const sinR = !d.raices.length, nQ = sinR ? 5 : nR;   // sin tareas: raicillas cortas y sin nombre
  const raices = (sinR ? Array.from({ length: 5 }, () => ({ n: '' })) : d.raices).map((q, i) => { const a = (i + 0.5) / nQ * Math.PI * 2 + 0.3 * g(), L = mix(1.5, 2.5, r()) * (sinR ? 0.36 : 1);
    return { ...q, a, L, punta: [Math.cos(a) * L, -0.55 - 0.7 * r(), Math.sin(a) * L] }; });
  const hilos = [];
  ramas.forEach((R, i) => {
    // ramitas: la rama se abre en varias puntas y cada hilo elige una
    const tw = Array.from({ length: E.ramitas }, () => { const a = R.a + 1.25 * g(), l = R.L * mix(0.55, 1.08, r()); return [Math.cos(a) * l, R.punta[1] + 0.75 * g() - 0.12, Math.sin(a) * l]; });
    for (let k = 0; k < E.hilosPorPieza; k++) {
    const Q = raices[(i + k) % nQ], ph = r() * Math.PI * 2, rr = V ? anillo(V.anillos, r(), r()) : Math.sqrt(r()), og = 0.46 * (P.mata || 1) * Math.pow(r(), 0.7), T = tw[Math.floor(r() * tw.length)], sub = r() * 6.283, el = g();
    const fin = [T[0] + og * Math.cos(sub), T[1] + og * el, T[2] + og * Math.sin(sub)];
    const ini = [Q.punta[0] * mix(0.7, 1.12, r()) + 0.2 * g(), Q.punta[1] + 0.15 * g(), Q.punta[2] * mix(0.7, 1.12, r()) + 0.2 * g()];
    const w1 = 2 + 3 * r(), w2 = 6.283 * r(), pts = [];
    for (let s = 0; s < E.pasos; s++) { const u = s / (E.pasos - 1); let x, y, z, c;
      const yS = altoN * R.h - baja, giro = v => ph + E.torsion * v * 2;
      const anc = v => radio * rr * mix(1.75, 0.8, Math.pow(v, 0.45));
      const tr = v => [Math.cos(giro(v)) * anc(v), yS * v, Math.sin(giro(v)) * anc(v)];
      if (u < 0.22) { const v = u / 0.22, e = suave(v), b = tr(0), k2 = Math.sin(v * Math.PI) * 0.16;   // raíz: entra tangente al tronco
        x = mix(ini[0], b[0], e) + k2 * Math.sin(w1 * v + w2) * 0.6; z = mix(ini[2], b[2], e) + k2 * Math.cos(w1 * v + w2) * 0.6; y = mix(ini[1], b[1], Math.pow(v, 2.2)); c = v * 0.5; }
      else if (u < 0.58) { const v = (u - 0.22) / 0.36; [x, y, z] = tr(v); c = 0.5 + v * 0.5; }
      else { const v = (u - 0.58) / 0.42, b = tr(1), m = 1 - v;                                        // rama: curva de Bézier que sale hacia arriba
        const c1 = [b[0] * 1.6, b[1] + R.L * 0.42, b[2] * 1.6], c2 = [mix(R.punta[0], T[0], 0.6) * 0.62, mix(R.punta[1], T[1], 0.5) + 0.15, mix(R.punta[2], T[2], 0.6) * 0.62];
        const B = j => m * m * m * b[j] + 3 * m * m * v * c1[j] + 3 * m * v * v * c2[j] + v * v * v * fin[j], o = v * v * 0.07;
        x = B(0) + o * Math.sin(w1 * 3 * v + w2); y = B(1) + o * Math.cos(w1 * 2 * v + w2); z = B(2) + o * Math.cos(w1 * 3 * v + w2); c = 1 + v; }
      pts.push(x, y, z, c); }
    hilos.push({ pieza: i, viva: R.viva, pts, fase: r() }); } });
  // colaborador: un hilo de otra especie que trepa abrazado al tronco
  // (invitado que todavía no aceptó = zarcillo corto al pie)
  const trepadoras = d.colaboradores.map((q, i) => { const p = [], tope = q.estado === 'invited' ? 0.13 : 1; for (let s = 0; s < 420; s++) { const v = s / 419 * tope, a = i * 2.1 + v * 15, R2 = radio * mix(2.3, 1.25, Math.sqrt(v)) + 0.05 + 0.02 * Math.sin(v * 60);
    p.push(Math.cos(a) * R2, alto * 0.78 * v, Math.sin(a) * R2); } return { ...q, pts: p }; });
  return escalar({ alto, radio, ramas, raices, hilos, trepadoras, vida: V }, k);
}
// COLONIA (temblón): de la misma raíz salen brotes, más jóvenes cuanto más lejos. Devuelve [{ A, x, z }] alrededor del tronco madre.
export function colonia(d, E = ESPECIE, cuantos = 9, radio = 1.9) { const V = vida(d); if (!V || !V.P.colonia || !d.piezas.length) return [];
  const z = azar(d.semilla * 31 + 77), años = V.dias / 365.25, fin = Date.parse(d.inicio || d.creado) + V.dias * DIA, R = [];
  for (let i = 0; i < cuantos; i++) { const l = radio * (0.3 + 0.7 * Math.sqrt((i + 0.4) / cuantos)), a = i * 2.39996 + 0.4 * z(), ed = años - (0.4 + 2.2 * l / radio) * (0.6 + 0.6 * z()); if (ed <= 0.05) continue; const f = new Date(fin).toISOString();
    R.push({ x: Math.cos(a) * l, z: Math.sin(a) * l, A: arbol({ ...d, semilla: d.semilla * 100 + i, piezas: d.piezas.slice(0, 6).map(p => ({ ...p, c: f, w: f })), raices: [], colaboradores: [], creado: f, inicio: new Date(fin - ed * 365.25 * DIA).toISOString(), fin: f, actividad: undefined }, { ...E, hilosPorPieza: Math.round(E.hilosPorPieza * 0.5) }) }); }
  return R; }
/** posición de cada árbol: quien comparte gente crece al lado; quien no comparte con nadie queda más lejos */
export function sembrar(B) {
  const lado = {}, vinc = B.vinculos || [];
  B.arboles.forEach(a => { a.piezas = a.piezas || []; a.raices = a.raices || []; a.colaboradores = a.colaboradores || []; lado[a.proyecto] = a.proyecto; });
  for (const v of vinc) { const x = lado[v.a], y = lado[v.b]; for (const k in lado) if (lado[k] === y) lado[k] = x; }
  const por = {}; B.arboles.forEach(a => (por[lado[a.proyecto]] = por[lado[a.proyecto]] || []).push(a));
  const solo = g => !g.some(x => x.colaboradores.length);
  const grupos: any[] = Object.keys(por).map(k => por[k]).sort((a, b) => (solo(a) ? 1 : 0) - (solo(b) ? 1 : 0) || a[0].proyecto - b[0].proyecto), T = [];
  grupos.forEach((g, k) => { const r = azar(g[0].proyecto * 101), a = k * 2.39996 + .5 * r(), d = 6.2 * Math.sqrt(k + .35) + (solo(g) ? 3.2 : 0);
    g.forEach((p, i) => { const b = i / g.length * 6.283 + r() * 6, s = g.length > 1 ? 1.25 : 0; T.push({ d: p, x: Math.cos(a) * d + Math.cos(b) * s, z: Math.sin(a) * d + Math.sin(b) * s }); }); });
  // nadie crece adentro de otro: entre dos que se pisan se corre el más chico, hasta que las copas apenas se toquen (el tamaño se estima por sus piezas)
  const talla = t => t.d.piezas.length ? 1.3 + .7 * Math.sqrt(t.d.piezas.length) : .6; if (!T.some(t => t.d.sitio)) for (let n = 0; n < 40; n++) { let toca = false;
    for (let i = 0; i < T.length; i++) for (let j = 0; j < i; j++) { const chico = talla(T[i]) <= talla(T[j]) ? T[i] : T[j], g = chico === T[i] ? T[j] : T[i], dx = chico.x - g.x, dz = chico.z - g.z, d = Math.hypot(dx, dz) || .01, falta = .85 * (talla(T[i]) + talla(T[j])) - d; if (falta > .02) { toca = true; chico.x += dx / d * falta * .6; chico.z += dz / d * falta * .6; } } if (!toca) break; }
  for (const t of T) { const s = t.d.sitio; if (s && isFinite(s[0]) && isFinite(s[1])) { const l = Math.max(1, Math.hypot(s[0], s[1]) / 32); t.x = s[0] / l; t.z = s[1] / l; } }   // el .json puede decir dónde va cada uno
  return T;
}
