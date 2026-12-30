/* PARTÍCULAS FRACTALES · UN ÓRGANO CON LOS CUATRO ELEMENTOS (FCA, 30-dic-2026: «se fractaliza cada órgano, cada elemento»; el hueso es tierra, con fuego en la médula, agua en la humedad y aire en el nervio).
 *
 * Cada célula lleva cuatro números que suman 1: tierra, agua, aire, fuego. Ninguna sabe en qué parte del órgano está: sólo mira a sus seis vecinas. De ahí sale todo:
 *   NACE   donde hay una vecina viva y queda lugar en la forma. Por eso crece desde una sola, y por eso lo que se rompe se vuelve a llenar.
 *   TIERRA donde falta una vecina (el borde), y pasa a las de al lado cada vez con menos fuerza.
 *   FUEGO  donde esa señal ya no llega, y se difunde.
 *   AIRE   una punta que avanza de célula en célula, esquivando la tierra; a veces suelta una rama, que hace lo contrario y busca el borde.
 *   AGUA   la suelta el fuego y corre rápido; en la tierra queda guardada en las células que le ganan el azar a todas sus vecinas.
 *   AVISO  cada `aviso` segundos (0 nunca) la punta del nervio se enciende y se lo pasa a la célula que sigue; el tejido de al lado lo oye. Ahí EL FUEGO TIRA Y LOS OTROS TRES FRENAN: por eso se contrae el músculo y no el hueso, sin decirle a ninguno qué es.
 *   BORDE  es que la de al lado no sea de los tuyos. Con `elemento` 4 (un miembro: hueso, cinco músculos, un nervio y piel) las fascias entre músculo y músculo aparecen por eso, sin pedirlas.
 *   DOBLA  el miembro tiene dos huesos y entre ellos un disco de agua; los músculos de un lado y del otro oyen el aviso a contratiempo. Cada rebanada mide cuánta tierra tiene en el eje: donde hay hueso no cede, donde hay agua sí. Nadie marca dónde está la articulación.
 * `elemento` (0 tierra, 1 agua, 2 aire, 3 fuego) = cuál domina: el que domina llega 3,7 veces más lejos (`DOMINA`), y eso es todo lo que cambia: hueso, piel, músculo y nervio salen de la misma cuenta. La tierra llega 1 célula, el agua 3,1 más, el aire se apaga a 1 célula del hilo (y si domina hay 3,7 × 3,7 hilos), el fuego ocupa lo que los otros dejan. La forma sí está dada (`forma`): lo que se investiga es el adentro. Con agua es un pedazo de piel: lo único que cambia de su entorno es que abajo y a los costados sigue el cuerpo, así que sólo arriba falta una vecina.
 * `organo` 1 lo prende (con `tejido` en 0); `corte` 0 entero, 1 abierto a lo largo; `mezcla` 0 sólo el elemento que domina, 1 los cuatro; `rompe` = cada cuántos segundos se le saca un pedazo (0 nunca); `semilla` otro individuo.
 */
