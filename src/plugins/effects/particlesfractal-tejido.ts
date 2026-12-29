import * as THREE from "three";
/**
 * TEJIDO: un modo más de Partículas Fractales. De una bacteria a una tela, de la tela a un tubo, del tubo a un animal (FCA, 29-dic-2026).
 * Todo pasa por la placa y todo son dibujos: puntos, discos, máximos y sumas. Ninguna célula busca a otra ni pasa por el procesador.
 *
 *  tCel   (N×N)      la MEMORIA de la morfogénesis: x, y en la tela · en qué ciclo nació · quién es la madre. Las células van juntas desde la primera, sin huecos.
 *  tCampo            el CAMPO: la tela vista desde arriba. Cada célula estampa un disco con el empuje que le haría a otra puesta ahí, y cuenta 1. Los discos se suman al dibujarse:
 *                    leer un punto es sentir a todas las vecinas a la vez. Cada una le resta lo suyo. Es una imagen: otra capa u otro organismo la puede leer (`vecino`).
 *  tDiv + pirámide   quién se divide en este ciclo, sumado de a cuatro hasta un solo punto. Arriba está cuántas son; la hija número k baja y encuentra a su madre.
 *  tCod  (4N×4N)     el CÓDIGO GENÉTICO: 4×4 puntos por célula, como en el plugin original de FCA. Ocho reglas de dos puntos. La hija lo copia de la madre y puede cambiar un poco.
 *  tDec  (N×N)       lo que cada célula decide al leer su código en este ciclo: ¿se divide? · hacia dónde.
 *  tFila             el ancho de la tela en cada altura: cada célula se dibuja en una tira y queda el extremo de cada lado.
 *
 * Reglas (las mismas del ejercicio `tejido.js`): dividirse si hay lugar · empujarse · meterse entre las de al lado (alarga) · tomar espesor · plegarse · brotar por la punta.
 * El espesor, el pliegue, los brotes y el latido se calculan al dibujar cada célula: no gastan memoria.
 */
const G = (x: number) => { const s = "" + x; return /[.e]/.test(s) ? s : s + ".0"; };
const QUAD_VS = `void main() { gl_Position = vec4(position.xy, 0.0, 1.0); }`;
const AZAR = `vec3 azar(vec3 p) { p = fract(p * vec3(0.1031, 0.1030, 0.0973)); p += dot(p, p.yxz + 33.33); return fract((p.xxy + p.yxx) * p.zyx); }`;
/** el empuje que una célula le hace a otra que está a `d` de ella · z = 1 si es vecina · w = 1 siempre que se tocan los discos */
const EMPUJE = `uniform float uTira;
vec4 empuje(vec2 d) { float l = max(length(d), 1e-4); if (l > 1.45) return vec4(0.0); float f = l < 1.0 ? (1.0 - l) * 0.32 : -(l - 1.0) * 0.05; return vec4(d / l * vec2(f - uTira, f + uTira), l < 1.35 ? 1.0 : 0.0, 1.0); }`;
const CAMPO_VS = `uniform sampler2D tCel; uniform vec2 uVent; uniform float uPunto; attribute vec2 aI; varying vec2 vP;
void main() { vec4 c = texture2D(tCel, aI); vP = c.xy; gl_PointSize = uPunto; gl_Position = c.z < 0.0 ? vec4(2.0, 2.0, 2.0, 1.0) : vec4(c.xy / uVent * 2.0, 0.0, 1.0); }`;
const CAMPO_FS = `precision highp float; uniform vec2 uVent, uLado; varying vec2 vP; ` + EMPUJE + `
void main() { gl_FragColor = empuje((gl_FragCoord.xy / uLado - 0.5) * uVent - vP); }`;
/** lee el campo entre cuatro puntos y le resta lo que puso la propia célula */
const SIENTE = EMPUJE + `
uniform sampler2D tCampo; uniform vec2 uVent, uLado;
vec4 siente(vec2 p) { vec2 q = (p / uVent + 0.5) * uLado - 0.5, b = floor(q), f = q - b; vec4 s = vec4(0.0);
  for (int i = 0; i < 4; i++) { vec2 e = vec2(i == 1 || i == 3 ? 1.0 : 0.0, i > 1 ? 1.0 : 0.0), c = b + e + 0.5, w = mix(1.0 - f, f, e); s += w.x * w.y * (texture2D(tCampo, c / uLado) - empuje((c / uLado - 0.5) * uVent - p)); }
  return s; }`;
const ACOMODA_FS = `precision highp float; uniform sampler2D tCel, tCima, tOtro; uniform float uN, uPaso, uOtro; ` + SIENTE + `
void main() { vec4 c = texture2D(tCel, gl_FragCoord.xy / uN); if (c.z < 0.0) { gl_FragColor = c; return; }
  vec4 m = texture2D(tCima, vec2(0.5)); vec2 e = siente(c.xy).xy; if (uOtro != 0.0) e += uOtro * texture2D(tOtro, c.xy / uVent + 0.5).xy;
  c.xy += clamp(e, -0.3, 0.3) * uPaso - (m.y > 0.5 ? m.zw / m.y : vec2(0.0)) * 0.01 * uPaso; gl_FragColor = c; }`;
