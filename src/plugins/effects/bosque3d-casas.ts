/**
 * LAS CASAS Y LAS FIGURAS (FCA 29-dic-2026: «que en esa regla estén las casas representadas… dónde está el medio cielo, dónde está mi ascendente, qué signo está ascendiendo»; «basate en todo lo que tenemos en LDP»).
 * Las mismas cuentas que Lectura de Paisajes: casas de Placidus, y las figuras de aspectos de Huber con sus orbes, firmas y colores (odoo_connector_api_ldps, models/connection_account.py).
 * El ascendente es el grado de la eclíptica que cruza el horizonte del este; el medio cielo, el que cruza el meridiano. Las otras casas reparten en tres el tiempo que cada grado tarda entre uno y otro.
 */
const G = Math.PI / 180, sen = (x: number) => Math.sin(x * G), cos = (x: number) => Math.cos(x * G), vuelta = (x: number) => ((x % 360) + 360) % 360, at = (y: number, x: number) => vuelta(Math.atan2(y, x) / G);
/** `c` = dónde empieza cada casa, de la 1 a la 12. Cerca de los polos hay grados que no salen ni se ponen: ahí Placidus no existe y se reparte en partes iguales (Porfirio) */
export function casas(ms: number, latitud: number, longitud: number): { c: number[]; asc: number; mc: number; placidus: boolean } {
  const d = ms / 86400000 + 2440587.5 - 2451545, e = 23.439 - .00000036 * d, r = vuelta(280.46061837 + 360.98564736629 * d + longitud), la = Math.max(-89.9, Math.min(89.9, latitud)), tf = Math.tan(la * G), te = Math.tan(e * G);
  const mc = at(sen(r), cos(r) * cos(e)); let asc = at(cos(r), -(sen(r) * cos(e) + tf * sen(e))); if (vuelta(asc - mc) > 180) asc = vuelta(asc + 180);
  let bien = true; const cusp = (off: number, f: number) => { let a = r + off; for (let i = 0; i < 40; i++) { const k = tf * sen(a) * te; if (Math.abs(k) >= 1) { bien = false; return 0; } const b = r + off + f * Math.asin(k) / G; if (Math.abs(b - a) < 1e-6) { a = b; break; } a = b; } return at(sen(a), cos(a) * cos(e)); };
  let c11 = cusp(30, 1 / 3), c12 = cusp(60, 2 / 3), c2 = cusp(120, 2 / 3), c3 = cusp(150, 1 / 3); if (Math.abs(la) > 90 - e) bien = false;
  if (!bien) { const q = vuelta(asc - mc) / 3, w = (180 - q * 3) / 3; c11 = vuelta(mc + q); c12 = vuelta(mc + 2 * q); c2 = vuelta(asc + w); c3 = vuelta(asc + 2 * w); }
  const o = (x: number) => vuelta(x + 180); return { c: [asc, c2, c3, o(mc), o(c11), o(c12), o(asc), o(c2), o(c3), mc, c11, c12], asc, mc, placidus: bien };
}
export function casaDe(c: number[], lon: number): number { for (let i = 0; i < 12; i++) if (vuelta(lon - c[i]) < vuelta(c[(i + 1) % 12] - c[i])) return i + 1; return 1; }