import * as THREE from "three";
const POR_SEG = 14, MUERE = 400, DOMINA = 3.7;
/** las cuentas, para una caja de NX × NY × NZ células guardada en una imagen de W × H */
function taller(NX: number, NY: number, NZ: number, W: number) {
const H = Math.ceil(NX * NY * NZ / W), SA = NX > 40 ? 2 : 1;   // en la caja grande, el eje se mide con una de cada cuatro células
const G = `precision highp float; const vec3 T = vec3(${NX}.0, ${NY}.0, ${NZ}.0);
vec4 lee(sampler2D t, vec3 c) { if (any(lessThan(c, vec3(0.0))) || any(greaterThan(c, T - 1.0))) return vec4(0.0); float i = c.x + T.x * (c.y + T.y * c.z), y = floor(i / ${W}.0); return texture2D(t, (vec2(i - y * ${W}.0, y) + 0.5) / vec2(${W}.0, ${H}.0)); }
float azar(vec3 p) { p = fract(p * vec3(0.1031, 0.1030, 0.0973)); p += dot(p, p.yxz + 33.33); return fract((p.x + p.y) * p.z); }
vec3 al(int i) { return i == 0 ? vec3(1.0, 0.0, 0.0) : i == 1 ? vec3(-1.0, 0.0, 0.0) : i == 2 ? vec3(0.0, 1.0, 0.0) : i == 3 ? vec3(0.0, -1.0, 0.0) : i == 4 ? vec3(0.0, 0.0, 1.0) : vec3(0.0, 0.0, -1.0); }
float D(float w, float k) { return abs(mod(w, 4.0) - k) < 0.5 ? ${DOMINA} : 1.0; }   // w = órgano × 4 + el elemento que domina en él
`, LUGAR = `vec3 lugar() { vec2 q = floor(gl_FragCoord.xy); float i = q.x + q.y * ${W}.0, z = floor((i + 0.5) / (T.x * T.y)), r = i - z * T.x * T.y, y = floor((r + 0.5) / T.x); return vec3(r - y * T.x, y, z); }
`;
/** la vida: x = viva (1) + aviso (0 a 1), y = señal del borde, z = nervio (1 tronco, 2 rama), w = es la punta (1 tronco, 2 rama) */
const VIVE_FS = G + LUGAR + `uniform sampler2D tV, tForma; uniform float uPaso, uSem, uLlega, uAviso; uniform vec4 uRompe;
float elige(vec3 n, float tipo) { float m = -9.0, q = -1.0, o = lee(tForma, n).w; for (int j = 0; j < 6; j++) { vec3 e = n + al(j); vec4 v = lee(tV, e); if (v.x < 0.5 || v.z > 0.5 || abs(lee(tForma, e).w - o) > 0.5) continue; float s = azar(e + uSem + uPaso * 0.37) * 0.9 + (tipo < 1.5 ? al(j).z * 0.55 - 2.6 * v.y : 1.8 * log2(max(v.y, 1e-3))); if (s > m) { m = s; q = float(j); } } return q; }
/** el tronco termina en la otra punta: cuando adelante no hay nadie de los suyos */ bool llego(vec3 n, vec4 w) { return w.w > 1.5 ? w.y > 0.99 : lee(tV, n + al(4)).x < 0.5 || abs(lee(tForma, n + al(4)).w - lee(tForma, n).w) > 0.5; }
void main() { vec3 c = lugar(); vec4 f = lee(tForma, c), v = lee(tV, c); if (f.x < 0.5 || (uRompe.w > 0.0 && distance(c, uRompe.xyz) < uRompe.w)) { gl_FragColor = vec4(0.0); return; }
  float av = 0.0, avN = 0.0, hay = 0.0, mia = 0.0, s = 0.0, sigue = 0.0; /* sigue = no hay célula pero tampoco afuera: ahí continúa el cuerpo */ for (int i = 0; i < 6; i++) { vec4 q = lee(tV, c + al(i)), g = lee(tForma, c + al(i)); hay += step(0.5, q.x); sigue += g.z; if (q.x < 0.5 || abs(g.w - f.w) > 0.5) continue; mia += 1.0; s = max(s, q.y); av = max(av, q.x - 1.0); if (q.z > 0.5) avN = max(avN, q.x - 1.0); }
  if (v.x < 0.5) { gl_FragColor = hay > 0.5 && azar(c + uSem + uPaso * 1.7) < 0.55 ? vec4(1.0, 1.0, 0.0, 0.0) : vec4(0.0); return; }
  float b = mia + sigue < 5.5 ? 1.0 : s * uLlega; vec2 a = v.zw;
  if (a.y > 0.5) { float q = elige(c, a.y); if (llego(c, v)) a.y = 0.0; else if (q > -0.5) a.y = a.y < 1.5 && azar(c * 1.3 + uSem) < 0.2 / (D(f.w, 2.0) * D(f.w, 2.0)) ? 2.0 : 0.0; }
  else if (a.x < 0.5) { if (f.y > 0.5 && uPaso > 70.0 && lee(tV, c + al(4)).x > 0.5) a = vec2(1.0); for (int i = 0; i < 6; i++) { vec3 n = c + al(i); vec4 w = lee(tV, n); float t = w.w; if (t < 0.5 || abs(lee(tForma, n).w - f.w) > 0.5 || llego(n, w)) continue; float q = elige(n, t); if (q > -0.5 && distance(n + al(int(q + 0.5)), c) < 0.1) a = vec2(t); } }
  float k = max(0.0, v.x - 1.0); if (v.z > 0.5) k = k > 0.02 ? k - 0.045 : avN > 0.9 || (f.y > 0.5 && uAviso > 0.0 && mod(uPaso + floor(fract(f.y) * uAviso), uAviso) < 0.5) ? 0.99 : 0.0; else k = max(0.93 * av, 0.88 * k);   // encendida, se apaga de a poco y mientras tanto no vuelve a encenderse
  gl_FragColor = vec4(1.0 + max(0.0, k), b, a); }`;
/** la mezcla: tierra, agua, aire, fuego; siempre suman 1 */
const MEZCLA_FS = G + LUGAR + `uniform sampler2D tV, tE, tForma; uniform float uSem;
void main() { vec3 c = lugar(); vec4 v = lee(tV, c), e = lee(tE, c); if (v.x < 0.5) { gl_FragColor = vec4(0.0); return; }
  float o = lee(tForma, c).w, ti = D(o, 0.0), ag = 3.1 * D(o, 1.0), aire = exp(-1.0 / D(o, 2.0)); vec4 hasta = pow(vec4(0.8), vec4(ti * 1.45, ti * 0.55, ti + ag * 1.35, ti + ag * 0.65));   // hasta dónde llega cada uno
  vec4 m = vec4(0.0); float n = 0.0, ai = 0.0, yo = azar(c * 1.7 + uSem), gana = 1.0; for (int i = 0; i < 6; i++) { vec3 d = c + al(i); vec4 q = lee(tE, d); if (q.x + q.y + q.z + q.w < 0.5 || abs(lee(tForma, d).w - o) > 0.5) continue; m += q; n += 1.0; ai = max(ai, q.z); if (azar(d * 1.7 + uSem) > yo) gana = 0.0; } m /= max(1.0, n);
  float t = smoothstep(hasta.x, hasta.y, v.y), f = (1.0 - smoothstep(hasta.z, hasta.w, v.y)) * 0.75 * (1.0 - min(1.0, aire * ai)) + 0.35 * D(o, 3.0) * m.w, a = v.z > 0.5 ? 3.0 : aire * ai, w = 0.9 * m.y + 0.10 * m.w + t * gana * 1.6;
  vec4 q = vec4(t * 2.0, w, a, f); q /= max(1e-4, q.x + q.y + q.z + q.w); gl_FragColor = e.x + e.y + e.z + e.w < 0.5 ? q : mix(e, q, 0.35); }`;
/** por rebanada: x = cuánto queda de su largo (1 = quieta) */
const TIRA_FS = G + `uniform sampler2D tV, tE; void main() { float z = floor(gl_FragCoord.x), n = 0.0, g = 0.0, f = 0.0, m = 0.0, t = 0.0, k = 0.0; for (int y = 0; y < ${NY / SA}; y++) for (int x = 0; x < ${NX / SA}; x++) { vec3 c = vec3(float(x) * ${SA}.0 + mod(float(y) + z, ${SA}.0), float(y) * ${SA}.0 + mod(z, ${SA}.0), z); vec4 v = lee(tV, c); if (v.x < 0.5) continue; vec4 e = lee(tE, c); vec2 q = c.xy - T.xy * 0.5 + 0.5; n += 1.0; f += e.w; g += (v.x - 1.0) * e.w; m += (v.x - 1.0) * e.w * q.y / T.y * 2.0; if (dot(q, q) < 64.0) { t += e.x; k += 1.0; } } n = max(1.0, n); /* tira el fuego que oyó el aviso; frenan los otros tres, lo hayan oído o no */ gl_FragColor = vec4(1.0 - clamp(2.2 * g / n * max(0.0, 2.0 * f / n - 1.0), 0.0, 0.45), m / n, k > 0.0 ? t / k : 1.0, 1.0); }`;
/** el eje, sumando rebanada por rebanada: x = largo, yz = dónde queda, w = cuánto giró. Fila 0: por el hueso; fila 1: por afuera, donde la carne reparte la curva */
const SUMA_FS = `precision highp float; uniform sampler2D tTira; uniform float uPata; const float N = ${NZ}.0; vec4 en(int i) { return texture2D(tTira, vec2((float(i) + 0.5) / N, 0.5)); } float cede(vec4 q) { return 1.0 - smoothstep(0.12, 0.42, q.z); }
void main() { float t = 0.0, m = 0.0, c = 0.0, ancho = gl_FragCoord.y < 1.0 ? 0.5 : 17.0; for (int i = 0; i < ${NZ}; i++) { vec4 q = en(i); t += q.x; m += q.y / N; c += cede(q); } m *= 170.0; float todo = uPata * 1.15 * m / (1.0 + abs(m)) * c / (c + 1.0) / max(c, 1e-3);
  vec2 p = vec2(uPata > 0.5 ? -0.5 * N : -0.5 * t, 0.0); float s = 1.0, g = 0.0, yo = floor(gl_FragCoord.x); for (int i = 0; i < ${NZ}; i++) { if (float(i) > yo) break; g = 0.0; if (uPata > 0.5) for (int k = 0; k < ${NZ}; k++) g += cede(en(k)) * clamp((float(i - k) + ancho) / (2.0 * ancho), 0.0, 1.0); g *= todo; s = en(i).x; vec2 d = s * vec2(cos(g), sin(g)); p += float(i) < yo ? d : d * 0.5; } gl_FragColor = vec4(s, p, g); }`;
const VER_VS = G + `uniform sampler2D tV, tE, tSuma, tForma; uniform float uPata, uLamina, uCorte, uMezcla, uAlto, uSem, uPorte, uRama, uPiel; varying vec3 vC; varying float vB, vM;
void main() { vec4 v = lee(tV, position), e = lee(tE, position); vec3 z = vec3(azar(position + uSem), azar(position + 7.1 + uSem), azar(position + 13.7 + uSem)) - 0.5, p = (position - T * 0.5 + 0.5 + z * 0.45).zyx; float eje = (position.z + 0.5) / T.z; vec4 u = mix(texture2D(tSuma, vec2(eje, 0.25)), texture2D(tSuma, vec2(eje, 0.75)), uPata * smoothstep(9.0, 22.0, length(p.yz))); p.yz /= sqrt(u.x); p.x = z.z * 0.45 * u.x; p.xy = u.yz + vec2(p.x * cos(u.w) - p.y * sin(u.w), p.x * sin(u.w) + p.y * cos(u.w)); p.y += 5.0 * uPiel; float nervio = step(0.5, v.z) * step(v.z, 1.5 + uRama) * uMezcla;
  float fw = lee(tForma, position).w, el = mod(fw, 4.0), og = floor(fw / 4.0); vec4 uSolo = vec4(step(el, 0.5), step(0.5, el) * step(el, 1.5), step(1.5, el) * step(el, 2.5), step(2.5, el));
  bool saca = uPata * uLamina > 0.5 ? position.z > T.z * (1.0 - uCorte * (og < 1.5 || og > 8.5 ? 0.0 : og < 2.5 ? 0.10 : og < 3.5 ? 0.66 : 0.24 + 0.075 * (og - 4.0))) : p.z > mix(${NX}.0, 0.0, uCorte) && (nervio < 0.5 || uPata > 0.5);   // el miembro se abre como una lámina: cada capa, cortada más atrás
  if (v.x < 0.5 || saca) { gl_Position = vec4(2.0, 2.0, 2.0, 1.0); gl_PointSize = 0.0; return; }
  vec4 m = mix(uSolo, e, uMezcla); m = pow(m, vec4(1.6)); m /= m.x + m.y + m.z + m.w; vC = m.x * vec3(0.93, 0.87, 0.74) + m.y * vec3(0.20, 0.55, 0.80) + m.z * vec3(1.0, 0.82, 0.22) + m.w * vec3(0.80, 0.13, 0.10); vC *= 0.86 + 0.28 * z.x + 0.14; vB = m.y; vM = nervio; float av = v.x - 1.0; vC = mix(vC, vec3(1.0, 0.98, 0.85), step(0.5, v.z) * smoothstep(0.35, 0.95, av)); vM += 1.5 * step(0.5, v.z) * smoothstep(0.35, 0.95, av);
  vec4 o = modelViewMatrix * vec4(p, 1.0); gl_Position = projectionMatrix * o; if (nervio > 0.5) { vec4 h = projectionMatrix * (o + vec4(0.0, 0.0, (6.0 + 24.0 * uRama) * uCorte * uPorte, 0.0)); gl_Position.z = h.z / h.w * gl_Position.w; }   // abierto, el nervio se ve aunque pase un poco por detrás del corte
  gl_PointSize = uPorte * mix(1.45, 1.75, nervio) * projectionMatrix[1][1] * uAlto * 0.5 / -o.z; }`;
const VER_FS = `precision highp float; uniform float uAlpha; varying vec3 vC; varying float vB, vM;
void main() { vec2 p = gl_PointCoord * 2.0 - 1.0; float r = dot(p, p); if (r > 1.0) discard; vec3 n = vec3(p.x, -p.y, sqrt(1.0 - r)); float l = max(0.0, dot(n, normalize(vec3(-0.45, 0.65, 0.7)))), b = pow(max(0.0, dot(n, normalize(vec3(-0.25, 0.36, 0.93)))), 40.0);
  gl_FragColor = vec4(vC * (0.34 + 0.80 * l) + b * (0.10 + 0.75 * vB) + vC * vM * 0.25, uAlpha); }`;
return { NX, NY, NZ, W, H, VIVE_FS, MEZCLA_FS, TIRA_FS, SUMA_FS, VER_VS, VER_FS };
}

