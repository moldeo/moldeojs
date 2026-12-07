import * as MO from "moldeojs";
import * as THREE from "three";

/**
 * trazos — partículas que CAMINAN y dejan una línea de marcador (FCA 05-dic-2026, dibujo de Luciana Melina, LDP 9858).
 * Registrado como `trazos` (y alias `lineas`). Proyecto: molrepos/inphini/L09_Luciana.
 *
 * CÓMO PIENSA
 *  · cada partícula es una MANO (centro) que camina con rumbo θ a `velocidad`, girando con curvatura·ruido (serpenteo + temblor),
 *    tirada suave por un punto que recorre su ZONA (`zona` alrededor de donde nació; `recorrido` = cuánto tira) y doblando en el
 *    borde; la PUNTA del marcador = centro + un gesto:
 *      rulo   : giro de radio `rulo_radio` alrededor del centro mientras avanza ⇒ cicloide con bucles (la «l» cursiva, llll)
 *      zigzag : vaivén perpendicular al rumbo, `zigzag_amp` de ancho a `zigzag_vel` Hz ⇒ el rayado/serrucho del marcador
 *    cada gesto entra y sale con una RÁFAGA suave (`rulos` y `zigzag` = qué tan seguido, 0..1) ⇒ la punta nunca salta.
 *    Ruidos sembrados (`semilla`) ⇒ el mismo dibujo cada vez.
 *  · NACEN donde el original tiene más tinta (densidad por celda de la `fuente`).
 *  · PASO FIJO 1/240 s contra el reloj del efecto ⇒ el trazo es el mismo a 10 o a 60 FPS.
 *  · TRAZO = SEGMENTOS (cuatro vértices c/u) en UN anillo compartido por todas las partículas (`tope` segmentos; el más viejo se
 *    pisa) ⇒ por cuadro se sube a la GPU sólo lo nuevo. `persistencia` = segundos que dura un segmento (`desvanecer` lo apaga antes).
 *  · EN VIVO: ancho, presión, afinado, saturación, opacidad y persistencia son uniforms (cambia TODO el dibujo al moverlos, también lo ya
 *    dibujado); cada segmento guarda su presión cruda y su tiempo dentro del trazo. velocidad/rulo cambian lo que se dibuja desde ahí.
 *  · ANCHO MÍNIMO EN PÍXELES (`grosor_min_px`, del buffer): el lienzo de moldeojs NO usa el devicePixelRatio ⇒ en un celular el
 *    buffer mide ~360 px de ancho y una cinta de 0.0024 del ancho queda en ~0.9 px: los triángulos sub-píxel dejan el trazo
 *    PUNTEADO (medido 05-dic, captura de FCA). El borde suave se calcula en píxeles (cobertura), no en fracción de la cinta.
 *  · CAMPO: `ajuste` 1 (default) = todo el lienzo menos `margen` (la imagen se estira sólo como MAPA de color/densidad);
 *    0 = el rectángulo de la imagen contenido en el lienzo. Los tamaños (velocidad, rulos, grosor…) son fracción del ANCHO de
 *    referencia = ancho del campo × √(cuánto más ancha sería la imagen cubriendo el lienzo) ⇒ parecidos en laptop y celular.
 *  · COLOR: cada `cambio_color` s la partícula «cambia de marcador»: uno de los marcadores de la `fuente` con la frecuencia con que
 *    aparece CERCA de donde está (ver leerTinta). Sin `fuente` ⇒ paleta por zona.
 *  · COLOR ANCLADO (FCA 06-dic: «que se termine promediando en un 70 % al menos con el color en esa posición del original»): cada
 *    segmento guarda además el color del ORIGINAL en la punta (mapa `ori`: celdas de ~4 px de la fuente a 960, promedio SÓLO de los
 *    píxeles de tinta, balanceados contra el papel) y el shader mezcla: color = mix(propio, original, `anclaje_color`) — en vivo.
 *    PAPEL: donde el original no tiene tinta no hay color que anclar ⇒ `papel` 1 (default) = se usa la ÚLTIMA TINTA que vio esa mano
 *    (memoria, suavizada: el trazo no parpadea al cruzar blancos); `papel` 0 = sobre papel queda el color propio. Una mano que todavía
 *    no pisó tinta usa el propio.
 *  · LARGO MÁXIMO (`largo_max`, en anchos de referencia = la unidad de velocidad/rulo_radio, medido sobre el recorrido de la PUNTA):
 *    cada trazo mide entre 50 % y 100 % del máximo (sorteado por trazo ⇒ las manos no renacen todas a la vez); al alcanzarlo la
 *    mano levanta el marcador y RENACE donde el original tiene tinta (otra zona, otro color). 0 = sin límite (como 26.600).
 *    Medido (100 manos, velocidad 1, 30 s): la PUNTA recorre ≈ 0.2 anchos/s ⇒ largo_max 6 ≈ trazos de 15–30 s (36 renacen en 30 s:
 *    el aspecto de 26.600) · 1 ≈ 3–5 s (479) · 0.3 ≈ garabatos de 1–2 s (1716). Rango del parámetro: 0 (sin límite) o 0.05..20.
 *
 * PARÁMETROS (FUNCTION, animables con `seconds` — nunca `time`, que es un ángulo):
 *   EN EDIT (primeros en la esfera, todos en vivo): ancho (1 = 0.0024 del ancho) · presion (0.45: variación del ancho a lo largo del
 *   trazo, como apretar el marcador) · afinado (0..1: las puntas de cada trazo se afinan) · cantidad (manos; se suman/van sin borrar) ·
 *   velocidad (×) · rulo (× tamaño) · opacidad · saturacion (1.35) · persistencia (35 s; tope: lo que entra en `tope`) ·
 *   anclaje_color (0.7; 0..1, en vivo) · largo_max (6 anchos; 0 = sin límite, rango útil 0.1..20; vale desde el próximo trazo)
 *   AVANZADOS (2c): papel (1 = última tinta vista sobre el blanco; 0 = color propio)
 *   AVANZADOS: velocidad base 0.10 · curvatura (6 rad/s) · rulos (0.6) · rulo_radio (0.008) · zigzag (0.45) · zigzag_amp (0.012)
 *   zigzag_vel (4.5 Hz) · grosor (0.0024, base de `ancho`) · grosor_min_px (1.8) · desvanecer (0..1)
 *   cambio_color (1.4 s) · saturacion (1.35) · semilla (1) · margen (0.03) · recorrido (0.5) · zona (0.3) · ajuste (1)
 *   tope (150000 segmentos) · paso (0.003: largo de un segmento) · aspecto (0 = el de la imagen) · alpha · fuente (TEXTURE)
 *
 * TODOS EN LA ESFERA ∿ (FCA 07-dic, tablet): cada param numérico declara su RANGO (`rangoParam`) ⇒ un pase del dedo recorre el
 * rango útil entero; además: `color` = TINTE del dibujo (multiplica; blanco = sin cambio) · `syncro` (⏱) = TEMPO del dibujo (todo
 * más rápido/lento: avance, rulos, zigzag, cambios de color y persistencia; 0 = pausa) · `ajuste` = selector contener/llenar ·
 * `tope` se aplica cuando el valor queda quieto 0.6 s (reconstruir el anillo en cada píxel del arrastre traba el dibujo) ·
 * `phase` (φ) NO se muestra: desplaza el reloj ANGULAR de las expresiones y trazos dibuja con su propio reloj de tiempo real.
 */

