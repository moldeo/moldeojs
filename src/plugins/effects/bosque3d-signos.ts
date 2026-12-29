import * as THREE from "three";
import { rotulo } from "./bosque3d-rotulo";
import { ESPACIO } from "./bosque3d-planetas";
/**
 * LA BANDA DE LOS SIGNOS (FCA 28-dic-2026, #232: «literalmente los signos… como una banda con esta misma onda medio nochera… tiene que ser muy ancha, que contenga toda la cola, los planetas, todo, y con el símbolo del signo»).
 * Aparece al señalar un astro: doce tramos de 30° sobre la eclíptica, cada uno con su símbolo y el color de su elemento. El signo del astro señalado brilla más, y después los de los astros con los que tiene aspecto.
 * Son los signos (zodíaco tropical), no las constelaciones. Los símbolos están dibujados acá: en el casco la letra «♈» sale como un dibujito de colores.
 */
const ANCHO = 18, TR = 120;
/** cada símbolo en un cuadrado de 100 × 100 */
export const TRAZOS = ["M50 88C50 58 46 14 27 14C12 14 11 36 26 40M50 88C50 58 54 14 73 14C88 14 89 36 74 40", "M22 12C28 36 72 36 78 12M50 34A26 26 0 1 0 50.1 34", "M20 14C38 24 62 24 80 14M20 86C38 76 62 76 80 86M37 21V79M63 21V79", "M85 34C66 16 30 16 17 35M31 32A11 11 0 1 0 31.1 32M15 66C34 84 70 84 83 65M69 46A11 11 0 1 0 69.1 46", "M33 48A12 12 0 1 0 33.1 48M42 53C36 38 28 14 52 13C78 13 68 42 62 62C57 80 66 90 80 80", "M14 20C22 18 24 26 24 34V78M24 32C28 16 42 16 42 34V78M42 32C46 16 60 16 60 34V72C60 82 68 88 78 90M60 42C74 26 88 42 78 58C72 68 60 76 50 84",
  "M14 82H86M14 64H38C22 48 28 18 50 18C72 18 78 48 62 64H86", "M12 20C20 18 22 26 22 34V78M22 32C26 16 40 16 40 34V78M40 32C44 16 58 16 58 34V70C58 84 70 86 84 76M84 76L72 72M84 76L80 88", "M18 84L82 16M54 16H82V44M28 48L54 74", "M12 22C22 20 28 32 28 44V72M28 42C32 20 50 18 50 40V68C50 82 42 88 34 88M50 62C54 46 80 46 80 64C80 82 54 82 50 64", "M12 42L27 28L41 42L56 28L70 42L86 28M12 70L27 56L41 70L56 56L70 70L86 56", "M24 12C46 34 46 66 24 88M76 12C54 34 54 66 76 88M20 50H80"];