export class Organo {
  Scene: any = null; cam: any = new THREE.PerspectiveCamera(30, 1, 1, 1000); giro: any = null; /** segundos de vida */ t = 0; /** pasos hechos */ paso = 0; /** cuántas células entran en la forma */ entran = 0;
  private U: any = {}; private v: any[] = []; private e: any[] = []; private i = 0; private forma: any = null; private pts: any = null; private clave = ""; private E = new THREE.Scene(); private C = new THREE.Camera(); private quad: any; private mV: any; private mE: any; private mT: any; private mS: any; private tira: any[] = []; private lugares: number[] = []; private p: any = {};
  private K: any;
  constructor(private R: any, /** el miembro entero: una caja más grande */ public pata = false) {
    const K = this.K = pata ? taller(64, 64, 96, 1024) : taller(36, 36, 112, 512), { NZ, W, H, VIVE_FS, MEZCLA_FS, TIRA_FS, SUMA_FS, VER_VS, VER_FS } = K;
    for (const x of ["EXT_color_buffer_float", "WEBGL_color_buffer_float"]) try { R.extensions.get(x); } catch (e) { /* no está */ }
    const u = (n: string, v: any = 0) => this.U[n] = { value: v }; for (const n of ["tV", "tE", "tForma", "tTira", "tSuma"]) u(n, null); for (const n of ["uPaso", "uSem", "uLlega", "uCorte", "uMezcla", "uAlto", "uRama", "uPata", "uLamina", "uPiel", "uAviso"]) u(n); u("uAlpha", 1); u("uPorte", 1); u("uRompe", new THREE.Vector4());
    const rt = (a = W, b = H) => new THREE.WebGLRenderTarget(a, b, { type: THREE.FloatType, format: THREE.RGBAFormat, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter, depthBuffer: false, stencilBuffer: false, generateMipmaps: false }), m = (fs: string) => new THREE.ShaderMaterial({ uniforms: this.U, vertexShader: "void main() { gl_Position = vec4(position.xy, 0.0, 1.0); }", fragmentShader: fs, depthTest: false, depthWrite: false, blending: THREE.NoBlending });
    this.v = [rt(), rt()]; this.e = [rt(), rt()]; this.mV = m(VIVE_FS); this.mT = m(TIRA_FS); this.mS = m(SUMA_FS); this.tira = [rt(NZ, 1), rt(NZ, 2)]; this.U.tSuma.value = this.tira[1].texture; this.mE = m(MEZCLA_FS); this.quad = new THREE.Mesh(new THREE.PlaneBufferGeometry(2, 2), this.mV); this.quad.frustumCulled = false; this.E.add(this.quad);
    this.forma = new THREE.DataTexture(new Float32Array(W * H * 4), W, H, THREE.RGBAFormat, THREE.FloatType); this.U.tForma.value = this.forma; this.Scene = new THREE.Scene(); this.giro = new THREE.Group(); this.Scene.add(this.giro);
    this.pts = new THREE.Points(new THREE.BufferGeometry(), new THREE.ShaderMaterial({ uniforms: this.U, vertexShader: VER_VS, fragmentShader: VER_FS, transparent: true })); this.pts.frustumCulled = false; this.giro.add(this.pts);
  }
  /** la forma. Hueso largo: dos cabezas, una con dos lóbulos, un poco curvo; la semilla lo cambia */
  private *moldear(sem: number, e: number, hilos: number): any {
    const { NX, NY, NZ, W, H } = this.K; let a = (sem * 9301 + 49297) % 233280; const az = () => (a = (a * 9301 + 49297) % 233280) / 233280, F = [az(), az(), az(), az(), az(), az()], g = (u: number, c: number, s: number) => Math.exp(-((u - c) / s) * ((u - c) / s)), d = this.forma.image.data as Float32Array; d.fill(0); this.lugares = []; let punta = -1, cerca = 1e9;
    const pone = (i: number, x: number, y: number, z: number, o: number, el: number) => { d[i * 4] = 1; d[i * 4 + 3] = o * 4 + el; this.lugares.push(i); };
    if (e == 4) {   // un miembro: 1 y 9 huesos, 10 el disco entre los dos, 2 nervio, 3 piel, 4 a 8 músculos. Sigue de los dos lados
      const C: number[][] = [], an = [0, .22 + .03 * F[0], .40 + .03 * F[1], .57 + .03 * F[2], .75 + .03 * F[3], 1].map((q) => q * 2 * Math.PI), nu = .45 + F[4] * .4;   // el nervio va entre el primer músculo y el último
      for (let z = 0; z < NZ; z++, yield) for (let y = 0; y < NY; y++) for (let x = 0; x < NX; x++) {
        const u = z / (NZ - 1), dx = x - (NX - 1) / 2, dy = y - (NY - 1) / 2, th = Math.atan2(dy, dx), ro = Math.hypot(dx, dy), fu = 28.2 + 1.0 * Math.sin(2 * th + F[5] * 6 + u * 2) + .6 * Math.sin(3 * th - u * 4); if (ro > fu) continue;
        const i = x + NX * (y + NY * z), hu = Math.hypot(dx - (F[0] - .5) * 3, dy - 1), ne = Math.hypot(dx - 16 * Math.cos(nu + u * .25), dy - 16 * Math.sin(nu + u * .25)); let o = 3, el = 1; if (hu < 9.3 + .4 * Math.sin(3 * th + F[1] * 6) + 2.2 * g(u, .5, .13)) { const me = z - NZ / 2 + .5; o = Math.abs(me) < 5 ? 10 : me < 0 ? 1 : 9; el = o == 10 ? 1 : 0; } else if (ne < 5.6) { o = 2; el = 2; } else if (ro < fu - 6) { let q = (th - nu - u * .25 + .10 * Math.sin(ro * .3 + F[2] * 6)) % (2 * Math.PI); if (q < 0) q += 2 * Math.PI; let k = 0; while (k < 4 && q >= an[k + 1]) k++; o = 4 + k; el = 3; }
        if (z < 2 || z > NZ - 3) { d[i * 4 + 2] = 1; d[i * 4 + 3] = o * 4 + el; continue; } pone(i, x, y, z, o, el); const c = C[o] || (C[o] = [0, 0, 0, z]); if (z == c[3]) { c[0] += x; c[1] += y; c[2]++; }
      }
      const desde: number[] = []; this.lugares.forEach((i, n) => { const z = Math.floor(i / (NX * NY)); if (desde[z] === undefined) desde[z] = n; }); yield;   // dónde empieza cada rebanada
      const entra = (o: number, x: number, y: number, vez = 0) => { let m = 1e9, w = -1; for (let n = desde[C[o][3]]; n < this.lugares.length; n++) { const i = this.lugares[n], z = Math.floor(i / (NX * NY)); if (z > C[o][3]) break; if (Math.floor(d[i * 4 + 3] / 4) != o || d[i * 4 + 1]) continue; const q = Math.hypot(i % NX - x, Math.floor(i / NX) % NY - y); if (q < m) { m = q; w = i; } } if (w >= 0) d[w * 4 + 1] = 1 + vez; };
      C.forEach((c, o) => { const x = c[0] / c[2], y = c[1] / c[2]; if (o == 3) entra(o, NX / 2, NY / 2 + 25); else if (o == 2) for (let k = 0; k < Math.round(DOMINA * DOMINA); k++) entra(o, x + 3.6 * Math.sqrt(k / 14) * Math.cos(k * 2.39996), y + 3.6 * Math.sqrt(k / 14) * Math.sin(k * 2.39996)); else entra(o, x, y, o > 3 && o < 9 && y < NY / 2 ? .5 : 0); });   // los de abajo, a contratiempo
    }
    else if (e == 1) for (let z = 0; z < NZ; z++, yield) for (let x = 0; x < NX; x++) {   // un pedazo de piel: lomas y dos surcos
      const su = (c: number, k: number) => { const q = (z - c - k * (x - NX / 2)) / 3.2; return Math.exp(-q * q); }, al = 23 + 1.6 * Math.sin(z * .16 + F[0] * 6 + x * .05) + 1.1 * Math.sin(x * .27 + F[1] * 6 - z * .07) - 5 * su(26 + F[2] * 16, F[3] - .5) - 4 * su(70 + F[4] * 18, F[5] - .5), lado = x < 1 || z < 1 || x > NX - 2 || z > NZ - 2;
      for (let y = 0; y < NY; y++) { if (y > al) continue; const i = x + NX * (y + NY * z); if (lado || y < 2) { d[i * 4 + 2] = 1; d[i * 4 + 3] = 5; continue; } pone(i, x, y, z, 1, 1); const q = Math.abs(x - NX / 2 + 1) + Math.abs(y - 6) + z * 3; if (q < cerca) { cerca = q; punta = i; } }
    }
    else for (let z = 2; z < NZ - 2; z++, yield) for (let y = 0; y < NY; y++) for (let x = 0; x < NX; x++) {
      const u = z / (NZ - 1), cu = Math.sin(u * Math.PI) * (F[0] - .5) * 4, dx = x - (NX - 1) / 2, dy = y - (NY - 1) / 2 - cu, th = Math.atan2(dy, dx), fin = Math.min(z - 2, NZ - 3 - z), tapa = Math.sqrt(Math.max(0, 1 - Math.pow(Math.max(0, 9 - fin) / 9.5, 2)));
      const r = e == 3 ? (1.6 + (10.5 + F[1] * 2.5) * Math.pow(Math.sin(Math.PI * Math.max(0, Math.min(1, (u - .10) / .80))), .8)) * (1 + .06 * Math.sin(3 * th + F[3] * 6)) /* músculo: un huso que termina finito en las dos puntas */ : e == 2 ? 13.5 + F[1] * 1.5 + .5 * Math.sin(3 * th + F[3] * 6 + u * 7) /* nervio: un cordón que sigue de los dos lados */ : (8 + F[1] * 1.5 + 6 * g(u, .08, .10) * (.85 + .3 * F[2]) + 6.2 * g(u, .92, .10) * (1 + .20 * Math.cos(2 * th))) * tapa * (1 + .05 * Math.sin(3 * th + F[3] * 6 + u * 5) + .03 * Math.sin(5 * th - F[4] * 6 + u * 11)); if (Math.hypot(dx, dy) > r) continue;
      const i = x + NX * (y + NY * z); if (e == 2 && (z < 3 || z > NZ - 4)) { d[i * 4 + 2] = 1; d[i * 4 + 3] = 6; continue; } const q = Math.hypot(dx, dy) + z * 3; if (q < cerca) { cerca = q; punta = i; } pone(i, x, y, z, 1, e);
    }
    yield; if (punta >= 0) d[punta * 4 + 1] = 1; if (hilos > 1) { const C = this.lugares.filter((i) => Math.floor(i / (NX * NY)) == Math.floor(punta / (NX * NY))), px = punta % NX, py = Math.floor(punta / NX) % NY; for (let k = 1; k < hilos; k++) { const an = k * 2.39996, ra = 6.5 * Math.sqrt(k / hilos), x = Math.round(px + ra * Math.cos(an)), y = Math.round(py + ra * Math.sin(an)), i = C.find((q) => q % NX == x && Math.floor(q / NX) % NY == y); if (i !== undefined) d[i * 4 + 1] = 1; } } yield; const n = this.lugares.length, L = new Float32Array(n * 3); for (let k = 0; k < n; k++) { if (!(k % 20000)) yield; const i = this.lugares[k]; L[k * 3] = i % NX; L[k * 3 + 1] = Math.floor(i / NX) % NY; L[k * 3 + 2] = Math.floor(i / (NX * NY)); } yield; this.forma.needsUpdate = true; this.entran = n; const G2 = new THREE.BufferGeometry(); G2.setAttribute("position", new THREE.BufferAttribute(L, 3)); this.pts.geometry.dispose(); this.pts.geometry = G2;
  }
  /** el miembro ya crecido: sólo se dibujan las que se pueden ver (la cáscara, dos de hondo, y seis detrás del corte, por el nervio). Con algo roto, todas */
  private eje = ""; private alivio = ""; private espera = 0;
  private aliviar(p: any) {
    if (!this.pata) return; const G = this.pts.geometry, k = this.paso > 190 && !(p.rompe > 0) && this.paso > this.espera ? [this.clave, p.corte, p.lamina].join() : ""; if (k == this.alivio) { if (this.poda) this.andar("poda"); return; } this.poda = null; if (k && this.alivio.slice(0, 1) != "~") { this.alivio = "~" + k; G.setIndex(null); return; } if (k && this.alivio != "~" + k) { this.alivio = "~" + k; return; } this.alivio = k; if (!k) { G.setIndex(null); return; } this.poda = this.podar(p); this.andar("poda");
  }
  private *podar(p: any): any {
    const G = this.pts.geometry;
    const { NX, NY, NZ } = this.K, d = this.forma.image.data as Float32Array, c = Math.max(0, Math.min(1, p.corte)), hay = new Uint8Array(NX * NY * NZ), I: number[] = [], A = [1, -1, NX, -NX, NX * NY, -NX * NY];
    let cuenta = 0; for (const i of this.lugares) { if (!(++cuenta % 8000)) yield; const z = Math.floor(i / (NX * NY)), x = i % NX, o = Math.floor(d[i * 4 + 3] / 4), saca = p.lamina ? z > NZ * (1 - c * (o < 2 || o > 8 ? 0 : o < 3 ? .10 : o < 4 ? .66 : .24 + .075 * (o - 4))) : x - NX / 2 + .5 > NX * (1 - c) - .3; if (!saca) hay[i] = 1; }
    yield; const mira = (i: number, n: number) => { if (!hay[i]) return; for (const a of A) for (let h = 1; h <= (Math.abs(a) == 1 || p.lamina && a == NX * NY ? 6 : 2); h++) if (!hay[i + a * h]) { I.push(n); return; } }; for (let n = 0; n < this.lugares.length; n++) { if (!(n % 4000)) yield; mira(this.lugares[n], n); } G.setIndex(new THREE.BufferAttribute(new Uint32Array(I), 1));
  }
  /** lo que tarda se hace de a pedazos: con `porPartes`, 3 ms por cuadro (en el casco un cuadro largo se siente como un tirón); si no, todo de una */
  private obra: any = null; private poda: any = null; private tibio = 0;
  private andar(cual: "obra" | "poda"): boolean { const fin = performance.now() + (this.p.porPartes ? 3 : 1e9); let r: any; do r = this[cual].next(); while (!r.done && performance.now() < fin); if (r.done) this[cual] = null; return !!r.done; }
  /** compila una cuenta por cuadro, antes de necesitarla */
  private entibiar(): boolean { const M = [this.mV, this.mE, this.mT, this.mS]; if (this.tibio >= M.length) return true; const i = this.tibio++, U = this.U; U.tV.value = this.v[1].texture; U.tE.value = this.e[1].texture; U.tTira.value = this.tira[1].texture; this.pinta(M[i], [this.v[0], this.e[0], this.tira[0], this.tira[0]][i]); return false; }
  private pinta(m: any, rt: any) { this.quad.material = m; this.R.setRenderTarget(rt); this.R.render(this.E, this.C); }
  /** vuelve a una sola célula, en el medio */
  private empezar() { const { NX, NY, NZ, W } = this.K; const k = NX / 2 + NX * ((Math.round(this.p.elemento) == 1 ? 10 : NY / 2) + NY * (NZ / 2)), u = { k: { value: k } }, m = new THREE.ShaderMaterial({ uniforms: u, vertexShader: "void main() { gl_Position = vec4(position.xy, 0.0, 1.0); }", fragmentShader: `precision highp float; uniform float k; void main() { vec2 q = floor(gl_FragCoord.xy); gl_FragColor = abs(q.x + q.y * ${W}.0 - k) < 0.5 ? vec4(1.0, 1.0, 0.0, 0.0) : vec4(0.0); }`, depthTest: false, depthWrite: false, blending: THREE.NoBlending }); this.pinta(m, this.v[0]); u.k.value = -1; this.pinta(m, this.e[0]); this.pinta(m, this.e[1]); m.dispose(); this.i = 0; this.paso = 0; this.t = 0; this.eje = ""; this.espera = 0; }
  /** un pedazo del borde, elegido por la semilla y por la vez */
  private donde(k: number) { const { NX, NY, NZ, W, H } = this.K; const L = this.lugares, d = this.forma.image.data; let q = (this.p.semilla * 131 + k * 977) % 233280; for (let n = 0; n < 4000; n++) { q = (q * 9301 + 49297) % 233280; const i = L[Math.floor(q / 233280 * L.length)], z = Math.floor(i / (NX * NY)), y = Math.floor((i - z * NX * NY) / NX), x = i % NX; if (z > 22 && z < NZ - 22 && x > 9 && x < NX / 2 && !d[(i + NX) * 4]) return [x, y, z]; } return [0, 0, 0]; }
  /** saca un pedazo ahora mismo: la próxima vuelta de la cuenta lo ve */
  romper(x: number, y: number, z: number, r = 6) { this.espera = this.paso + 60; this.U.uRompe.value.set(x, y, z, r); }
  private unPaso() {
    const U = this.U, o = 1 - this.i, c = this.p.rompe > 0 ? Math.max(20, Math.round(this.p.rompe * POR_SEG)) : 0; if (c && this.paso > 160 && this.paso % c == 0) { const q = this.donde(this.paso / c); this.romper(q[0], q[1], q[2]); }
    U.uPaso.value = this.paso; U.tV.value = this.v[this.i].texture; U.tE.value = this.e[this.i].texture; this.pinta(this.mV, this.v[o]); U.tV.value = this.v[o].texture; this.pinta(this.mE, this.e[o]); U.uRompe.value.w = 0; this.i = o; this.paso++;
  }
  cuadro(p: any, dt: number) {
    const R = this.R, U = this.U, antes = R.getRenderTarget(), ac = R.autoClear, k = p.semilla + "|" + p.elemento + "|" + p.rompe; R.autoClear = false; this.p = p;
    try {
      U.uSem.value = p.semilla % 997 * 1.37; U.uAviso.value = p.aviso > 0 ? Math.max(26, Math.round(p.aviso * POR_SEG)) : 0; const e = Math.max(0, Math.min(4, Math.round(p.elemento))), hilos = e == 2 ? Math.round(DOMINA * DOMINA) : 1; U.uLlega.value = .8; U.uPata.value = this.pata ? 1 : 0; U.uLamina.value = p.lamina; U.uRama.value = e && !this.pata ? 1 : 0; U.uPiel.value = e == 1 ? 1 : 0;
      if (k != this.clave) { this.clave = k; this.obra = this.moldear(p.semilla, e, hilos); this.poda = null; this.alivio = ""; this.pts.visible = false; } if (p.porPartes && !this.entibiar()) return; if (this.obra) { if (!this.andar("obra")) return; this.pts.visible = true; this.empezar(); } if (p.momento >= 0 ? p.momento < this.t - .5 : p.nuevo) this.empezar();
      this.t = p.momento >= 0 ? p.momento : this.t + dt; const hasta = Math.floor(this.t * POR_SEG), eran = this.paso; let n = p.momento >= 0 ? MUERE : 4; while (this.paso < hasta && n-- > 0) this.unPaso(); if (p.momento < 0 && this.paso < hasta) this.t = this.paso / POR_SEG;
      U.tV.value = this.v[this.i].texture; U.tE.value = this.e[this.i].texture; if (eran != this.paso || k != this.eje) { this.eje = k; this.pinta(this.mT, this.tira[0]); U.tTira.value = this.tira[0].texture; this.pinta(this.mS, this.tira[1]); } this.aliviar(p);
    } finally { R.setRenderTarget(antes); R.autoClear = ac; }
  }
  /** cuántas células de ancho */ get ancho(): number { return this.pata ? 58 : this.K.NX * .8; }
  /** cuántas células de largo */ get largo(): number { return this.K.NZ; }
  /** dentro de otra escena, con su cámara: `k` = metros por célula, `alto` = pixels de alto que abarca esa cámara */
  plantado(k: number, alto: (c: any) => number) { const U = this.U, p = this.p; U.uCorte.value = Math.max(0, Math.min(1, p.corte)); U.uMezcla.value = p.mezcla; U.uAlpha.value = p.alpha; U.uPorte.value = k; this.pts.onBeforeRender = (_r: any, _s: any, c: any) => { U.uAlto.value = alto(c); }; }
  vestir(w: number, h: number, v: { gx: number, gy: number, zoom: number, x: number, y: number }) {
    const U = this.U, p = this.p, c = this.cam, D = 260, { NX, NZ } = this.K, e = Math.min(w * .84 / NZ, h * .62 / NX) * v.zoom; U.uCorte.value = Math.max(0, Math.min(1, p.corte)); U.uMezcla.value = Math.max(0, Math.min(1, p.mezcla)); U.uAlpha.value = p.alpha; U.uAlto.value = h;
    c.fov = 2 * Math.atan(h / (2 * e * D)) * 180 / Math.PI; c.aspect = w / h; c.near = D * .5; c.far = D * 1.6; c.updateProjectionMatrix(); c.position.set(-v.x * h / e, -v.y * h / e, D); c.updateMatrixWorld(); this.giro.rotation.set(v.gx, v.gy, 0);
  }
  /** por célula de la forma: [lugar, viva, borde, nervio, punta, tierra, agua, aire, fuego, órgano × 4 + elemento]. Para medir */
  leer(): number[][] { const { NX, NY, NZ, W, H } = this.K; const f = this.forma.image.data; const a = new Float32Array(W * H * 4), b = new Float32Array(W * H * 4); this.R.readRenderTargetPixels(this.v[this.i], 0, 0, W, H, a); this.R.readRenderTargetPixels(this.e[this.i], 0, 0, W, H, b); return this.lugares.map((i) => [i, a[i * 4], a[i * 4 + 1], a[i * 4 + 2], a[i * 4 + 3], b[i * 4], b[i * 4 + 1], b[i * 4 + 2], b[i * 4 + 3], f[i * 4 + 3]]); }
  /** cuánto está doblado, en grados, y dónde: [grados en la punta, rebanada del medio de la curva] */ doblado(): number[] { const N = this.K.NZ, b = new Float32Array(N * 4); this.R.readRenderTargetPixels(this.tira[1], 0, 0, N, 1, b); const f = b[N * 4 - 1]; let k = 0; while (k < N - 1 && Math.abs(b[k * 4 + 3]) < Math.abs(f) / 2) k++; return [f * 180 / Math.PI, k]; }
  /** el largo de cada rebanada ahora (1 = quieta) */ largos(): number[] { const NZ = this.K.NZ; const b = new Float32Array(NZ * 4); this.R.readRenderTargetPixels(this.tira[1], 0, 0, NZ, 1, b); return Array.from({ length: NZ }, (_, i) => b[i * 4]); }
  soltar() { for (const x of this.v.concat(this.e, this.tira, [this.mT, this.mS, this.forma, this.pts.geometry, this.pts.material, this.mV, this.mE, this.quad.geometry])) x.dispose(); }
}
