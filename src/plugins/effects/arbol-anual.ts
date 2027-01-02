// UN ÁRBOL QUE CRECE POR AÑOS, sin pirámide (FCA, 2-ene-2027). La regla sola: nada de dibujo (eso es particlesfractal-anual.ts). Se mide con .roots/moldeolab/scripts/arbol-anual/prueba.mjs.
// Cada tramo guarda quién es su madre. Nadie tiene lugar reservado. Una yema tiene CÓDIGO (lo que hereda), SEÑAL (lo que lee ahora) y MARCA (lo que le quedó de leer, y pasa a sus hijas).
export const CODIGO = { frio: 50, calor: 180, deja: .62, umbral: .22, tramos: 9, largo: .13, abre: 50, filo: 137.5, sube: .22, busca: .5, aguanta: .1, recuerda: .5, agua: 6, sombra: .06, engrosa: 1.5, encoge: 1, seca: 1 };
export const CLIMAS = { templado: { media: 12, amplitud: 10 }, calido: { media: 25, amplitud: 2 }, frio: { media: 5, amplitud: 13 } };
const azar = (a: number, b: number, c: number) => { let h = Math.imul(a + 1, 374761393) ^ Math.imul(b + 1, 668265263) ^ Math.imul(c + 1, 2147483647); h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
const mas = (a: number[], b: number[], k = 1): number[] => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k], lar = (a: number[]) => Math.sqrt(a[0] * a[0] + a[1] * a[1] + a[2] * a[2]), uni = (a: number[]) => { const l = lar(a) || 1; return a.map(x => x / l); }, cru = (a: number[], b: number[]) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const DIA = 5, V = .3, GX = 64, GY = 72;   // la sombra, en cubos de treinta centímetros
export interface Tramo { madre: number, dir: number[], largo: number, edad: number, dia: number, ano: number, hoja: boolean, anillos: number[], vive: boolean, orden: number, p: number[] | null, n: number, area: number }
export interface Yema { guia: boolean, en: number, dir: number[], punta: boolean, marca: number, frio: number, calor: number, orden: number, estado: string, faltan: number, gira: number }
export class ArbolAnual {
  semilla = 1; clima = CLIMAS.templado; lee = true; pared = false; /** viento que sopla siempre hacia +x (negativo: hacia -x), 0 = nada. Lo lee si `lee` */ viento = 0; c = CODIGO; dia = 0; tramos: Tramo[] = []; yemas: Yema[] = []; sombra = new Float32Array(GX * GY * GX); historia: any[] = []; nacidos = 0; brotadas = 0; /** lo que cayó este otoño: base, punta, radio abajo y arriba */ secas: number[][] = []; secaron = -1;
  constructor(o: any = {}) { for (const k of ['semilla', 'clima', 'lee', 'pared', 'viento']) if (o[k] !== undefined) (this as any)[k] = o[k]; this.c = Object.assign({}, CODIGO, o.codigo || {}); this.yema(-1, [0, 1, 0], true, .8, this.c.frio, 0, true); }
  // --- el contexto
  temperatura(d = this.dia) { return this.clima.media - this.clima.amplitud * Math.cos(2 * Math.PI * (d % 365) / 365); }   // día 0 = pleno invierno
  horas(d = this.dia) { return 12 - 4 * Math.cos(2 * Math.PI * (d % 365) / 365); }
  luz(p: number[]) { if (p[1] < 0) return 0; /* bajo tierra no hay */ const x = Math.floor(p[0] / V) + GX / 2, y = Math.floor(p[1] / V), z = Math.floor(p[2] / V) + GX / 2, f: number = x < 0 || z < 0 || y < 0 || x >= GX || z >= GX || y >= GY ? 0 : this.sombra[(y * GX + z) * GX + x]; return Math.exp(-f) * (this.pared && p[0] < .4 ? Math.max(.08, .5 + p[0] * .5) : 1); }
  /** cuánto sacude el viento un punto: más arriba más, y menos si del lado de donde viene hay hojas que lo paran */
  sacude(p: number[]) { if (!this.viento || !this.lee || p[1] <= 0) return 0; let f = 0; const y = Math.floor(p[1] / V), z = Math.floor(p[2] / V) + GX / 2; for (let k = 1; k < 5; k++) { const x = Math.floor(p[0] / V) + GX / 2 - (this.viento > 0 ? k : -k); if (x >= 0 && x < GX && y < GY && z >= 0 && z < GX) f += this.sombra[(y * GX + z) * GX + x]; } return Math.abs(this.viento) * Math.min(1, p[1] / 3) * Math.exp(-f * .5); }
  sombrea() { const S = this.sombra; S.fill(0); for (const t of this.tramos) if (t.vive && t.hoja) { const p = this.punta(t), x = Math.floor(p[0] / V) + GX / 2, y = Math.floor(p[1] / V), z = Math.floor(p[2] / V) + GX / 2; for (let q = 1; q < 6; q++) { const h = y - q, f = this.c.sombra * Math.pow(1.7, 1 - q); if (h < 0 || h >= GY) continue; for (let k = Math.max(0, z - q); k <= Math.min(GX - 1, z + q); k++) for (let i = Math.max(0, x - q); i <= Math.min(GX - 1, x + q); i++) S[(h * GX + k) * GX + i] += f; } } }
  // --- la forma
  base(t: Tramo): number[] { return t.madre < 0 ? [0, 0, 0] : this.punta(this.tramos[t.madre]); }
  punta(t: Tramo): number[] { if (t.p) return t.p; return t.p = mas(this.base(t), t.dir, t.largo); }
  private yema(en: number, dir: number[], punta: boolean, marca: number, frio: number, orden: number, guia = false) { this.yemas.push({ guia, en, dir, punta, marca, frio, calor: 0, orden, estado: 'duerme', faltan: 0, gira: azar(this.semilla, this.brotadas++, 1) * 360 }); }
  /** corta la punta que guía */ cortarGuia() { const y = this.yemas.find((q) => q.guia); if (y) { y.estado = 'muere'; y.guia = false; } }
  // --- un paso de cinco días
  paso() {
    const c = this.c, T = this.temperatura(), H = this.horas(), crece = H > this.horas(this.dia - DIA);
    // 1. cada yema lee y anota
    for (const y of this.yemas) if (y.estado == 'duerme') { if (!this.lee) { y.frio = c.frio; if (this.dia % 365 >= 90 && this.dia % 365 < 95) y.calor = c.calor; continue; } if (T > -2 && T < 8) y.frio += DIA; if (y.frio >= c.frio && T > 5) y.calor += (T - 5) * DIA; }
    // 2. despiertan de arriba para abajo: la que ya está despierta avisa hacia el pie, y el aviso se apaga con la distancia
    if (!this.lee || crece) { const av = new Float32Array(this.tramos.length + 1), de = this.porTramo(); const mira = (L: number[], n: { a: number }) => { for (const i of L || []) { const y = this.yemas[i]; if (y.estado == 'duerme' && y.calor >= c.calor && (!this.lee || n.a < c.umbral)) { const q = this.lee ? this.luz(y.en < 0 ? [0, 0, 0] : this.punta(this.tramos[y.en])) : 1; const v = this.lee ? q * (1 - c.recuerda + c.recuerda * y.marca) / (1 + Math.pow((y.en < 0 ? 0 : this.punta(this.tramos[y.en])[1]) / c.agua, 2)) /* cuanto más alta, menos agua le llega */ : .55 * Math.pow(.8, y.orden); y.faltan = Math.round(c.tramos * v * (y.punta ? 1 : .7) / (1 + c.encoge * (y.en < 0 ? 0 : this.sacude(this.punta(this.tramos[y.en]))))) /* sacudida, crece más corto */; y.estado = y.faltan > 0 ? 'despierta' : 'duerme'; y.calor = y.faltan > 0 ? y.calor : 0; } if (y.estado == 'despierta' || y.estado == 'hizo' && crece) n.a += 1; } };
      for (let i = this.tramos.length - 1; i >= 0; i--) { const t = this.tramos[i]; if (!t.vive) continue; const n = { a: av[i + 1] }; const L = (de[i + 1] || []).sort((a, b) => (this.yemas[b].punta ? 1 : 0) - (this.yemas[a].punta ? 1 : 0)); mira(L, n); if (t.hoja) n.a = Math.max(n.a, 1); /* el brote del año avisa entero, no sólo su punta */ av[t.madre + 1] += n.a * c.deja; } mira(de[0], { a: av[0] }); }
    // 3. la despierta hace UN tramo, corto, con su hoja y una yema dormida al costado
    for (const y of this.yemas.slice()) if (y.estado == 'despierta') { if (y.faltan-- <= 0) { y.estado = 'hizo'; continue; }
      let d = y.dir; if (this.lee) { const p = y.en < 0 ? [0, 0, 0] : this.punta(this.tramos[y.en]); let g = [0, 0, 0]; for (const e of [[1, 0, 0], [-1, 0, 0], [0, 0, 1], [0, 0, -1], [0, 1, 0], [0, -1, 0]]) g = mas(g, e, this.luz(mas(p, e, V))); d = mas(d, g, c.busca); } const r = (k: number) => azar(this.semilla, this.nacidos, k) - .5; d = uni(mas(mas(d, [0, 1, 0], y.orden ? c.sube * .15 : c.sube), [r(2), r(3), r(4)], .22));
      // el suelo frena: si al terminar de estirarse la punta quedaría bajo tierra, el tramo se acuesta
      let pie = 0; for (let k = y.en; k >= 0; k = this.tramos[k].madre) { const t = this.tramos[k]; if (t.edad >= 40) { pie += this.punta(t)[1]; break; } pie += t.dir[1] * c.largo; } if (pie + d[1] * c.largo < 0) { const v = Math.max(-1, Math.min(.5, (.01 - pie) / c.largo)), h = Math.sqrt(d[0] * d[0] + d[2] * d[2]) || 1, e = Math.sqrt(1 - v * v) / h; d = [d[0] * e, v, d[2] * e]; }
      const i = this.tramos.push({ madre: y.en, dir: d, largo: c.largo * .1, edad: 0, dia: this.dia, ano: Math.floor(this.dia / 365), hoja: true, anillos: [], vive: true, orden: y.orden, p: null, n: this.nacidos++, area: 2e-5 }) - 1; y.en = i; y.dir = d; y.gira += c.filo;
      const q = this.lee ? this.luz(this.punta(this.tramos[i])) : 1; y.marca = y.marca * .7 + q * .3;   // anota la luz que va encontrando
      const a = y.gira * Math.PI / 180, u = uni(cru(d, Math.abs(d[1]) < .9 ? [0, 1, 0] : [1, 0, 0])), w = cru(d, u), s = Math.sin(c.abre * Math.PI / 180); this.yema(i, uni(mas(mas(d.map(x => x * Math.cos(c.abre * Math.PI / 180)), u, s * Math.cos(a)), w, s * Math.sin(a))), false, y.marca, 0, y.orden + 1); }
    // 4. lo nuevo se estira; lo viejo ya no cambia de largo
    for (const t of this.tramos) { t.p = null; if (t.vive && t.edad < 40) { t.edad += DIA; const s = Math.min(1, t.edad / 40); t.largo = c.largo * (.1 + .9 * s * s * (3 - 2 * s)); } }
    if (this.dia % 20 == 0) this.sombrea();
    const a = this.dia % 365; this.dia += DIA; if (a < 300 && a + DIA >= 300) this.otono();
  }
  private porTramo(): number[][] { const de: number[][] = []; this.yemas.forEach((y, i) => { if (y.estado != 'muere') (de[y.en + 1] = de[y.en + 1] || []).push(i); }); return de; }
  // --- otoño: suma un anillo, caen las hojas, se seca lo que no junta luz, y la punta vuelve a dormirse con su marca
  private otono() { const n = this.tramos.length, hojas = new Float32Array(n), luz = new Float32Array(n), mece = new Float32Array(n); this.sombrea();
    for (let i = n - 1; i >= 0; i--) { const t = this.tramos[i]; if (!t.vive) continue; if (t.hoja) { hojas[i]++; luz[i] += this.lee ? this.luz(this.punta(t)) : 1; mece[i] += this.sacude(this.punta(t)); } const an = hojas[i] > 0 ? (hojas[i] + this.c.engrosa * mece[i]) * 9e-6 /* y el anillo es más ancho si lo que sostiene se sacudió */ : 1e-6; t.anillos.push(an); t.area += an; if (t.madre >= 0) { hojas[t.madre] += hojas[i]; luz[t.madre] += luz[i]; mece[t.madre] += mece[i]; } }
    const cae = new Uint8Array(n); let caen = 0; for (let i = 0; i < n; i++) { const t = this.tramos[i]; if (!t.vive) continue; if (t.madre >= 0 && (cae[t.madre] || this.lee && this.tramos[t.madre].orden < t.orden && luz[i] < this.c.aguanta * Math.max(1, hojas[i]) && t.anillos.length > 2)) { cae[i] = 1; t.vive = false; caen++; } }
    // el viento del invierno seca las yemas más expuestas (reparo: la copa de ese año). Con `seca` 1 mueren 33 de cien con sacudida .4 y 6 con .06: lo publicado para pinos del límite del bosque es 10 a 50 contra 0 a 10
    if (this.viento && this.lee && this.temperatura(0) < 5) for (const y of this.yemas) if (y.en >= 0 && y.estado != 'muere' && azar(Math.round(y.gira * 1e4), Math.floor(this.dia / 365), 9) < 1 - Math.exp(-this.c.seca * this.sacude(this.punta(this.tramos[y.en])))) { y.estado = 'muere'; y.guia = false; }
    for (const y of this.yemas) { if (y.en >= 0 && cae[y.en]) y.estado = 'muere'; if (y.estado == 'hizo' || y.estado == 'despierta') { y.estado = 'duerme'; y.frio = 0; y.calor = 0; } if (y.estado == 'duerme' && y.calor > 0) { y.calor = 0; y.frio = 0; } }
    let nacen = 0; for (const t of this.tramos) { if (t.hoja) nacen++; t.hoja = false; }
    // lo que murió deja su forma para que se la vea secarse, y su lugar se libera
    this.secas = []; this.secaron = this.dia; const va = new Int32Array(n).fill(-1), T: Tramo[] = []; this.tramos.forEach((t, i) => { this.punta(t); if (t.vive) { va[i] = T.length; T.push(t); } else if (this.secas.length < 4000) { const r = this.radio(t); this.secas.push([...this.base(t), ...this.punta(t), r, r]); } });
    for (const t of T) if (t.madre >= 0) t.madre = va[t.madre]; this.yemas = this.yemas.filter((y) => y.estado != 'muere' && (y.en < 0 || va[y.en] >= 0)); for (const y of this.yemas) if (y.en >= 0) y.en = va[y.en]; this.tramos = T;
    this.historia.push({ ano: Math.floor(this.dia / 365), nacen, caen, viven: T.length, duermen: this.yemas.length }); }
  vivir(anos: number) { for (let i = 0; i < anos * 73; i++) this.paso(); return this; }
  radio(t: Tramo): number { return Math.sqrt(t.area / Math.PI); }
  alto() { return this.tramos.reduce((m, t) => t.vive ? Math.max(m, this.punta(t)[1]) : m, 0); }
  huella() { let h = 0; for (const t of this.tramos) if (t.vive) for (const x of this.punta(t)) h = (Math.imul(h, 31) + Math.round(x * 1000)) | 0; return h; }
}
