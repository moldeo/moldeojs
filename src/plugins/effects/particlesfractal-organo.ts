/* PARTÍCULAS FRACTALES · UN ÓRGANO CON LOS CUATRO ELEMENTOS (FCA, 30-dic-2026: «se fractaliza cada órgano, cada elemento»; el hueso es tierra, con fuego en la médula, agua en la humedad y aire en el nervio).
 *
 * Cada célula lleva cuatro números que suman 1: tierra, agua, aire, fuego. Ninguna sabe en qué parte del órgano está: sólo mira a sus seis vecinas. De ahí sale todo:
 *   NACE   donde hay una vecina viva y queda lugar en la forma. Por eso crece desde una sola, y por eso lo que se rompe se vuelve a llenar.
 *   TIERRA donde falta una vecina (el borde), y pasa a las de al lado cada vez con menos fuerza.
 *   FUEGO  donde esa señal ya no llega, y se difunde.
 *   AIRE   una punta que avanza de célula en célula, esquivando la tierra; a veces suelta una rama, que hace lo contrario y busca el borde.
 *   AGUA   la suelta el fuego y corre rápido; en la tierra queda guardada en las células que le ganan el azar a todas sus vecinas.
 *   AVISO  cada `aviso` segundos (0 nunca) la punta del nervio se enciende y se lo pasa a la célula que sigue; el tejido de al lado lo oye. Ahí EL FUEGO TIRA Y LOS OTROS TRES FRENAN: por eso se contrae el músculo y no el hueso, sin decirle a ninguno qué es.
 * `elemento` (0 tierra, 1 agua, 2 aire, 3 fuego) = cuál domina: el que domina llega 3,7 veces más lejos (`DOMINA`), y eso es todo lo que cambia: hueso, piel, músculo y nervio salen de la misma cuenta. La tierra llega 1 célula, el agua 3,1 más, el aire se apaga a 1 célula del hilo (y si domina hay 3,7 × 3,7 hilos), el fuego ocupa lo que los otros dejan. La forma sí está dada (`forma`): lo que se investiga es el adentro. Con agua es un pedazo de piel: lo único que cambia de su entorno es que abajo y a los costados sigue el cuerpo, así que sólo arriba falta una vecina.
 * `organo` 1 lo prende (con `tejido` en 0); `corte` 0 entero, 1 abierto a lo largo; `mezcla` 0 sólo el elemento que domina, 1 los cuatro; `rompe` = cada cuántos segundos se le saca un pedazo (0 nunca); `semilla` otro individuo.
 */