const VS = `
attribute vec2 aP; attribute vec2 aN; attribute vec2 aW; attribute float aSide; attribute float aT; attribute vec4 aCol; attribute vec4 aOri;
uniform vec2 uO; uniform float uS, uHW, uMinHW, uPx, uNow, uLargo, uFade, uVar, uTaper, uCambio, uSat, uAncla, uPapel;
varying vec4 vCol; varying float vSide; varying float vHWpx;
void main() {
  float age = uNow - aT;
  if (age < 0.0 || age > uLargo) { gl_Position = vec4(2.0, 2.0, 2.0, 1.0); return; }   // vacío / vencido ⇒ fuera de pantalla
  vCol = aCol; vSide = aSide;
  // color ANCLADO al original (en vivo): aOri.rgb = tinta del original en la punta (o la última vista), aOri.a = 1 si había tinta ahí
  vec3 c = mix(aCol.rgb, aOri.rgb, uAncla * mix(uPapel, 1.0, aOri.a));
  float g = (c.r + c.g + c.b) / 3.0; vCol.rgb = clamp(vec3(g) + (c - vec3(g)) * uSat, 0.0, 1.0);   // saturación en vivo
  if (uFade > 0.0) vCol.a *= clamp((1.0 - age / uLargo) / uFade, 0.0, 1.0);
  float hw = max(uHW * max(0.15, 1.0 + uVar * aW.x), uMinHW);                 // ancho × presión (aW.x ∈ [−1, 1]), con piso en píxeles
  if (uTaper > 0.0) {                                                           // afinado en las puntas del trazo:
    float L = uTaper * uCambio * 0.5, h = hw * smoothstep(0.0, L, aW.y) * smoothstep(0.0, L, uCambio - aW.y);
    if (h < uMinHW) { vCol.a *= h / uMinHW; h = uMinHW; }                      // más fino que el piso ⇒ se ACLARA, no se corta (celular)
    hw = h;
  }
  vHWpx = hw / uPx;
  vec2 p = uO + vec2(aP.x, -aP.y) * uS + vec2(aN.x, -aN.y) * aSide * hw;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 0.0, 1.0);
}`;
const FS = `
precision mediump float;
uniform float uAlpha; uniform vec4 uTint;
varying vec4 vCol; varying float vSide; varying float vHWpx;
void main() {
  float e = clamp((1.0 - abs(vSide)) * vHWpx + 0.5, 0.0, 1.0);        // cobertura del borde EN PÍXELES (antialias real)
  gl_FragColor = vec4(vCol.rgb * uTint.rgb, vCol.a * uAlpha * uTint.a * e);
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
  x: number; y: number; th: number; s: number;            // CENTRO (campo: x ∈ [0,1], y ∈ [0,H]), rumbo, arco de la PUNTA
  hx: number; hy: number;                                  // dónde nació (centro de su zona)
  qx: number; qy: number; fi: number; psi: number; fi0: number;
  n1: Ruido1; n2: Ruido1; n3: Ruido1; n4: Ruido1; nv: Ruido1;
  col: number[]; gw: number; tCol: number; r: () => number;   // gw = presión propia del trazo (−1..1)
  lx: number; ly: number; lnx: number; lny: number; lastS: number; tiene: boolean;   // último punto dibujado y su normal
  ink: number[]; enTinta: boolean;                           // última tinta del original vista por la punta (null = ninguna) y si la pisa ahora
  s0: number; lim: number; rl: () => number;                 // arco al empezar el trazo, largo sorteado de este trazo (fracción del máx), RNG del largo
}

export enum moTrazosParamIndex { TR_INLET = 0, TR_OUTLET, TR_SCRIPT, TR_ALPHA, TR_COLOR, TR_SYNC, TR_PHASE, TR_BLENDING, TR_FIRST_CUSTOM };

export class moEffectTrazos extends MO.moEffect {
  RM: MO.moRenderManager;
  GL: MO.moGLManager;
  Camera: MO.moCamera3D;
  Scene: any;

  static DT = 1 / 240;
  public cam: Caminante[] = [];
  private mat: any; private mesh: any; private geo: any; private key = ""; private simT = 0; private lastDur = -1; private held = false;
  private tinta: { gw: number, gh: number, cnt: Float32Array, marc: number[][], dens: Float32Array, ow: number, oh: number, ori: Float32Array } = null; private tintaTx: any = null;
  private A = 1920 / 1346;   // aspecto de la imagen
  /** campo: alto H (ancho 1), escala de tamaños S, y en el mundo: origen (esquina sup-izq) y escala */
  private H = 1346 / 1920; private S = 1; private wO = { x: -0.5, y: 0.35 }; private wS = 1;
  // anillo de segmentos
  private CAP = 0; private head = 0; private lleno = false; private dMin = -1; private dMax = -1; private wrap = false;
  public medida: any = { segs: 0, ms: 0, dt: 0 }; private costo = 0.02;   // ms por paso (todas las manos)
  private clk = 0;                                                          // reloj del dibujo (s) = tiempo real × syncro
  private topeOk = -1; private topePend = -1; private topeT = 0;            // tope aplicado / pedido y desde cuándo

  /** rango útil de cada parámetro para la esfera ∿ (un pase del dedo = de min a max; log = multiplicadores; cero = existe el 0) */
  static RANGOS: { [n: string]: { min: number, max: number, log?: boolean, entero?: boolean, cero?: boolean } } = {
    ancho: { min: 0.1, max: 6, log: true }, presion: { min: 0, max: 2 }, afinado: { min: 0, max: 1 },
    cantidad: { min: 1, max: 300, log: true, entero: true }, velocidad: { min: 0.05, max: 8, log: true }, rulo: { min: 0.1, max: 6, log: true },
    opacidad: { min: 0, max: 1 }, saturacion: { min: 0, max: 3 }, persistencia: { min: 1, max: 180, log: true },
    anclaje_color: { min: 0, max: 1 }, largo_max: { min: 0.1, max: 20, log: true, cero: true }, alpha: { min: 0, max: 1 },
    syncro: { min: 0, max: 4 }, curvatura: { min: 0, max: 30 }, rulos: { min: 0, max: 1 }, rulo_radio: { min: 0.001, max: 0.05, log: true },
    zigzag: { min: 0, max: 1 }, zigzag_amp: { min: 0, max: 0.06 }, zigzag_vel: { min: 0, max: 15 },
    grosor: { min: 0.0005, max: 0.02, log: true }, grosor_min_px: { min: 0, max: 6 }, desvanecer: { min: 0, max: 1 },
    cambio_color: { min: 0.1, max: 10, log: true }, semilla: { min: 1, max: 99, entero: true }, margen: { min: 0, max: 0.3 },
    recorrido: { min: 0, max: 3 }, zona: { min: 0, max: 1 }, tope: { min: 10000, max: 600000, log: true, entero: true },
    paso: { min: 0.001, max: 0.02, log: true }, papel: { min: 0, max: 1 }, aspecto: { min: 0, max: 3 },
  };
  rangoParam(n: string) { return moEffectTrazos.RANGOS[n] || null; }
  /** AYUDA (i) de la esfera ∿ (FCA 07-dic, textos aprobados tal cual): cómo afecta cada parámetro al dibujo; sin texto ⇒ sin (i) */
  static AYUDAS: { [n: string]: string } = {
    ancho: "Grosor de todas las líneas a la vez, también lo ya dibujado. 1 es el trazo de marcador del original; más alto empasta, más bajo deja hilos finos.",
    presion: "Cuánto varía el grosor a lo largo de cada trazo, como apretar y aflojar el marcador. En 0 las líneas son parejas; arriba de 1 se vuelven nerviosas.",
    afinado: "Afina las puntas de cada trazo, el inicio y el final. En 0 los trazos terminan cortados; en 1 entran y salen en punta, como un pincel.",
    cantidad: "Cuántas manos dibujan a la vez. Las nuevas se suman sin borrar lo dibujado; con muchas el papel se llena rápido y la textura se densifica.",
    velocidad: "Qué tan rápido avanza cada mano. Cambia lo que se dibuja desde ahora: rápido da trazos largos y abiertos; lento, rulos apretados.",
    rulo: "Tamaño de los bucles que hace cada mano al avanzar. Chico da garabatos cerrados; grande, curvas amplias que cruzan zonas de color.",
    opacidad: "Transparencia de todas las líneas. Baja deja ver los cruces y las capas; en 1 cada trazo tapa al de abajo.",
    saturacion: "Intensidad de los colores. En 0 el dibujo queda en grises; 1,35 es el del original; más alto, colores de fibra fluo.",
    persistencia: "Cuántos segundos dura un trazo antes de desvanecerse. Corta deja sólo el gesto reciente; larga acumula hasta llenar el papel.",
    anclaje_color: "Cuánto se parece el color de cada trazo al del dibujo de Luciana en ese lugar. En 1 reproduce sus zonas de color; en 0 cada mano usa su propio marcador.",
    largo_max: "Largo máximo de cada trazo: al llegar, la mano levanta el marcador y vuelve a empezar en otro lugar con tinta. Bajo da garabatos cortos; 0 = sin límite.",
    papel: "Qué color usa una mano cuando pasa por el blanco del original. En 1 sigue con la última tinta que vio; en 0 vuelve a su propio color.",
    color: "Tiñe todo el dibujo con el color elegido. Blanco no cambia nada.",
    syncro: "Tempo de todo el dibujo: avance, rulos, cambios de color y persistencia. 0 lo pausa; 2 lo hace todo el doble de rápido.",
    ajuste: "«Llenar» usa toda la pantalla y estira el dibujo sólo como mapa de color; «contener» respeta la proporción de la imagen.",
    tope: "Cuántos segmentos se guardan como máximo. Más alto deja ver más historia pero pide más a la máquina; se aplica al soltar el valor.",
  };
  ayudaParam(n: string): string { return moEffectTrazos.AYUDAS[n] || null; }
  opcionesParam(n: string): string[] { return n == "ajuste" ? ["contener", "llenar"] : null; }
  paramsOcultos(): string[] { return ["phase"]; }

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
      // mapa del ORIGINAL para el color anclado: celdas de ~4 px (240 de ancho), promedio de la tinta pesado por cuán lejos está del papel
      const ow = Math.max(1, Math.round(W / 4)), oh = Math.max(1, Math.round(H / 4)), ori = new Float32Array(ow * oh * 4);
      for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
        const k = (y * W + x) * 4;
        const R = Math.min(1, d[k] / 255 / pap[0]), G = Math.min(1, d[k + 1] / 255 / pap[1]), B = Math.min(1, d[k + 2] / 255 / pap[2]);
        const dist = Math.hypot(1 - R, 1 - G, 1 - B);
        if (dist <= 0.45) continue;                                                // papel
        const oi = (Math.min(oh - 1, Math.floor(y / H * oh)) * ow + Math.min(ow - 1, Math.floor(x / W * ow))) * 4, wq = dist - 0.4;
        ori[oi] += R * wq; ori[oi + 1] += G * wq; ori[oi + 2] += B * wq; ori[oi + 3] += wq;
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
      const dens = new Float32Array(gw * gh); for (let i = 0; i < gw * gh; i++) for (let b = 0; b < NB; b++) dens[i] += cnt[i * NB + b];
      const pxc = (W / ow) * (H / oh);
      for (let i = 0; i < ow * oh; i++) { const q = ori[i * 4 + 3];
        if (q > 0) { ori[i * 4] /= q; ori[i * 4 + 1] /= q; ori[i * 4 + 2] /= q; }
        ori[i * 4 + 3] = q >= 0.12 * pxc * 0.25 ? 1 : 0; }                               // tinta si ≳ 1/8 de la celda es trazo; si no, papel
      this.tinta = { gw, gh, cnt, marc, dens, ow, oh, ori }; this.A = im.width / im.height;
    } catch (e) { console.warn("trazos: no pude leer la fuente: " + e); this.tinta = null; }
  }
  /** color de marcador en (u, v) del campo (0..1, v hacia abajo) */
  private colorEn(c: Caminante, u: number, v: number): number[] {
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
    return col.map((x) => Math.max(0, Math.min(1, x * lv)));   // la saturación la aplica el shader (en vivo)
  }

  /** color del ORIGINAL en (u, v) del campo, o null si ahí hay papel */
  private original(u: number, v: number): number[] {
    const T = this.tinta; if (!T) return null;
    const i = Math.max(0, Math.min(T.ow - 1, Math.floor(u * T.ow))), j = Math.max(0, Math.min(T.oh - 1, Math.floor(v * T.oh))), k = (j * T.ow + i) * 4;
    return T.ori[k + 3] > 0 ? [T.ori[k], T.ori[k + 1], T.ori[k + 2]] : null;
  }

  // ------------------------------------------------------------------ anillo de segmentos
  private armar(cap: number) {
    if (this.mesh) { this.Scene.remove(this.mesh); this.geo.dispose(); }
    const V = cap * 4, g = new THREE.BufferGeometry();
    const mk = (n: string, k: number, arr?: any, norm = false) => { const a: any = new THREE.BufferAttribute(arr || new Float32Array(V * k), k, norm); if (a.setUsage) a.setUsage((THREE as any).DynamicDrawUsage); g.setAttribute(n, a); return a; };
    mk("aP", 2); mk("aN", 2); mk("aW", 2);
    const t = new Float32Array(V).fill(-1e9); mk("aT", 1, t);
    mk("aCol", 4, new Uint8Array(V * 4), true); mk("aOri", 4, new Uint8Array(V * 4), true);
    const side = new Float32Array(V); for (let k = 0; k < V; k += 2) { side[k] = -1; side[k + 1] = 1; }
    g.setAttribute("aSide", new THREE.BufferAttribute(side, 1));
    g.setAttribute("position", new THREE.BufferAttribute(new Float32Array(3), 3));   // three lo pide; el shader no lo usa
    const idx = new Uint32Array(cap * 6);
    for (let k = 0; k < cap; k++) { const a = k * 4; idx[k * 6] = a; idx[k * 6 + 1] = a + 1; idx[k * 6 + 2] = a + 2; idx[k * 6 + 3] = a + 1; idx[k * 6 + 4] = a + 3; idx[k * 6 + 5] = a + 2; }
    g.setIndex(new THREE.BufferAttribute(idx, 1));
    g.setDrawRange(0, 0);
    this.geo = g; this.mesh = new THREE.Mesh(g, this.mat); this.mesh.frustumCulled = false; this.Scene.add(this.mesh);
    this.CAP = cap; this.head = 0; this.lleno = false; this.dMin = -1; this.dMax = -1; this.wrap = false;
  }
  /** escribe el segmento (a → b) de la partícula c en el anillo */
  private segmento(c: Caminante, bx: number, by: number, t: number, pr: number) {
    let nx = -(by - c.ly), ny = bx - c.lx; const L = Math.hypot(nx, ny) || 1; nx /= L; ny /= L;
    let anx = nx, bny = ny;
    if (c.tiene) { anx = nx + c.lnx; bny = ny + c.lny; const La = Math.hypot(anx, bny); if (La > 0.3) { anx /= La; bny /= La; } else { anx = nx; bny = ny; } }
    const k = this.head, a = this.geo.attributes, P = a.aP.array, N = a.aN.array, W = a.aW.array, T = a.aT.array, C = a.aCol.array, O = a.aOri.array, v = k * 4;
    const pts = [c.lx, c.ly, c.lx, c.ly, bx, by, bx, by], nrm = [anx, bny, anx, bny, nx, ny, nx, ny];
    for (let q = 0; q < 8; q++) { P[v * 2 + q] = pts[q]; N[v * 2 + q] = nrm[q]; }
    const r = Math.round(c.col[0] * 255), gg = Math.round(c.col[1] * 255), b = Math.round(c.col[2] * 255);
    const oc = c.ink || c.col, or = Math.round(oc[0] * 255), og = Math.round(oc[1] * 255), ob = Math.round(oc[2] * 255), oa = c.enTinta ? 255 : 0;
    for (let q = 0; q < 4; q++) { W[(v + q) * 2] = pr; W[(v + q) * 2 + 1] = t - c.tCol; T[v + q] = t; C[(v + q) * 4] = r; C[(v + q) * 4 + 1] = gg; C[(v + q) * 4 + 2] = b; C[(v + q) * 4 + 3] = 255;
      O[(v + q) * 4] = or; O[(v + q) * 4 + 1] = og; O[(v + q) * 4 + 2] = ob; O[(v + q) * 4 + 3] = oa; }
    if (this.dMin < 0) { this.dMin = k; this.dMax = k; } else if (k < this.dMin) this.wrap = true; else this.dMax = k;
    this.head = (k + 1) % this.CAP; if (this.head == 0) this.lleno = true;
    c.lnx = nx; c.lny = ny; c.lx = bx; c.ly = by; c.tiene = true; this.medida.segs++;
  }
  /** sube a la GPU sólo los segmentos escritos en este cuadro */
  private subir() {
    if (this.dMin < 0) return;
    const a = this.geo.attributes;
    for (const n of ["aP", "aN", "aW", "aT", "aCol", "aOri"]) {
      const at = a[n], k = at.itemSize * 4;
      if (this.wrap) { at.updateRange.offset = 0; at.updateRange.count = -1; }
      else { at.updateRange.offset = this.dMin * k; at.updateRange.count = (this.dMax - this.dMin + 1) * k; }
      at.needsUpdate = true;
    }
    this.geo.setDrawRange(0, (this.lleno ? this.CAP : this.head) * 6);
    this.dMin = -1; this.dMax = -1; this.wrap = false;
  }

  // ------------------------------------------------------------------ caminantes
  /** lugar de nacimiento: celda elegida por densidad de tinta del original (o al azar sin fuente) */
  private nacer(r: () => number, m: number): number[] {
    const T = this.tinta;
    let u = 0.15 + 0.7 * r(), v = 0.15 + 0.7 * r();
    if (T) {
      let tot = 0; for (let i = 0; i < T.dens.length; i++) tot += T.dens[i];
      let x = r() * tot, i = 0; for (; i < T.dens.length - 1; i++) { x -= T.dens[i]; if (x <= 0) break; }
      u = ((i % T.gw) + r()) / T.gw; v = (Math.floor(i / T.gw) + r()) / T.gh;
    }
    return [Math.max(m, Math.min(1 - m, u)), Math.max(m, Math.min(this.H - m, v * this.H))];
  }
  private nuevo(i: number, seed: number, P: any): Caminante {
    const r = rng(seed * 1000003 + i * 7907 + 1);
    const th = r() * Math.PI * 2, fi = r() * Math.PI * 2, fi0 = r() * Math.PI * 2;
    const n1 = new Ruido1(r), n2 = new Ruido1(r), n3 = new Ruido1(r), n4 = new Ruido1(r), nv = new Ruido1(r);
    const [x, y] = this.nacer(r, P.margen + 0.02);
    const rl = rng(seed * 7919 + i * 104729 + 17);              // RNG aparte para el largo ⇒ no cambia el resto del dibujo
    return { x, y, th, s: 0, hx: x, hy: y, qx: x, qy: y, fi, psi: 0, fi0, n1, n2, n3, n4, nv, col: [0, 0, 0], gw: 1, tCol: -1e9, r,
      lx: x, ly: y, lnx: 0, lny: 1, lastS: 0, tiene: false, ink: null, enTinta: false, s0: 0, lim: 0.5 + 0.5 * rl(), rl };
  }
  /** fin del trazo: la mano levanta el marcador y renace donde el original tiene tinta */
  private renacer(c: Caminante, P: any) {
    const [x, y] = this.nacer(c.rl, P.margen + 0.02);
    c.x = x; c.y = y; c.hx = x; c.hy = y; c.qx = x; c.qy = y; c.th = c.rl() * Math.PI * 2;
    c.tiene = false; c.tCol = -1e9; c.ink = null; c.enTinta = false; c.s0 = c.s; c.lastS = c.s; c.lim = 0.5 + 0.5 * c.rl();
    this.medida.renac = (this.medida.renac || 0) + 1;
  }

  /** un paso fijo de la partícula c (dt s) en el tiempo t; tamaños × S */
  private paso(c: Caminante, t: number, dt: number, P: any) {
    const S = this.S, H = this.H;
    const raf = (n: Ruido1, f: number, q: number) => { const thr = 1 - 1.6 * Math.max(0, Math.min(1, q)); return Math.max(0, Math.min(1, (n.at(t * f) - thr) / 0.2)); };
    const bR = raf(c.n2, 0.9, P.rulos), bZ = raf(c.n4, 0.7, P.zig) * (1 - bR);
    const vel = P.vel * S, ruloR = P.ruloR * S;
    const vc = vel * (1 + 0.35 * c.nv.at(t * 0.8)) * (1 - 0.5 * bR - 0.7 * bZ);
    let w = P.curv * (c.n1.at(t * 1.5) + 0.6 * c.n1.at(t * 6 + 211));
    const m = P.margen, giro = (tx: number, ty: number) => { const d = Math.atan2(ty - c.y, tx - c.x) - c.th; return Math.atan2(Math.sin(d), Math.cos(d)); };
    if (P.rec > 0) {   // recorrido: un punto que da vueltas lentas por la ZONA de la mano (alrededor de donde nació)
      const ph = c.fi0, z = P.zona;
      const tx = Math.max(m, Math.min(1 - m, c.hx + z * Math.sin(t * 0.071 + ph)));
      const ty = Math.max(m, Math.min(H - m, c.hy + z * Math.sin(t * 0.113 + 2.1 * ph)));
      w += giro(tx, ty) * 2.5 * P.rec;
    }
    const bd = 0.05 * S, fuera = Math.max(0, m + bd - c.x, c.x - (1 - m - bd), m + bd - c.y, c.y - (H - m - bd));
    if (fuera > 0) w += giro(0.5, H / 2) * Math.min(1, fuera / bd) * 25;
    c.th += w * dt;
    c.x += Math.cos(c.th) * vc * dt; c.y += Math.sin(c.th) * vc * dt;
    c.fi += (c.n3.at(t * 0.25) >= 0 ? 1 : -1) * 1.8 * P.vel / P.ruloR * dt;
    c.psi += 2 * Math.PI * P.zigVel * dt;
    const zr = bZ * P.zigAmp * S * 0.5 * Math.sin(c.psi);
    const rr = bR * ruloR * (0.6 + 0.8 * Math.abs(c.n3.at(t * 0.6 + 97)));
    const qx = c.x + rr * Math.cos(c.fi) - Math.sin(c.th) * zr;
    const qy = c.y + rr * Math.sin(c.fi) + Math.cos(c.th) * zr;
    c.s += Math.hypot(qx - c.qx, qy - c.qy); c.qx = qx; c.qy = qy;
    if (t - c.tCol >= P.cambio) {
      c.col = this.colorEn(c, qx, qy / H); c.gw = 2 * c.r() - 1; c.tCol = t;
      if (!c.tiene) { c.lx = qx; c.ly = qy; c.lastS = c.s; }
    }
    if (c.s - c.lastS >= P.ds * S) {
      const o = this.original(qx, qy / H);                         // color del original en la PUNTA (no donde nació)
      c.enTinta = !!o;
      if (o) c.ink = c.ink ? c.ink.map((x, k) => x + (o[k] - x) * 0.6) : o;   // suavizado: no parpadea entre celdas
      this.segmento(c, qx, qy, t, Math.max(-1, Math.min(1, 0.8 * c.gw + 0.4 * c.nv.at(t * 1.7 + 53)))); c.lastS = c.s;
      if (P.largoMax > 0 && c.s - c.s0 >= P.largoMax * c.lim * S) this.renacer(c, P);
    }
  }

  /** para el test headless */
  public estado() {
    return { simT: this.simT, A: this.A, H: this.H, S: this.S, tinta: !!this.tinta, cap: this.CAP, head: this.head, lleno: this.lleno,
      cant: this.cam.length, medida: this.medida, arco: this.cam.reduce((a, c) => a + c.s, 0) / Math.max(1, this.cam.length) / this.S, cam: this.cam.slice(0, 5).map((c) => ({ x: c.qx, y: c.qy, color: c.col })) };
  }

  Draw(p_tempo: MO.moTempo, p_parentstate: MO.moEffectState = null): void {
    this.BeginDraw(p_tempo, p_parentstate);
    if (this.RM == undefined) return;
    const R: any = this.RM.m_Renderer;
    if (!this.mat) {
      this.mat = new THREE.ShaderMaterial({ vertexShader: VS, fragmentShader: FS, transparent: true, depthTest: false, depthWrite: false,
        side: THREE.DoubleSide, uniforms: { uAlpha: { value: 1 }, uNow: { value: 0 }, uLargo: { value: 60 }, uFade: { value: 0 }, uVar: { value: 0.45 }, uTaper: { value: 0 }, uCambio: { value: 1.4 }, uSat: { value: 1.35 }, uAncla: { value: 0.7 }, uPapel: { value: 1 },
          uO: { value: new THREE.Vector2() }, uS: { value: 1 }, uHW: { value: 0.001 }, uMinHW: { value: 0.001 }, uPx: { value: 0.001 }, uTint: { value: new THREE.Vector4(1, 1, 1, 1) } } });
      this.Scene = new MO.moSceneNode();
      (window as any).moTrazos = this;   // para medir desde el test headless
    }
    const P: any = {
      cant: Math.max(1, Math.min(300, Math.round(this.num("cantidad", 1)))), vel: 0.10 * Math.max(0.01, this.num("velocidad", 1)),
      curv: this.num("curvatura", 6), rulos: this.num("rulos", 0.6), ruloR: Math.max(0.0002, this.num("rulo_radio", 0.008) * Math.max(0.02, this.num("rulo", 1))),
      zig: this.num("zigzag", 0.45), zigAmp: Math.max(0, this.num("zigzag_amp", 0.012)), zigVel: Math.max(0, this.num("zigzag_vel", 4.5)),
      ancho: Math.max(0.05, this.num("ancho", 1)), grosor: Math.max(0.0002, this.num("grosor", 0.0024)), presion: Math.max(0, Math.min(2, this.num("presion", 0.45))),
      afinado: Math.max(0, Math.min(1, this.num("afinado", 0))), opacidad: Math.max(0, Math.min(1, this.num("opacidad", 1))),
      sat: Math.max(0, this.num("saturacion", 1.35)),
      minpx: Math.max(0, this.num("grosor_min_px", 1.8)), largo: Math.max(0.5, this.num("persistencia", 35)),
      fade: Math.max(0, Math.min(1, this.num("desvanecer", 0))), cambio: Math.max(0.05, this.num("cambio_color", 1.4)),
      margen: Math.max(0, Math.min(0.3, this.num("margen", 0.03))), rec: Math.max(0, this.num("recorrido", 0.5)),
      zona: Math.max(0, this.num("zona", 0.3)), seed: Math.round(this.num("semilla", 1)), ajuste: this.num("ajuste", 1) > 0.5 ? 1 : 0,
      tope: Math.max(1000, Math.min(1000000, Math.round(this.num("tope", 150000)))), ds: Math.max(0.0005, this.num("paso", 0.003)),
      ancla: Math.max(0, Math.min(1, this.num("anclaje_color", 0.7))), papel: Math.max(0, Math.min(1, this.num("papel", 1))),
      largoMax: Math.max(0, this.num("largo_max", 6)),
    };
    // tope: se aplica cuando el valor queda quieto 0.6 s (cada cambio reconstruye el anillo y reinicia el dibujo)
    { const now = performance.now();
      if (this.topeOk < 0) this.topeOk = P.tope;
      if (P.tope != this.topePend) { this.topePend = P.tope; this.topeT = now; }
      if (P.tope != this.topeOk && now - this.topeT > 600) this.topeOk = P.tope;
      P.tope = this.topeOk; }
    const tx = this.texParam("fuente");
    if (tx && tx !== this.tintaTx) { this.tintaTx = tx; this.leerTinta(tx, P.seed); this.key = ""; }
    const asp = this.num("aspecto", 0); if (asp > 0) this.A = asp;
    // campo y mundo (mundo: x ∈ [−½, ½], y ∈ ±½·alto/ancho del lienzo)
    const rs = new THREE.Vector2(); R.getSize(rs); const Pc = rs.y > 0 ? rs.x / rs.y : 1;
    let fw: number, fh: number;
    if (P.ajuste) { fw = 1; fh = 1 / Pc; } else if (this.A >= Pc) { fw = 1; fh = 1 / this.A; } else { fw = this.A / Pc; fh = 1 / Pc; }
    const H = fh / fw, S = Math.sqrt(Math.max(1, H * this.A));
    this.wS = fw; this.wO = { x: -fw / 2, y: fh / 2 };
    const bufW = (R.domElement && R.domElement.width) || rs.x || 1000;

    let dur = 0; try { dur = Number((this as any).m_EffectState.tempo.Duration()) / 1000; } catch (e) {}
    if (!isFinite(dur)) dur = 0;
    const tr = (window as any).moTransport || "play";
    if (tr == "stop" && !this.held) { this.key = ""; this.held = true; }
    if (tr != "stop") this.held = false;
    const key = [P.seed, this.tinta ? 1 : 0, P.tope, P.ajuste, H.toFixed(3)].join("|");
    // RELOJ DEL DIBUJO = tiempo real × syncro (⏱ en la esfera; 1 = como siempre). Un salto atrás del reloj del efecto = reinicio.
    let sy = 1; try { sy = Number((this as any).m_EffectState.tempo.syncro); } catch (e) {}
    if (!isFinite(sy)) sy = 1; sy = Math.max(0, sy);
    const reinicio = key != this.key || dur < this.lastDur - 0.2;
    if (reinicio || this.lastDur < 0) this.clk = dur * sy;
    else if (tr != "pause") this.clk += Math.max(0, Math.min(2.5, dur - this.lastDur)) * sy;   // ⏸ (círculo de tiempo o «✎ Anotar») congela el dibujo
    if (reinicio) {
      this.key = key; this.simT = 0; this.clk = dur * sy; this.H = H; this.S = S;
      if (this.CAP != P.tope || !this.mesh) this.armar(P.tope);
      else { this.geo.attributes.aT.array.fill(-1e9); this.geo.attributes.aT.updateRange.count = -1; this.geo.attributes.aT.needsUpdate = true;
        this.head = 0; this.lleno = false; this.geo.setDrawRange(0, 0); }
      this.cam = [];
      for (let i = 0; i < P.cant; i++) this.cam.push(this.nuevo(i, P.seed, P));
    }
    // cantidad EN VIVO: se suman o se van manos sin borrar lo dibujado (cada mano i es siempre la misma)
    while (this.cam.length < P.cant) this.cam.push(this.nuevo(this.cam.length, P.seed, P));
    if (this.cam.length > P.cant) this.cam.length = P.cant;
    this.lastDur = dur;
    // VELOCIDAD POR TIEMPO REAL: paso fijo 1/240 s contra el reloj del efecto. Si el aparato no llega a hacer todos los pasos en
    // ~8 ms (celular lento, 100 manos), los pasos se AGRANDAN (hasta 1/30 s) en vez de quedarse atrás ⇒ la línea avanza lo mismo
    // por segundo en cualquier aparato (medido con CPU ×6: mismo avance/s que en la laptop).
    const DT = moEffectTrazos.DT; let steps = 0; const t0 = performance.now();
    const ck = this.clk;
    if (ck - this.simT > 2) this.simT = ck - 2;                                         // pestaña oculta: no recuperar todo
    if (tr != "stop") {
      const need = Math.floor((ck - this.simT) / DT), nmax = Math.max(4, Math.floor(8 / Math.max(0.002, this.costo)));
      const dt = need > nmax ? Math.min(1 / 30, (ck - this.simT) / nmax) : DT;
      while (this.simT + dt <= ck + 1e-9 && steps < 480) { this.simT += dt; steps++; for (const c of this.cam) this.paso(c, this.simT, dt, P); }
      if (steps) this.costo = 0.8 * this.costo + 0.2 * (performance.now() - t0) / steps;
      this.medida.dt = dt;
    }
    this.subir();
    this.medida.ms = performance.now() - t0;

    const U = this.mat.uniforms;
    U.uAlpha.value = Math.max(0, Math.min(1, this.num("alpha", 1))) * P.opacidad; U.uNow.value = this.simT; U.uLargo.value = P.largo; U.uFade.value = P.fade;
    U.uO.value.set(this.wO.x, this.wO.y); U.uS.value = this.wS;
    U.uHW.value = P.grosor * P.ancho * this.S * this.wS / 2; U.uPx.value = 1 / bufW;
    U.uMinHW.value = Math.max(1, P.minpx * Math.min(1, P.ancho)) / 2 / bufW;      // el piso también afina si se baja el ancho (nunca < 1 px)
    U.uVar.value = P.presion; U.uTaper.value = P.afinado; U.uCambio.value = P.cambio; U.uSat.value = P.sat;
    U.uAncla.value = P.ancla; U.uPapel.value = P.papel;
    { const T = U.uTint.value; let c = [1, 1, 1, 1];                                     // color = TINTE (blanco = sin cambio)
      try { const C: any = this.m_Config.m_ParamsByName["color"]; if (C) { const v = C.m_Values[Math.max(0, C.GetIndexValue())];
        c = [0, 1, 2, 3].map((k) => { const d = v.m_List[k]; const x = d ? Number(d.m_Text !== undefined && ("" + d.m_Text).trim() !== "" ? d.m_Text : d.m_Number) : 1; return isFinite(x) ? Math.max(0, Math.min(1, x)) : 1; }); } } catch (e) {}
      T.set(c[0], c[1], c[2], c[3]); }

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
      ["ancho", "1"], ["presion", "0.45"], ["afinado", "0"], ["cantidad", "1"], ["velocidad", "1"], ["rulo", "1"], ["opacidad", "1"],
      ["saturacion", "1.35"], ["persistencia", "35"], ["anclaje_color", "0.7"], ["largo_max", "6"], ["papel", "1"],
      ["curvatura", "6"], ["rulos", "0.6"], ["rulo_radio", "0.008"],
      ["zigzag", "0.45"], ["zigzag_amp", "0.012"], ["zigzag_vel", "4.5"], ["grosor", "0.0024"], ["grosor_min_px", "1.8"],
      ["desvanecer", "0"], ["cambio_color", "1.4"], ["semilla", "1"], ["margen", "0.03"],
      ["recorrido", "0.5"], ["zona", "0.3"], ["ajuste", "1"], ["tope", "150000"], ["paso", "0.003"], ["aspecto", "0"]];
    for (const [n, v] of defs) p_configdefinition.Add(n, F, idx++, new MO.moValue(v, "FUNCTION"));
    p_configdefinition.Add("fuente", MO.moParamType.MO_PARAM_TEXTURE, idx++, new MO.moValue("default", "TXT"));
    return this.m_Config.GetConfigDefinition();
  }
}

/** alias */
export class moEffectLineas extends moEffectTrazos { constructor() { super(); this.SetName("lineas"); } }
