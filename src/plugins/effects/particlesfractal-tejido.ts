import * as THREE from "three";
/**
 * TEJIDO: un modo más de Partículas Fractales. De una bacteria a una tela, de la tela a un tubo, del tubo a un animal (FCA, 29-dic-2026).
 * Todo pasa por la placa y todo son dibujos: puntos, discos, máximos y sumas. Ninguna célula busca a otra ni pasa por el procesador.
 *
 *  tCel   (N×N)      la MEMORIA de la morfogénesis: x, y en la tela · en qué ciclo nació · quién es la madre. Las células van juntas desde la primera, sin huecos.
 *  tCampo            el CAMPO: la tela vista desde arriba. Cada célula estampa un disco con el empuje que le haría a otra puesta ahí, y cuenta 1. Los discos se suman al dibujarse:
 *                    leer un punto es sentir a todas las vecinas a la vez. Cada una le resta lo suyo. Es una imagen: otra capa u otro organismo la puede leer (`vecino`).
 *  tDiv + pirámide   quién se divide en este ciclo, sumado de a cuatro hasta un solo punto. Arriba está cuántas son; la hija número k baja y encuentra a su madre.
 *  tCod  (8N×4N)     el CÓDIGO GENÉTICO: 8×4 puntos por célula (el plugin original de FCA usa 4×4). Dieciséis reglas de dos puntos. La hija lo copia de la madre y puede cambiar un poco.
 *  tDec  (N×N)       lo que cada célula decide al leer su código en este ciclo: ¿se divide? · hacia dónde.
 *  tFila             el ancho de la tela en cada altura: cada célula se dibuja en una tira y queda el extremo de cada lado.
 *  tSus  (tira)     LA SUSTANCIA, a lo largo del cuerpo: la que se junta · la que la frena, que se difunde más lejos. Nadie decide dónde se junta: arranca de lo poco distinto que pone cada célula.
 *                    Cada célula lee cuánta tiene, su código dice si brota, y vota. Donde votan que sí y hay un pico, sale un par de patas (`tPares`).
 *  tHueso y tMus    DOS CAPAS QUE SE LEEN (una columna por par, una fila por lado). El hueso sabe su ángulo y no se mueve solo. Cada pata tiene dos músculos; cada uno es un tejido (`tFib`, ocho hebras de ocho células) y cada célula siente cuánto está estirada, su código
 *                    dice si se contrae, y al contraerse tira del hueso. De esa ida y vuelta sale la marcha: no hay ningún reloj que la mueva.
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
 * Cuando la tela está hecha: `juntar` = cuánta sustancia produce la célula · `brotar` = si la suma pasa de cero, vota por brotar. `sustancia`: 1 es lo parejo · `altura`: 0 a 1 a lo largo del cuerpo.
 *   siempre, juntar 1 ; si altura menos de .36, juntar -1 ; si sustancia mas de 1.3, brotar 1
 * Los músculos: `estirado` = cuánto mide contra lo que mide en reposo (1) · `contraer` = con cuánta fuerza tira, de 0 a 1 · `alimento` = cuánto le queda, de 0 a 1 · `aviso` = cuánto tira el mismo músculo del otro lado, según llega por el nervio.
 * El hueso: `carga` = cuánto lo doblan los músculos en ese lugar, en promedio · `endurecer` = si la suma pasa de cero se endurece y engorda; si no, se afina.   si carga mas de .15, endurecer 1
 * Un ejemplo de músculo:   si estirado mas de 1, contraer 1
 * En la textura: (qué percibe, umbral, qué hace, fuerza) (1 más que / −1 menos que / 0 siempre, por qué se multiplica, cuánto varía, —).
 */
const PERCIBE = ["", "edad", "vecinas", "ciclo", "sustancia", "altura", "estirado", "alimento", "aviso", "carga"], HACE = ["", "dividir", "frenar", "alargar", "brotar", "juntar", "contraer", "endurecer"], REGLAS = 16, /* puntos del código por célula: 8 × 4, dos por regla */ CX = 8, CY = 4, COD = `vec2(${CX}.0, ${CY}.0)`;
const TODAS = Array.from({ length: REGLAS }, (_, i) => i);
export function leerCodigo(txt: string): { datos: Float32Array, mal: string[] } {
  const d = new Float32Array(REGLAS * 8), mal: string[] = []; let i = 0;
  for (const f of txt.toLowerCase().replace(/á/g, "a").replace(/í/g, "i").split(/[;\n]+/).map((x) => x.trim()).filter(Boolean)) {
    const m = /^(?:siempre|si (\w+) (menos|mas) de (-?[\d.]+))[, ]+(\w+) (-?[\d.]+)(?: por (\w+))?(?: varia ([\d.]+))?$/.exec(f), q = m ? PERCIBE.indexOf(m[1] || "") : -1, h = m ? HACE.indexOf(m[4]) : -1, por = m ? PERCIBE.indexOf(m[6] || "") : -1;
    if (q < 0 || h < 1 || por < 0 || i >= REGLAS) { mal.push(f); continue; } d.set([q, Number(m[3] || 0), h, Number(m[5]), m[2] ? (m[2] == "mas" ? 1 : -1) : 0, por, Number(m[7] || 0), 0], i++ * 8);
  } return { datos: d, mal };
}
/** al revés: del código a las frases */
export function frases(d: ArrayLike<number>): string { const f = (x: number) => "" + +x.toFixed(3), L: string[] = []; for (let i = 0; i < REGLAS; i++) { const k = i * 8; if (!d[k + 2]) continue; L.push((d[k + 4] ? `si ${PERCIBE[d[k]]} ${d[k + 4] > 0 ? "mas" : "menos"} de ${f(d[k + 1])}` : "siempre") + `, ${HACE[d[k + 2]]} ${f(d[k + 3])}` + (d[k + 5] ? " por " + PERCIBE[d[k + 5]] : "") + (d[k + 6] ? " varia " + f(d[k + 6]) : "")); } return L.join("; "); }
const PERCIBO = `float edad, vecinas = 0.0, sustancia = 0.0, altura = 0.5, estirado = 1.0, alimento = 1.0, aviso = 0.0, carga = 0.0; float percibo(float q) { return q < 0.5 ? 1.0 : q < 1.5 ? edad : q < 2.5 ? vecinas : q < 3.5 ? uCiclo : q < 4.5 ? sustancia : q < 5.5 ? altura : q < 6.5 ? estirado : q < 7.5 ? alimento : q < 8.5 ? aviso : carga; }`;
/** cada célula lee su código · x = se divide · y = cuánto tiende a dividirse a lo largo */
const DECIDE_FS = `precision highp float; uniform sampler2D tCel, tCod; uniform float uN, uCiclo, uSem; ` + AZAR + SIENTE + `
` + PERCIBO + `
void main() { vec4 c = texture2D(tCel, gl_FragCoord.xy / uN); if (c.z < 0.0) { gl_FragColor = vec4(0.0); return; }
  edad = uCiclo - c.z; vecinas = floor(siente(c.xy).z + 0.5); float si = 0.0, no = 0.0, al = 0.0, h = azar(vec3(gl_FragCoord.xy, uCiclo + uSem)).x; vec2 o = floor(gl_FragCoord.xy) * ${COD} + 0.5;
  for (int i = 0; i < ${REGLAS}; i++) { float k = float(i) * 2.0; vec2 e = o + vec2(mod(k, ${CX}.0), floor(k / ${CX}.0)); vec4 a = texture2D(tCod, e / (uN * ${COD})); if (a.z < 0.5) continue; vec4 b = texture2D(tCod, (e + vec2(1.0, 0.0)) / (uN * ${COD}));
    if (a.z < 0.5 || b.x != 0.0 && (percibo(a.x) - a.y) * b.x <= 0.0) continue; float f = a.w * percibo(b.y); if (a.z < 1.5) si += f; else if (a.z < 2.5) no += f; else if (a.z < 3.5) al += f; }
  gl_FragColor = vec4(si > 0.0 && h >= no ? 1.0 : 0.0, al, 0.0, 1.0); }`;