import * as THREE from "three";
const NX = 36, NY = 36, NZ = 112, W = 512, H = Math.ceil(NX * NY * NZ / W), POR_SEG = 14, MUERE = 400, DOMINA = 3.7;
const G = `precision highp float; const vec3 T = vec3(${NX}.0, ${NY}.0, ${NZ}.0);
vec4 lee(sampler2D t, vec3 c) { if (any(lessThan(c, vec3(0.0))) || any(greaterThan(c, T - 1.0))) return vec4(0.0); float i = c.x + T.x * (c.y + T.y * c.z), y = floor(i / ${W}.0); return texture2D(t, (vec2(i - y * ${W}.0, y) + 0.5) / vec2(${W}.0, ${H}.0)); }
float azar(vec3 p) { p = fract(p * vec3(0.1031, 0.1030, 0.0973)); p += dot(p, p.yxz + 33.33); return fract((p.x + p.y) * p.z); }
vec3 al(int i) { return i == 0 ? vec3(1.0, 0.0, 0.0) : i == 1 ? vec3(-1.0, 0.0, 0.0) : i == 2 ? vec3(0.0, 1.0, 0.0) : i == 3 ? vec3(0.0, -1.0, 0.0) : i == 4 ? vec3(0.0, 0.0, 1.0) : vec3(0.0, 0.0, -1.0); }
`, LUGAR = `vec3 lugar() { vec2 q = floor(gl_FragCoord.xy); float i = q.x + q.y * ${W}.0, z = floor((i + 0.5) / (T.x * T.y)), r = i - z * T.x * T.y, y = floor((r + 0.5) / T.x); return vec3(r - y * T.x, y, z); }
`;
/** la vida: x = viva (1) + aviso (0 a 1), y = señal del borde, z = nervio (1 tronco, 2 rama), w = es la punta (1 tronco, 2 rama) */
const VIVE_FS = G + LUGAR + `uniform sampler2D tV, tForma; uniform float uPaso, uSem, uLlega, uRamas, uAviso; uniform vec4 uRompe;
float elige(vec3 n, float tipo) { float m = -9.0, q = -1.0; for (int j = 0; j < 6; j++) { vec3 e = n + al(j); vec4 v = lee(tV, e); if (v.x < 0.5 || v.z > 0.5) continue; float s = azar(e + uSem + uPaso * 0.37) * 0.9 + (tipo < 1.5 ? al(j).z * 0.55 - 2.6 * v.y : 1.8 * log2(max(v.y, 1e-3))); if (s > m) { m = s; q = float(j); } } return q; }
/** el tronco termina en la otra punta: cuando no tiene a nadie adelante */ bool llego(vec3 n, vec4 w) { return w.w > 1.5 ? w.y > 0.99 : lee(tV, n + al(4)).x < 0.5; }
void main() { vec3 c = lugar(); vec4 f = lee(tForma, c), v = lee(tV, c); if (f.x < 0.5 || (uRompe.w > 0.0 && distance(c, uRompe.xyz) < uRompe.w)) { gl_FragColor = vec4(0.0); return; }
  float av = 0.0, avN = 0.0, hay = 0.0, s = 0.0, sigue = 0.0; /* sigue = no hay célula pero tampoco afuera: ahí continúa el cuerpo */ for (int i = 0; i < 6; i++) { vec4 q = lee(tV, c + al(i)); hay += step(0.5, q.x); sigue += lee(tForma, c + al(i)).z; s = max(s, q.y); av = max(av, q.x - 1.0); if (q.z > 0.5) avN = max(avN, q.x - 1.0); }
  if (v.x < 0.5) { gl_FragColor = hay > 0.5 && azar(c + uSem + uPaso * 1.7) < 0.55 ? vec4(1.0, 1.0, 0.0, 0.0) : vec4(0.0); return; }
  float b = hay + sigue < 5.5 ? 1.0 : s * uLlega; vec2 a = v.zw;
  if (a.y > 0.5) { float q = elige(c, a.y); if (llego(c, v)) a.y = 0.0; else if (q > -0.5) a.y = a.y < 1.5 && azar(c * 1.3 + uSem) < uRamas ? 2.0 : 0.0; }
  else if (a.x < 0.5) { if (f.y > 0.5 && uPaso > 70.0) a = vec2(1.0); for (int i = 0; i < 6; i++) { vec3 n = c + al(i); vec4 w = lee(tV, n); float t = w.w; if (t < 0.5 || llego(n, w)) continue; float q = elige(n, t); if (q > -0.5 && distance(n + al(int(q + 0.5)), c) < 0.1) a = vec2(t); } }
  float k = max(0.0, v.x - 1.0); if (v.z > 0.5) k = k > 0.02 ? k - 0.045 : avN > 0.9 || (f.y > 0.5 && uAviso > 0.0 && mod(uPaso, uAviso) < 0.5) ? 0.99 : 0.0; else k = max(0.93 * av, 0.88 * k);   // encendida, se apaga de a poco y mientras tanto no vuelve a encenderse
  gl_FragColor = vec4(1.0 + max(0.0, k), b, a); }`;