/** los aspectos con los que se arman las figuras: letra, ángulo, orbe */
const LAZOS: [string, number, number][] = [["c", 0, 8], ["1", 30, 1.5], ["2", 60, 5], ["3", 90, 8], ["4", 120, 5], ["5", 150, 3], ["6", 180, 8]];
export const COLOR_LAZO: any = { c: "#ffb84d", 1: "#5fd67a", 2: "#5a9cff", 3: "#ff6250", 4: "#5a9cff", 5: "#5fd67a", 6: "#ff6250" };
export function lazo(a: number, b: number): { l: string; orbe: number } { let x = Math.abs(vuelta(a - b)); if (x > 180) x = 360 - x; for (const [l, g, o] of LAZOS) if (Math.abs(x - g) <= o) return { l, orbe: Math.abs(x - g) }; return null; }
const TRES: any = { 336: "Triángulo de Rendimiento", 444: "Gran Trígono", 224: "Triángulo de Talento Pequeño", 246: "Triángulo de Ambivalencia", 156: "Triángulo de Excitación", 145: "Figura de Búsqueda", 255: "Dedo de Dios", 112: "Ojo", 123: "Aprendizaje Pequeño", 134: "Aprendizaje Mediano", 235: "Aprendizaje Grande", 345: "Triángulo Dominante" };
const CUATRO: [string, number[]][] = [["Gran Cruz", [0, 90, 180, 270]], ["Rectángulo Místico", [0, 60, 180, 240]], ["Cometa", [0, 120, 180, 240]], ["Cuna", [0, 60, 120, 180]], ["Trapecio", [0, 60, 150, 270]], ["Figura de Aspiración", [0, 30, 60, 210]], ["Escudo", [0, 30, 90, 120]], ["Animat", [0, 30, 90, 270]], ["Deco", [0, 60, 150, 240]], ["Represent", [0, 30, 120, 240]], ["Arena", [0, 30, 90, 210]], ["Arena", [0, 30, 120, 180]], ["Rectángulo de Excitación", [0, 30, 180, 210]]];
const GIROS = [[0, 1, 2, 3], [1, 2, 3, 0], [2, 3, 0, 1], [3, 0, 1, 2], [0, 3, 2, 1], [3, 2, 1, 0], [2, 1, 0, 3], [1, 0, 3, 2]];
/** la firma de cuatro, ya en orden: los cuatro lados y las dos diagonales, la menor de sus ocho simetrías */
function firma(q: number[]): string { let m = ""; for (const p of GIROS) { let s = ""; for (const [i, j] of [[0, 1], [1, 2], [2, 3], [3, 0], [0, 2], [1, 3]]) { const z = lazo(q[p[i]], q[p[j]]); if (!z) return ""; s += z.l; } if (!m || s < m) m = s; } return m; }
let FIRMAS: any = null;
export interface Figura { t: string; de: any[]; orbe: number }
/** todas las figuras de este momento; primero las de cuatro y, entre iguales, las más exactas */
export function figuras(L: any[]): Figura[] {
  if (!FIRMAS) { FIRMAS = {}; for (const [t, q] of CUATRO) FIRMAS[firma(q)] = t; } const A = L.slice().sort((a, b) => a.lon - b.lon), n = A.length, R: Figura[] = [], z = (i: number, j: number) => lazo(A[i].lon, A[j].lon);
  for (let i = 0; i < n; i++) for (let j = i + 1; j < n; j++) { const a = z(i, j); if (!a) continue; for (let k = j + 1; k < n; k++) { const b = z(j, k), c = z(i, k); if (!b || !c) continue; const t = TRES[[a.l, b.l, c.l].sort().join("")]; if (t) R.push({ t, de: [A[i], A[j], A[k]], orbe: (a.orbe + b.orbe + c.orbe) / 3 });
    for (let m = k + 1; m < n; m++) { const f = firma([A[i].lon, A[j].lon, A[k].lon, A[m].lon]), t4 = f && FIRMAS[f]; if (t4) R.push({ t: t4, de: [A[i], A[j], A[k], A[m]], orbe: (a.orbe + b.orbe + c.orbe + z(i, m).orbe + z(j, m).orbe + z(k, m).orbe) / 6 }); } } }
  return R.sort((a, b) => b.de.length - a.de.length || a.orbe - b.orbe);
}

