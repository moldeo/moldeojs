/**
 * EL CUARTO DE VERDAD (FCA 26-dic-2026: «un modo pass-through que tenga en cuenta la geometría en la que estamos […] cada árbol está en un cuarto diferente»).
 * De los planos que el casco ya escaneó (WebXR plane-detection) saca los cuartos: un piso = un cuarto, con el punto más libre para plantar, el alto del techo y el lugar que hay alrededor.
 * Leer no guarda ni manda nada: la forma de la casa sólo se guarda cuando la persona toca «Guardar cuarto», y sólo la abre ella.
 */
export interface moCuarto { x: number; z: number; techo: number; libre: number; area: number; P?: number[][]; }
export const adentro = (x: number, z: number, P: number[][]) => { let c = false; for (let i = 0, j = P.length - 1; i < P.length; j = i++) if ((P[i][1] > z) != (P[j][1] > z) && x < (P[j][0] - P[i][0]) * (z - P[i][1]) / (P[j][1] - P[i][1]) + P[i][0]) c = !c; return c; };
const borde = (x: number, z: number, P: number[][]) => { let m = 1e9; for (let i = 0, j = P.length - 1; i < P.length; j = i++) { const a = P[j], b = P[i], dx = b[0] - a[0], dz = b[1] - a[1], t = Math.max(0, Math.min(1, ((x - a[0]) * dx + (z - a[1]) * dz) / (dx * dx + dz * dz || 1))); m = Math.min(m, Math.hypot(x - a[0] - dx * t, z - a[1] - dz * t)); } return m; };
const area = (P: number[][]) => { let s = 0; for (let i = 0, j = P.length - 1; i < P.length; j = i++) s += P[j][0] * P[i][1] - P[i][0] * P[j][1]; return Math.abs(s / 2); };

/** planos: [{ que: semanticLabel, plano: "horizontal"|"vertical", y, P: [[x, z]…] }] en metros; quien = dónde está la persona */
export function leerCuartos(planos: any[], quien: number[]): moCuarto[] {
  const H = planos.filter((p) => p.plano != "vertical" && p.P.length > 2), piso = H.filter((p) => p.que == "floor" || (!p.que && Math.abs(p.y) < .25)).filter((p) => area(p.P) > 1.5);
  const techos = H.filter((p) => p.que == "ceiling" || (!p.que && p.y > 1.9)), cosas = H.filter((p) => piso.indexOf(p) < 0 && techos.indexOf(p) < 0 && p.y > .2 && p.y < 1.8);
  return piso.map((f) => {
    const X = f.P.map((q: number[]) => q[0]), Z = f.P.map((q: number[]) => q[1]), x0 = Math.min.apply(null, X), x1 = Math.max.apply(null, X), z0 = Math.min.apply(null, Z), z1 = Math.max.apply(null, Z); let m = { x: (x0 + x1) / 2, z: (z0 + z1) / 2, libre: .3 }, mejor = -1;
    for (let i = 1; i < 24; i++) for (let j = 1; j < 24; j++) {
      const x = x0 + (x1 - x0) * i / 24, z = z0 + (z1 - z0) * j / 24; if (!adentro(x, z, f.P)) continue;
      let l = borde(x, z, f.P); for (const c of cosas) l = Math.min(l, adentro(x, z, c.P) ? 0 : borde(x, z, c.P)); const v = Math.min(l, Math.hypot(x - quien[0], z - quien[1]) - .5);   // no le crece encima a quien mira
      if (v > mejor) { mejor = v; m = { x, z, libre: Math.max(.3, l) }; }
    }
    const t = techos.filter((c) => adentro(m.x, m.z, c.P))[0] || techos[0]; return { x: m.x, z: m.z, libre: m.libre, techo: t ? t.y - f.y : 2.5, area: area(f.P), P: f.P };
  }).sort((a, b) => b.area - a.area);
}

/**
 * CALZAR el cuarto guardado con lo que el casco lee hoy (FCA 26-dic, #178): cada vez que se entra, el casco pone el origen en otro lado.
 * Prueba los giros y corrimientos que llevan un piso guardado sobre uno leído y se queda con el que hace coincidir más piezas del mismo nombre.
 * `guardado` y `vivo`: [{ semanticLabel, matrix[16], polygon[[x, z]…] }]. Devuelve la matriz guardado → vivo, o null si no es la misma casa. Lo borrado o movido no molesta: cuentan las paredes y los pisos.
 */