/** la mezcla: tierra, agua, aire, fuego; siempre suman 1 */
const MEZCLA_FS = G + LUGAR + `uniform sampler2D tV, tE; uniform float uSem; uniform vec4 uHasta; uniform vec2 uExt;
void main() { vec3 c = lugar(); vec4 v = lee(tV, c), e = lee(tE, c); if (v.x < 0.5) { gl_FragColor = vec4(0.0); return; }
  vec4 m = vec4(0.0); float n = 0.0, ai = 0.0, yo = azar(c * 1.7 + uSem), gana = 1.0; for (int i = 0; i < 6; i++) { vec3 d = c + al(i); vec4 q = lee(tE, d); if (q.x + q.y + q.z + q.w < 0.5) continue; m += q; n += 1.0; ai = max(ai, q.z); if (azar(d * 1.7 + uSem) > yo) gana = 0.0; } m /= max(1.0, n);
  float t = smoothstep(uHasta.x, uHasta.y, v.y), f = (1.0 - smoothstep(uHasta.z, uHasta.w, v.y)) * 0.75 * (1.0 - min(1.0, uExt.x * ai)) + uExt.y * m.w, a = v.z > 0.5 ? 3.0 : uExt.x * ai, w = 0.9 * m.y + 0.10 * m.w + t * gana * 1.6;
  vec4 q = vec4(t * 2.0, w, a, f); q /= max(1e-4, q.x + q.y + q.z + q.w); gl_FragColor = e.x + e.y + e.z + e.w < 0.5 ? q : mix(e, q, 0.35); }`;
/** por rebanada: x = cuánto queda de su largo (1 = quieta) */
const TIRA_FS = G + `uniform sampler2D tV, tE; void main() { float z = floor(gl_FragCoord.x), n = 0.0, g = 0.0, f = 0.0; for (int y = 0; y < ${NY}; y++) for (int x = 0; x < ${NX}; x++) { vec3 c = vec3(float(x), float(y), z); vec4 v = lee(tV, c); if (v.x < 0.5) continue; n += 1.0; float w = lee(tE, c).w; f += w; g += (v.x - 1.0) * w; } n = max(1.0, n); /* tira el fuego que oyó el aviso; frenan los otros tres, lo hayan oído o no */ gl_FragColor = vec4(1.0 - clamp(2.2 * g / n * max(0.0, 2.0 * f / n - 1.0), 0.0, 0.45), 0.0, 0.0, 1.0); }`;
/** y dónde queda su medio, sumando desde la primera; z = el largo entero */
const SUMA_FS = `precision highp float; uniform sampler2D tTira; void main() { float a = 0.0, t = 0.0, s = 1.0; for (int i = 0; i < ${NZ}; i++) { float q = texture2D(tTira, vec2((float(i) + 0.5) / ${NZ}.0, 0.5)).x; if (float(i) < gl_FragCoord.x - 0.75) a += q; else if (float(i) < gl_FragCoord.x + 0.25) { a += q * 0.5; s = q; } t += q; } gl_FragColor = vec4(s, a, t, 1.0); }`;
const VER_VS = G + `uniform sampler2D tV, tE, tSuma; uniform float uCorte, uMezcla, uAlto, uSem, uPorte, uRama, uPiel; uniform vec4 uSolo; varying vec3 vC; varying float vB, vM;
void main() { vec4 v = lee(tV, position), e = lee(tE, position); vec3 z = vec3(azar(position + uSem), azar(position + 7.1 + uSem), azar(position + 13.7 + uSem)) - 0.5, p = (position - T * 0.5 + 0.5 + z * 0.45).zyx; vec4 u = texture2D(tSuma, vec2((position.z + 0.5) / T.z, 0.5)); p.x = u.y - u.z * 0.5 + z.z * 0.45 * u.x; p.yz /= sqrt(u.x); p.y += 5.0 * uPiel; float nervio = step(0.5, v.z) * step(v.z, 1.5 + uRama) * uMezcla;
  if (v.x < 0.5 || (p.z > mix(${NX}.0, 0.0, uCorte) && nervio < 0.5)) { gl_Position = vec4(2.0, 2.0, 2.0, 1.0); gl_PointSize = 0.0; return; }
  vec4 m = mix(uSolo, e, uMezcla); m = pow(m, vec4(1.6)); m /= m.x + m.y + m.z + m.w; vC = m.x * vec3(0.93, 0.87, 0.74) + m.y * vec3(0.20, 0.55, 0.80) + m.z * vec3(1.0, 0.82, 0.22) + m.w * vec3(0.80, 0.13, 0.10); vC *= 0.86 + 0.28 * z.x + 0.14; vB = m.y; vM = nervio; float av = v.x - 1.0; vC = mix(vC, vec3(1.0, 0.98, 0.85), step(0.5, v.z) * smoothstep(0.35, 0.95, av)); vM += 1.5 * step(0.5, v.z) * smoothstep(0.35, 0.95, av);
  vec4 o = modelViewMatrix * vec4(p, 1.0); gl_Position = projectionMatrix * o; if (nervio > 0.5) { vec4 h = projectionMatrix * (o + vec4(0.0, 0.0, (6.0 + 24.0 * uRama) * uCorte, 0.0)); gl_Position.z = h.z / h.w * gl_Position.w; }   // abierto, el nervio se ve aunque pase un poco por detrás del corte
  gl_PointSize = uPorte * mix(1.45, 1.75, nervio) * projectionMatrix[1][1] * uAlto * 0.5 / -o.z; }`;
