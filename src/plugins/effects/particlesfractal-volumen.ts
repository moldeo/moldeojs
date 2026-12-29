import * as THREE from "three";
/**
 * VOLUMEN: un modo más de dibujar Partículas Fractales (FCA 27-dic-2026: «el concepto voxel como una forma más de renderización… cómo se renderiza algo termina siendo cómo se termina materializando»).
 * El estado es el mismo de siempre (el recorrido de un individuo de una especie, en una textura). Unido con líneas es una planta; con corteza, madera; depositado en una grilla, VAPOR.
 *  1. depositar: cada punto del recorrido deja una bocanada en una grilla de LADO × CAPAS × LADO vóxeles.
 *  2. alumbrar: en cada vóxel, cuánta luz llega desde el sol o la luna atravesando lo que hay en el medio, y cuánta desde arriba.
 *  3. mirar: se recorre la grilla a lo largo de la mirada y el resultado queda en una cúpula. Todo de a pedazos, uno por cuadro: en el casco cada ojo lee la cúpula una sola vez por punto.
 * WebGL1 no tiene texturas 3D: las capas van una al lado de la otra en una textura común (8 × 4).
 */
const LADO = 256, CAPAS = 32, COL = 8, FIL = CAPAS / COL, AX = LADO * COL, AY = LADO * FIL, CUPULA = 1024, VIVA = 640, TIRAS = 5, FRANJAS = 32, PARTES = 6;   // cada nube se deposita en seis cuadros
/** un periodo de cielo: 9 unidades de ancho; la capa va de 1 a 1,75 unidades de altura */
const COMUN = `precision highp float;
const float L = 9.0, H0 = 1.0, H = 0.75;
vec4 vox(sampler2D m, vec3 q) {
  float y = clamp(q.y * ${CAPAS}.0 - 0.5, 0.0, ${CAPAS - 1}.0 - 0.001), k = floor(y); vec2 u = clamp(fract(q.xz) * ${LADO}.0, 0.5, ${LADO}.0 - 0.5), t = vec2(${AX}.0, ${AY}.0); float s = k + 1.0;
  return mix(texture2D(m, (vec2(mod(k, ${COL}.0), floor(k / ${COL}.0)) * ${LADO}.0 + u) / t), texture2D(m, (vec2(mod(s, ${COL}.0), floor(s / ${COL}.0)) * ${LADO}.0 + u) / t), y - k);
}
`;
const PONE_VS = `uniform sampler2D tHist; uniform vec4 uDonde; uniform vec3 uMide; uniform float uGira; attribute vec4 aP; varying float w;
void main() {
  vec3 p = texture2D(tHist, aP.xy).xyz * uMide.x; float c = cos(uGira), s = sin(uGira); vec2 e = vec2(c * p.x - s * p.z, s * p.x + c * p.z) / uMide.z;
  vec2 xz = uDonde.xy + e * uDonde.z; float bola = uDonde.z * ${LADO}.0 * mix(0.34, 0.15, aP.w), alto = bola * (9.0 / ${LADO}.0) / (0.75 / ${CAPAS}.0), y = (0.06 + max(0.0, p.y / uMide.y - 0.22) * uDonde.w) * ${CAPAS}.0, k = floor(y) + aP.z, dy = (k + 0.5 - y) / alto; w = 1.0 - dy * dy;
  if (w <= 0.0 || k < 0.0 || k > ${CAPAS - 1}.0) { gl_Position = vec4(2.0, 2.0, 2.0, 1.0); gl_PointSize = 1.0; return; }
  gl_Position = vec4((vec2(mod(k, ${COL}.0), floor(k / ${COL}.0)) + xz) / vec2(${COL}.0, ${FIL}.0) * 2.0 - 1.0, 0.0, 1.0); gl_PointSize = 2.0 * bola;
}`;
const PONE_FS = `precision highp float; varying float w; void main() { vec2 c = gl_PointCoord * 2.0 - 1.0; float q = max(0.0, w - dot(c, c)); gl_FragColor = vec4(0.020 * q); }`;
const PLANO_VS = `void main() { gl_Position = vec4(position.xy, 0.0, 1.0); }`;
/** le da forma al vapor: lo empuja y lo muerde con ruido, adentro de la grilla, para que la luz también vea los bultos. Los múltiplos son enteros: el periodo sigue cerrando */
const FORMA_FS = COMUN + `uniform sampler2D tPone, tNubes;
void main() {
  vec2 p = gl_FragCoord.xy, c = floor(p / ${LADO}.0); vec3 q = vec3((p.x - c.x * ${LADO}.0) / ${LADO}.0, (c.y * ${COL}.0 + c.x + 0.5) / ${CAPAS}.0, (p.y - c.y * ${LADO}.0) / ${LADO}.0);
  vec4 a = texture2D(tNubes, q.xz * 3.0 + q.y * vec2(0.37, 0.21)), b = texture2D(tNubes, q.zx * 7.0 + q.y * vec2(0.53, 0.81)), f = texture2D(tNubes, q.xz * 13.0 + q.y * vec2(1.3, 0.9));
  vec3 o = q + (vec3(a.r, a.g, b.r) - 0.5) * vec3(0.050, 0.16, 0.050) + (vec3(b.g, f.r, f.g) - 0.5) * vec3(0.022, 0.12, 0.022); o.y = max(o.y, 0.02);
  float v = vox(tPone, o).r, n = 0.45 * a.r + 0.35 * b.r + 0.20 * f.r; gl_FragColor = vec4(clamp(v * 1.25 - (1.0 - n) * (0.95 - 0.55 * v), 0.0, 1.0));
}`;
/** R = vapor · G = luz directa que le llega · B = luz del cielo que le llega desde arriba */
const LUZ_FS = COMUN + `uniform sampler2D tPone; uniform vec3 uLuz;
void main() {
  vec2 p = gl_FragCoord.xy, c = floor(p / ${LADO}.0); vec3 q = vec3((p.x - c.x * ${LADO}.0) / ${LADO}.0, (c.y * ${COL}.0 + c.x + 0.5) / ${CAPAS}.0, (p.y - c.y * ${LADO}.0) / ${LADO}.0);
  float s = 0.0, a = 0.0, h = 0.035; vec3 l = uLuz / vec3(L, H, L), o = q; for (int i = 0; i < 10; i++) { o += l * h; if (o.y < 1.0) s += vox(tPone, o).r * h; h *= 1.32; }
  o = q; for (int i = 0; i < 4; i++) { o.y += 0.09; if (o.y < 1.0) a += vox(tPone, o).r; }
  gl_FragColor = vec4(vox(tPone, q).r * smoothstep(0.02, 0.09, q.y), exp(-s * 7.0), exp(-a * 0.55), 1.0);
}`;
/** `viva` = 0: la cúpula que se ve parado en el suelo, de a franjas · 1: desde la altura en que se está, en cinco franjas, hacia todos lados y con la curva del planeta (FCA 29-dic-2026, #235: que no pierdan volumen al subir, que tapen, que no haya un salto). Es la misma cuenta sobre el mismo vapor: a ras del suelo las dos dan lo mismo.
 *  Se dibuja en chico y una vez para los dos ojos: recorrer la nube en cada punto de la imagen del casco sería veinte veces más caro. */