export function calzar(guardado: any[], vivo: any[]): { m: number[], bien: number, de: number, error: number } {
  const mira = (L: any[]) => L.map((p) => { const m = p.matrix, W = p.polygon.map((q: number[]) => [m[0] * q[0] + m[8] * q[1] + m[12], m[1] * q[0] + m[9] * q[1] + m[13], m[2] * q[0] + m[10] * q[1] + m[14]]), c = [0, 1, 2].map((e) => W.reduce((s: number, w: number[]) => s + w[e], 0) / W.length); return { l: p.semanticLabel, W, c, a: area(p.polygon) }; });
  const G = mira(guardado), V = mira(vivo), fijo = (p: any) => /^(wall|floor|ceiling|door|window)$/.test(p.l), F = G.filter(fijo), lados = (p: any) => p.W.map((w: number[], i: number) => { const n = p.W[(i + 1) % p.W.length], x = n[0] - w[0], z = n[2] - w[2]; return { g: Math.atan2(x, z), l: Math.hypot(x, z) }; }).sort((a: any, b: any) => b.l - a.l).slice(0, 3);
  let mejor: any = null; if (F.length < 3) return null;
  const probar = (g: number, s: any, v: any, dx = 0, dy = 0, dz = 0) => {
    const c = Math.cos(g), n = Math.sin(g), mueve = (q: number[]) => [c * (q[0] - s.c[0]) + n * (q[2] - s.c[2]) + v.c[0] + dx, q[1] - s.c[1] + v.c[1] + dy, -n * (q[0] - s.c[0]) + c * (q[2] - s.c[2]) + v.c[2] + dz]; let bien = 0, e = 0; const D = [0, 0, 0];
    for (const f of F) { const w = mueve(f.c); let m = .3, k: any = null; for (const x of V) if (x.l == f.l && Math.abs(x.a - f.a) < .15 * Math.max(x.a, f.a) + .05) { const d = Math.hypot(x.c[0] - w[0], x.c[1] - w[1], x.c[2] - w[2]); if (d < m) { m = d; k = x; } } if (k) { bien++; e += m; for (let i = 0; i < 3; i++) D[i] += k.c[i] - w[i]; } }
    return { g, s, v, dx, dy, dz, bien, e: bien ? e / bien : 9, D: D.map((d) => bien ? d / bien : 0) };
  };
  const gana = (q: any) => { if (!mejor || q.bien > mejor.bien || (q.bien == mejor.bien && q.e < mejor.e)) mejor = q; };
  for (const s of G) if (s.l == "floor") for (const v of V) if (v.l == "floor" && Math.abs(s.a - v.a) < .15 * Math.max(s.a, v.a)) for (const a of lados(s)) for (const b of lados(v)) for (const g of [b.g - a.g, b.g - a.g + Math.PI]) gana(probar(g, s, v));
  if (!mejor) return null; for (let i = 0; i < 12; i++) { const q = mejor, d = .02 / (1 + i / 3); gana(probar(q.g, q.s, q.v, q.dx + q.D[0], q.dy + q.D[1], q.dz + q.D[2])); for (const x of [-d, d]) gana(probar(mejor.g + x, mejor.s, mejor.v, mejor.dx, mejor.dy, mejor.dz)); }
  if (mejor.bien < Math.max(3, F.length * .6)) return null; const q = mejor, c = Math.cos(q.g), n = Math.sin(q.g), x = q.s.c, y = q.v.c;
  return { m: [c, 0, -n, 0, 0, 1, 0, 0, n, 0, c, 0, y[0] + q.dx - c * x[0] - n * x[2], y[1] + q.dy - x[1], y[2] + q.dz + n * x[0] - c * x[2], 1], bien: q.bien, de: F.length, error: q.e };
}
/**
 * EL LUGAR ELEGIDO para el árbol de un cuarto (FCA 27-dic, #196). El casco cambia el origen cada vez, así que se anota contra el piso: desde su primera esquina y a lo largo de su primer lado.
 * Vive sólo en este navegador (localStorage): cinco números por cuarto (el quinto, cuánto lo agrandó la persona), no se manda a ningún lado.
 */
/* 2: desde que los árboles no se achican para entrar (FCA #219), lo anotado antes ya no vale */ const LUGARES = "forest.lugares2", eje = (P: number[][]) => { const x = P[1][0] - P[0][0], z = P[1][1] - P[0][1], l = Math.hypot(x, z) || 1; return { x: x / l, z: z / l, l }; };
const leidos = (): any[] => { try { const L = JSON.parse(localStorage.getItem(LUGARES) || "[]"); return Array.isArray(L) ? L.filter((q: any) => q && [q.a, q.l, q.u, q.v].every((n: any) => isFinite(n))) : []; } catch (e) { return []; } };
const mismo = (q: any, c: moCuarto) => Math.abs(q.a - c.area) < .25 && Math.abs(q.l - eje(c.P).l) < .12;
export function lugarDe(c: moCuarto): { x: number, z: number, t?: number } { if (!c.P) return null; const q = leidos().filter((k) => mismo(k, c))[0], e = eje(c.P); return q ? { x: c.P[0][0] + e.x * q.u - e.z * q.v, z: c.P[0][1] + e.z * q.u + e.x * q.v, t: q.t > .2 && q.t < 4 ? q.t : 1 } : null; }
export function anotarLugar(c: moCuarto, x: number, z: number, t = 1) {
  if (!c.P) return; const e = eje(c.P), X = x - c.P[0][0], Z = z - c.P[0][1], r = (n: number) => +n.toFixed(3);
  try { localStorage.setItem(LUGARES, JSON.stringify([{ a: r(c.area), l: r(e.l), u: r(X * e.x + Z * e.z), v: r(-X * e.z + Z * e.x), t: r(t) }].concat(leidos().filter((k) => !mismo(k, c))).slice(0, 24))); } catch (e) { /* sin memoria en el navegador: vale por esta visita */ }
}
/** a · b, matrices de 16 por columnas */
export function por(a: number[], b: number[]): number[] { const r: number[] = []; for (let c = 0; c < 4; c++) for (let f = 0; f < 4; f++) { let s = 0; for (let k = 0; k < 4; k++) s += a[k * 4 + f] * b[c * 4 + k]; r.push(+s.toFixed(5)); } return r; }
