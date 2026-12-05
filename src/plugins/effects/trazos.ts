import * as MO from "moldeojs";
import * as THREE from "three";

/**
 * trazos — partículas que CAMINAN y dejan una línea de marcador (FCA 05-dic-2026, dibujo de Luciana Melina, LDP 9858).
 * Registrado como `trazos` (y alias `lineas`). Proyecto de prueba: molrepos/inphini/L09_Luciana.
 *
 * CÓMO PIENSA
 *  · cada partícula es una MANO (centro) que camina con rumbo θ a `velocidad`, girando con curvatura·ruido₁ (serpenteo) y
 *    volviendo al campo si se sale del margen; la PUNTA del marcador = centro + un gesto:
 *      rulo   : giro de radio `rulo_radio` alrededor del centro mientras avanza ⇒ cicloide con bucles (la «l» cursiva, llll)
 *      zigzag : vaivén perpendicular al rumbo, `zigzag_amp` de ancho a `zigzag_vel` Hz ⇒ el rayado/serrucho del marcador
 *    cada gesto entra y sale con una RÁFAGA suave (ruido 1D > umbral; `rulos` y `zigzag` = qué tan seguido, 0..1) ⇒ la punta
 *    nunca salta. Ruidos de valor 1D sembrados (`semilla`) ⇒ el mismo dibujo cada vez.
 *  · se integra con PASO FIJO (1/240 s) contra el reloj del efecto ⇒ el trazo es continuo y el mismo a 10 o a 60 FPS
 *    (con un `plane` animado por expresiones, a pocos FPS la línea sale punteada: por eso es un plugin).
 *  · la estela es una CINTA (dos vértices por punto, ±grosor/2 sobre la normal) con borde suave en el shader — las líneas de
 *    WebGL miden 1 px. `largo` = segundos de trazo que quedan dibujados (después la cola se borra; `desvanecer` la apaga antes).
 *  · COLOR: cada `cambio_color` segundos la partícula «cambia de marcador»: elige uno de los marcadores de la imagen `fuente`
 *    con la frecuencia con que aparece CERCA de donde está (ver leerTinta).
 *    Sin `fuente` (o sin cargar) ⇒ paleta por zona del dibujo de Luciana: arriba amarillos/naranjas, medio rojos/rosas,
 *    abajo azules/violetas, verdes y negros sueltos.
 *  · CAMPO: el rectángulo de la imagen `fuente` (aspecto de la imagen, o `aspecto`) CONTENIDO en el lienzo, menos `margen`.
 *
 * PARÁMETROS (todos FUNCTION, se pueden animar con `seconds` — nunca `time`, que es un ángulo):
 *   cantidad (1) · velocidad (0.10 anchos/s) · curvatura (6 rad/s) · rulos (0.6) · rulo_radio (0.008 del ancho)
 *   zigzag (0.45) · zigzag_amp (0.012) · zigzag_vel (4.5 Hz) · grosor (0.0024 del ancho) · grosor_var (0.45: cada marcador
 *   ×(1±var)) · largo (60 s) · desvanecer (0..1) · cambio_color (1.4 s) · saturacion (1.35) · semilla (1)
 *   margen (0.03) · recorrido (0.5: cuánto la tira un punto que recorre lento todo el campo) · aspecto (0 = el de la imagen) · alpha (opacidad de la tinta) · fuente (TEXTURE)
 */

const VS = `
attribute vec4 aCol; attribute float aSide; attribute float aT;
uniform float uNow, uLargo, uFade;
varying vec4 vCol; varying float vSide;
void main() {
  vCol = aCol; vSide = aSide;
  float age = (uNow - aT) / max(0.001, uLargo);                         // 0 recién dibujado · 1 a punto de borrarse
  if (uFade > 0.0) vCol.a *= clamp((1.0 - age) / uFade, 0.0, 1.0);
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}`;
const FS = `
precision mediump float;
uniform float uAlpha;
varying vec4 vCol; varying float vSide;
void main() {
  float e = 1.0 - smoothstep(0.55, 1.0, abs(vSide));                    // borde suave (antialias de la cinta)
  gl_FragColor = vec4(vCol.rgb, vCol.a * uAlpha * e);
}`;