const MIRA_FS = (viva: number) => COMUN + `uniform sampler2D tVol, tNubes; uniform vec2 uCorre, uGira; uniform float uAlto, uComba; uniform vec3 uSol, uLuna, uTono; uniform float uDia, uOcaso, uClaro, uNubes, uSopla;
void main() {
` + (viva ? `
  vec2 c = gl_FragCoord.xy / ${VIVA}.0 * 2.0 - 1.0; vec3 d = vec3(c.x, 1.0 - abs(c.x) - abs(c.y), c.y); if (d.y < 0.0) d.xz = (1.0 - abs(c.yx)) * vec2(c.x < 0.0 ? -1.0 : 1.0, c.y < 0.0 ? -1.0 : 1.0); d = normalize(d);` : `
  vec2 c = gl_FragCoord.xy / ${CUPULA}.0 * 2.0 - 1.0; float r = dot(c, c); if (r > 0.98) { gl_FragColor = vec4(0.0); return; } vec3 d = vec3(2.0 * c.x, 1.0 - r, 2.0 * c.y) / (1.0 + r);`) + `
  float noche = 1.0 - uDia, cs = max(0.0, dot(d, uSol)), cl = max(0.0, dot(d, uLuna)), junto = max(0.0, dot(normalize(d.xz + 1e-4), normalize(uSol.xz + 1e-4))), sube = smoothstep(-0.10, 0.05, uSol.y);
  vec3 dir = uTono * (0.95 * uDia + (0.40 + 0.75 * junto) * uOcaso) * sube * (0.75 + 0.9 * pow(cs, 10.0)) + vec3(0.30, 0.36, 0.46) * uClaro * noche * smoothstep(-0.03, 0.12, uLuna.y) * (0.45 + 1.6 * pow(cl, 18.0));
  vec3 cielo = mix(vec3(0.012, 0.016, 0.028), vec3(0.42, 0.50, 0.62), uDia) + uOcaso * vec3(0.17, 0.09, 0.14), lejos = mix(vec3(0.010, 0.014, 0.024), vec3(0.34, 0.44, 0.55), uDia) + uOcaso * mix(vec3(0.10, 0.05, 0.08), vec3(0.50, 0.21, 0.08), junto);
` + (viva ? `
  // por dónde entra y por dónde sale la mirada de la capa. Una esfera de radio 1 / uComba; con uComba en 0, dos planos
  float A = max(0.5 * uComba, 1e-6), B = (1.0 + uComba * uAlto) * d.y, C0 = (uAlto - H0) * (1.0 + 0.5 * uComba * (uAlto + H0)), C1 = (uAlto - H0 - H) * (1.0 + 0.5 * uComba * (uAlto + H0 + H)), D0 = B * B - 4.0 * A * C0, D1 = B * B - 4.0 * A * C1, sB = B < 0.0 ? -1.0 : 1.0, q0 = -0.5 * (B + sB * sqrt(max(0.0, D0))), q1 = -0.5 * (B + sB * sqrt(max(0.0, D1)));
  if (abs(q0) < 1e-6) q0 = 1e-6; if (abs(q1) < 1e-6) q1 = 1e-6; float a0 = min(q0 / A, C0 / q0), b0 = max(q0 / A, C0 / q0), a1 = min(q1 / A, C1 / q1), b1 = max(q1 / A, C1 / q1), t0, t1;
  if (C0 < 0.0) { float suelo = B * B - 4.0 * A * uAlto * (1.0 + 0.5 * uComba * uAlto); if (d.y < 0.0 && suelo > 0.0) { gl_FragColor = vec4(0.0); return; } t0 = b0; t1 = b1; }   // desde abajo
  else if (C1 <= 0.0) { t0 = 0.0; t1 = D0 > 0.0 && a0 > 0.0 ? a0 : b1; }   // adentro
  else { if (D1 <= 0.0 || b1 <= 0.0) { gl_FragColor = vec4(0.0); return; } t0 = max(0.0, a1); t1 = D0 > 0.0 && a0 > 0.0 ? a0 : b1; }   // desde arriba
  t1 = min(t1, t0 + 5.0); float n = 36.0,` : `
  float t0 = H0 / d.y, t1 = min((H0 + H) / d.y, t0 + 5.0), n = 44.0,`) + ` h = (t1 - t0) / n, t = t0 + h * ${viva ? `(0.3 + 0.4 * ` : `(`}fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715))))), T = 1.0; vec3 col = vec3(0.0);
  for (int i = 0; i < ${viva ? 36 : 44}; i++) {
    vec3 p = d * t; ` + (viva ? `float g2 = uAlto + 0.5 * uComba * uAlto * uAlto + (1.0 + uComba * uAlto) * p.y + 0.5 * uComba * t * t, al = 2.0 * g2 / (sqrt(max(0.0, 1.0 + 2.0 * uComba * g2)) + 1.0), ba = max(0.05, 1.0 + uComba * (uAlto + p.y)), l = length(p.xz) * uComba / ba; p.xz *= (l < 0.02 ? 1.0 : atan(l) / l) / ba; p.y = al; p.xz = vec2(uGira.x * p.x - uGira.y * p.z, uGira.y * p.x + uGira.x * p.z); if (T < 0.015) break;` : ``) + ` vec2 m = p.xz + uCorre + vec2(uSopla, uSopla * 0.35) * 5.0; vec4 v = vox(tVol, vec3(m.x / L, (p.y - H0) / H, m.y / L));
    if (v.r > 0.01) {
      vec3 e = vec3(m.x, p.y, m.y); e += 0.10 * (texture2D(tNubes, e.xz * 0.13).rga - 0.5); float b = 0.5 * texture2D(tNubes, e.xz * 0.19 + e.y * vec2(0.23, 0.17)).r + 0.5 * texture2D(tNubes, e.xy * 0.37 + e.z * vec2(0.19, 0.29)).r, f = 0.6 * texture2D(tNubes, e.zy * 0.62 + e.x * vec2(0.41, 0.33)).g + 0.4 * texture2D(tNubes, e.xz * 1.3 + e.y * 0.9).g;
      float D = clamp((v.r * 1.45 - (0.22 - 0.60 * uNubes) - 0.70 * (0.55 * (1.0 - b) + 0.45 * (1.0 - f)) * (1.15 - 0.75 * v.r)) * 3.0, 0.0, 1.0), a = 1.0 - exp(-D * h * 17.0);
      col += T * a * (dir * v.g * (0.50 + 0.75 * (0.5 * b + 0.5 * f)) * 1.35 + cielo * (0.35 + 0.65 * v.b)); T *= 1.0 - a;
    }
    t += h;
  }
  float a = 1.0 - T, bruma = 1.0 - exp(-max(0.0, t0 - 1.0) * 0.16); col = mix(col, lejos * a, bruma) ; float ve = smoothstep(0.03, 0.13, ${viva ? `1.0 / max(t0, 0.001)` : `d.y`}); gl_FragColor = vec4(col / 1.6, a) * ve;
}`;
/** el vapor visto desde arriba, un periodo entero: R = cuánto tapa · G = luz directa · B = luz del cielo. Con esto la esfera de lejos (bosque3d-capa.ts) muestra las mismas nubes */
const MAPA = 512, MAPA_FS = COMUN + `uniform sampler2D tVol; uniform float uNubes;
void main() { vec2 c = gl_FragCoord.xy / ${MAPA}.0; float T = 1.0, g = 0.0, b = 0.0, w = 0.0; for (int i = 0; i < 24; i++) { vec4 v = vox(tVol, vec3(c.x, 1.0 - (float(i) + 0.5) / 24.0, c.y)); float D = clamp((v.r * 1.45 - (0.22 - 0.60 * uNubes) - 0.35 * (1.15 - 0.75 * v.r)) * 3.0, 0.0, 1.0), a = T * (1.0 - exp(-D * 0.53)); g += a * v.g; b += a * v.b; w += a; T -= a; } gl_FragColor = vec4(1.0 - T, g / max(w, 0.001), b / max(w, 0.001), 1.0); }`;
const RT = (x: number, y: number) => new THREE.WebGLRenderTarget(x, y, { format: THREE.RGBAFormat, type: THREE.UnsignedByteType, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, depthBuffer: false, stencilBuffer: false, generateMipmaps: false });

export class NubesVolumen {
  listo = false; a: any = null; b: any = null; k = 0; private pone: any = null; private vol: any = null; private vol2: any = null; private puesto = 0; private parte = 0; private puntos: any = null; private teja = 0; private franja = 0; private luz = new THREE.Vector3(0, 9, 0); private pidio = false;
  private E = new THREE.Scene(); private cam = new THREE.Camera(); private quad: any; private mLuz: any; private mForma: any; private dens: any = null; private molde = 0; private mMira: any; private ver = -1; private vueltas = 0;
  constructor() { this.quad = new THREE.Mesh(new THREE.PlaneBufferGeometry(2, 2)); this.quad.frustumCulled = false; const m = (f: string, u: any) => new THREE.ShaderMaterial({ vertexShader: PLANO_VS, fragmentShader: f, uniforms: u, depthTest: false, depthWrite: false, blending: THREE.NoBlending });
    this.mForma = m(FORMA_FS, { tPone: { value: null }, tNubes: { value: null } }); this.mLuz = m(LUZ_FS, { tPone: { value: null }, uLuz: { value: new THREE.Vector3() } }); const mira = () => ({ tVol: { value: null }, tNubes: { value: null }, uSol: { value: null }, uLuna: { value: null }, uTono: { value: new THREE.Vector3() }, uDia: { value: 0 }, uOcaso: { value: 0 }, uClaro: { value: 0 }, uNubes: { value: 0 }, uSopla: { value: 0 }, uCorre: { value: new THREE.Vector2() }, uGira: { value: new THREE.Vector2(1, 0) }, uAlto: { value: 0 }, uComba: { value: 0 } }); this.mMira = m(MIRA_FS(0), mira()); this.mViva = m(MIRA_FS(1), mira()); this.mMapa = m(MAPA_FS, { tVol: { value: null }, uNubes: { value: 0 } }); }
  /** el periodo visto desde arriba; se rehace, de a franjas, cuando cambia la luz o la cantidad de nubes */ mapa: any = null; private mMapa: any; private mp = 0; private mn = -1;
  private mapear(R: any, U: any) { const n = U.uNubes.value; if (Math.abs(n - this.mn) > .02) { this.mn = n; this.mp = 0; } if (this.mp >= 8 || !this.vol) return; if (!this.mapa) { this.mapa = RT(MAPA, MAPA); this.mapa.texture.generateMipmaps = true; this.mapa.texture.minFilter = THREE.LinearMipmapLinearFilter; this.mapa.texture.wrapS = this.mapa.texture.wrapT = THREE.RepeatWrapping; } this.mMapa.uniforms.tVol.value = this.vol.texture; this.mMapa.uniforms.uNubes.value = this.mn; this.pinta(R, this.mapa, this.mMapa, 0, this.mp * MAPA / 8, MAPA, MAPA / 8); this.mp++; }
  /** qué nube va en cada lugar: de tres individuos, nueve nubes de distinto tamaño y giro. x, z, medio ancho (parte del periodo), alto */
  static LUGARES = [[.20, .22, .125, .80], [.55, .16, .075, .50], [.82, .26, .105, .72], [.36, .50, .085, .58], [.68, .52, .130, .86], [.14, .60, .070, .42], [.24, .84, .110, .66], [.55, .82, .080, .55], [.84, .80, .115, .74]];
  /** con la tapa de carga puesta: compila lo suyo de a uno por cuadro, para que la primera nube no trabe el recorrido. `i` = 0 a 3 */
  preparar(R: any, i: number) { this.quad.material = [this.mForma, this.mLuz, this.mMira, this.mViva][i]; this.E.children.length = 0; this.E.add(this.quad); R.compile(this.E, this.cam); }
  /** un pedazo de textura: sólo se dibuja ahí */
  private pinta(R: any, rt: any, que: any, x: number, y: number, w: number, h: number) { rt.scissor.set(x, y, w, h); rt.scissorTest = true; this.quad.material = que; this.E.children.length = 0; this.E.add(this.quad); R.setRenderTarget(rt); R.render(this.E, this.cam); }
  /** cada cuadro, antes de dibujar la escena. `e` = la especie «nube» · `U` = uniformes del cielo */
  cuadro(R: any, e: any, U: any) {
    if (!e || !e.esEspecie || !U.tNubes.value || U.uNubes.value < .01) return; const I = [11, 23, 37].map((s) => e.individuo("" + s, s)); if (!e.criados()) return;
    const antes = R.getRenderTarget(), ac = R.autoClear; R.autoClear = false; try { this.paso(R, e, I, U); } finally { R.setRenderTarget(antes); R.autoClear = ac; }
  }
  private paso(R: any, e: any, I: any[], U: any) {
    if (this.ver != e.version()) { this.ver = e.version(); this.puesto = 0; this.parte = 0; this.teja = 0; this.molde = 0; if (!this.pone) this.pone = RT(AX, AY); this.pone.scissorTest = false; R.setRenderTarget(this.pone); const c = R.getClearColor().clone(), al = R.getClearAlpha(); R.setClearColor(0, 0); R.clear(true, false, false); R.setClearColor(c, al); }
    const Z = NubesVolumen.LUGARES; if (this.puesto < Z.length) { const z = Z[this.puesto], q = I[this.puesto % I.length]; this.depositar(R, e, q, z, this.puesto * 2.4); if (++this.parte >= PARTES) { this.parte = 0; this.puesto++; } return; }
    if (this.molde < CAPAS) { if (!this.dens) this.dens = RT(AX, AY); const u = this.mForma.uniforms; u.tPone.value = this.pone.texture; u.tNubes.value = U.tNubes.value.nitida; for (let i = 0; i < 4; i++, this.molde++) this.pinta(R, this.dens, this.mForma, (this.molde % COL) * LADO, Math.floor(this.molde / COL) * LADO, LADO, LADO); return; }
    // la luz: se rehace si el sol o la luna se movieron; mientras tanto sigue la anterior
    const de = U.uSol.value.y > -.06 ? U.uSol.value : U.uLuna.value, l = new THREE.Vector3(de.x, Math.max(.12, de.y), de.z).normalize(); if (!this.teja && l.distanceTo(this.luz) > .03) { this.luz.copy(l); this.teja = 1; if (!this.vol) { this.vol = RT(AX, AY); this.vol2 = RT(AX, AY); } }
    if (this.teja) {
      const u = this.mLuz.uniforms; u.tPone.value = this.dens.texture; u.uLuz.value.copy(this.luz); for (let i = 0; i < (this.listo ? 2 : 4) && this.teja <= CAPAS; i++, this.teja++) { const n = this.teja - 1; this.pinta(R, this.vol2, this.mLuz, (n % COL) * LADO, Math.floor(n / COL) * LADO, LADO, LADO); }
      if (this.teja > CAPAS) { const v = this.vol; this.vol = this.vol2; this.vol2 = v; this.teja = 0; this.pidio = true; this.mp = 0; } if (!this.pidio) return;
    }
    this.mapear(R, U); if (this.alto && this.listo) return; if (!this.a) { this.a = RT(CUPULA, CUPULA); this.b = RT(CUPULA, CUPULA); }
    const u = this.mMira.uniforms; if (this.franja == 0) this.alumbra(u, U);
    u.tVol.value = this.vol.texture; const n = this.listo ? 1 : 4; for (let i = 0; i < n; i++) { this.pinta(R, this.b, this.mMira, 0, this.franja * CUPULA / FRANJAS, CUPULA, CUPULA / FRANJAS); this.franja++; }
    // `a` y `b` son las dos últimas cúpulas terminadas y `c` la que se está haciendo: el fundido va de una a otra mientras se hace la próxima
    this.k = this.franja / FRANJAS; if (this.franja >= FRANJAS) { this.franja = 0; const c = this.c || (this.c = RT(CUPULA, CUPULA)), v = this.vieja; this.vieja = this.nueva; this.nueva = this.b; this.b = v || (this.nueva === c ? this.a : c); this.k = 0; this.vueltas++; this.listo = this.vueltas > 1; }
  }
  private c: any = null; vieja: any = null; nueva: any = null;
  /** cuánto se avanzó volando, en unidades de la capa: al volver al suelo las nubes siguen donde se las dejó */
  corre = new THREE.Vector2(); /** lo que se ve desde la altura en que se está; null hasta que hace falta */ viva: any = null; private mViva: any;
  private alumbra(u: any, U: any) {
    u.tVol.value = this.vol.texture; u.tNubes.value = U.tNubes.value.nitida; for (const n of ["uSol", "uLuna"]) u[n].value = U[n].value.clone(); const y = U.uSol.value.y, k = Math.max(0, Math.min(1, y / .35)), s = k * k * (3 - 2 * k); u.uTono.value.set(1, .45 + .49 * s, .16 + .66 * s);
    u.uDia.value = U.uDia.value; u.uOcaso.value = U.uOcaso.value; u.uClaro.value = .5 - .5 * U.uLuna.value.dot(U.uSol.value); u.uNubes.value = U.uNubes.value; u.uSopla.value = U.uSopla.value; u.uCorre.value.copy(this.corre);
  }
  /** las dos últimas vistas terminadas desde la altura; el fundido va de una a otra mientras se hace la próxima, como en la cúpula */
  vivaA: any = null; vivaB: any = null; vk = 0; /** con la vista de altura a pleno, la cúpula descansa */ alto = false; private vc: any = null; private vp = 0; private gira = 0;
  /** se avanzó (x, z), en unidades de la capa, o se giró: las nubes se quedan en su lugar */
  avanza(x: number, z: number) { const c = Math.cos(this.gira), s = Math.sin(this.gira); this.corre.x += c * x - s * z; this.corre.y += s * x + c * z; }
  virar(a: number) { this.gira += a; } get giro() { return this.gira; } set giro(a: number) { this.gira = a; }
  posar() { this.vivaA = this.vivaB = null; this.vp = 0; this.alto = false; this.gira = 0; }
  /** cada cuadro que se vuela, una franja. `alto` = altura del ojo, con la base de las nubes en 1 · `comba` = cuánto se curva el planeta, en esa misma medida */
  vivir(R: any, U: any, alto: number, comba: number) {
    if (!this.listo || !this.vol) return; if (!this.viva) this.viva = [0, 1, 2].map(() => RT(VIVA, VIVA)); if (!this.vc) this.vc = this.viva.filter((x: any) => x !== this.vivaA && x !== this.vivaB)[0];
    const u = this.mViva.uniforms; if (!this.vp) { this.alumbra(u, U); u.uAlto.value = alto; u.uComba.value = comba; u.uGira.value.set(Math.cos(this.gira), Math.sin(this.gira)); } u.tVol.value = this.vol.texture;
    const antes = R.getRenderTarget(), ac = R.autoClear; R.autoClear = false; try { this.pinta(R, this.vc, this.mViva, 0, this.vp * VIVA / TIRAS, VIVA, VIVA / TIRAS); } finally { R.setRenderTarget(antes); R.autoClear = ac; }
    if (++this.vp >= TIRAS) { this.vp = 0; this.vivaA = this.vivaB; this.vivaB = this.vc; this.vc = null; } this.vk = this.vp / TIRAS;
  }
  private depositar(R: any, e: any, q: any, z: number[], gira: number) {
    const n2 = q.hist.width, M = q.hist.height; if (!this.puntos) {
      const j0 = Math.floor(M * .42), dj = Math.max(1, Math.floor(M * .06)), P = new Float32Array(Math.ceil((M - j0) / dj) * n2 * 29 * 4); let t = 0; for (let j = j0; j < M; j += dj) for (let i = 0; i < n2; i++) { const u = (i + .5) / n2, v = (j + .5) / M, g = (j / M - .42) / .58; for (let k = -14; k <= 14; k++) { P[t++] = u; P[t++] = v; P[t++] = k; P[t++] = g; } }
      const B = new THREE.BufferGeometry(); B.setAttribute("position", new THREE.BufferAttribute(new Float32Array(P.length / 4 * 3), 3)); B.setAttribute("aP", new THREE.BufferAttribute(P, 4));
      this.puntos = new THREE.Points(B, new THREE.ShaderMaterial({ vertexShader: PONE_VS, fragmentShader: PONE_FS, uniforms: { tHist: { value: null }, uDonde: { value: new THREE.Vector4() }, uMide: { value: new THREE.Vector3() }, uGira: { value: 0 } }, depthTest: false, depthWrite: false, transparent: true, blending: THREE.CustomBlending, blendEquation: THREE.AddEquation, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcColorFactor })); this.puntos.frustumCulled = false;
    }
    const u = this.puntos.material.uniforms; u.tHist.value = q.hist.texture; u.uDonde.value.set(z[0], z[1], z[2], z[3]); u.uMide.value.set(e.num("ancho", 1), q.alto, q.vasto); u.uGira.value = gira; const T = Math.ceil(this.puntos.geometry.attributes.aP.count / PARTES); this.puntos.geometry.setDrawRange(this.parte * T, T); this.pone.scissorTest = false; this.E.children.length = 0; this.E.add(this.puntos); R.setRenderTarget(this.pone); R.render(this.E, this.cam);
    if (this.puesto == NubesVolumen.LUGARES.length - 1 && this.parte == PARTES - 1) { this.puntos.geometry.dispose(); this.puntos.material.dispose(); this.puntos = null; this.luz.set(0, 9, 0); }
  }
}