/** ¿se divide? · ¿existe? · x · y */
const OBEDECE_FS = `precision highp float; uniform sampler2D tCel, tDec; uniform float uN; void main() { vec4 c = texture2D(tCel, gl_FragCoord.xy / uN); gl_FragColor = c.z < 0.0 ? vec4(0.0) : vec4(texture2D(tDec, gl_FragCoord.xy / uN).x, 1.0, c.xy); }`;
/** la recién nacida copia el código de su madre; las demás conservan el suyo. `uFunda` = la primera célula recibe el del .cfg */
const HEREDA_FS = `precision highp float; uniform sampler2D tCel, tCod, tProg; uniform float uN, uCiclo, uSem, uMuta, uFunda; ` + AZAR + `
void main() { vec2 f = floor(gl_FragCoord.xy), yo = floor(f / ${COD}), e = f - yo * ${COD}; if (uFunda > 0.5) { gl_FragColor = yo.x + yo.y < 0.5 ? texture2D(tProg, (e + 0.5) / ${COD}) : vec4(0.0); return; }
  vec4 c = texture2D(tCel, (yo + 0.5) / uN); if (c.z < 0.0 || c.w < 0.0 || c.z != uCiclo - 1.0) { gl_FragColor = texture2D(tCod, gl_FragCoord.xy / (uN * ${COD})); return; }
  float my = floor((c.w + 0.5) / uN); vec2 o = vec2(c.w - my * uN, my) * ${COD} + 0.5; vec4 g = texture2D(tCod, (o + e) / (uN * ${COD}));
  if (uMuta > 0.0 && mod(e.x, 2.0) < 0.5) { float k = e.y * ${CX}.0 + e.x, v = texture2D(tCod, (o + e + vec2(1.0, 0.0)) / (uN * ${COD})).z; vec3 h = azar(vec3(yo * 4.0 + vec2(mod(k, 4.0), floor(k / 4.0)) + (k > 15.5 ? 4096.5 : 0.5), uCiclo + uSem + 211.0)); if (h.x < uMuta) g.yw *= 1.0 + (h.yz * 2.0 - 1.0) * v; }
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
/** cada célula, en la tira de la sustancia. uQue 0: cuánta produce y con cuánta arranca · 1: ¿brota? */
const PARTE_VS = `uniform sampler2D tCel, tCod, tSus; uniform float uN, uM, uQue, uGordo, uCiclo, uSem; attribute vec2 aI; varying vec4 vU; ` + AZAR + PERCIBO + FILAS + `
void main() { vec4 c = texture2D(tCel, aI); if (c.z < 0.0) { gl_Position = vec4(2.0, 2.0, 2.0, 1.0); gl_PointSize = 1.0; vU = vec4(0.0); return; }
  vec2 v = largoV(), o = floor(aI * uN) * ${COD} + 0.5; altura = clamp((c.y - v.x) / max(1e-3, v.y - v.x), 0.0, 1.0); float k = min(uM - 1.0, floor(altura * uM)), ju = 0.0, br = 0.0; edad = uCiclo - c.z; sustancia = uQue > 0.5 ? texture2D(tSus, vec2((k + 0.5) / ${TIRA}.0, 0.5)).x : 0.0;
  for (int i = 0; i < ${REGLAS}; i++) { float j = float(i) * 2.0; vec2 e = o + vec2(mod(j, ${CX}.0), floor(j / ${CX}.0)); vec4 a = texture2D(tCod, e / (uN * ${COD})); if (a.z < 0.5) continue; vec4 b = texture2D(tCod, (e + vec2(1.0, 0.0)) / (uN * ${COD})); if (a.z < 3.5 || a.z > 5.5 || b.x != 0.0 && (percibo(a.x) - a.y) * b.x <= 0.0) continue; float f = a.w * percibo(b.y); if (a.z < 4.5) br += f; else ju += f; }
  vU = vec4(uQue > 0.5 ? (br > 0.0 ? 1.0 : 0.0) : ju, azar(vec3(floor(aI * uN) + 0.5, uSem + 307.0)).x, 1.0, 0.0); gl_PointSize = uGordo; gl_Position = vec4((k + 0.5) / ${TIRA}.0 * 2.0 - 1.0, 0.0, 0.0, 1.0); }`;
/** un paso: la sustancia se hace a sí misma, la otra la frena; las dos se difunden, la que frena veinte veces más. En las puntas se pierde (Gierer y Meinhardt, 1972) */
const DIFUNDE_FS = `precision highp float; uniform sampler2D tSus, tPone; uniform float uM, uArranca; vec4 en(float k) { return texture2D(tSus, vec2((k + 0.5) / ${TIRA}.0, 0.5)); }
void main() { float k = floor(gl_FragCoord.x); if (k > uM - 0.5) { gl_FragColor = vec4(0.0); return; } vec4 p = texture2D(tPone, vec2((k + 0.5) / ${TIRA}.0, 0.5)); if (uArranca > 0.5) { gl_FragColor = vec4(p.z > 0.0 ? 1.0 + 0.8 * (p.y / p.z - 0.5) : 1.0, 1.0, 0.0, 1.0); return; }
  vec4 c = en(k), i = k > 0.5 ? en(k - 1.0) : vec4(0.0, c.y, 0.0, 0.0), d = k < uM - 1.5 ? en(k + 1.0) : vec4(0.0, c.y, 0.0, 0.0); float hace = p.z > 0.0 ? clamp(p.x / p.z, 0.0, 1.0) : 0.0, q = c.x * c.x;
  gl_FragColor = vec4(max(0.0, c.x + 0.025 * (0.8 * (i.x + d.x - 2.0 * c.x) + hace * 1.05 * q / (c.y * (1.0 + 0.05 * q)) - c.x)), max(0.001, c.y + 0.025 * (16.0 * (i.y + d.y - 2.0 * c.y) + 1.5 * (q - c.y))), hace, 1.0); }`;
/** el par número k sale en el pico número k, si las células de ahí votaron que sí · x = a qué altura (−1 = no hay) · y = cuánta sustancia */
const PARES = 16, PICOS_FS = `precision highp float; uniform sampler2D tSus, tVota; uniform float uM; float en(float k) { return k < -0.5 || k > uM - 0.5 ? 0.0 : texture2D(tSus, vec2((k + 0.5) / ${TIRA}.0, 0.5)).x; }
void main() { float n = floor(gl_FragCoord.x), a = 0.0, b = en(0.0), c; gl_FragColor = vec4(-1.0, 0.0, 0.0, 1.0); for (int i = 0; i < ${TIRA}; i++) { float k = float(i); if (k > uM - 0.5) break; c = en(k + 1.0); vec4 v = texture2D(tVota, vec2((k + 0.5) / ${TIRA}.0, 0.5));
  if (b >= a && b > c && v.x > 0.3 * v.z && v.z > 0.0) { if (n < 0.5) { gl_FragColor = vec4((k + 0.5 + 0.5 * (a - c) / min(-1e-4, a - 2.0 * b + c)) / uM, b, 0.0, 1.0); return; } n -= 1.0; } a = b; b = c; } }`;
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
const VISTE = `uniform sampler2D tSus, tPares; uniform float uM, uVe; uniform vec3 uCol[3]; uniform float uAlto; varying vec3 vC; varying float vNace;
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
  float R = onda(c.y, L); z -= h / 3.14159265 * pl; viste(vec3((x - sin(an) * sg * prof) * R, c.y, (z + cos(an) * prof) * R), nac, capa);
  if (uVe > 0.0) { float k = clamp((c.y - L.x) / max(1e-3, L.y - L.x) * uM - 0.5, 0.0, uM - 1.0), b = floor(k), s = mix(texture2D(tSus, vec2((b + 0.5) / ${TIRA}.0, 0.5)).x, texture2D(tSus, vec2((min(b + 1.0, uM - 1.0) + 0.5) / ${TIRA}.0, 0.5)).x, k - b); vC = mix(vC, vec3(1.0, 0.45, 0.62) * max(0.5, dot(vC, vec3(0.4)) * 1.2), uVe * smoothstep(0.7, 1.7, s)); } }`;
/** el centro de la pata, a `s` del cuerpo, en el par que está a la altura `alto` · `w` = para dónde apunta ahí */
const EJE = `vec3 eje(float alto, float s, out float w) { vec2 L = largoV(); float v = mix(L.x, L.y, alto); vec2 f = fila(v, L); float R = ((f.y - f.x + 0.4) * 0.5 / 3.14159265 + 0.55) * onda(v, L), x = sin(uAbre) * R, z = -cos(uAbre) * R, h = s / 10.0; w = uAbre;
  for (int k = 0; k < 10; k++) { w = uAbre * (1.0 - uCae * max(0.0, (float(k) + 0.5) * h) / uLargo); x += sin(w) * h; z -= cos(w) * h; } return vec3(x, v, z); }