const VS = `
attribute vec2 donde; uniform float uEsp; varying vec2 u; varying float arriba;
void main() { u = donde; vec3 d = normalize(position); arriba = max(uEsp, smoothstep(-0.02, 0.08, d.y)); vec4 q = projectionMatrix * vec4(mat3(modelViewMatrix) * d * 100.0, 1.0); gl_Position = vec4(q.xy, q.w * 0.999988, q.w); }`;
const FS = `precision highp float;
uniform sampler2D tSignos; uniform float t, uVer, uLuz[12], uCasa[13], uCasas, uDe, uVa, uGrado, uLat, uFlecha; varying vec2 u; varying float arriba;
void main() {
  float s = mod(floor(u.x / 30.0), 12.0), x = u.x - floor(u.x / 30.0) * 30.0, y = u.y, luz = 0.0; for (int i = 0; i < 12; i++) if (abs(float(i) - s) < 0.5) luz = uLuz[i];
  float e = mod(s, 4.0); vec3 col = e < 0.5 ? vec3(1.0, 0.42, 0.26) : e < 1.5 ? vec3(0.52, 0.86, 0.42) : e < 2.5 ? vec3(1.0, 0.84, 0.42) : vec3(0.34, 0.66, 1.0);   // fuego, tierra, aire, agua
  // el símbolo: derecho con el norte arriba; la longitud crece hacia la izquierda de quien mira
  vec2 p = vec2(15.0 - x, y) / 22.0 + 0.5; float g = 0.0, h = 0.0; if (p.x > 0.0 && p.x < 1.0 && p.y > 0.0 && p.y < 1.0) { vec2 c = (vec2(mod(s, 4.0), 3.0 - floor(s / 4.0)) + p) / 4.0; vec4 k = texture2D(tSignos, c); g = k.r; h = k.g; }
  float b = ${ANCHO.toFixed(1)} - abs(y), raya = exp(-b * b * 22.0) + 0.25 * exp(-abs(b) * 2.4), va = 0.55 + 0.6 * smoothstep(0.7, 1.0, sin(u.x * 0.10472 - t * 0.8)), m = min(x, 30.0 - x), corte = (exp(-m * m * 40.0) + 0.18 * exp(-m * 2.2)) * smoothstep(0.0, 9.0, abs(y)) * step(0.0, b);
  float d = abs(fract(u.x / 10.0 + 0.5) - 0.5) * 10.0, marca = exp(-d * d * 60.0) * smoothstep(1.6, 1.2, b) * step(0.0, b);
  float d1 = abs(fract(u.x + 0.5) - 0.5), d5 = abs(fract(u.x / 5.0 + 0.5) - 0.5) * 5.0, regla = (exp(-d1 * d1 * 260.0) * smoothstep(0.62, 0.50, b) * 0.75 + exp(-d5 * d5 * 200.0) * smoothstep(1.05, 0.90, b)) * step(0.0, b);   // la regla: un tic por grado, uno mayor cada cinco y el de los diez (FCA #236)
  vec3 c = col * (g * 0.95 + h * 0.35 + 0.035 * step(0.0, b)) * luz + mix(vec3(0.42, 0.72, 0.74), col, 0.45) * (raya * va * 0.55 + corte * 0.40 + marca * 0.7 + regla * 0.5) * (0.45 + 0.55 * luz);
  if (uCasas > 0.01) {   // las casas, en una franja por encima de la regla; los cuatro ángulos cruzan toda la banda
    float n = 0.0, medio = 99.0, linea = 0.0, eje = 0.0; for (int i = 0; i < 12; i++) { float a = uCasa[i], q = mod(u.x - a, 360.0), l = mod(uCasa[i + 1] - a, 360.0), z = min(q, 360.0 - q); if (q < l) { n = float(i); medio = q - l * 0.5; } float k = exp(-z * z * 90.0); linea += k; if (mod(float(i), 3.0) < 0.5) eje += k + 0.25 * exp(-z * 3.0); }
    float w = y - ${(ANCHO + 2.9).toFixed(1)}, f = step(abs(w), 1.9), bo = exp(-pow((abs(w) - 1.9) * 7.0, 2.0)); vec2 p = vec2(-medio, w) / 4.6 + 0.5; float g = 0.0; if (p.x > 0.0 && p.x < 1.0 && p.y > 0.0 && p.y < 1.0) g = texture2D(tSignos, (vec2(mod(n, 4.0), 3.0 - floor(n / 4.0)) + p) / 4.0).b;
    c += uCasas * (vec3(0.72, 0.64, 1.0) * (f * (0.045 + 0.05 * mod(n, 2.0)) + bo * 0.28 + g * f * 0.95 + linea * (f * 0.8 + 0.13 * step(0.0, b))) + vec3(1.0, 0.88, 0.62) * eje * (f + step(0.0, b)) * 0.55);
  }
  if (uFlecha > 0.01) {   // desde dónde está hasta dónde va a estar mañana, sobre la regla (FCA #237)
    float x0 = mod(u.x - uDe + 180.0, 360.0) - 180.0, q = x0 * sign(uVa), l = max(0.35, abs(uVa)), v = -u.y - ${(ANCHO + 1.5).toFixed(1)}, pu = min(1.2, l * 0.7), xg = mod(u.x - uGrado + 180.0, 360.0) - 180.0;
    float f = smoothstep(0.17, 0.09, abs(v)) * step(0.0, q) * step(q, l - pu * 0.8) + step(l - pu, q) * step(q, l) * smoothstep(0.0, 0.07, (l - q) / pu * 0.62 - abs(v)) + exp(-x0 * x0 * 160.0) * 0.30 * step(-${(ANCHO + 1.5).toFixed(1)}, u.y) * step(u.y, uLat - 0.6) + exp(-xg * xg * 200.0) * smoothstep(1.7, 1.5, b) * step(0.0, b) * step(u.y, 0.0);
    c += vec3(1.0, 0.90, 0.62) * min(1.0, f) * uFlecha;
  }
  gl_FragColor = vec4(c * arriba * uVer, 1.0);
}`;
/** la textura: rojo = el trazo, verde = su resplandor */
function dibujo(): any {
  const cv = document.createElement("canvas"); cv.width = cv.height = 1024; const c = cv.getContext("2d"); c.fillStyle = "#000"; c.fillRect(0, 0, 1024, 1024); c.lineCap = c.lineJoin = "round"; c.globalCompositeOperation = "lighter";
  TRAZOS.forEach((d, i) => { c.save(); c.translate((i % 4) * 256 + 38, Math.floor(i / 4) * 256 + 38); c.scale(1.8, 1.8); const p = new Path2D(d); for (const [w, a] of [[18, .10], [13, .14], [9, .2]] as any[]) { c.lineWidth = w; c.strokeStyle = "rgba(0,255,0," + a + ")"; c.stroke(p); } c.lineWidth = 4.2; c.strokeStyle = "#ff0000"; c.stroke(p); c.restore(); c.fillStyle = "#0000ff"; c.font = "600 150px system-ui, 'DejaVu Sans', sans-serif"; c.textAlign = "center"; c.textBaseline = "middle"; c.fillText("" + (i + 1), (i % 4) * 256 + 128, Math.floor(i / 4) * 256 + 134); }); return rotulo(cv);
}
export class Signos {
  malla: any; private U: any; private clave = "";
  constructor(E: any) {
    const n = (TR + 1) * 2, g = new THREE.BufferGeometry(), I: number[] = [], D = new Float32Array(n * 2); for (let i = 0; i <= TR; i++) for (let k = 0; k < 2; k++) { D[(i * 2 + k) * 2] = i * 360 / TR; D[(i * 2 + k) * 2 + 1] = k ? ANCHO + 5 : -ANCHO - 3; } for (let i = 0; i < TR; i++) { const o = i * 2; I.push(o, o + 1, o + 2, o + 1, o + 3, o + 2); }
    g.setAttribute("position", new THREE.BufferAttribute(new Float32Array(n * 3), 3)); g.setAttribute("donde", new THREE.BufferAttribute(D, 2)); g.setIndex(I);
    this.U = { t: E.t, uEsp: ESPACIO, uVer: { value: 0 }, tSignos: { value: null }, uLuz: { value: new Array(12).fill(.3) }, uCasa: { value: new Array(13).fill(0) }, uCasas: { value: 0 }, uDe: { value: 0 }, uVa: { value: 1 }, uGrado: { value: 0 }, uLat: { value: 0 }, uFlecha: { value: 0 } }; this.malla = new THREE.Mesh(g, new THREE.ShaderMaterial({ vertexShader: VS, fragmentShader: FS, uniforms: this.U, transparent: true, depthTest: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending })); this.malla.frustumCulled = false; this.malla.renderOrder = -59.6; this.malla.name = "signos"; this.malla.visible = false;
  }
  /** `aca` = de la eclíptica a la dirección en el bosque · `o` = el astro señalado */
  poner(clave: string, aca: (lon: number, lat: number) => number[], o: any) {
    if (clave == this.clave) return; this.clave = clave; if (!this.U.tSignos.value) this.U.tSignos.value = dibujo(); const A = this.malla.geometry.attributes, D = A.donde; for (let i = 0; i < D.count; i++) { const q = aca(D.getX(i), D.getY(i)); A.position.setXYZ(i, q[0], q[1], q[2]); } A.position.needsUpdate = true;
    const L = this.U.uLuz.value, en = (lon: number) => Math.floor((((lon % 360) + 360) % 360) / 30) % 12; L.fill(.3); for (const x of o.asp) L[en(x.con.lon)] = .6; L[en(o.lon)] = 1;
  }
  cuadro(ve: number) { this.malla.visible = ve > .02; this.U.uVer.value = ve; }
  /** la flecha del astro fijo: `v` = lo que se corre en un día, en grados · `gr` = el grado que sigue */
  flecha(ve: number, lon: number, lat: number, v: number, gr: number) { const U = this.U; U.uFlecha.value = ve; U.uDe.value = lon; U.uLat.value = lat; U.uVa.value = v || .01; U.uGrado.value = gr; }
  /** dónde empieza cada casa, en grados de la eclíptica */
  casas(c: number[], ve: number) { const V = this.U.uCasa.value; for (let i = 0; i < 13; i++) V[i] = c[i % 12]; this.U.uCasas.value = ve; }
  static get borde(): number { return ANCHO + 1.5; }
  luces(): number[] { return this.U.uLuz.value.slice(); }
}