/**
 * EL LENGUAJE. Cada regla es una frase del .cfg (parámetro `codigo`), separadas por punto y coma. Sin `codigo`, las tres de siempre, con `lugar` y `alarga`:
 *   si vecinas menos de 7, dividir 1 ; si ciclo mas de 4, frenar 0.09 por vecinas ; siempre, alargar 0.72 varia 0.2
 * `por` = la fuerza se multiplica por eso · `varia` = cuánto puede cambiar (en proporción) al heredarse, si toca (`muta` = probabilidad por regla y por nacimiento).
 * En la textura: (qué percibe, umbral, qué hace, fuerza) (1 más que / −1 menos que / 0 siempre, por qué se multiplica, cuánto varía, —).
 */
const PERCIBE = ["", "edad", "vecinas", "ciclo"], HACE = ["", "dividir", "frenar", "alargar"], REGLAS = 8;
export function leerCodigo(txt: string): { datos: Float32Array, mal: string[] } {
  const d = new Float32Array(REGLAS * 8), mal: string[] = []; let i = 0;
  for (const f of txt.toLowerCase().replace(/á/g, "a").replace(/í/g, "i").split(/[;\n]+/).map((x) => x.trim()).filter(Boolean)) {
    const m = /^(?:siempre|si (\w+) (menos|mas) de (-?[\d.]+))[, ]+(\w+) (-?[\d.]+)(?: por (\w+))?(?: varia ([\d.]+))?$/.exec(f), q = m ? PERCIBE.indexOf(m[1] || "") : -1, h = m ? HACE.indexOf(m[4]) : -1, por = m ? PERCIBE.indexOf(m[6] || "") : -1;
    if (q < 0 || h < 1 || por < 0 || i >= REGLAS) { mal.push(f); continue; } d.set([q, Number(m[3] || 0), h, Number(m[5]), m[2] ? (m[2] == "mas" ? 1 : -1) : 0, por, Number(m[7] || 0), 0], i++ * 8);
  } return { datos: d, mal };
}
/** cada célula lee su código · x = se divide · y = cuánto tiende a dividirse a lo largo */
const DECIDE_FS = `precision highp float; uniform sampler2D tCel, tCod; uniform float uN, uCiclo, uSem; ` + AZAR + SIENTE + `
float edad, vecinas; float percibo(float q) { return q < 0.5 ? 1.0 : q < 1.5 ? edad : q < 2.5 ? vecinas : uCiclo; }
void main() { vec4 c = texture2D(tCel, gl_FragCoord.xy / uN); if (c.z < 0.0) { gl_FragColor = vec4(0.0); return; }
  edad = uCiclo - c.z; vecinas = floor(siente(c.xy).z + 0.5); float si = 0.0, no = 0.0, al = 0.0, h = azar(vec3(gl_FragCoord.xy, uCiclo + uSem)).x; vec2 o = floor(gl_FragCoord.xy) * 4.0 + 0.5;
  for (int i = 0; i < ${REGLAS}; i++) { float k = float(i) * 2.0; vec2 e = o + vec2(mod(k, 4.0), floor(k / 4.0)); vec4 a = texture2D(tCod, e / (uN * 4.0)), b = texture2D(tCod, (e + vec2(1.0, 0.0)) / (uN * 4.0));
    if (a.z < 0.5 || b.x != 0.0 && (percibo(a.x) - a.y) * b.x <= 0.0) continue; float f = a.w * percibo(b.y); if (a.z < 1.5) si += f; else if (a.z < 2.5) no += f; else al += f; }
  gl_FragColor = vec4(si > 0.0 && h >= no ? 1.0 : 0.0, al, 0.0, 1.0); }`;
/** ¿se divide? · ¿existe? · x · y */
const OBEDECE_FS = `precision highp float; uniform sampler2D tCel, tDec; uniform float uN; void main() { vec4 c = texture2D(tCel, gl_FragCoord.xy / uN); gl_FragColor = c.z < 0.0 ? vec4(0.0) : vec4(texture2D(tDec, gl_FragCoord.xy / uN).x, 1.0, c.xy); }`;
/** la recién nacida copia el código de su madre; las demás conservan el suyo. `uFunda` = la primera célula recibe el del .cfg */
const HEREDA_FS = `precision highp float; uniform sampler2D tCel, tCod, tProg; uniform float uN, uCiclo, uSem, uMuta, uFunda; ` + AZAR + `
void main() { vec2 f = floor(gl_FragCoord.xy), yo = floor(f / 4.0), e = f - yo * 4.0; if (uFunda > 0.5) { gl_FragColor = yo.x + yo.y < 0.5 ? texture2D(tProg, (e + 0.5) / 4.0) : vec4(0.0); return; }
  vec4 c = texture2D(tCel, (yo + 0.5) / uN); if (c.z < 0.0 || c.w < 0.0 || c.z != uCiclo - 1.0) { gl_FragColor = texture2D(tCod, gl_FragCoord.xy / (uN * 4.0)); return; }
  float my = floor((c.w + 0.5) / uN); vec2 o = vec2(c.w - my * uN, my) * 4.0 + 0.5; vec4 g = texture2D(tCod, (o + e) / (uN * 4.0));
  if (uMuta > 0.0 && mod(e.x, 2.0) < 0.5) { float v = texture2D(tCod, (o + e + vec2(1.0, 0.0)) / (uN * 4.0)).z; vec3 h = azar(vec3(f + 0.5, uCiclo + uSem + 211.0)); if (h.x < uMuta) g.yw *= 1.0 + (h.yz * 2.0 - 1.0) * v; }
  gl_FragColor = g; }`;