const VER_FS = `precision highp float; uniform float uAlpha; varying vec3 vC; varying float vB, vM;
void main() { vec2 p = gl_PointCoord * 2.0 - 1.0; float r = dot(p, p); if (r > 1.0) discard; vec3 n = vec3(p.x, -p.y, sqrt(1.0 - r)); float l = max(0.0, dot(n, normalize(vec3(-0.45, 0.65, 0.7)))), b = pow(max(0.0, dot(n, normalize(vec3(-0.25, 0.36, 0.93)))), 40.0);
  gl_FragColor = vec4(vC * (0.34 + 0.80 * l) + b * (0.10 + 0.75 * vB) + vC * vM * 0.25, uAlpha); }`;

export class Organo {
  Scene: any = null; cam: any = new THREE.PerspectiveCamera(30, 1, 1, 1000); giro: any = null; /** segundos de vida */ t = 0; /** pasos hechos */ paso = 0; /** cuántas células entran en la forma */ entran = 0;
  private U: any = {}; private v: any[] = []; private e: any[] = []; private i = 0; private forma: any = null; private pts: any = null; private clave = ""; private E = new THREE.Scene(); private C = new THREE.Camera(); private quad: any; private mV: any; private mE: any; private mT: any; private mS: any; private tira: any[] = []; private lugares: number[] = []; private p: any = {};
  constructor(private R: any) {
    for (const x of ["EXT_color_buffer_float", "WEBGL_color_buffer_float"]) try { R.extensions.get(x); } catch (e) { /* no está */ }
    const u = (n: string, v: any = 0) => this.U[n] = { value: v }; for (const n of ["tV", "tE", "tForma", "tTira", "tSuma"]) u(n, null); for (const n of ["uPaso", "uSem", "uLlega", "uCorte", "uMezcla", "uAlto", "uRama", "uRamas", "uPiel", "uAviso"]) u(n); u("uAlpha", 1); u("uPorte", 1); u("uRompe", new THREE.Vector4()); u("uHasta", new THREE.Vector4()); u("uExt", new THREE.Vector2()); u("uSolo", new THREE.Vector4(1, 0, 0, 0));
    const rt = (a = W, b = H) => new THREE.WebGLRenderTarget(a, b, { type: THREE.FloatType, format: THREE.RGBAFormat, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter, depthBuffer: false, stencilBuffer: false, generateMipmaps: false }), m = (fs: string) => new THREE.ShaderMaterial({ uniforms: this.U, vertexShader: "void main() { gl_Position = vec4(position.xy, 0.0, 1.0); }", fragmentShader: fs, depthTest: false, depthWrite: false, blending: THREE.NoBlending });
    this.v = [rt(), rt()]; this.e = [rt(), rt()]; this.mV = m(VIVE_FS); this.mT = m(TIRA_FS); this.mS = m(SUMA_FS); this.tira = [rt(NZ, 1), rt(NZ, 1)]; this.U.tSuma.value = this.tira[1].texture; this.mE = m(MEZCLA_FS); this.quad = new THREE.Mesh(new THREE.PlaneBufferGeometry(2, 2), this.mV); this.quad.frustumCulled = false; this.E.add(this.quad);
    this.forma = new THREE.DataTexture(new Float32Array(W * H * 4), W, H, THREE.RGBAFormat, THREE.FloatType); this.U.tForma.value = this.forma; this.Scene = new THREE.Scene(); this.giro = new THREE.Group(); this.Scene.add(this.giro);
    this.pts = new THREE.Points(new THREE.BufferGeometry(), new THREE.ShaderMaterial({ uniforms: this.U, vertexShader: VER_VS, fragmentShader: VER_FS, transparent: true })); this.pts.frustumCulled = false; this.giro.add(this.pts);
  }
  /** la forma de un hueso largo: dos cabezas, una con dos lóbulos, un poco curvo; la semilla lo cambia */
  private moldear(sem: number, e: number, hilos: number) {
    let a = (sem * 9301 + 49297) % 233280; const az = () => (a = (a * 9301 + 49297) % 233280) / 233280, F = [az(), az(), az(), az(), az(), az()], g = (u: number, c: number, s: number) => Math.exp(-((u - c) / s) * ((u - c) / s)), d = this.forma.image.data as Float32Array, L: number[] = []; d.fill(0); this.lugares = []; let punta = -1, cerca = 1e9;
    if (e == 1) for (let z = 0; z < NZ; z++) for (let x = 0; x < NX; x++) {   // un pedazo de piel: lomas y dos surcos
      const su = (c: number, k: number) => { const q = (z - c - k * (x - NX / 2)) / 3.2; return Math.exp(-q * q); }, al = 23 + 1.6 * Math.sin(z * .16 + F[0] * 6 + x * .05) + 1.1 * Math.sin(x * .27 + F[1] * 6 - z * .07) - 5 * su(26 + F[2] * 16, F[3] - .5) - 4 * su(70 + F[4] * 18, F[5] - .5), lado = x < 1 || z < 1 || x > NX - 2 || z > NZ - 2;
      for (let y = 0; y < NY; y++) { if (y > al) continue; const i = x + NX * (y + NY * z); if (lado || y < 2) { d[i * 4 + 2] = 1; continue; } d[i * 4] = 1; L.push(x, y, z); this.lugares.push(i); const q = Math.abs(x - NX / 2 + 1) + Math.abs(y - 6) + z * 3; if (q < cerca) { cerca = q; punta = i; } }
    }
    else for (let z = 2; z < NZ - 2; z++) for (let y = 0; y < NY; y++) for (let x = 0; x < NX; x++) {
      const u = z / (NZ - 1), cu = Math.sin(u * Math.PI) * (F[0] - .5) * 4, dx = x - (NX - 1) / 2, dy = y - (NY - 1) / 2 - cu, th = Math.atan2(dy, dx), fin = Math.min(z - 2, NZ - 3 - z), tapa = Math.sqrt(Math.max(0, 1 - Math.pow(Math.max(0, 9 - fin) / 9.5, 2)));
      const r = e == 3 ? (1.6 + (10.5 + F[1] * 2.5) * Math.pow(Math.sin(Math.PI * Math.max(0, Math.min(1, (u - .10) / .80))), .8)) * (1 + .06 * Math.sin(3 * th + F[3] * 6)) /* músculo: un huso que termina finito en las dos puntas */ : e == 2 ? 13.5 + F[1] * 1.5 + .5 * Math.sin(3 * th + F[3] * 6 + u * 7) /* nervio: un cordón que sigue de los dos lados */ : (8 + F[1] * 1.5 + 6 * g(u, .08, .10) * (.85 + .3 * F[2]) + 6.2 * g(u, .92, .10) * (1 + .20 * Math.cos(2 * th))) * tapa * (1 + .05 * Math.sin(3 * th + F[3] * 6 + u * 5) + .03 * Math.sin(5 * th - F[4] * 6 + u * 11)); if (Math.hypot(dx, dy) > r) continue;
      const i = x + NX * (y + NY * z); if (e == 2 && (z < 3 || z > NZ - 4)) { d[i * 4 + 2] = 1; continue; } const q = Math.hypot(dx, dy) + z * 3; d[i * 4] = 1; L.push(x, y, z); if (q < cerca) { cerca = q; punta = i; } this.lugares.push(i);
    }
    d[punta * 4 + 1] = 1; if (hilos > 1) { const C = this.lugares.filter((i) => Math.floor(i / (NX * NY)) == Math.floor(punta / (NX * NY))), px = punta % NX, py = Math.floor(punta / NX) % NY; for (let k = 1; k < hilos; k++) { const an = k * 2.39996, ra = 6.5 * Math.sqrt(k / hilos), x = Math.round(px + ra * Math.cos(an)), y = Math.round(py + ra * Math.sin(an)), i = C.find((q) => q % NX == x && Math.floor(q / NX) % NY == y); if (i !== undefined) d[i * 4 + 1] = 1; } } this.forma.needsUpdate = true; this.entran = L.length / 3; const G2 = new THREE.BufferGeometry(); G2.setAttribute("position", new THREE.BufferAttribute(new Float32Array(L), 3)); this.pts.geometry.dispose(); this.pts.geometry = G2;
  }
  private pinta(m: any, rt: any) { this.quad.material = m; this.R.setRenderTarget(rt); this.R.render(this.E, this.C); }
  /** vuelve a una sola célula, en el medio */
  private empezar() { const d = this.forma.image.data as Float32Array, k = NX / 2 + NX * ((Math.round(this.p.elemento) == 1 ? 10 : NY / 2) + NY * (NZ / 2)), b = new Float32Array(W * H * 4); b[k * 4] = 1; b[k * 4 + 1] = 1; const s = new THREE.DataTexture(b, W, H, THREE.RGBAFormat, THREE.FloatType), m = new THREE.ShaderMaterial({ uniforms: { t: { value: s } }, vertexShader: "void main() { gl_Position = vec4(position.xy, 0.0, 1.0); }", fragmentShader: `uniform sampler2D t; void main() { gl_FragColor = texture2D(t, gl_FragCoord.xy / vec2(${W}.0, ${H}.0)); }`, depthTest: false, depthWrite: false, blending: THREE.NoBlending }); s.needsUpdate = true; this.pinta(m, this.v[0]); b.fill(0); s.needsUpdate = true; this.pinta(m, this.e[0]); this.pinta(m, this.e[1]); s.dispose(); m.dispose(); this.i = 0; this.paso = 0; this.t = 0; }
  /** un pedazo del borde, elegido por la semilla y por la vez */
  private donde(k: number) { const L = this.lugares, d = this.forma.image.data; let q = (this.p.semilla * 131 + k * 977) % 233280; for (let n = 0; n < 4000; n++) { q = (q * 9301 + 49297) % 233280; const i = L[Math.floor(q / 233280 * L.length)], z = Math.floor(i / (NX * NY)), y = Math.floor((i - z * NX * NY) / NX), x = i % NX; if (z > 22 && z < NZ - 22 && x > 9 && x < NX / 2 && !d[(i + NX) * 4]) return [x, y, z]; } return [0, 0, 0]; }
  /** saca un pedazo ahora mismo: la próxima vuelta de la cuenta lo ve */
  romper(x: number, y: number, z: number, r = 6) { this.U.uRompe.value.set(x, y, z, r); }
  private unPaso() {
    const U = this.U, o = 1 - this.i, c = this.p.rompe > 0 ? Math.max(20, Math.round(this.p.rompe * POR_SEG)) : 0; if (c && this.paso > 160 && this.paso % c == 0) { const q = this.donde(this.paso / c); this.romper(q[0], q[1], q[2]); }
    U.uPaso.value = this.paso; U.tV.value = this.v[this.i].texture; U.tE.value = this.e[this.i].texture; this.pinta(this.mV, this.v[o]); U.tV.value = this.v[o].texture; this.pinta(this.mE, this.e[o]); U.uRompe.value.w = 0; this.i = o; this.paso++;
  }
  cuadro(p: any, dt: number) {
    const R = this.R, U = this.U, antes = R.getRenderTarget(), ac = R.autoClear, k = p.semilla + "|" + p.elemento + "|" + p.rompe; R.autoClear = false; this.p = p;
    try {
      U.uSem.value = p.semilla % 997 * 1.37; U.uAviso.value = p.aviso > 0 ? Math.max(26, Math.round(p.aviso * POR_SEG)) : 0; const e = Math.max(0, Math.min(3, Math.round(p.elemento))), D = (k: number) => k == e ? DOMINA : 1, ti = D(0), ag = 3.1 * D(1), S = (h: number) => Math.pow(.8, h); U.uHasta.value.set(S(ti * 1.45), S(ti * .55), S(ti + ag * 1.35), S(ti + ag * .65)); U.uExt.value.set(Math.exp(-1 / D(2)), .35 * D(3)); const hilos = Math.round(D(2) * D(2)); U.uRamas.value = .2 / hilos; U.uLlega.value = .8; U.uRama.value = e ? 1 : 0; U.uPiel.value = e == 1 ? 1 : 0;
      U.uSolo.value.set(e == 0 ? 1 : 0, e == 1 ? 1 : 0, e == 2 ? 1 : 0, e == 3 ? 1 : 0);
      if (k != this.clave) { this.moldear(p.semilla, e, hilos); this.clave = k; this.empezar(); } if (p.momento >= 0 ? p.momento < this.t - .5 : p.nuevo) this.empezar();
      this.t = p.momento >= 0 ? p.momento : this.t + dt; const hasta = Math.floor(this.t * POR_SEG); let n = p.momento >= 0 ? MUERE : 4; while (this.paso < hasta && n-- > 0) this.unPaso(); if (p.momento < 0 && this.paso < hasta) this.t = this.paso / POR_SEG;
      U.tV.value = this.v[this.i].texture; U.tE.value = this.e[this.i].texture; this.pinta(this.mT, this.tira[0]); U.tTira.value = this.tira[0].texture; this.pinta(this.mS, this.tira[1]);
    } finally { R.setRenderTarget(antes); R.autoClear = ac; }
  }
  vestir(w: number, h: number, v: { gx: number, gy: number, zoom: number, x: number, y: number }) {
    const U = this.U, p = this.p, c = this.cam, D = 260, e = Math.min(w * .84 / NZ, h * .62 / NX) * v.zoom; U.uCorte.value = Math.max(0, Math.min(1, p.corte)); U.uMezcla.value = Math.max(0, Math.min(1, p.mezcla)); U.uAlpha.value = p.alpha; U.uAlto.value = h;
    c.fov = 2 * Math.atan(h / (2 * e * D)) * 180 / Math.PI; c.aspect = w / h; c.near = D * .5; c.far = D * 1.6; c.updateProjectionMatrix(); c.position.set(-v.x * h / e, -v.y * h / e, D); c.updateMatrixWorld(); this.giro.rotation.set(v.gx, v.gy, 0);
  }
  /** por célula de la forma: [lugar, viva, borde, nervio, punta, tierra, agua, aire, fuego]. Para medir */
  leer(): number[][] { const a = new Float32Array(W * H * 4), b = new Float32Array(W * H * 4); this.R.readRenderTargetPixels(this.v[this.i], 0, 0, W, H, a); this.R.readRenderTargetPixels(this.e[this.i], 0, 0, W, H, b); return this.lugares.map((i) => [i, a[i * 4], a[i * 4 + 1], a[i * 4 + 2], a[i * 4 + 3], b[i * 4], b[i * 4 + 1], b[i * 4 + 2], b[i * 4 + 3]]); }
  /** el largo de cada rebanada ahora (1 = quieta) */ largos(): number[] { const b = new Float32Array(NZ * 4); this.R.readRenderTargetPixels(this.tira[1], 0, 0, NZ, 1, b); return Array.from({ length: NZ }, (_, i) => b[i * 4]); }
  soltar() { for (const x of this.v.concat(this.e, this.tira, [this.mT, this.mS, this.forma, this.pts.geometry, this.pts.material, this.mV, this.mE, this.quad.geometry])) x.dispose(); }
}