/** PRNG sembrado (mulberry32) */
function rng(seed: number) {
  let a = (seed >>> 0) || 1;
  return () => { a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
/** ruido de valor 1D suave en [-1, 1], tabla sembrada */
class Ruido1 {
  private v: Float32Array;
  constructor(r: () => number, n = 512) { this.v = new Float32Array(n); for (let i = 0; i < n; i++) this.v[i] = r() * 2 - 1; }
  at(x: number): number {
    const n = this.v.length, i = Math.floor(x), f = x - i, a = this.v[((i % n) + n) % n], b = this.v[(((i + 1) % n) + n) % n];
    const s = f * f * (3 - 2 * f); return a + (b - a) * s;
  }
}

/** paleta por zona (v = 0 arriba … 1 abajo), medida a ojo sobre luciana_9858.jpg */
const PALETA: { v: number, cols: number[][] }[] = [
  { v: 0.0, cols: [[0.96, 0.69, 0.13], [0.95, 0.56, 0.16], [0.98, 0.80, 0.25], [0.90, 0.35, 0.30], [0.35, 0.45, 0.70]] },
  { v: 0.4, cols: [[0.88, 0.22, 0.30], [0.93, 0.45, 0.55], [0.95, 0.62, 0.15], [0.55, 0.30, 0.65], [0.20, 0.45, 0.40]] },
  { v: 0.75, cols: [[0.25, 0.35, 0.80], [0.45, 0.30, 0.75], [0.20, 0.55, 0.80], [0.85, 0.30, 0.45], [0.15, 0.15, 0.25], [0.20, 0.55, 0.35]] },
];

interface Caminante {
  x: number; y: number; th: number; s: number;            // CENTRO (campo: x ∈ [0,1], y ∈ [0,1/A]), rumbo, arco de la PUNTA
  qx: number; qy: number; fi: number; psi: number; fi0: number;        // PUNTA del marcador, fase del rulo, fase del zigzag
  n1: Ruido1; n2: Ruido1; n3: Ruido1; n4: Ruido1; nv: Ruido1;   // serpenteo, ráfaga de rulo, sentido del rulo, ráfaga de zigzag, velocidad
  col: number[]; gw: number; tCol: number; r: () => number;
  // cinta: puntos en orden (buffer lineal 2·MAX, se compacta al llenarse)
  px: Float32Array; py: Float32Array; pt: Float32Array; pc: Float32Array; pw: Float32Array; n: number; start: number; lastS: number;
  mesh: any; geo: any; dirty: boolean;
}

export enum moTrazosParamIndex { TR_INLET = 0, TR_OUTLET, TR_SCRIPT, TR_ALPHA, TR_COLOR, TR_SYNC, TR_PHASE, TR_BLENDING, TR_FIRST_CUSTOM };

export class moEffectTrazos extends MO.moEffect {
  RM: MO.moRenderManager;
  GL: MO.moGLManager;
  Camera: MO.moCamera3D;
  Scene: any;

  /** puntos de cinta por partícula (2 vértices c/u). Paso de muestreo de la cinta = DS del ancho. */
  static MAX = 30000; static DS = 0.0012; static DT = 1 / 240;
  public cam: Caminante[] = [];
  private mat: any; private key = ""; private simT = 0; private lastDur = -1; private held = false;
  private tinta: { gw: number, gh: number, cnt: Float32Array, marc: number[][] } = null; private tintaTx: any = null;
  private A = 1920 / 1346;   // aspecto del campo (se corrige con la imagen)
  private rect = { w: 1, h: 0.7, cx: 0, cy: 0 };

  constructor() { super(); this.SetName("trazos"); }

  Init(callback?: any): boolean {
    this.RM = this.m_pResourceManager.GetRenderMan();
    this.GL = this.m_pResourceManager.GetGLMan();
    if (this.PreInit((res) => { if (callback) callback(res); }) == false) return false;
    return true;
  }

  private has(n: string): boolean { const P = this.m_Config && this.m_Config.m_ParamsByName; return !!(P && P[n] && P[n].m_XmlAttributes); }
  private num(n: string, def: number): number {
    const P = this.m_Config && this.m_Config.m_ParamsByName;
    if (!P || !P[n]) return def;
    try { const v = Number(this.m_Config.Eval(n)); return isNaN(v) ? def : v; } catch (e) { return def; }
  }
  private texParam(n: string): any {
    if (!this.has(n)) return null;
    const P: any = this.m_Config.m_ParamsByName[n];
    let txt = ""; try { txt = ("" + P.m_Values[Math.max(0, P.GetIndexValue())].m_List[0].m_Text).trim(); } catch (e) {}
    if (!txt || txt == "default") return null;
    try { const t: any = this.m_Config.Texture(n), tx = t && t._texture, im = tx && tx.image; return im && (im.width || 0) > 0 ? tx : null; } catch (e) { return null; }
  }

  // ------------------------------------------------------------------ tinta de la imagen fuente
  /**
   * La foto del dibujo NO se usa píxel a píxel (el promedio de un garabato denso con papel da barro y la foto es cálida):
   *  1) balance de blancos contra el PAPEL (mediana del 10 % más claro) ⇒ papel ≈ blanco;
   *  2) TINTA = píxel lejos del blanco (distancia RGB > 0.45);
   *  3) cada píxel de tinta cae en un MARCADOR: 12 tonos (cada 30°) o gris/negro (saturación < 0.18);
   *  4) color de cada marcador = promedio del 40 % más saturado de sus píxeles (el trazo, no el borde antialiasado);
   *  5) grilla 40×N: cuántos píxeles de cada marcador hay en cada celda ⇒ el color se ELIGE con esa frecuencia local
   *     (^0.7: los minoritarios —verdes, negros— aparecen como aparecen en el original, sueltos).
   * Medido sobre luciana_9858 (960×673): amarillos/naranjas arriba, azules (67 % abajo) y violetas (58–64 % abajo).
   */
  static NB = 13;
  private leerTinta(tx: any, seed: number) {
    try {
      const im = tx.image, W = Math.min(960, im.width), H = Math.max(1, Math.round(W * im.height / im.width));
      const cv = document.createElement("canvas"); cv.width = W; cv.height = H;
      const g = cv.getContext("2d"); g.drawImage(im, 0, 0, W, H); const d = g.getImageData(0, 0, W, H).data;
      const N = W * H, lum = new Float32Array(N);
      for (let i = 0; i < N; i++) lum[i] = (0.3 * d[i * 4] + 0.59 * d[i * 4 + 1] + 0.11 * d[i * 4 + 2]) / 255;
      const q = Array.from(lum.filter((_, i) => i % 7 == 0)).sort((a, b) => a - b), l90 = q[Math.floor(q.length * 0.9)] || 0.8;
      const pap = [0, 0, 0]; let np = 0;
      for (let i = 0; i < N; i += 3) if (lum[i] >= l90) { pap[0] += d[i * 4]; pap[1] += d[i * 4 + 1]; pap[2] += d[i * 4 + 2]; np++; }
      for (let k = 0; k < 3; k++) pap[k] = np ? pap[k] / np / 255 : 1;
      const NB = moEffectTrazos.NB, gw = 40, gh = Math.max(1, Math.round(40 * H / W));
      const cnt = new Float32Array(gw * gh * NB), por: number[][] = []; for (let b = 0; b < NB; b++) por.push([]);
      for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
        const k = (y * W + x) * 4;
        const R = Math.min(1, d[k] / 255 / pap[0]), G = Math.min(1, d[k + 1] / 255 / pap[1]), B = Math.min(1, d[k + 2] / 255 / pap[2]);
        if (Math.hypot(1 - R, 1 - G, 1 - B) <= 0.45) continue;                     // papel
        const mx = Math.max(R, G, B), mn = Math.min(R, G, B), sat = mx > 0 ? (mx - mn) / mx : 0;
        let b = NB - 1;                                                              // gris / negro
        if (sat >= 0.18) {
          let h = mx == mn ? 0 : mx == R ? ((G - B) / (mx - mn)) % 6 : mx == G ? (B - R) / (mx - mn) + 2 : (R - G) / (mx - mn) + 4;
          h = (h * 60 + 360) % 360; b = Math.floor(h / 30 + 0.5) % 12;
        }
        cnt[(Math.min(gh - 1, Math.floor(y / H * gh)) * gw + Math.min(gw - 1, Math.floor(x / W * gw))) * NB + b]++;
        if ((x + y) % 3 == 0) por[b].push(R, G, B, b == NB - 1 ? (R + G + B) / 3 : sat);
      }
      const marc: number[][] = [];
      for (let b = 0; b < NB; b++) {
        const P = por[b], n = P.length / 4;
        if (!n) { marc.push(null); continue; }
        const idx = Array.from({ length: n }, (_, i) => i).sort((i, j) => b == NB - 1 ? P[i * 4 + 3] - P[j * 4 + 3] : P[j * 4 + 3] - P[i * 4 + 3]);
        const m = Math.max(1, Math.floor(n * 0.4)), c = [0, 0, 0];                // gris: el 40 % más OSCURO (marcador negro)
        for (let t = 0; t < m; t++) for (let k = 0; k < 3; k++) c[k] += P[idx[t] * 4 + k] / m;
        marc.push(c);
      }
      this.tinta = { gw, gh, cnt, marc }; this.A = im.width / im.height;
    } catch (e) { console.warn("trazos: no pude leer la fuente: " + e); this.tinta = null; }
  }
  /** color de marcador en (u, v) del campo (0..1, v hacia abajo) */
  private colorEn(c: Caminante, u: number, v: number): number[] {
    const sat = this.num("saturacion", 1.35);
    let col: number[] = null;
    const T = this.tinta, NB = moEffectTrazos.NB;
    if (T) {
      const ci = Math.max(0, Math.min(T.gw - 1, Math.floor(u * T.gw))), cj = Math.max(0, Math.min(T.gh - 1, Math.floor(v * T.gh)));
      const w = new Float32Array(NB);
      for (let dj = -1; dj <= 1; dj++) for (let di = -1; di <= 1; di++) {          // la celda y sus vecinas (la de acá pesa más)
        const i = ci + di, j = cj + dj; if (i < 0 || j < 0 || i >= T.gw || j >= T.gh) continue;
        const f = di == 0 && dj == 0 ? 2 : 1;
        for (let b = 0; b < NB; b++) w[b] += f * T.cnt[(j * T.gw + i) * NB + b];
      }
      let tot = 0; for (let b = 0; b < NB; b++) { w[b] = T.marc[b] ? Math.pow(w[b], 0.7) : 0; tot += w[b]; }
      if (tot > 0) { let x = c.r() * tot, b = 0; for (; b < NB - 1; b++) { x -= w[b]; if (x <= 0) break; } col = T.marc[b]; }
    }
    if (!col) {
      let z = PALETA[0]; for (const p of PALETA) if (v >= p.v) z = p;
      col = z.cols[Math.floor(c.r() * z.cols.length)];
    }
    // saturación (la foto lava el marcador) + un poco de variación de tono de luz por trazo (no todos los amarillos iguales)
    const g = (col[0] + col[1] + col[2]) / 3, lv = 1 + 0.16 * (c.r() - 0.5);
    return col.map((x) => Math.max(0, Math.min(1, (g + (x - g) * sat) * lv)));
  }

  // ------------------------------------------------------------------ caminantes
  private nuevo(i: number, seed: number): Caminante {
    const r = rng(seed * 1000003 + i * 7907 + 1);
    const c: any = {
      x: 0.15 + 0.7 * r(), y: (0.15 + 0.7 * r()) / this.A, th: r() * Math.PI * 2, s: 0, qx: 0, qy: 0, fi: r() * Math.PI * 2, psi: 0, fi0: r() * Math.PI * 2,
      n1: new Ruido1(r), n2: new Ruido1(r), n3: new Ruido1(r), n4: new Ruido1(r), nv: new Ruido1(r), r,
      col: [0, 0, 0], gw: 1, tCol: -1e9,
      px: new Float32Array(moEffectTrazos.MAX * 2), py: new Float32Array(moEffectTrazos.MAX * 2), pt: new Float32Array(moEffectTrazos.MAX * 2),
      pc: new Float32Array(moEffectTrazos.MAX * 2 * 4), pw: new Float32Array(moEffectTrazos.MAX * 2), n: 0, start: 0, lastS: -1e9, dirty: true,
    };
    // cinta: 2 vértices por punto (izq/der), índices fijos de quads entre puntos consecutivos
    const M = moEffectTrazos.MAX * 2, geo = new THREE.BufferGeometry();
    geo.setAttribute("position", new THREE.BufferAttribute(new Float32Array(M * 2 * 3), 3));
    geo.setAttribute("aCol", new THREE.BufferAttribute(new Float32Array(M * 2 * 4), 4));
    geo.setAttribute("aT", new THREE.BufferAttribute(new Float32Array(M * 2), 1));
    const side = new Float32Array(M * 2); for (let k = 0; k < M; k++) { side[k * 2] = -1; side[k * 2 + 1] = 1; }
    geo.setAttribute("aSide", new THREE.BufferAttribute(side, 1));
    const idx = new Uint32Array((M - 1) * 6);
    for (let k = 0; k < M - 1; k++) { const a = k * 2; idx.set([a, a + 1, a + 2, a + 1, a + 3, a + 2], k * 6); }
    geo.setIndex(new THREE.BufferAttribute(idx, 1));
    geo.setDrawRange(0, 0);
    c.geo = geo; c.mesh = new THREE.Mesh(geo, this.mat); c.mesh.frustumCulled = false;
    c.qx = c.x; c.qy = c.y;
    return c as Caminante;
  }

  /** un paso fijo de la partícula c (dt s) en el tiempo t */
  private paso(c: Caminante, t: number, dt: number, P: any) {
    const raf = (n: Ruido1, f: number, q: number) => { const thr = 1 - 1.6 * Math.max(0, Math.min(1, q)); return Math.max(0, Math.min(1, (n.at(t * f) - thr) / 0.2)); };
    const bR = raf(c.n2, 0.9, P.rulos), bZ = raf(c.n4, 0.7, P.zig) * (1 - bR);
    // centro (la mano): serpentea, frena mientras hace un gesto, vuelve al campo si se sale
    const vc = P.vel * (1 + 0.35 * c.nv.at(t * 0.8)) * (1 - 0.5 * bR - 0.7 * bZ);
    let w = P.curv * (c.n1.at(t * 1.5) + 0.6 * c.n1.at(t * 6 + 211));        // serpenteo + temblor de la mano
    const m = P.margen, H = 1 / this.A, giro = (tx: number, ty: number) => { const d = Math.atan2(ty - c.y, tx - c.x) - c.th; return Math.atan2(Math.sin(d), Math.cos(d)); };
    // recorrido: un punto que da vueltas lentas por todo el campo (Lissajous, fase propia) tira suave de la mano ⇒ la línea
    // pasa por todas las zonas (y por todos los colores del original) en vez de quedarse en un rincón
    if (P.rec > 0) {
      const ph = c.fi0, tx = 0.5 + 0.36 * Math.sin(t * 0.071 + ph), ty = H * (0.5 + 0.36 * Math.sin(t * 0.113 + 2.1 * ph));
      w += giro(tx, ty) * 2.5 * P.rec;
    }
    // borde: desde `margen` + 0.05 hacia adentro empieza a doblar hacia el centro, fuerte al llegar al margen
    const fuera = Math.max(0, m + 0.05 - c.x, c.x - (1 - m - 0.05), m + 0.05 - c.y, c.y - (H - m - 0.05));
    if (fuera > 0) w += giro(0.5, H / 2) * Math.min(1, fuera / 0.05) * 25;
    c.th += w * dt;
    c.x += Math.cos(c.th) * vc * dt; c.y += Math.sin(c.th) * vc * dt;
    // punta = centro + rulo (giro alrededor del centro; ω·R > v ⇒ bucles) + zigzag (vaivén perpendicular al rumbo)
    c.fi += (c.n3.at(t * 0.25) >= 0 ? 1 : -1) * 1.8 * P.vel / P.ruloR * dt;
    c.psi += 2 * Math.PI * P.zigVel * dt;
    const zr = bZ * P.zigAmp * 0.5 * Math.sin(c.psi);
    const rr = bR * P.ruloR * (0.6 + 0.8 * Math.abs(c.n3.at(t * 0.6 + 97)));    // cada tanda de rulos con su tamaño
    const qx = c.x + rr * Math.cos(c.fi) - Math.sin(c.th) * zr;
    const qy = c.y + rr * Math.sin(c.fi) + Math.cos(c.th) * zr;
    c.s += Math.hypot(qx - c.qx, qy - c.qy); c.qx = qx; c.qy = qy;
    if (t - c.tCol >= P.cambio) {                                       // cambio de marcador: color de la tinta de acá + grosor propio
      c.col = this.colorEn(c, qx, qy * this.A); c.gw = Math.max(0.2, 1 + P.gvar * (2 * c.r() - 1)); c.tCol = t;
    }
    if (c.s - c.lastS >= moEffectTrazos.DS) this.punto(c, t);
  }

  /** agrega un punto a la cinta (y compacta el buffer si se llenó) */
  private punto(c: Caminante, t: number) {
    const MAX = moEffectTrazos.MAX;
    if (c.n >= MAX * 2) {                                 // lleno: los últimos MAX al principio
      const keep = c.n - c.start, from = c.n - Math.min(keep, MAX);
      c.px.copyWithin(0, from, c.n); c.py.copyWithin(0, from, c.n); c.pt.copyWithin(0, from, c.n); c.pw.copyWithin(0, from, c.n); c.pc.copyWithin(0, from * 4, c.n * 4);
      c.start = Math.max(0, c.start - from); c.n -= from;
    }
    const i = c.n++;
    c.px[i] = c.qx; c.py[i] = c.qy; c.pt[i] = t; c.pw[i] = c.gw; c.pc.set([c.col[0], c.col[1], c.col[2], 1], i * 4);
    c.lastS = c.s; c.dirty = true;
  }

  /** cinta del caminante en coordenadas del mundo (sólo [start, n)) */
  private cinta(c: Caminante, P: any, t: number) {
    while (c.start < c.n && t - c.pt[c.start] > P.largo) c.start++;     // la cola más vieja que `largo` se borra
    const n = c.n - c.start, g = c.geo;
    if (n < 2) { g.setDrawRange(0, 0); return; }
    const pos = g.attributes.position.array as Float32Array, col = g.attributes.aCol.array as Float32Array, at = g.attributes.aT.array as Float32Array;
    const R = this.rect, sc = R.w, ox = R.cx - R.w / 2, oy = R.cy + R.h / 2, hw = P.grosor * sc / 2;
    for (let j = 0; j < n; j++) {
      const i = c.start + j, i0 = Math.max(c.start, i - 1), i1 = Math.min(c.n - 1, i + 1);
      let tx = c.px[i1] - c.px[i0], ty = c.py[i1] - c.py[i0]; const L = Math.hypot(tx, ty) || 1; tx /= L; ty /= L;
      const wx = ox + c.px[i] * sc, wy = oy - c.py[i] * sc;                // campo (y hacia abajo) ⇒ mundo (y hacia arriba)
      const nx = ty * hw * c.pw[i], ny = tx * hw * c.pw[i];                                     // normal en el mundo (y invertida)
      pos[j * 6] = wx - nx; pos[j * 6 + 1] = wy - ny; pos[j * 6 + 2] = 0;
      pos[j * 6 + 3] = wx + nx; pos[j * 6 + 4] = wy + ny; pos[j * 6 + 5] = 0;
      for (let q = 0; q < 2; q++) { col.set(c.pc.subarray(i * 4, i * 4 + 4), (j * 2 + q) * 4); at[j * 2 + q] = c.pt[i]; }
    }
    g.attributes.position.needsUpdate = true; g.attributes.aCol.needsUpdate = true; g.attributes.aT.needsUpdate = true;
    g.setDrawRange(0, (n - 1) * 6);
  }

  /** para el test headless: estado de cada partícula */
  public estado() {
    return { simT: this.simT, A: this.A, tinta: !!this.tinta, rect: this.rect,
      cam: this.cam.map((c) => ({ x: c.qx, y: c.qy, puntos: c.n - c.start, color: c.col })) };
  }

  Draw(p_tempo: MO.moTempo, p_parentstate: MO.moEffectState = null): void {
    this.BeginDraw(p_tempo, p_parentstate);
    if (this.RM == undefined) return;
    const R: any = this.RM.m_Renderer;
    if (!this.mat) {
      this.mat = new THREE.ShaderMaterial({ vertexShader: VS, fragmentShader: FS, transparent: true, depthTest: false, depthWrite: false,
        side: THREE.DoubleSide, uniforms: { uAlpha: { value: 1 }, uNow: { value: 0 }, uLargo: { value: 60 }, uFade: { value: 0 } } });
      this.Scene = new MO.moSceneNode();
    }
    const P: any = {
      cant: Math.max(1, Math.min(200, Math.round(this.num("cantidad", 1)))), vel: Math.max(0.001, this.num("velocidad", 0.10)),
      curv: this.num("curvatura", 6), rulos: this.num("rulos", 0.6), ruloR: Math.max(0.0005, this.num("rulo_radio", 0.008)),
      zig: this.num("zigzag", 0.45), zigAmp: Math.max(0, this.num("zigzag_amp", 0.012)), zigVel: Math.max(0, this.num("zigzag_vel", 4.5)),
      grosor: Math.max(0.0002, this.num("grosor", 0.0024)), gvar: Math.max(0, Math.min(0.9, this.num("grosor_var", 0.45))),
      largo: Math.max(0.5, this.num("largo", 60)),
      fade: Math.max(0, Math.min(1, this.num("desvanecer", 0))), cambio: Math.max(0.05, this.num("cambio_color", 1.4)),
      margen: Math.max(0, Math.min(0.3, this.num("margen", 0.03))), rec: Math.max(0, this.num("recorrido", 0.5)), seed: Math.round(this.num("semilla", 1)),
    };
    // fuente ⇒ tinta + aspecto del campo
    const tx = this.texParam("fuente");
    if (tx && tx !== this.tintaTx) { this.tintaTx = tx; this.leerTinta(tx, P.seed); this.key = ""; }
    const asp = this.num("aspecto", 0); if (asp > 0) this.A = asp;
    // campo CONTENIDO en el lienzo (mundo: x ∈ [−½, ½], y ∈ ±½·alto/ancho)
    const rs = new THREE.Vector2(); R.getSize(rs); const Pc = rs.y > 0 ? rs.x / rs.y : 1;
    if (this.A >= Pc) this.rect = { w: 1, h: 1 / this.A, cx: 0, cy: 0 }; else this.rect = { w: this.A / Pc, h: 1 / Pc, cx: 0, cy: 0 };

    // reloj: tiempo del efecto (ms) ⇒ s; vuelve atrás / stop / otra semilla o cantidad ⇒ de nuevo
    let dur = 0; try { dur = Number((this as any).m_EffectState.tempo.Duration()) / 1000; } catch (e) {}
    if (!isFinite(dur)) dur = 0;
    const tr = (window as any).moTransport || "play";
    if (tr == "stop" && !this.held) { this.key = ""; this.held = true; }
    if (tr != "stop") this.held = false;
    const key = P.seed + "|" + P.cant + "|" + (this.tinta ? 1 : 0);
    if (key != this.key || dur < this.lastDur - 0.2) {
      this.key = key; this.simT = 0;
      for (const c of this.cam) this.Scene.remove(c.mesh);
      this.cam = [];
      for (let i = 0; i < P.cant; i++) { const c = this.nuevo(i, P.seed); this.cam.push(c); this.Scene.add(c.mesh); }
    }
    this.lastDur = dur;
    // integrar con paso fijo hasta el tiempo del efecto (tope por cuadro: 2 s simulados)
    const DT = moEffectTrazos.DT; let steps = 0;
    if (tr != "stop") while (this.simT + DT <= dur && steps < 480) { this.simT += DT; steps++; for (const c of this.cam) this.paso(c, this.simT, DT, P); }
    if (dur - this.simT > 2) this.simT = dur - 2;                         // muy atrasado (pestaña oculta): no recuperar todo

    const U = this.mat.uniforms;
    U.uAlpha.value = Math.max(0, Math.min(1, this.num("alpha", 1))); U.uNow.value = this.simT; U.uLargo.value = P.largo; U.uFade.value = P.fade;
    for (const c of this.cam) this.cinta(c, P, this.simT);

    if (this.Camera == undefined) this.Camera = new MO.moCamera3D();
    this.GL.SetDefaultOrthographicView(rs.width, rs.height);
    this.Camera.projectionMatrix = this.GL.GetProjectionMatrix();
    this.RM.Render(this.Scene, this.Camera);
    this.EndDraw();
  }

  Update(p_Event: MO.moEventList): void { super.Update(p_Event); }

  GetDefinition(p_configdefinition?: MO.moConfigDefinition): MO.moConfigDefinition {
    p_configdefinition = super.GetDefinition(p_configdefinition);
    const F = MO.moParamType.MO_PARAM_FUNCTION;
    let idx = moTrazosParamIndex.TR_FIRST_CUSTOM;
    p_configdefinition.Add("blending", MO.moParamType.MO_PARAM_BLENDING, moTrazosParamIndex.TR_BLENDING, new MO.moValue("0", "NUM"));
    const defs: [string, string][] = [
      ["cantidad", "1"], ["velocidad", "0.10"], ["curvatura", "6"], ["rulos", "0.6"], ["rulo_radio", "0.008"],
      ["zigzag", "0.45"], ["zigzag_amp", "0.012"], ["zigzag_vel", "4.5"], ["grosor", "0.0024"], ["grosor_var", "0.45"],
      ["largo", "60"], ["desvanecer", "0"], ["cambio_color", "1.4"], ["saturacion", "1.35"], ["semilla", "1"], ["margen", "0.03"], ["recorrido", "0.5"], ["aspecto", "0"]];
    for (const [n, v] of defs) p_configdefinition.Add(n, F, idx++, new MO.moValue(v, "FUNCTION"));
    p_configdefinition.Add("fuente", MO.moParamType.MO_PARAM_TEXTURE, idx++, new MO.moValue("default", "TXT"));
    return this.m_Config.GetConfigDefinition();
  }
}

/** alias */
export class moEffectLineas extends moEffectTrazos { constructor() { super(); this.SetName("lineas"); } }