`;
/** cuánto mide el músculo de un lado (1 adelante, -1 atrás) con el hueso en el ángulo `th`; 1 = en reposo. Va del cuerpo a la mitad del hueso */
const MIDE = `const float MITAD = 0.5; float anclaje() { return 1.5 * uGrueso + 0.6; } float mide(float th, float lado) { float d = MITAD * uLargo, a = anclaje(); return length(vec2(d, lado * a - sin(th) * d)) / length(vec2(d, a)); }
`;
/** quién está a cada altura del cuerpo: el músculo nace de las células que están donde sale la pata, y hereda su código */
const QUIEN_VS = `uniform sampler2D tCel; uniform float uN; attribute vec2 aI; varying vec4 vU; ` + FILAS + `
void main() { vec4 c = texture2D(tCel, aI); vec2 v = largoV(), q = floor(aI * uN); vU = vec4(q.y * uN + q.x + 1.0, 0.0, 0.0, 1.0); gl_PointSize = 1.0; gl_Position = c.z < 0.0 ? vec4(2.0, 2.0, 2.0, 1.0) : vec4((min(127.0, floor((c.y - v.x) / max(1e-3, v.y - v.x) * 128.0)) + 0.5) / 128.0 * 2.0 - 1.0, 0.0, 0.0, 1.0); }`;
/** en la imagen de las fibras: una columna por célula (par, músculo de adelante o de atrás, lugar en la hebra) y una fila por hebra de cada lado */
const FIBRAS = 8, FIB_X = PARES * 2 * FIBRAS, FIB_Y = 2 * FIBRAS;
/** UNA CÉLULA DEL MÚSCULO. Siente cuánto está estirada ella, lee SU código y tira de sus vecinas de hebra. x = dónde termina (0 el cuerpo, 1 el hueso) · y = con cuánta fuerza tira · z = cuánto mide (1 = en reposo) · w = de qué célula del cuerpo viene */
const FIBRA_FS = `precision highp float; uniform sampler2D tHueso, tFib, tSan, tCod, tQuien, tPares, tNer; uniform float uN, uCiclo, uLargo, uGrueso, uArranca; ` + PERCIBO + MIDE + `
const vec2 T = vec2(${FIB_X}.0, ${FIB_Y}.0); vec4 en(vec2 q) { return texture2D(tFib, (q + 0.5) / T); }
float tira(float mi, float quien) { estirado = mi; edad = uCiclo; float f = 0.0, y = floor((quien + 0.5) / uN); vec2 o = vec2(quien - y * uN, y) * ${COD} + 0.5; for (int i = 0; i < ${REGLAS}; i++) { float j = float(i) * 2.0; vec2 e = o + vec2(mod(j, ${CX}.0), floor(j / ${CX}.0)); vec4 a = texture2D(tCod, e / (uN * ${COD})); if (a.z < 0.5) continue; vec4 b = texture2D(tCod, (e + vec2(1.0, 0.0)) / (uN * ${COD})); if (a.z < 5.5 || a.z > 6.5 || b.x != 0.0 && (percibo(a.x) - a.y) * b.x <= 0.0) continue; f += a.w * percibo(b.y); } return clamp(f, 0.0, 1.0); }
void main() { vec2 q = floor(gl_FragCoord.xy); float par = floor(q.x / ${2 * FIBRAS}.0), m = q.x - par * ${2 * FIBRAS}.0, delante = m < ${FIBRAS}.0 ? 1.0 : -1.0, lado = floor(q.y / ${FIBRAS}.0), hebra = q.y - lado * ${FIBRAS}.0, k = delante > 0.0 ? m : m - ${FIBRAS}.0; vec2 u = vec2((par + 0.5) / ${PARES}.0, (lado + 0.5) / 2.0);
  if (uArranca > 0.5) { float b = floor(texture2D(tPares, vec2(u.x, 0.5)).x * 128.0) + hebra - ${FIBRAS / 2}.0 + delante * 2.0, w = 0.0; for (int i = 0; i < 24; i++) { float d = floor(float(i + 1) / 2.0) * (mod(float(i), 2.0) < 0.5 ? 1.0 : -1.0); if (w < 0.5) w = texture2D(tQuien, vec2((clamp(b + d, 0.0, 127.0) + 0.5) / 128.0, 0.5)).x; } gl_FragColor = vec4((k + 1.0) / ${FIBRAS}.0, 0.0, 1.0, max(0.0, w - 1.0)); return; }
  vec4 c = en(q), an = k > 0.5 ? en(q - vec2(1.0, 0.0)) : vec4(0.0), si = en(q + vec2(1.0, 0.0)); float mi = mide(texture2D(tHueso, u).x, delante) * ${FIBRAS}.0, l = (c.x - an.x) * mi;
  alimento = texture2D(tSan, (q + 0.5) / T).x; { vec2 n = texture2D(tNer, vec2((floor(texture2D(tPares, vec2(u.x, 0.5)).x * 128.0) + 0.5) / 128.0, ((1.0 - lado) * 2.0 + (delante > 0.0 ? 0.0 : 1.0) + 0.5) / 4.0)).xy; aviso = max(n.x, n.y); } c.y += (tira(l, c.w) * smoothstep(0.0, 0.3, alimento) - c.y) * 0.05; if (k < ${FIBRAS - 1}.0 - 0.5) c.x += clamp(0.0016 * (40.0 /* firme: el tirón del hueso les llega a todas; con 4 la mitad tira, la otra mitad se estira y el músculo se traba */ * ((si.x - c.x) * mi - l) + si.y - c.y), -0.02, 0.02); c.z = l; gl_FragColor = c; }`;
/** EL HUESO POR DENTRO: dieciséis células a lo largo por cuatro alrededor, en cada pata. Cada una siente cuánto la doblan los músculos (nada en las puntas, lo máximo donde se agarran; más en las caras de adelante y de atrás), lee SU código y se endurece o se afina. Es una memoria del uso.
 * x = qué tan dura · y = la carga que viene sintiendo · w = de qué célula del cuerpo viene */
const OSEA_X = PARES * 16, OSEA_FS = `precision highp float; uniform sampler2D tOsea, tMus, tCod, tQuien, tPares; uniform float uN, uCiclo, uArranca; ` + PERCIBO + `
void main() { vec2 q = floor(gl_FragCoord.xy); float par = floor(q.x / 16.0), k = q.x - par * 16.0, lado = floor(q.y / 4.0), cara = q.y - lado * 4.0; vec2 u = vec2((par + 0.5) / ${PARES}.0, (lado + 0.5) / 2.0);
  if (uArranca > 0.5) { float b = floor(texture2D(tPares, vec2(u.x, 0.5)).x * 128.0) + floor(k / 2.0) - 4.0, w = 0.0; for (int i = 0; i < 24; i++) { float d = floor(float(i + 1) / 2.0) * (mod(float(i), 2.0) < 0.5 ? 1.0 : -1.0); if (w < 0.5) w = texture2D(tQuien, vec2((clamp(b + d, 0.0, 127.0) + 0.5) / 128.0, 0.5)).x; } gl_FragColor = vec4(0.35, 0.0, 0.0, max(0.0, w - 1.0)); return; }
  vec4 c = texture2D(tOsea, gl_FragCoord.xy / vec2(${OSEA_X}.0, 8.0)); vec2 m = texture2D(tMus, u).xy; float z = (k + 0.5) / 16.0; c.y += (abs(m.x - m.y) * min(z, 1.0 - z) * 2.0 * (mod(cara, 2.0) > 0.5 ? 1.0 : 0.5) - c.y) * 0.01; carga = c.y; edad = uCiclo;
  float f = 0.0, y = floor((c.w + 0.5) / uN); vec2 o = vec2(c.w - y * uN, y) * ${COD} + 0.5; for (int i = 0; i < ${REGLAS}; i++) { float j = float(i) * 2.0; vec2 e = o + vec2(mod(j, ${CX}.0), floor(j / ${CX}.0)); vec4 a = texture2D(tCod, e / (uN * ${COD})); if (a.z < 6.5) continue; vec4 b = texture2D(tCod, (e + vec2(1.0, 0.0)) / (uN * ${COD})); if (b.x != 0.0 && (percibo(a.x) - a.y) * b.x <= 0.0) continue; f += a.w * percibo(b.y); }
  c.x += ((f > 0.0 ? 1.0 : 0.0) - c.x) * 0.003; gl_FragColor = c; }`;
/** LOS NERVIOS. Uno a cada lado del cuerpo, con una vía para los músculos de adelante y otra para los de atrás. El músculo que tira avisa; el aviso corre hacia los dos extremos, dos lugares por paso, y se va gastando (`uNervio` = cuánto queda al avanzar un lugar) · x = lo que va hacia un lado · y = hacia el otro */
const NERVIO_FS = `precision highp float; uniform sampler2D tNer, tMus, tPares; uniform float uNervio, uArranca; vec2 en(float k, float y) { return k < 0.0 || k > 127.5 ? vec2(0.0) : texture2D(tNer, vec2((k + 0.5) / 128.0, y)).xy; }
void main() { if (uArranca > 0.5) { gl_FragColor = vec4(0.0); return; } float k = floor(gl_FragCoord.x), f = floor(gl_FragCoord.y), y = gl_FragCoord.y / 4.0, l = floor(f / 2.0); vec2 n = vec2(en(k - 2.0, y).x, en(k + 2.0, y).y) * uNervio * uNervio;
  for (int i = 0; i < ${PARES}; i++) { float u = (float(i) + 0.5) / ${PARES}.0, a = texture2D(tPares, vec2(u, 0.5)).x; if (a < 0.0) continue; float d = k - floor(a * 128.0); if (abs(d) > 1.5) continue; vec2 m = texture2D(tMus, vec2(u, (l + 0.5) / 2.0)).xy; float v = (f - l * 2.0 < 0.5 ? m.x : m.y) * (abs(d) > 0.5 ? uNervio : 1.0); if (d > -0.5) n.x = max(n.x, v); if (d < 0.5) n.y = max(n.y, v); } gl_FragColor = vec4(n, 0.0, 1.0); }`;
/** LA SANGRE. Tirar gasta. El alimento entra por el lado del cuerpo (`uSangre` = cuánto llega) y pasa de célula en célula, a lo largo de la hebra y a las hebras de al lado · x = cuánto tiene la célula */
const SANGRE_FS = `precision highp float; uniform sampler2D tFib, tSan; uniform float uSangre, uArranca; const vec2 T = vec2(${FIB_X}.0, ${FIB_Y}.0); float en(vec2 q) { return texture2D(tSan, (q + 0.5) / T).x; }
void main() { if (uArranca > 0.5) { gl_FragColor = vec4(1.0); return; } vec2 q = floor(gl_FragCoord.xy); float k = mod(q.x, ${FIBRAS}.0), h = mod(q.y, ${FIBRAS}.0), b = q.y - h, c = en(q), pasa = 0.0;
  if (k > 0.5) pasa += en(q - vec2(1.0, 0.0)) - c; if (k < ${FIBRAS - 1}.0 - 0.5) pasa += en(q + vec2(1.0, 0.0)) - c; pasa += 0.5 * (en(vec2(q.x, b + mod(h + 1.0, ${FIBRAS}.0))) + en(vec2(q.x, b + mod(h + ${FIBRAS - 1}.0, ${FIBRAS}.0))) - 2.0 * c);
  gl_FragColor = vec4(clamp(c + 0.2 * pasa - 0.005 * texture2D(tFib, (q + 0.5) / T).y + (k < 0.5 ? 0.1 * max(0.0, uSangre - c) : 0.0), 0.0, 1.0), 0.0, 0.0, 1.0); }`;
/** EL MÚSCULO es lo que hacen todas sus células juntas · x, y = fuerza adelante y atrás · z, w = cuánto miden */
const MUSCULO_FS = `precision highp float; uniform sampler2D tHueso, tFib; uniform float uLargo, uGrueso; ` + MIDE + `
void main() { vec2 q = floor(gl_FragCoord.xy), s = vec2(0.0); float th = texture2D(tHueso, gl_FragCoord.xy / vec2(${PARES}.0, 2.0)).x; for (int i = 0; i < ${FIBRAS}; i++) for (int j = 0; j < ${FIBRAS}; j++) { vec2 e = vec2(q.x * ${2 * FIBRAS}.0 + float(i), q.y * ${FIBRAS}.0 + float(j)) + 0.5, T = vec2(${FIB_X}.0, ${FIB_Y}.0); s += vec2(texture2D(tFib, e / T).y, texture2D(tFib, (e + vec2(${FIBRAS}.0, 0.0)) / T).y); } gl_FragColor = vec4(s / ${FIBRAS * FIBRAS}.0, mide(th, 1.0), mide(th, -1.0)); }`;
/** EL HUESO lee a los músculos: gira hacia el que más tira. El cuerpo lo frena y lo devuelve a su lugar. Si no hay nervios (`uJunto` = 1), las patas vecinas, unidas por el cuerpo, frenan más a la que va con ellas · x = ángulo · y = con qué velocidad */
const HUESO_FS = `precision highp float; uniform sampler2D tHueso, tMus, tPares; uniform float uAnda, uArranca, uSem, uJunto, uCual; ` + AZAR + `
vec2 vecina(vec2 q) { if (q.x < 0.0 || q.x > ${PARES - 1}.5 || texture2D(tPares, vec2((q.x + 0.5) / ${PARES}.0, 0.5)).x < 0.0) return vec2(0.0); return texture2D(tHueso, (q + 0.5) / vec2(${PARES}.0, 2.0)).xy; }
void main() { vec2 q = floor(gl_FragCoord.xy), u = gl_FragCoord.xy / vec2(${PARES}.0, 2.0); if (uArranca > 0.5) { gl_FragColor = vec4(0.12 * (azar(vec3(q + 0.5, uSem + 401.0)).x - 0.5), 0.0, 0.0, 1.0); return; }
  vec4 h = texture2D(tHueso, u), m = texture2D(tMus, u); vec2 ve = vecina(vec2(q.x, 1.0 - q.y)) + 0.5 * (vecina(q - vec2(1.0, 0.0)) + vecina(q + vec2(1.0, 0.0)));
  h.y += 0.02 * (4.1 * uAnda * (m.x - m.y) - 8.0 * h.x - 1.1 * h.y - 0.4 * uJunto * ve.y) + (1.0 - uJunto) * 0.02 * (azar(vec3(q + 0.5, uCual * 0.37 + uSem)).x - 0.5); /* un temblor chico: sin él, dos patas que arrancan casi iguales se quedan trabadas juntas */ h.x += 0.02 * h.y; gl_FragColor = h; }`;
/** aB = qué par es (dónde sale lo dice tPares) · de qué lado · a qué distancia del cuerpo está esta célula · su lugar en la vuelta · aF = su paso al caminar */
const BROTE_VS = FORMA + EJE + `uniform sampler2D tHueso; uniform float uMus; attribute vec4 aB; attribute float aF; ` + VISTE + `
void main() { float s = aB.z, l = uLargo * suave(uC + 10.5, uC + 17.0, uT); if (l <= 0.02 || s > l) { nada(); return; }
  vec4 pa = texture2D(tPares, vec2((aB.x + 0.5) / ${PARES}.0, 0.5)); if (pa.x < 0.0) { nada(); return; } float w; vec3 c0 = eje(pa.x, s, w); float x = c0.x, y = c0.y, z = c0.z;
  float q = max(0.0, s), paso = uMus > 0.5 ? texture2D(tHueso, vec2(pa.x < 0.0 ? 0.0 : (aB.x + 0.5) / ${PARES}.0, aB.y < 0.0 ? 0.25 : 0.75)).x * suave(uC + 16.0, uC + 16.5, uT) : suave(uC + 16.0, uC + 18.0, uT) * uAnda * sin((uT - uC - 16.0) * 3.14159265 + aF); y += sin(paso) * q;
  float r0 = uGrueso * (1.0 - 0.5 * q / uLargo) * min(1.0, 0.35 + l / 3.0), d = l - s, r = r0 * (d < r0 ? sqrt(max(0.0, 1.0 - (1.0 - d / r0) * (1.0 - d / r0))) : 1.0), c = cos(aB.w) * r; x += c * cos(w); z += c * sin(w); y += sin(aB.w) * r;
  viste(vec3(x * aB.y, y, z), suave(0.0, 0.7, d) * (uMus > 0.5 && d > 0.16 * uLargo ? 1.0 - suave(uC + 14.0, uC + 16.0, uT) : 1.0), 1.0 - suave(0.0, 2.0, d) > 0.5 ? 1.0 : 0.0); }`;
/** lo de adentro de la pata, cuando hay músculos: la piel se retira y quedan el hueso y los dos que tiran de él. aM = 0 hueso, 1 el músculo de adelante, -1 el de atrás · aB = par · lado · y en el hueso, a qué parte del largo y su lugar en la vuelta; en el músculo, qué célula es y de qué hebra */
const ADENTRO_VS = FORMA + EJE + MIDE + `uniform sampler2D tHueso, tFib, tSan, tNer, tOsea; uniform float uDuro; float dura(float k, float cara, float par, float y) { return texture2D(tOsea, (vec2(par * 16.0 + clamp(k, 0.0, 15.0), y + cara) + 0.5) / vec2(${OSEA_X}.0, 8.0)).x; } attribute vec4 aB; attribute float aM; ` + VISTE + `
void main() { if (aM > 1.5) { float ve = suave(uC + 13.5, uC + 16.0, uT); if (ve <= 0.0) { nada(); return; } vec2 Lm = largoV(); float vv = mix(Lm.x, Lm.y, aB.z); vec2 fm = fila(vv, Lm); float Rm = ((fm.y - fm.x + 0.4) * 0.5 / 3.14159265 + 1.0) * onda(vv, Lm); vec3 c = vec3(sin(2.6) * Rm, vv, -cos(2.6) * Rm); /* por el lomo, uno a cada lado */ float k = (floor(aB.z * 128.0) + 0.5) / 128.0, y = aB.y < 0.0 ? 0.0 : 0.5; vec2 a = texture2D(tNer, vec2(k, y + 0.125)).xy, b = texture2D(tNer, vec2(k, y + 0.375)).xy; float v = max(max(a.x, a.y), max(b.x, b.y)); viste(vec3(c.x * aB.y, c.y, c.z), ve, 0.0); gl_PointSize *= 0.45 + 0.35 * v; vC = mix(vec3(0.55, 0.50, 0.28), vec3(1.0, 0.93, 0.45), v); return; }
  vec4 pa = texture2D(tPares, vec2((aB.x + 0.5) / ${PARES}.0, 0.5)); float ya = suave(uC + 13.5, uC + 16.0, uT); if (pa.x < 0.0 || ya <= 0.0) { nada(); return; }
  vec2 u = vec2((aB.x + 0.5) / ${PARES}.0, aB.y < 0.0 ? 0.25 : 0.75); float th = texture2D(tHueso, u).x * suave(uC + 16.0, uC + 16.5, uT), l = uLargo * suave(uC + 10.5, uC + 17.0, uT), r, tira = 0.0, g = aB.w, z = aB.z, mi = 1.0, come = 1.0, du = 1.0, w;
  if (abs(aM) > 0.5) { vec2 T = vec2(${FIB_X}.0, ${FIB_Y}.0), q = vec2(aB.x * ${2 * FIBRAS}.0 + (aM > 0.0 ? 0.0 : ${FIBRAS}.0) + aB.z, (aB.y < 0.0 ? 0.0 : ${FIBRAS}.0) + aB.w) + 0.5; vec4 f = texture2D(tFib, q / T); float an = aB.z > 0.5 ? texture2D(tFib, (q - vec2(1.0, 0.0)) / T).x : 0.0; z = (f.x + an) * 0.5; tira = f.y; mi = f.z; come = texture2D(tSan, q / T).x; g = 6.2831853 * (aB.w + 0.5 * mod(aB.z, 2.0)) / ${FIBRAS}.0; }
  float s = z * (abs(aM) > 0.5 ? MITAD : 0.94) * l; vec3 c = eje(pa.x, s, w);
  if (abs(aM) < 0.5) { c.y += sin(th) * s; float gr = 0.30; if (uDuro > 0.5) { float k = z * 16.0 - 0.5, b = floor(k), ca = mod(floor(g / 1.5707963 + 0.5), 4.0), y = aB.y < 0.0 ? 0.0 : 4.0; du = mix(dura(b, ca, aB.x, y), dura(b + 1.0, ca, aB.x, y), k - b); gr = 0.13 + 0.34 * du; } r = uGrueso * (gr + 0.16 * exp(-z * 9.0) + 0.16 * exp((z - 1.0) * 9.0)); }
  else { c.y += mix(aM * anclaje(), sin(th) * MITAD * l, z); r = uGrueso * (0.10 + 0.42 * pow(sin(3.14159265 * z), 0.8) / max(0.5, mi * mi)); c.x += sin(w) * 0.2; }   // lo que se acorta, engorda: es la misma carne
  float a = cos(g) * r; c += vec3(a * cos(w), sin(g) * r, a * sin(w)); viste(vec3(c.x * aB.y, c.y, c.z), ya, 0.0); vC = (abs(aM) < 0.5 ? mix(vec3(0.62, 0.56, 0.44), vec3(0.95, 0.93, 0.86), du) : mix(vec3(0.50, 0.42, 0.44), mix(vec3(0.58, 0.15, 0.15), vec3(1.0, 0.40, 0.30), tira), smoothstep(0.0, 0.5, come))) * dot(vC, vec3(1.0)) / max(0.01, dot(uCol[0], vec3(1.0))); }`;
/** una célula: membrana, cuerpo y núcleo */
const CEL_FS = `precision highp float; uniform float uAlpha; varying vec3 vC; varying float vNace;
void main() { vec2 p = gl_PointCoord * 2.0 - 1.0; float r = length(p) / 0.97; if (r > 1.0 || vNace <= 0.0) discard; float m = smoothstep(0.80, 0.88, r), n = 1.0 - smoothstep(0.24, 0.30, length(p + 0.11));
  vec3 c = vC * mix(0.42 + 0.12 * (1.0 - r * r), 0.95, m); c = mix(c, min(vec3(1.0), vC * 1.15), n); gl_FragColor = vec4(c, uAlpha * (1.0 - smoothstep(0.94, 1.0, r))); }`;

export class Tejido {
  /** en qué ciclo va (con decimales) */ t = 0; /** cuántas células hay; se lee de la placa dos veces por segundo */ n = 1; caja = [-1, 1, -1, 1]; N = 0; Scene: any = null; cam: any = null; giro: any = null; pasadas = 0;
  private cel: any[] = []; private ic = 0; private campo: any = null; private pir: any[] = []; private div: any = null; private pirM: any[] = []; private cajaRT: any = null; private fila: any[] = []; private cod: any[] = []; private ico = 0; private dec: any = null; private prog: any = null; private fi = 0; private E = new THREE.Scene(); private camQ = new THREE.Camera(); private quad: any; private M: any = {}; private pts: any = null; private piel: any = null; private brotes: any = null;
  private U: any = {}; private hechas = 0; private ciclo = 0; private clave = ""; private claveB = ""; private escala = 0; private leido = 0; private p: any = null; private sus: any[] = []; private is = 0; private pone: any = null; private vota: any = null; private paresRT: any = null; private lista: any = null; private susH = 0; /** el código dice dónde brotar */ brota = false; /** el código dice cuándo se contraen: hay músculos */ mueve = false; /** el código escucha el aviso: hay nervios */ avisa = false; private ner: any[] = []; /** el código endurece el hueso donde se usa */ endurece = false; private ose: any[] = []; private hue: any[] = []; private mus: any[] = []; private fib: any[] = []; private san: any[] = []; private quien: any = null; private ih = 0; private marH = 0; private adentro: any = null;
  constructor(private R: any) { for (const x of ["EXT_color_buffer_half_float", "EXT_color_buffer_float", "WEBGL_color_buffer_float", "EXT_float_blend", "EXT_blend_minmax"]) try { R.extensions.get(x); } catch (e) {} }
  private rt(x: number, y: number, medio = false) { return new THREE.WebGLRenderTarget(x, y, { type: medio ? THREE.HalfFloatType : THREE.FloatType, format: THREE.RGBAFormat, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter, depthBuffer: false, stencilBuffer: false, generateMipmaps: false } as any); }
  private mat(vs: string, fs: string, u: string[], mas: any = {}) { const w: any = {}; for (const k of u) w[k] = this.U[k] || (this.U[k] = { value: null }); return new THREE.ShaderMaterial(Object.assign({ vertexShader: vs, fragmentShader: fs, uniforms: w, depthTest: false, depthWrite: false, blending: THREE.NoBlending }, mas)); }
  soltar() { for (const x of this.cel.concat(this.campo || [], this.pir, this.pirM, this.fila, this.cod, this.dec || [], this.prog || [], this.div || [], this.cajaRT || [], this.sus, this.hue, this.mus, this.fib, this.san, this.ner, this.ose, this.quien || [], this.pone || [], this.vota || [], this.paresRT || [], this.lista || [])) x.dispose(); for (const k of Object.keys(this.M)) this.M[k].dispose(); for (const o of [this.pts, this.piel, this.brotes, this.adentro]) if (o) { o.geometry.dispose(); o.material.dispose(); } this.cel = []; this.pir = []; this.pirM = []; this.fila = []; this.cod = []; this.sus = []; this.hue = []; this.mus = []; this.fib = []; this.san = []; this.ner = []; this.ose = []; this.adentro = null; this.lista = null; this.M = {}; this.U = {}; this.brotes = null; this.claveB = ""; }
  private armar(p: any) {
    this.soltar(); let N = 8; while (N * N < p.maximo && N < 256) N *= 2; this.N = N; const L = Math.round(Math.log2(N)), U = this.U, r = Math.sqrt(p.maximo);
    const ven = new THREE.Vector2(2.4 * r + 14, 3.6 * r + 16), f = Math.min(5.5, 2040 / ven.y), lado = new THREE.Vector2(Math.ceil(ven.x * f), Math.ceil(ven.y * f)); U.uVent = { value: ven }; U.uLado = { value: lado }; U.uPunto = { value: 2.9 * f + 2 }; U.uN = { value: N };
    this.cel = [this.rt(N, N), this.rt(N, N)]; this.campo = this.rt(lado.x, lado.y, true); this.div = this.rt(N, N); this.dec = this.rt(N, N); this.cod = [this.rt(CX * N, CY * N), this.rt(CX * N, CY * N)]; this.prog = new THREE.DataTexture(new Float32Array(CX * CY * 4), CX, CY, THREE.RGBAFormat, THREE.FloatType); U.tDec = { value: this.dec.texture }; U.tProg = { value: this.prog }; this.cajaRT = this.rt(N, N); for (let i = 1; i <= L; i++) { this.pir.push(this.rt(N >> i, N >> i)); this.pirM.push(this.rt(N >> i, N >> i)); } this.fila = [this.rt(TIRA, 1), this.rt(TIRA, 1), this.rt(TIRA, 1, true)]; this.sus = [this.rt(TIRA, 1), this.rt(TIRA, 1)]; this.pone = this.rt(TIRA, 1, true); this.vota = this.rt(TIRA, 1, true); this.paresRT = this.rt(PARES, 1); U.tPone = { value: this.pone.texture }; U.tVota = { value: this.vota.texture }; U.tSus = { value: this.sus[0].texture }; U.uM = { value: 24 }; U.uVe = { value: 0 }; U.tPares = { value: null }; this.hue = [0, 1].map(() => this.rt(PARES, 2)); this.mus = [0, 1].map(() => this.rt(PARES, 2)); U.tHueso = { value: this.hue[0].texture }; U.tMus = { value: this.mus[0].texture }; this.fib = [0, 1].map(() => this.rt(FIB_X, FIB_Y)); this.san = [0, 1].map(() => this.rt(FIB_X, FIB_Y)); U.tSan = { value: this.san[0].texture }; this.ner = [0, 1].map(() => this.rt(128, 4)); U.tNer = { value: this.ner[0].texture }; this.ose = [0, 1].map(() => this.rt(OSEA_X, 8)); U.tOsea = { value: this.ose[0].texture }; U.uDuro = { value: 0 }; this.quien = this.rt(128, 1); U.tFib = { value: this.fib[0].texture }; U.tQuien = { value: this.quien.texture }; U.uMus = { value: 0 };
    U.tCampo = { value: this.campo.texture }; U.tDiv = { value: this.div.texture }; U.tCima = { value: this.pir[L - 1].texture }; U.tCaja = { value: this.pirM[L - 1].texture }; for (let i = 1; i < L; i++) U["tS" + i] = { value: this.pir[i - 1].texture };
    const F = ["tCel", "uN", "uTira", "tCampo", "uVent", "uLado"], suma = { blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, blendSrcAlpha: THREE.OneFactor, blendDstAlpha: THREE.OneFactor, transparent: true }, tS = Array.from({ length: L - 1 }, (_, i) => "tS" + (i + 1));
    this.M = { campo: this.mat(CAMPO_VS, CAMPO_FS, ["tCel", "uVent", "uLado", "uPunto", "uTira"], Object.assign({ blendEquation: THREE.AddEquation }, suma)), acomoda: this.mat(QUAD_VS, ACOMODA_FS, F.concat("tCima", "uPaso", "tOtro", "uOtro")), suma: this.mat(QUAD_VS, SUMA_FS(false), ["tDe", "uDe"]), max: this.mat(QUAD_VS, SUMA_FS(true), ["tDe", "uDe"]), caja: this.mat(QUAD_VS, CAJA_FS, ["tCel", "uN"]),
      nace: this.mat(QUAD_VS, NACE_FS(L), ["tCel", "tDiv", "tCima", "tDec", "uN", "uCiclo", "uSem", "uTope"].concat(tS)), decide: this.mat(QUAD_VS, DECIDE_FS, F.concat("tCod", "uCiclo", "uSem")), obedece: this.mat(QUAD_VS, OBEDECE_FS, ["tCel", "tDec", "uN"]), hereda: this.mat(QUAD_VS, HEREDA_FS, ["tCel", "tCod", "tProg", "uN", "uCiclo", "uSem", "uMuta", "uFunda"]), fila: this.mat(FILA_VS, `precision highp float; varying vec2 vU; void main() { gl_FragColor = vec4(vU, 0.0, 0.0); }`, ["tCel", "tCaja"], Object.assign({ blendEquation: THREE.MinEquation /* three r110 confunde MaxEquation con el mínimo: se guarda (x, −x) y queda el mínimo */ }, suma)), lisa: this.mat(QUAD_VS, LISA_FS, ["tCaja", "tFila", "uTapa"]), plano: this.mat(QUAD_VS, PLANO_FS, ["uPone"]), semilla: this.mat(QUAD_VS, SEMILLA_FS, []),
      parte: this.mat(PARTE_VS, `precision highp float; varying vec4 vU; void main() { gl_FragColor = vU; }`, ["tCel", "tCod", "tSus", "tCaja", "uN", "uM", "uQue", "uGordo", "uCiclo", "uSem"], Object.assign({ blendEquation: THREE.AddEquation }, suma)), difunde: this.mat(QUAD_VS, DIFUNDE_FS, ["tSus", "tPone", "uM", "uArranca"]), picos: this.mat(QUAD_VS, PICOS_FS, ["tSus", "tVota", "uM"]), musculo: this.mat(QUAD_VS, MUSCULO_FS, ["tHueso", "tFib", "uLargo", "uGrueso"]), fibra: this.mat(QUAD_VS, FIBRA_FS, ["tHueso", "tFib", "tSan", "tCod", "tQuien", "tPares", "tNer", "uN", "uCiclo", "uLargo", "uGrueso", "uArranca"]), osea: this.mat(QUAD_VS, OSEA_FS, ["tOsea", "tMus", "tCod", "tQuien", "tPares", "uN", "uCiclo", "uArranca"]), nervio: this.mat(QUAD_VS, NERVIO_FS, ["tNer", "tMus", "tPares", "uNervio", "uArranca"]), sangre: this.mat(QUAD_VS, SANGRE_FS, ["tFib", "tSan", "uSangre", "uArranca"]), quien: this.mat(QUIEN_VS, `precision highp float; varying vec4 vU; void main() { gl_FragColor = vU; }`, ["tCel", "tCaja", "uN"]), hueso: this.mat(QUAD_VS, HUESO_FS, ["tHueso", "tMus", "tPares", "uAnda", "uArranca", "uSem", "uJunto", "uCual"]) };
    U.uPone.value = new THREE.Vector4(1e4, 1e4, 0, 0); U.uOtro.value = 0; if (!this.quad) { this.quad = new THREE.Mesh(new THREE.PlaneBufferGeometry(2, 2)); this.quad.frustumCulled = false; }
    const n = N * N, I = new Float32Array(n * 2), J = new Float32Array(n * 9); for (let i = 0; i < n; i++) { const x = (i % N + .5) / N, y = (Math.floor(i / N) + .5) / N; I[i * 2] = x; I[i * 2 + 1] = y; for (let c = 0; c < 3; c++) J.set([x, y, c], (i * 3 + c) * 3); }
    const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.BufferAttribute(new Float32Array(n * 3), 3)); g.setAttribute("aI", new THREE.BufferAttribute(I, 2)); g.setDrawRange(0, Math.min(n, p.maximo)); this.pts = new THREE.Points(g, this.M.campo); this.pts.frustumCulled = false;
    for (const k of ["uT", "uC", "uCapas", "uOnda", "uAbre", "uLargo", "uGrueso", "uCae", "uAnda", "uAlto", "uAlpha", "tFila"]) U[k] = U[k] || { value: 0 }; U.uTalles = { value: new THREE.Vector4(0, 0, 0, 0) }; U.uCol = { value: [0, 1, 2].map(() => new THREE.Vector3()) };
    const h = new THREE.BufferGeometry(); h.setAttribute("position", new THREE.BufferAttribute(new Float32Array(n * 9), 3)); h.setAttribute("aI", new THREE.BufferAttribute(J, 3)); this.piel = new THREE.Points(h, this.visible(PIEL_VS)); this.piel.frustumCulled = false; h.setDrawRange(0, 3 * Math.min(n, p.maximo));
    if (!this.giro) { this.giro = new THREE.Group(); this.Scene = new THREE.Scene(); this.Scene.add(this.giro); this.cam = new THREE.PerspectiveCamera(40, 1, 1, 4000); } this.giro.children.length = 0; this.giro.add(this.piel);
  }
  private visible(vs: string) { return this.mat(vs, CEL_FS, ["tCel", "uT", "uC", "uCapas", "uOnda", "uTalles", "uAbre", "uLargo", "uGrueso", "uCae", "uAnda", "tCaja", "tFila", "uCol", "uAlto", "uAlpha", "tSus", "tPares", "uM", "uVe", "tHueso", "tFib", "tSan", "tNer", "tOsea", "uDuro", "uMus"], { depthTest: true, depthWrite: true, transparent: true, blending: THREE.NormalBlending }); }
  /** dónde sale cada brote y sus células, en espiral con el ángulo de oro */
  private armarBrotes(p: any) {
    if (this.brotes) { this.giro.remove(this.brotes); this.brotes.geometry.dispose(); this.brotes.material.dispose(); this.brotes = null; } if (this.adentro) { this.giro.remove(this.adentro); this.adentro.geometry.dispose(); this.adentro.material.dispose(); this.adentro = null; } const B: number[] = [], F: number[] = [];
    const pares: number[] = this.brota ? Array.from({ length: PARES }, (_, i) => i) : p.pares.slice(0, PARES); { const t = new Float32Array(PARES * 4).fill(-1); if (!this.brota) pares.forEach((q, i) => t[i * 4] = q); if (this.lista) this.lista.dispose(); this.lista = new THREE.DataTexture(t, PARES, 1, THREE.RGBAFormat, THREE.FloatType); this.lista.needsUpdate = true; this.U.tPares.value = this.brota ? this.paresRT.texture : this.lista; }
    pares.forEach((q: number, i: number) => { for (const lado of [-1, 1]) { let s = -.6, j = 0; while (s < p.largo) { B.push(i, lado, s, j++ * 2.39996 % 6.2831853); F.push((i + (lado < 0 ? 1 : 0)) * Math.PI); s += .62 / (2 * Math.PI * p.grueso * (1 - .5 * Math.max(0, s) / p.largo)); } } }); if (!F.length) return;
    const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.BufferAttribute(new Float32Array(F.length * 3), 3)); g.setAttribute("aB", new THREE.BufferAttribute(new Float32Array(B), 4)); g.setAttribute("aF", new THREE.BufferAttribute(new Float32Array(F), 1)); this.brotes = new THREE.Points(g, this.visible(BROTE_VS)); this.brotes.frustumCulled = false; this.giro.add(this.brotes); if (!this.mueve) return;
    const A: number[] = [], Q: number[] = [], pon = (i: number, lado: number, m: number, largo: number, r: number) => { let s = 0, j = 0; while (s < 1) { A.push(i, lado, s, j++ * 2.39996 % 6.2831853); Q.push(m); s += .5 / (2 * Math.PI * r * largo); } }; if (this.avisa) for (const lado of [-1, 1]) for (let k = 5; k < 123; k += 1.3) { A.push(0, lado, k / 128, 0); Q.push(2); }
    pares.forEach((q: number, i: number) => { for (const lado of [-1, 1]) { pon(i, lado, 0, p.largo * .94, p.grueso * .36); for (const m of [-1, 1]) for (let k = 0; k < FIBRAS; k++) for (let h = 0; h < FIBRAS; h++) { A.push(i, lado, k, h); Q.push(m); } } });
    const h = new THREE.BufferGeometry(); h.setAttribute("position", new THREE.BufferAttribute(new Float32Array(Q.length * 3), 3)); h.setAttribute("aB", new THREE.BufferAttribute(new Float32Array(A), 4)); h.setAttribute("aM", new THREE.BufferAttribute(new Float32Array(Q), 1)); this.adentro = new THREE.Points(h, this.visible(ADENTRO_VS)); this.adentro.frustumCulled = false; this.giro.add(this.adentro);
  }
  private pinta(m: any, rt: any, que: any = null) { const o = que || this.quad; o.material = m; this.E.children.length = 0; this.E.children.push(o); this.R.setRenderTarget(rt); this.R.render(this.E, this.camQ); }
  private estampa() { this.U.tCel.value = this.cel[this.ic].texture; this.R.setRenderTarget(this.campo); this.R.clear(true, false, false); this.pinta(this.M.campo, this.campo, this.pts); this.pasadas++; }
  private piramide(de: any, P: any[], m: any) { let n = this.N; for (const r of P) { this.U.tDe.value = de.texture; this.U.uDe.value = n; this.pinta(m, r); de = r; n /= 2; } }
  /** el largo de la tela y su ancho en cada altura */
  private medir() {
    const U = this.U; U.tCel.value = this.cel[this.ic].texture; this.pinta(this.M.caja, this.cajaRT); this.piramide(this.cajaRT, this.pirM, this.M.max); const F = this.fila; this.pinta(this.M.plano, F[2]); this.pinta(this.M.fila, F[2], this.pts);
    U.tFila.value = F[2].texture; U.uTapa.value = 1; this.pinta(this.M.lisa, F[1 - this.fi]); U.uTapa.value = 0; for (let i = 0; i < 3; i++) { this.fi = 1 - this.fi; U.tFila.value = F[this.fi].texture; this.pinta(this.M.lisa, F[1 - this.fi]); } this.fi = 1 - this.fi; U.tFila.value = F[this.fi].texture;
  }
  private empezar() { this.t = 0; this.hechas = 0; this.ciclo = 0; this.n = 1; this.caja = [-1, 1, -1, 1]; this.susH = 0; this.marH = 0; this.ic = 0; for (const c of this.cel) this.pinta(this.M.semilla, c); this.U.uFunda.value = 1; this.heredar(); this.U.uFunda.value = 0; this.medir(); }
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
    if (this.hechas < meta) return this.hechas / IT; const C = p.ciclos, r = this.brota && t > C ? this.difundir(t, tope) : t; return this.mueve && r > C + 16 ? this.marchar(r, tope) : r;
  }
  /** con la tela hecha, la sustancia se junta: cien pasos por ciclo durante nueve ciclos, y al final cada célula vota */
  private difundir(t: number, tope: number) {
    const U = this.U, C = this.p.ciclos, meta = Math.min(900, Math.floor((t - C) * 100 + 1e-6)), S = this.sus, tira = (que: number, rt: any) => { U.uQue.value = que; U.tCel.value = this.cel[this.ic].texture; U.tCod.value = this.cod[this.ico].texture; this.R.setRenderTarget(rt); this.R.clear(true, false, false); this.pinta(this.M.parte, rt, this.pts); };
    if (meta < this.susH) this.susH = 0; if (tope > 100) tope = 900;
    if (!this.susH) { this.leer(); const L = Math.max(1, this.caja[3] - this.caja[2]); U.uM.value = Math.max(8, Math.min(TIRA, Math.round(11.5 * L / Math.max(1, this.p.junta)))); U.uGordo.value = Math.ceil(1.6 * U.uM.value / L) + 1; tira(0, this.pone); U.tSus.value = S[1].texture; U.uArranca.value = 1; this.pinta(this.M.difunde, S[0]); U.uArranca.value = 0; this.is = 0; this.U.uPone.value.set(-1, 0, 0, 1); this.pinta(this.M.plano, this.paresRT); this.U.uPone.value.set(1e4, 1e4, 0, 0); }
    for (let k = 0; this.susH < meta && k < tope; k++) { U.tSus.value = S[this.is].texture; this.is = 1 - this.is; this.pinta(this.M.difunde, S[this.is]); if (++this.susH == 900) { U.tSus.value = S[this.is].texture; U.uGordo.value = Math.ceil(U.uM.value / Math.max(1, this.caja[3] - this.caja[2])); tira(1, this.vota); this.pinta(this.M.picos, this.paresRT); } }
    U.tSus.value = S[this.is].texture; return this.susH < meta ? C + this.susH / 100 : t;
  }
  /** hueso y músculo se leen uno al otro, cincuenta veces por ciclo */
  private marchar(t: number, tope: number) {
    const U = this.U, T0 = this.p.ciclos + 16, meta = Math.floor((t - T0) * 50 + 1e-6), H = this.hue, S = this.mus, F = this.fib, G = this.san, V = this.ner, O = this.ose, paso = () => { const o = 1 - this.ih; U.tHueso.value = H[this.ih].texture; U.tFib.value = F[this.ih].texture; U.tSan.value = G[this.ih].texture; U.tNer.value = V[this.ih].texture; this.pinta(this.M.fibra, F[o]); U.tFib.value = F[o].texture; this.pinta(this.M.sangre, G[o]); this.pinta(this.M.musculo, S[o]); U.tMus.value = S[o].texture; if (this.avisa) this.pinta(this.M.nervio, V[o]); if (this.endurece) { U.tOsea.value = O[this.ih].texture; this.pinta(this.M.osea, O[o]); } U.uCual.value = this.marH; this.pinta(this.M.hueso, H[o]); this.ih = o; }; U.tCod.value = this.cod[this.ico].texture; U.uLargo.value = this.p.largo; U.uGrueso.value = this.p.grueso; U.uAnda.value = this.p.anda; U.uSangre.value = this.p.sangre; U.uNervio.value = this.p.nervio; U.uJunto.value = this.avisa ? 0 : 1;
    if (meta < this.marH) this.marH = 0; if (!this.marH) { U.uArranca.value = 1; U.tHueso.value = H[0].texture; this.pinta(this.M.hueso, H[1]); this.ih = 1; U.tCel.value = this.cel[this.ic].texture; this.R.setRenderTarget(this.quien); this.R.clear(true, false, false); this.pinta(this.M.quien, this.quien, this.pts); paso(); U.uArranca.value = 0; this.marH = 1; } if (tope > 100) tope = 5000; for (let k = 0; this.marH < meta && k < tope; k++) { paso(); this.marH++; } U.tHueso.value = H[this.ih].texture; U.tFib.value = F[this.ih].texture; U.tSan.value = G[this.ih].texture; U.tNer.value = V[this.ih].texture; U.tOsea.value = O[this.ih].texture; return this.marH < meta ? T0 + this.marH / 50 : t;
  }
  /** de cada pata: ángulo del hueso, fuerza del músculo de adelante y del de atrás, cuánto mide cada uno. Primero las de un lado, después las del otro */
  patas(): number[][] { const n = this.pares().length, a = new Float32Array(PARES * 8), b = new Float32Array(PARES * 8); this.R.readRenderTargetPixels(this.hue[this.ih], 0, 0, PARES, 2, a); this.R.readRenderTargetPixels(this.mus[this.ih], 0, 0, PARES, 2, b); const L: number[][] = []; for (let l = 0; l < 2; l++) for (let i = 0; i < n; i++) { const k = (l * PARES + i) * 4; L.push([a[k], b[k], b[k + 1], b[k + 2], b[k + 3]]); } return L; }
  /** las células del músculo de adelante (`m` = 0) o de atrás (1) de la pata `par`, lado 0 o 1: ocho hebras de ocho; dónde termina, con cuánta fuerza tira, cuánto mide, de quién viene, cuánto alimento le queda */
  fibras(par: number, lado: number, m: number): number[][] { const b = new Float32Array(FIBRAS * FIBRAS * 4); const a = new Float32Array(b.length); this.R.readRenderTargetPixels(this.fib[this.ih], (par * 2 + m) * FIBRAS, lado * FIBRAS, FIBRAS, FIBRAS, b); this.R.readRenderTargetPixels(this.san[this.ih], (par * 2 + m) * FIBRAS, lado * FIBRAS, FIBRAS, FIBRAS, a); return Array.from({ length: FIBRAS * FIBRAS }, (_, i) => Array.from(b.slice(i * 4, i * 4 + 4)).concat(a[i * 4])); }
  /** el hueso de la pata `par`, lado 0 o 1: cuatro caras de dieciséis células; qué tan dura, carga, —, de quién viene */
  hueso(par: number, lado: number): number[][] { const b = new Float32Array(256); this.R.readRenderTargetPixels(this.ose[this.ih], par * 16, lado * 4, 16, 4, b); return Array.from({ length: 64 }, (_, i) => Array.from(b.slice(i * 4, i * 4 + 4))); }
  /** a qué altura del cuerpo salió cada par */
  pares(): number[] { const b = new Float32Array(PARES * 4); if (!this.brota) return this.p.pares; this.R.readRenderTargetPixels(this.paresRT, 0, 0, PARES, 1, b); return Array.from({ length: PARES }, (_, i) => b[i * 4]).filter((x) => x >= 0); }
  /** cada cuadro. `p` = los parámetros del .cfg · `dt` = segundos (0 = quieto) */
  cuadro(p: any, dt: number) {
    const R = this.R, ka = [p.maximo, p.semilla, p.ciclos, p.alarga, p.lugar, p.pasadas, p.muta, p.junta, p.genes ? Array.from(p.genes).join(" ") : p.codigo].join(), kb = [p.pares, p.largo, p.grueso].join(";"), antes = R.getRenderTarget(), ac = R.autoClear, col = R.getClearColor().clone(), al = R.getClearAlpha(); R.autoClear = false; R.setClearColor(0, 0);
    try {
      this.p = p; let nuevo = false; if (ka != this.clave) { if (!this.cel.length || this.clave.split(",")[0] != "" + p.maximo) this.armar(p); this.clave = ka; nuevo = true; const q = p.genes ? { datos: p.genes, mal: [] } : leerCodigo(p.codigo || `si vecinas menos de ${p.lugar}, dividir 1; si ciclo mas de 4, frenar 0.09 por vecinas; siempre, alargar ${p.alarga}`); this.mal = q.mal; if (q.mal.length) console.warn("Tejido: no entiendo «" + q.mal.join("» ni «") + "»"); this.prog.image.data.set(q.datos); this.prog.needsUpdate = true; this.U.uMuta.value = p.muta; const br = TODAS.some((i) => q.datos[i * 8 + 2] == 4); const mu = TODAS.some((i) => q.datos[i * 8 + 2] == 6); const av = mu && TODAS.some((i) => q.datos[i * 8 + 2] == 6 && (q.datos[i * 8] == 8 || q.datos[i * 8 + 5] == 8)); if (br != this.brota || mu != this.mueve || av != this.avisa) { this.brota = br; this.mueve = mu; this.avisa = av; this.claveB = ""; } this.endurece = mu && TODAS.some((i) => q.datos[i * 8 + 2] == 7); this.marH = 0; } if (kb != this.claveB) { this.armarBrotes(p); this.claveB = kb; }
      const U = this.U; U.uSem.value = p.semilla % 997 * 1.37; U.uTope.value = Math.min(p.maximo, this.N * this.N); if (nuevo || p.momento >= 0 && p.momento < this.t - 1e-4 && p.momento < p.ciclos || p.momento < 0 && p.repite && this.t > p.ciclos + (this.mueve ? 60 : 26)) this.empezar();
      const q = p.momento >= 0 ? p.momento : this.t + dt / Math.max(.05, p.dura); this.t = this.hasta(q, p.momento >= 0 ? 400 : 16);
    } finally { R.setRenderTarget(antes); R.autoClear = ac; R.setClearColor(col, al); }
  }
  /** cuántas son y cuánto mide: un solo punto de la pirámide */
  leer() { const b = new Float32Array(4), L = this.pir.length, R = this.R; R.readRenderTargetPixels(this.pirM[L - 1], 0, 0, 1, 1, b); this.caja = [-b[0], b[1], -b[2], b[3]]; const c = new Float32Array(4); if (this.ciclo) { R.readRenderTargetPixels(this.pir[L - 1], 0, 0, 1, 1, c); this.n = Math.min(this.p.maximo, this.N * this.N, Math.round(c[0] + c[1])); } }
  /** todas las células: x, y, ciclo en que nació, madre. Para medir y para exportar */
  celulas(): Float32Array { const b = new Float32Array(this.N * this.N * 4); this.R.readRenderTargetPixels(this.cel[this.ic], 0, 0, this.N, this.N, b); return b; }
  /** frases del código que no se entendieron */ mal: string[] = [];
  /** el código de todas: 8×4 puntos por célula, en una imagen de 8N×4N */
  genes(): Float32Array { const l = this.N * CX, h = this.N * CY, b = new Float32Array(l * h * 4); this.R.readRenderTargetPixels(this.cod[this.ico], 0, 0, l, h, b); return b; }
  /** la imagen del campo, para que la lea otra capa */
  get textura(): any { return this.campo && this.campo.texture; }
  etapa(): string { const t = this.t, C = this.p.ciclos; return t < 4 ? "Una bacteria se multiplica" : t < C ? "La colonia se vuelve tela" : t < C + 3 ? "La tela toma espesor" : t < C + 9 ? (this.brota ? "Se repliega, y la sustancia se junta" : "Se repliega") : t < C + 10.5 ? "El tubo es el organismo" : t < C + 17 ? "Brotan las extremidades" : "Un animal, con su frecuencia"; }
  /** prepara el dibujo: colores, forma y cámara. `w`, `h` = el lienzo, en píxeles de la placa */
  vestir(w: number, h: number, dt: number, v: { gx: number, gy: number, zoom: number, x: number, y: number }) {
    const p = this.p, U = this.U, now = performance.now(); if (now - this.leido > 500) { this.leido = now; this.leer(); } U.tCel.value = this.cel[this.ic].texture; U.tFila.value = this.fila[this.fi].texture;
    U.uMus.value = this.mueve ? 1 : 0; U.uDuro.value = this.endurece ? 1 : 0; U.uT.value = this.t; U.uC.value = p.ciclos; U.uCapas.value = p.capas; U.uOnda.value = p.onda; U.uAbre.value = p.abre * Math.PI / 180; U.uLargo.value = p.largo; U.uGrueso.value = p.grueso; U.uCae.value = p.cae; U.uAnda.value = p.anda; U.uAlpha.value = p.alpha; const T = p.talles; U.uTalles.value.set(T[0] || 0, T[1] || 0, T[2] || 0, T[3] || 0); p.colores.forEach((c: number[], i: number) => U.uCol.value[i].set(c[0], c[1], c[2])); this.piel.geometry.setDrawRange(0, 3 * Math.min(this.N * this.N, p.maximo));
    const s = (a: number, b: number) => { const x = Math.max(0, Math.min(1, (this.t - a) / (b - a))); return x * x * (3 - 2 * x); }, C = p.ciclos, K = this.caja, pl = s(C + 3, C + 9), largo = (K[3] - K[2]) / 2 + 1.6, ancho = (K[1] - K[0]) / 2 * (1 - pl * .68) + 1.6 + p.largo * .8 * s(C + 10.5, C + 17) * (this.brota || p.pares.length ? 1 : 0), sale = s(C + 10.5, C + 17) * (this.brota || p.pares.length ? 1 : 0), /* hasta dónde llega la punta de una pata, girada como sea */ punta = Math.hypot(largo * .5 + p.largo * Math.abs(Math.cos(U.uAbre.value)), 4 + p.largo * Math.sin(U.uAbre.value)) * sale + 1, D = Math.max(83, largo * 3, punta * 4), e = Math.min(w * .42 / largo, h * .3 / ancho, h * .1, Math.min(w, h) * .5 * (1 - punta / D) / punta);   // lo que se acerca a la cámara se ve más grande
    this.escala = this.escala ? this.escala + (e - this.escala) * Math.min(1, dt * 5) : e; const c = this.cam; c.fov = 2 * Math.atan(h / (2 * this.escala * v.zoom * D)) * 180 / Math.PI; c.aspect = w / h; c.near = D * .2; c.far = D * 3; c.updateProjectionMatrix(); c.position.set(-v.x * h / this.escala, -v.y * h / this.escala, D); c.updateMatrixWorld(); U.uAlto.value = h; U.uVe.value = this.brota ? p.ve * s(C, C + 2) * (1 - .75 * s(C + 12, C + 17)) : 0;
    this.giro.rotation.set(-v.gx, v.gy, 0);
  }
}
