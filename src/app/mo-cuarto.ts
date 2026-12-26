/**
 * EL CUARTO DE VERDAD (FCA 26-dic-2026: «un modo pass-through que tenga en cuenta la geometría en la que estamos […] cada árbol está en un cuarto diferente»).
 * De los planos que el casco ya escaneó (WebXR plane-detection) saca los cuartos: un piso = un cuarto, con el punto más libre para plantar, el alto del techo y el lugar que hay alrededor.
 * Todo queda en el navegador: no se guarda ni se manda la forma de la casa.
 */
export interface moCuarto { x: number; z: number; techo: number; libre: number; area: number; }
const adentro = (x: number, z: number, P: number[][]) => { let c = false; for (let i = 0, j = P.length - 1; i < P.length; j = i++) if ((P[i][1] > z) != (P[j][1] > z) && x < (P[j][0] - P[i][0]) * (z - P[i][1]) / (P[j][1] - P[i][1]) + P[i][0]) c = !c; return c; };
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
    const t = techos.filter((c) => adentro(m.x, m.z, c.P))[0] || techos[0]; return { x: m.x, z: m.z, libre: m.libre, techo: t ? t.y - f.y : 2.5, area: area(f.P) };
  }).sort((a, b) => b.area - a.area);
}