const ELEM = ["#ff7a4c", "#86db6c", "#ffd66b", "#5aa9ff"];
/** la rueda de LDP: el ascendente a la izquierda, los signos hacia la izquierda y abajo, las casas, y adentro los hilos de los aspectos. La figura elegida va gruesa y rellena */
export function rueda(c: CanvasRenderingContext2D, x: number, y: number, R: number, L: any[], K: any, F: Figura, quien: string, trazos: string[], fuente: string) {
  const p = (lon: number, r: number) => { const a = (180 - (lon - K.asc)) * G; return [x + Math.cos(a) * r, y + Math.sin(a) * r]; }, raya = (a: number[], b: number[], w: number, k: string) => { c.lineWidth = w; c.strokeStyle = k; c.beginPath(); c.moveTo(a[0], a[1]); c.lineTo(b[0], b[1]); c.stroke(); }, r1 = R * .83, r2 = R * .62;
  c.save(); c.lineCap = "round"; c.textAlign = "center"; c.textBaseline = "middle"; c.fillStyle = "rgba(6,12,17,.86)"; c.beginPath(); c.arc(x, y, R + 6, 0, 7); c.fill();
  for (let s = 0; s < 12; s++) { const a = (180 - (s * 30 - K.asc)) * G, b = a - 30 * G; c.beginPath(); c.arc(x, y, R, a, b, true); c.arc(x, y, r1, b, a); c.closePath(); c.globalAlpha = .16; c.fillStyle = ELEM[s % 4]; c.fill(); c.globalAlpha = 1; c.lineWidth = 2; c.strokeStyle = "rgba(150,190,190,.5)"; c.stroke(); const q = p(s * 30 + 15, (R + r1) / 2), e = R * .115 / 100; c.save(); c.translate(q[0] - 50 * e, q[1] - 50 * e); c.scale(e, e); c.lineWidth = 9; c.strokeStyle = ELEM[s % 4]; c.stroke(new Path2D(trazos[s])); c.restore(); }
  for (let i = 0; i < 12; i++) { const a = K.c[i], an = i % 3 == 0; raya(p(a, r2), p(a, r1), an ? 5 : 2, an ? "#ffe6b0" : "rgba(190,175,240,.65)"); const q = p(a + vuelta(K.c[(i + 1) % 12] - a) / 2, r2 + R * .035); c.font = "600 " + Math.round(R * .058) + fuente; c.fillStyle = "#b9a9ee"; c.fillText("" + (i + 1), q[0], q[1]); }
  c.lineWidth = 2; c.strokeStyle = "rgba(150,190,190,.5)"; c.beginPath(); c.arc(x, y, r2, 0, 7); c.stroke();
  const de = F ? F.de : []; if (F) { c.beginPath(); de.forEach((o: any, i: number) => { const q = p(o.lon, r2); i ? c.lineTo(q[0], q[1]) : c.moveTo(q[0], q[1]); }); c.closePath(); c.fillStyle = "rgba(223,245,176,.10)"; c.fill(); }
  for (const fu of [0, 1]) for (let i = 0; i < L.length; i++) for (let j = i + 1; j < L.length; j++) { const z = lazo(L[i].lon, L[j].lon), en = de.indexOf(L[i]) >= 0 && de.indexOf(L[j]) >= 0; if (!z || z.l == "c" || +en != fu) continue; c.globalAlpha = en ? 1 : .32; raya(p(L[i].lon, r2), p(L[j].lon, r2), en ? 6 : 2, COLOR_LAZO[z.l]); } c.globalAlpha = 1;
  // los nombres se corren para no pisarse; el punto queda en su grado
  const O = L.slice().sort((a, b) => vuelta(a.lon - K.asc) - vuelta(b.lon - K.asc)).map((o) => ({ o, a: vuelta(o.lon - K.asc) })); for (let v = 0; v < 30; v++) for (let i = 0; i < O.length; i++) { const s = O[(i + 1) % O.length], f = 11 - vuelta(s.a - O[i].a); if (f > 0 && f < 11.01) { O[i].a -= f / 2; s.a += f / 2; } }
  for (const { o, a } of O) { const yo = o.n == quien, en = de.indexOf(o) >= 0, q = p(o.lon, r2), z = p(a + K.asc, (r1 + r2) / 2 + R * .015); c.fillStyle = yo ? "#dff5b0" : "#f2ead6"; c.beginPath(); c.arc(q[0], q[1], yo ? 10 : 6, 0, 7); c.fill(); c.font = (yo || en ? "700 " : "500 ") + Math.round(R * .066) + fuente; c.globalAlpha = yo || en || !F ? 1 : .6; c.fillText(o.t.slice(0, 3), z[0], z[1]); c.globalAlpha = 1; }
  c.restore();
}