const SUMA_FS = (max: boolean) => `precision highp float; uniform sampler2D tDe; uniform float uDe;
void main() { vec2 b = floor(gl_FragCoord.xy) * 2.0 + 0.5; vec4 p = texture2D(tDe, b / uDe), q = texture2D(tDe, (b + vec2(1.0, 0.0)) / uDe), r = texture2D(tDe, (b + vec2(0.0, 1.0)) / uDe), s = texture2D(tDe, (b + 1.0) / uDe); gl_FragColor = ${max ? "max(max(p, q), max(r, s))" : "p + q + r + s"}; }`;
const CAJA_FS = `precision highp float; uniform sampler2D tCel; uniform float uN; void main() { vec4 c = texture2D(tCel, gl_FragCoord.xy / uN); gl_FragColor = c.z < 0.0 ? vec4(-1e4) : vec4(-c.x, c.x, -c.y, c.y); }`;
/** nace la hija. `L` = pisos de la pirámide */
const NACE_FS = (L: number) => `precision highp float; uniform sampler2D tCel, tDiv, tCima, tDec; uniform float uN, uCiclo, uSem, uTope; ` + Array.from({ length: L - 1 }, (_, i) => `uniform sampler2D tS${i + 1};`).join(" ") + AZAR + `
vec2 rumbo(vec2 q) { vec3 h = azar(vec3(q + 0.5, uCiclo + uSem + 101.0)); float a = h.x < texture2D(tDec, (q + 0.5) / uN).y ? (h.y - 0.5) * 0.7 + 1.5707963 : h.z * 6.2831853; return vec2(cos(a), sin(a)) * 0.3; }
void main() { vec2 yo = floor(gl_FragCoord.xy); vec4 c = texture2D(tCel, gl_FragCoord.xy / uN), m = texture2D(tCima, vec2(0.5)); float k = yo.y * uN + yo.x, r = k - m.y;
  if (r < -0.5) { float hay = texture2D(tDiv, gl_FragCoord.xy / uN).x; if (hay > 0.5) c.xy -= rumbo(yo); gl_FragColor = c; return; }
  if (r > m.x - 0.5 || k > uTope - 0.5) { gl_FragColor = vec4(0.0, 0.0, -1.0, -1.0); return; }
  vec2 p = vec2(0.0); float s; bool ya;
` + Array.from({ length: L }, (_, i) => { const l = L - 1 - i, t = l ? "tS" + l : "tDiv", n = `(uN / ${G(Math.pow(2, l))})`; return `  p *= 2.0; ya = false;\n` + [[0, 0], [1, 0], [0, 1], [1, 1]].map(([x, y]) => `  if (!ya) { s = texture2D(${t}, (p + vec2(${G(x + .5)}, ${G(y + .5)})) / ${n}).x; if (r < s - 0.5) { p += vec2(${G(x)}, ${G(y)}); ya = true; } else r -= s; }`).join("\n") + "\n"; }).join("") + `
  vec4 a = texture2D(tCel, (p + 0.5) / uN); gl_FragColor = vec4(a.xy + rumbo(p), uCiclo - 1.0, p.y * uN + p.x); }`;
const TIRA = 256;
const FILAS = `uniform sampler2D tCaja, tFila;
float filas(vec2 v) { return clamp(floor((v.y - v.x) / 1.2 + 0.5), 6.0, ${TIRA - 1}.0); }
vec2 largoV() { vec4 q = texture2D(tCaja, vec2(0.5)); return vec2(-q.z, q.w); }`;
const FILA_VS = `uniform sampler2D tCel; attribute vec2 aI; varying vec2 vU; ` + FILAS + `
void main() { vec4 c = texture2D(tCel, aI); vec2 v = largoV(); float k = floor((c.y - v.x) / max(1e-3, v.y - v.x) * filas(v) + 0.5); vU = vec2(c.x, -c.x); gl_PointSize = 1.0; gl_Position = c.z < 0.0 ? vec4(2.0, 2.0, 2.0, 1.0) : vec4((k + 0.5) / ${TIRA}.0 * 2.0 - 1.0, 0.0, 0.0, 1.0); }`;
/** primero tapa las filas vacías con la de antes; después alisa, tres veces */
const LISA_FS = `precision highp float; uniform float uTapa; ` + FILAS + `
vec4 en(float k) { return texture2D(tFila, vec2((k + 0.5) / ${TIRA}.0, 0.5)); }
void main() { float k = floor(gl_FragCoord.x), F = filas(largoV()); if (uTapa > 0.5) { vec4 q = en(k); for (int i = 1; i < 12; i++) if (q.x > 9e3) q = en(max(0.0, k - float(i))); gl_FragColor = q; } else gl_FragColor = (en(max(0.0, k - 1.0)) + 2.0 * en(k) + en(min(F, k + 1.0))) / 4.0; }`;
const PLANO_FS = `precision highp float; uniform vec4 uPone; void main() { gl_FragColor = uPone; }`;
/** la primera célula, en el lugar 0 */
const SEMILLA_FS = `precision highp float; void main() { gl_FragColor = gl_FragCoord.x < 1.0 && gl_FragCoord.y < 1.0 ? vec4(0.0, 0.0, 0.0, -1.0) : vec4(0.0, 0.0, -1.0, -1.0); }`;

