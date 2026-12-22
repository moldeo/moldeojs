// @ts-nocheck
/* tslint:disable */
// Generador del bosque (función pura: mismos datos ⇒ mismo bosque). Boceto de origen: .roots/moldeolab/bosque/arbol-hilos.js (FCA 22-dic-2026).
// Especie «moldeolab»: el árbol es un haz de HILOS. Cada hilo nace en la punta de una raíz (tarea), sube por el tronco
// y termina en una rama (pieza). Función pura y determinista: mismos datos ⇒ mismo árbol. Sin dependencias (se porta a moldeojs).
// tronco = proporción del tronco respecto del árbol (alto desnudo y grosor). 1 = el primer dibujo; FCA 22-dic: «achicaría un poco el tronco».
export const ESPECIE = { tronco: 0.7, hilosPorPieza: 110, ramitas: 9, pasos: 90, altoBase: 1.7, torsion: 2.6, apertura: 2.9, caida: 0.3,
  colorRaiz: [0.95, 0.62, 0.30], colorTronco: [0.20, 0.62, 0.78], colorHoja: [0.62, 0.95, 0.86], colorViva: [1.0, 0.82, 0.55] };
export function azar(s) { let a = s >>> 0; return () => { a = (a + 0x6D2B79F5) >>> 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
const mix = (a, b, t) => a + (b - a) * t, suave = t => t * t * (3 - 2 * t);
export function arbol(d, E = ESPECIE) {
  if (!d.piezas.length) {   // proyecto sin piezas todavía = BROTE: el mismo árbol, chiquito y con dos hojas sin nombre
    const h = { n: '', c: d.creado, w: d.creado }, B = arbol({ ...d, piezas: [h, h] }, { ...E, hilosPorPieza: 45, ramitas: 2 }), k = 0.27, e3 = p => p.map(x => x * k);
    B.hilos.forEach(o => { for (let i = 0; i < o.pts.length; i++) if (i % 4 < 3) o.pts[i] *= k; });
    B.ramas = []; B.raices.forEach(q => q.punta = e3(q.punta)); B.trepadoras.forEach(q => q.pts = e3(q.pts)); return { ...B, alto: B.alto * k, radio: B.radio * k, brote: true }; }
  const r = azar(d.semilla * 7919), g = () => (r() + r() + r() - 1.5) / 1.5;
  const nP = d.piezas.length, nR = Math.max(1, d.raices.length);
  const altoN = E.altoBase + 0.85 * Math.log2(1 + nP), baja = altoN * 0.40 * (1 - E.tronco), alto = altoN - baja, radio = (0.13 + 0.05 * Math.sqrt(nP)) * mix(0.35, 1, E.tronco);   // escala suave: no premia cantidad
  const t0 = Date.parse(d.creado), tm = Math.max(1, ...d.piezas.map(p => Date.parse(p.w) - t0));
  const ramas = d.piezas.map((p, i) => { const a = i / nP * Math.PI * 2 + 0.25 * g(), h = mix(0.40, 0.92, (i * 0.618 + 0.13) % 1);
    const L = E.apertura * mix(0.85, 1.15, r()) * mix(1.25, 0.62, h); const viva = (Date.parse(p.w) - t0) / tm;
    return { ...p, a, h, L, viva, punta: [Math.cos(a) * L, altoN * h - baja + L * 0.62 - E.caida * r(), Math.sin(a) * L] }; });
  const sinR = !d.raices.length, nQ = sinR ? 5 : nR;   // sin tareas: raicillas cortas y sin nombre
  const raices = (sinR ? Array.from({ length: 5 }, () => ({ n: '' })) : d.raices).map((q, i) => { const a = (i + 0.5) / nQ * Math.PI * 2 + 0.3 * g(), L = mix(1.5, 2.5, r()) * (sinR ? 0.36 : 1);
    return { ...q, a, L, punta: [Math.cos(a) * L, -0.55 - 0.7 * r(), Math.sin(a) * L] }; });
  const hilos = [];
  ramas.forEach((R, i) => {
    // ramitas: la rama se abre en varias puntas y cada hilo elige una
    const tw = Array.from({ length: E.ramitas }, () => { const a = R.a + 1.25 * g(), l = R.L * mix(0.55, 1.08, r()); return [Math.cos(a) * l, R.punta[1] + 0.75 * g() - 0.12, Math.sin(a) * l]; });
    for (let k = 0; k < E.hilosPorPieza; k++) {
    const Q = raices[(i + k) % nQ], ph = r() * Math.PI * 2, rr = Math.sqrt(r()), og = 0.46 * Math.pow(r(), 0.7), T = tw[Math.floor(r() * tw.length)], sub = r() * 6.283, el = g();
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
  return { alto, radio, ramas, raices, hilos, trepadoras };
}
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
  return T;
}