/** la forma: de la tela al tubo y al animal. Lo mismo que `lugar` y `lugarBrote` del ejercicio */
const FORMA = `precision highp float; uniform float uT, uC, uCapas, uOnda; uniform vec4 uTalles; uniform float uAbre, uLargo, uGrueso, uCae, uAnda; ` + FILAS + `
float suave(float a, float b, float x) { x = clamp((x - a) / (b - a), 0.0, 1.0); return x * x * (3.0 - 2.0 * x); }
vec2 fila(float v, vec2 L) { float F = filas(L), x = clamp((v - L.x) / max(1e-3, L.y - L.x) * F, 0.0, F - 1e-3), k = floor(x); vec2 a = texture2D(tFila, vec2((k + 0.5) / ${TIRA}.0, 0.5)).xy, b = texture2D(tFila, vec2((k + 1.5) / ${TIRA}.0, 0.5)).xy, q = mix(a, b, x - k); return vec2(q.x, -q.y); }
float onda(float v, vec2 L) { float x = (v - L.x) / max(1e-3, L.y - L.x), k = suave(uC + 9.5, uC + 13.0, uT); vec2 e = (vec2(x) - uTalles.xz) / 0.045; vec2 g = uTalles.yw * k * exp(-e * e);
  return (1.0 - g.x - g.y) * (1.0 + suave(uC + 9.0, uC + 10.0, uT) * uOnda * sin(v * 0.42 - (uT - uC - 9.0) * 3.14159265)); }
`;
const VISTE = `uniform vec3 uCol[3]; uniform float uAlto; varying vec3 vC; varying float vNace;
void viste(vec3 p, float nacida, float capa) { vec4 q = modelViewMatrix * vec4(p.y, p.x, p.z, 1.0), o = modelViewMatrix * vec4(0.0, 0.0, 0.0, 1.0); gl_Position = projectionMatrix * q; gl_PointSize = 1.232 * (0.35 + 0.65 * nacida) * uAlto * 0.5 * projectionMatrix[1][1] / gl_Position.w; vNace = nacida;
  vC = (capa < 0.5 ? uCol[0] : capa < 1.5 ? uCol[1] : uCol[2]) * clamp(0.72 + (q.z - o.z) * 0.03, 0.35, 0.99); }
void nada() { gl_Position = vec4(2.0, 2.0, 2.0, 1.0); gl_PointSize = 1.0; vC = vec3(0.0); vNace = 0.0; }
`;
const PIEL_VS = FORMA + `uniform sampler2D tCel; attribute vec3 aI; ` + VISTE + `
void main() { vec4 c = texture2D(tCel, aI.xy); float capa = aI.z; if (c.z < 0.0) { nada(); return; }
  float nac = suave(0.0, 1.0, uT - c.z), g = capa > 0.5 ? suave(uC, uC + 3.0, uT - capa * 0.5) : 0.0; if (capa > 0.5) { if (g <= 0.0) { nada(); return; } nac = g; }
  vec2 L = largoV(), f = fila(c.y, L); float pl = suave(uC + 3.0, uC + 9.0, uT), W = max(1.2, f.y - f.x + 0.4), medio = (f.x + f.y) * 0.5, e = c.x - medio, prof = (capa - (uCapas - 1.0) * 0.5) * 0.8 * (capa > 0.5 ? g : 1.0) * (1.0 - pl * (1.0 - min(1.0, W / 9.0)));
  float h = W * 0.5, q = min(1.0, abs(e) / h), sg = e < 0.0 ? -1.0 : 1.0, x, z = 0.0, an = 3.14159265 * pl * (q + (1.0 - pl) * 0.55 * sin(3.14159265 * q) / 3.14159265);
  if (pl > 0.0) { x = 0.0; for (int j = 0; j < 14; j++) { float qq = q * (float(j) + 0.5) / 14.0, w = 3.14159265 * pl * (qq + (1.0 - pl) * 0.55 * sin(3.14159265 * qq) / 3.14159265); x += cos(w); z += sin(w); } x *= h * q / 14.0; z *= h * q / 14.0; x = x * sg + medio * (1.0 - pl); } else x = c.x;
  float R = onda(c.y, L); z -= h / 3.14159265 * pl; viste(vec3((x - sin(an) * sg * prof) * R, c.y, (z + cos(an) * prof) * R), nac, capa); }`;
/** aB = a qué parte del largo sale · de qué lado · a qué distancia del cuerpo está esta célula · su lugar en la vuelta · aF = su paso al caminar */
const BROTE_VS = FORMA + `attribute vec4 aB; attribute float aF; ` + VISTE + `
void main() { float s = aB.z, l = uLargo * suave(uC + 10.5, uC + 17.0, uT); if (l <= 0.02 || s > l) { nada(); return; }
  vec2 L = largoV(); float v = mix(L.x, L.y, aB.x); vec2 f = fila(v, L); float R = ((f.y - f.x + 0.4) * 0.5 / 3.14159265 + 0.55) * onda(v, L), x = sin(uAbre) * R, z = -cos(uAbre) * R, y = v, w = uAbre, h = s / 10.0;
  for (int k = 0; k < 10; k++) { w = uAbre * (1.0 - uCae * max(0.0, (float(k) + 0.5) * h) / uLargo); x += sin(w) * h; z -= cos(w) * h; }
  float q = max(0.0, s), paso = suave(uC + 16.0, uC + 18.0, uT) * uAnda * sin((uT - uC - 16.0) * 3.14159265 + aF); y += sin(paso) * q;
  float r0 = uGrueso * (1.0 - 0.5 * q / uLargo) * min(1.0, 0.35 + l / 3.0), d = l - s, r = r0 * (d < r0 ? sqrt(max(0.0, 1.0 - (1.0 - d / r0) * (1.0 - d / r0))) : 1.0), c = cos(aB.w) * r; x += c * cos(w); z += c * sin(w); y += sin(aB.w) * r;
  viste(vec3(x * aB.y, y, z), suave(0.0, 0.7, d), 1.0 - suave(0.0, 2.0, d) > 0.5 ? 1.0 : 0.0); }`;
/** una célula: membrana, cuerpo y núcleo */
const CEL_FS = `precision highp float; uniform float uAlpha; varying vec3 vC; varying float vNace;
void main() { vec2 p = gl_PointCoord * 2.0 - 1.0; float r = length(p) / 0.97; if (r > 1.0 || vNace <= 0.0) discard; float m = smoothstep(0.80, 0.88, r), n = 1.0 - smoothstep(0.24, 0.30, length(p + 0.11));
  vec3 c = vC * mix(0.42 + 0.12 * (1.0 - r * r), 0.95, m); c = mix(c, min(vec3(1.0), vC * 1.15), n); gl_FragColor = vec4(c, uAlpha * (1.0 - smoothstep(0.94, 1.0, r))); }`;

export class Tejido {
  /** en qué ciclo va (con decimales) */ t = 0; /** cuántas células hay; se lee de la placa dos veces por segundo */ n = 1; caja = [-1, 1, -1, 1]; N = 0; Scene: any = null; cam: any = null; giro: any = null; pasadas = 0;
  private cel: any[] = []; private ic = 0; private campo: any = null; private pir: any[] = []; private div: any = null; private pirM: any[] = []; private cajaRT: any = null; private fila: any[] = []; private cod: any[] = []; private ico = 0; private dec: any = null; private prog: any = null; private fi = 0; private E = new THREE.Scene(); private camQ = new THREE.Camera(); private quad: any; private M: any = {}; private pts: any = null; private piel: any = null; private brotes: any = null;
  private U: any = {}; private hechas = 0; private ciclo = 0; private clave = ""; private claveB = ""; private escala = 0; private leido = 0; private p: any = null;
  constructor(private R: any) { for (const x of ["EXT_color_buffer_half_float", "EXT_color_buffer_float", "WEBGL_color_buffer_float", "EXT_float_blend", "EXT_blend_minmax"]) try { R.extensions.get(x); } catch (e) {} }
  private rt(x: number, y: number, medio = false) { return new THREE.WebGLRenderTarget(x, y, { type: medio ? THREE.HalfFloatType : THREE.FloatType, format: THREE.RGBAFormat, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter, depthBuffer: false, stencilBuffer: false, generateMipmaps: false } as any); }
  private mat(vs: string, fs: string, u: string[], mas: any = {}) { const w: any = {}; for (const k of u) w[k] = this.U[k] || (this.U[k] = { value: null }); return new THREE.ShaderMaterial(Object.assign({ vertexShader: vs, fragmentShader: fs, uniforms: w, depthTest: false, depthWrite: false, blending: THREE.NoBlending }, mas)); }
  soltar() { for (const x of this.cel.concat(this.campo || [], this.pir, this.pirM, this.fila, this.cod, this.dec || [], this.prog || [], this.div || [], this.cajaRT || [])) x.dispose(); for (const k of Object.keys(this.M)) this.M[k].dispose(); for (const o of [this.pts, this.piel, this.brotes]) if (o) { o.geometry.dispose(); o.material.dispose(); } this.cel = []; this.pir = []; this.pirM = []; this.fila = []; this.cod = []; this.M = {}; this.U = {}; this.brotes = null; this.claveB = ""; }
  private armar(p: any) {
    this.soltar(); let N = 8; while (N * N < p.maximo && N < 256) N *= 2; this.N = N; const L = Math.round(Math.log2(N)), U = this.U, r = Math.sqrt(p.maximo);
    const ven = new THREE.Vector2(2.4 * r + 14, 3.6 * r + 16), f = Math.min(5.5, 2040 / ven.y), lado = new THREE.Vector2(Math.ceil(ven.x * f), Math.ceil(ven.y * f)); U.uVent = { value: ven }; U.uLado = { value: lado }; U.uPunto = { value: 2.9 * f + 2 }; U.uN = { value: N };
    this.cel = [this.rt(N, N), this.rt(N, N)]; this.campo = this.rt(lado.x, lado.y, true); this.div = this.rt(N, N); this.dec = this.rt(N, N); this.cod = [this.rt(4 * N, 4 * N), this.rt(4 * N, 4 * N)]; this.prog = new THREE.DataTexture(new Float32Array(64), 4, 4, THREE.RGBAFormat, THREE.FloatType); U.tDec = { value: this.dec.texture }; U.tProg = { value: this.prog }; this.cajaRT = this.rt(N, N); for (let i = 1; i <= L; i++) { this.pir.push(this.rt(N >> i, N >> i)); this.pirM.push(this.rt(N >> i, N >> i)); } this.fila = [this.rt(TIRA, 1), this.rt(TIRA, 1), this.rt(TIRA, 1, true)];
    U.tCampo = { value: this.campo.texture }; U.tDiv = { value: this.div.texture }; U.tCima = { value: this.pir[L - 1].texture }; U.tCaja = { value: this.pirM[L - 1].texture }; for (let i = 1; i < L; i++) U["tS" + i] = { value: this.pir[i - 1].texture };
    const F = ["tCel", "uN", "uTira", "tCampo", "uVent", "uLado"], suma = { blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, blendSrcAlpha: THREE.OneFactor, blendDstAlpha: THREE.OneFactor, transparent: true }, tS = Array.from({ length: L - 1 }, (_, i) => "tS" + (i + 1));
    this.M = { campo: this.mat(CAMPO_VS, CAMPO_FS, ["tCel", "uVent", "uLado", "uPunto", "uTira"], Object.assign({ blendEquation: THREE.AddEquation }, suma)), acomoda: this.mat(QUAD_VS, ACOMODA_FS, F.concat("tCima", "uPaso", "tOtro", "uOtro")), suma: this.mat(QUAD_VS, SUMA_FS(false), ["tDe", "uDe"]), max: this.mat(QUAD_VS, SUMA_FS(true), ["tDe", "uDe"]), caja: this.mat(QUAD_VS, CAJA_FS, ["tCel", "uN"]),
      nace: this.mat(QUAD_VS, NACE_FS(L), ["tCel", "tDiv", "tCima", "tDec", "uN", "uCiclo", "uSem", "uTope"].concat(tS)), decide: this.mat(QUAD_VS, DECIDE_FS, F.concat("tCod", "uCiclo", "uSem")), obedece: this.mat(QUAD_VS, OBEDECE_FS, ["tCel", "tDec", "uN"]), hereda: this.mat(QUAD_VS, HEREDA_FS, ["tCel", "tCod", "tProg", "uN", "uCiclo", "uSem", "uMuta", "uFunda"]), fila: this.mat(FILA_VS, `precision highp float; varying vec2 vU; void main() { gl_FragColor = vec4(vU, 0.0, 0.0); }`, ["tCel", "tCaja"], Object.assign({ blendEquation: THREE.MinEquation /* three r110 confunde MaxEquation con el mínimo: se guarda (x, −x) y queda el mínimo */ }, suma)), lisa: this.mat(QUAD_VS, LISA_FS, ["tCaja", "tFila", "uTapa"]), plano: this.mat(QUAD_VS, PLANO_FS, ["uPone"]), semilla: this.mat(QUAD_VS, SEMILLA_FS, []) };
    U.uPone.value = new THREE.Vector4(1e4, 1e4, 0, 0); U.uOtro.value = 0; if (!this.quad) { this.quad = new THREE.Mesh(new THREE.PlaneBufferGeometry(2, 2)); this.quad.frustumCulled = false; }
    const n = N * N, I = new Float32Array(n * 2), J = new Float32Array(n * 9); for (let i = 0; i < n; i++) { const x = (i % N + .5) / N, y = (Math.floor(i / N) + .5) / N; I[i * 2] = x; I[i * 2 + 1] = y; for (let c = 0; c < 3; c++) J.set([x, y, c], (i * 3 + c) * 3); }
    const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.BufferAttribute(new Float32Array(n * 3), 3)); g.setAttribute("aI", new THREE.BufferAttribute(I, 2)); g.setDrawRange(0, Math.min(n, p.maximo)); this.pts = new THREE.Points(g, this.M.campo); this.pts.frustumCulled = false;
    for (const k of ["uT", "uC", "uCapas", "uOnda", "uAbre", "uLargo", "uGrueso", "uCae", "uAnda", "uAlto", "uAlpha", "tFila"]) U[k] = U[k] || { value: 0 }; U.uTalles = { value: new THREE.Vector4(0, 0, 0, 0) }; U.uCol = { value: [0, 1, 2].map(() => new THREE.Vector3()) };
    const h = new THREE.BufferGeometry(); h.setAttribute("position", new THREE.BufferAttribute(new Float32Array(n * 9), 3)); h.setAttribute("aI", new THREE.BufferAttribute(J, 3)); this.piel = new THREE.Points(h, this.visible(PIEL_VS)); this.piel.frustumCulled = false; h.setDrawRange(0, 3 * Math.min(n, p.maximo));
    if (!this.giro) { this.giro = new THREE.Group(); this.Scene = new THREE.Scene(); this.Scene.add(this.giro); this.cam = new THREE.PerspectiveCamera(40, 1, 1, 4000); } this.giro.children.length = 0; this.giro.add(this.piel);
  }
  private visible(vs: string) { return this.mat(vs, CEL_FS, ["tCel", "uT", "uC", "uCapas", "uOnda", "uTalles", "uAbre", "uLargo", "uGrueso", "uCae", "uAnda", "tCaja", "tFila", "uCol", "uAlto", "uAlpha"], { depthTest: true, depthWrite: true, transparent: true, blending: THREE.NormalBlending }); }
  /** dónde sale cada brote y sus células, en espiral con el ángulo de oro */
  private armarBrotes(p: any) {
    if (this.brotes) { this.giro.remove(this.brotes); this.brotes.geometry.dispose(); this.brotes.material.dispose(); this.brotes = null; } const B: number[] = [], F: number[] = [];
    p.pares.forEach((q: number, i: number) => { for (const lado of [-1, 1]) { let s = -.6, j = 0; while (s < p.largo) { B.push(q, lado, s, j++ * 2.39996 % 6.2831853); F.push((i + (lado < 0 ? 1 : 0)) * Math.PI); s += .62 / (2 * Math.PI * p.grueso * (1 - .5 * Math.max(0, s) / p.largo)); } } }); if (!F.length) return;
    const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.BufferAttribute(new Float32Array(F.length * 3), 3)); g.setAttribute("aB", new THREE.BufferAttribute(new Float32Array(B), 4)); g.setAttribute("aF", new THREE.BufferAttribute(new Float32Array(F), 1)); this.brotes = new THREE.Points(g, this.visible(BROTE_VS)); this.brotes.frustumCulled = false; this.giro.add(this.brotes);
  }
  private pinta(m: any, rt: any, que: any = null) { const o = que || this.quad; o.material = m; this.E.children.length = 0; this.E.children.push(o); this.R.setRenderTarget(rt); this.R.render(this.E, this.camQ); }
  private estampa() { this.U.tCel.value = this.cel[this.ic].texture; this.R.setRenderTarget(this.campo); this.R.clear(true, false, false); this.pinta(this.M.campo, this.campo, this.pts); this.pasadas++; }
  private piramide(de: any, P: any[], m: any) { let n = this.N; for (const r of P) { this.U.tDe.value = de.texture; this.U.uDe.value = n; this.pinta(m, r); de = r; n /= 2; } }
  /** el largo de la tela y su ancho en cada altura */
  private medir() {
    const U = this.U; U.tCel.value = this.cel[this.ic].texture; this.pinta(this.M.caja, this.cajaRT); this.piramide(this.cajaRT, this.pirM, this.M.max); const F = this.fila; this.pinta(this.M.plano, F[2]); this.pinta(this.M.fila, F[2], this.pts);
    U.tFila.value = F[2].texture; U.uTapa.value = 1; this.pinta(this.M.lisa, F[1 - this.fi]); U.uTapa.value = 0; for (let i = 0; i < 3; i++) { this.fi = 1 - this.fi; U.tFila.value = F[this.fi].texture; this.pinta(this.M.lisa, F[1 - this.fi]); } this.fi = 1 - this.fi; U.tFila.value = F[this.fi].texture;
  }
  private empezar() { this.t = 0; this.hechas = 0; this.ciclo = 0; this.n = 1; this.caja = [-1, 1, -1, 1]; this.ic = 0; for (const c of this.cel) this.pinta(this.M.semilla, c); this.U.uFunda.value = 1; this.heredar(); this.U.uFunda.value = 0; this.medir(); }
  private heredar() { this.U.tCod.value = this.cod[this.ico].texture; this.pinta(this.M.hereda, this.cod[1 - this.ico]); this.ico = 1 - this.ico; }
  /** empieza el ciclo `c`: se dividen las que tienen lugar */
  private dividir(c: number) {
    const U = this.U; U.uCiclo.value = c; this.estampa(); U.tCod.value = this.cod[this.ico].texture; this.pinta(this.M.decide, this.dec); this.pinta(this.M.obedece, this.div);
    this.piramide(this.div, this.pir, this.M.suma); this.pinta(this.M.nace, this.cel[1 - this.ic]); this.ic = 1 - this.ic; this.ciclo = c; U.tCel.value = this.cel[this.ic].texture; this.heredar();
  }
  /** lleva la tela hasta el momento `t`. La cuenta de pasadas depende del momento, no de la velocidad de la máquina: la misma semilla da siempre el mismo organismo */
  private hasta(t: number, tope: number) {
    const p = this.p, IT = p.pasadas, U = this.U, meta = Math.floor(Math.min(t, p.ciclos) * IT + 1e-6); let k = 0;
    while (this.hechas < meta && k++ < tope) {
      if (this.hechas % IT == 0) this.dividir(this.hechas / IT + 1); const x = Math.max(0, Math.min(1, (this.ciclo - 4) / 4)); U.uTira.value = p.alarga * .013 * x * x * (3 - 2 * x); U.uPaso.value = 70 / IT;
      this.estampa(); this.pinta(this.M.acomoda, this.cel[1 - this.ic]); this.ic = 1 - this.ic; this.hechas++; if (this.hechas % IT == 0 || this.hechas % 20 == 0 && this.hechas == meta) this.medir();
    }
    return this.hechas < meta ? this.hechas / IT : t;
  }
  /** cada cuadro. `p` = los parámetros del .cfg · `dt` = segundos (0 = quieto) */
  cuadro(p: any, dt: number) {
    const R = this.R, ka = [p.maximo, p.semilla, p.ciclos, p.alarga, p.lugar, p.pasadas, p.muta, p.codigo].join(), kb = [p.pares, p.largo, p.grueso].join(";"), antes = R.getRenderTarget(), ac = R.autoClear, col = R.getClearColor().clone(), al = R.getClearAlpha(); R.autoClear = false; R.setClearColor(0, 0);
    try {
      this.p = p; let nuevo = false; if (ka != this.clave) { if (!this.cel.length || this.clave.split(",")[0] != "" + p.maximo) this.armar(p); this.clave = ka; nuevo = true; const q = leerCodigo(p.codigo || `si vecinas menos de ${p.lugar}, dividir 1; si ciclo mas de 4, frenar 0.09 por vecinas; siempre, alargar ${p.alarga}`); this.mal = q.mal; if (q.mal.length) console.warn("Tejido: no entiendo «" + q.mal.join("» ni «") + "»"); this.prog.image.data.set(q.datos); this.prog.needsUpdate = true; this.U.uMuta.value = p.muta; } if (kb != this.claveB) { this.armarBrotes(p); this.claveB = kb; }
      const U = this.U; U.uSem.value = p.semilla % 997 * 1.37; U.uTope.value = Math.min(p.maximo, this.N * this.N); if (nuevo || p.momento >= 0 && p.momento < this.t - 1e-4 && p.momento < p.ciclos || p.momento < 0 && p.repite && this.t > p.ciclos + 26) this.empezar();
      const q = p.momento >= 0 ? p.momento : this.t + dt / Math.max(.05, p.dura); this.t = this.hasta(q, p.momento >= 0 ? 400 : 16);
    } finally { R.setRenderTarget(antes); R.autoClear = ac; R.setClearColor(col, al); }
  }
  /** cuántas son y cuánto mide: un solo punto de la pirámide */
  leer() { const b = new Float32Array(4), L = this.pir.length, R = this.R; R.readRenderTargetPixels(this.pirM[L - 1], 0, 0, 1, 1, b); this.caja = [-b[0], b[1], -b[2], b[3]]; const c = new Float32Array(4); if (this.ciclo) { R.readRenderTargetPixels(this.pir[L - 1], 0, 0, 1, 1, c); this.n = Math.min(this.p.maximo, this.N * this.N, Math.round(c[0] + c[1])); } }
  /** todas las células: x, y, ciclo en que nació, madre. Para medir y para exportar */
  celulas(): Float32Array { const b = new Float32Array(this.N * this.N * 4); this.R.readRenderTargetPixels(this.cel[this.ic], 0, 0, this.N, this.N, b); return b; }
  /** frases del código que no se entendieron */ mal: string[] = [];
  /** el código de todas: 4×4 puntos por célula, en una imagen de 4N×4N */
  genes(): Float32Array { const l = this.N * 4, b = new Float32Array(l * l * 4); this.R.readRenderTargetPixels(this.cod[this.ico], 0, 0, l, l, b); return b; }
  /** la imagen del campo, para que la lea otra capa */
  get textura(): any { return this.campo && this.campo.texture; }
  etapa(): string { const t = this.t, C = this.p.ciclos; return t < 4 ? "Una bacteria se multiplica" : t < C ? "La colonia se vuelve tela" : t < C + 3 ? "La tela toma espesor" : t < C + 9 ? "Se repliega" : t < C + 10.5 ? "El tubo es el organismo" : t < C + 17 ? "Brotan las extremidades" : "Un animal, con su frecuencia"; }
  /** prepara el dibujo: colores, forma y cámara. `w`, `h` = el lienzo, en píxeles de la placa */
  vestir(w: number, h: number, dt: number, v: { gx: number, gy: number, zoom: number, x: number, y: number }) {
    const p = this.p, U = this.U, now = performance.now(); if (now - this.leido > 500) { this.leido = now; this.leer(); } U.tCel.value = this.cel[this.ic].texture; U.tFila.value = this.fila[this.fi].texture;
    U.uT.value = this.t; U.uC.value = p.ciclos; U.uCapas.value = p.capas; U.uOnda.value = p.onda; U.uAbre.value = p.abre * Math.PI / 180; U.uLargo.value = p.largo; U.uGrueso.value = p.grueso; U.uCae.value = p.cae; U.uAnda.value = p.anda; U.uAlpha.value = p.alpha; const T = p.talles; U.uTalles.value.set(T[0] || 0, T[1] || 0, T[2] || 0, T[3] || 0); p.colores.forEach((c: number[], i: number) => U.uCol.value[i].set(c[0], c[1], c[2])); this.piel.geometry.setDrawRange(0, 3 * Math.min(this.N * this.N, p.maximo));
    const s = (a: number, b: number) => { const x = Math.max(0, Math.min(1, (this.t - a) / (b - a))); return x * x * (3 - 2 * x); }, C = p.ciclos, K = this.caja, pl = s(C + 3, C + 9), largo = (K[3] - K[2]) / 2 + 1.6, ancho = (K[1] - K[0]) / 2 * (1 - pl * .68) + 1.6 + p.largo * .8 * s(C + 10.5, C + 17) * (p.pares.length ? 1 : 0), e = Math.min(w * .42 / largo, h * .3 / ancho, h * .1);
    this.escala = this.escala ? this.escala + (e - this.escala) * Math.min(1, dt * 5) : e; const D = Math.max(83, largo * 3), c = this.cam; c.fov = 2 * Math.atan(h / (2 * this.escala * v.zoom * D)) * 180 / Math.PI; c.aspect = w / h; c.near = D * .2; c.far = D * 3; c.updateProjectionMatrix(); c.position.set(-v.x * h / this.escala, -v.y * h / this.escala, D); c.updateMatrixWorld(); U.uAlto.value = h;
    this.giro.rotation.set(-v.gx, v.gy, 0);
  }
}
