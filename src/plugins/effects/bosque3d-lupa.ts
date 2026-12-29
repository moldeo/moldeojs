import * as THREE from "three";
import { planeta, sistema } from "./bosque3d-planetas";
import { texturaRuido } from "./particlesfractalgpu";
/**
 * ACERCARSE A UN PLANETA (FCA 28-dic-2026, #233: «cuando dejo fija… me gustaría zoom in, zoom out, literalmente zoom… que vaya a mirar de más cerca ese planeta»).
 * En el realista un planeta es un punto. Con él fijo, la palanca lo abre como un telescopio: su tamaño real en el cielo × los aumentos.
 * Lo que es de verdad: el tamaño, la fase (la luz le llega desde donde está el Sol hoy), hacia dónde apunta su eje, los anillos de Saturno con su inclinación y sus sombras.
 * La Luna muestra siempre la misma cara: sus mares y sus cráteres con rayos están en su latitud y longitud de verdad.
 * Lo que está dibujado: la superficie, con ruido y a partir de las latitudes reales de las franjas. No hay fotos.
 */
const G = Math.PI / 180, UA = 149597870.7;
/** km = radio · polo = ascensión recta y declinación del polo norte (UAI, J2000) · tope = radio con el máximo acercamiento, en grados */
const CUERPOS: any = {
  mercurio: { km: 2440, polo: [281.01, 61.414], tope: 5.5, que: 0 }, venus: { km: 6052, polo: [272.76, 67.16], tope: 6.5, que: 1 }, marte: { km: 3390, polo: [317.681, 52.887], tope: 6.5, que: 2 },
  jupiter: { km: 69911, polo: [268.057, 64.495], tope: 7, que: 3 }, saturno: { km: 58232, polo: [40.589, 83.537], tope: 3.3, que: 4 },
  urano: { km: 25362, polo: [257.311, -15.175], tope: 5.5, que: 6 }, neptuno: { km: 24622, polo: [299.36, 43.46], tope: 5.5, que: 7 }, pluton: { km: 1188.3, polo: [132.993, -6.163], tope: 5, que: 8 },
  luna: { km: 1737.4, polo: null, tope: 7, que: 5 },
};
/** la cara de la Luna: longitud (este +), latitud, radio en grados, cuánto oscurece. Mares, y al final los cráteres claros con rayos (negativo = aclara) */
const CARA = [[-16, 33, 19, 1], [17.5, 28, 11.5, 1], [31, 8.5, 14, 1], [59, 17, 8, 1], [51, -7, 11, .9], [35, -15, 6, .85], [-39, -24, 7, 1], [-17, -20, 12, .8], [-57, 20, 20, .9], [-48, -2, 14, .9], [-24, -9, 7, .85], [-30, 7, 9, .75], [4, 13, 5, .7], [-30, 57, 7, .6], [-8, 58, 7, .6], [14, 57, 7, .6], [34, 55, 6, .5], [-11, -43, 2.2, -1], [-20, 9.6, 1.9, -.8], [-38, 8.1, 1.3, -.7], [-47.5, 23.7, 1.3, -.9]];
const VS = `
uniform vec3 uD, uX, uY; uniform float uR, uLado; varying vec2 p;
void main() { p = position.xy * uLado; vec3 d = normalize(uD + (uX * p.x + uY * p.y) * uR); vec4 q = projectionMatrix * vec4(mat3(modelViewMatrix) * d * 100.0, 1.0); gl_Position = vec4(q.xy, q.w * 0.999975, q.w); }`;
const FS = `precision highp float;
uniform sampler2D tRuido; uniform vec3 uD, uX, uY, uPolo, uSol; uniform vec4 uCara[${CARA.length}]; uniform float uR, uQue, uVer, uGiro, uDia; varying vec2 p;
float ru(vec2 p) { vec2 i = floor(p), f = p - i; f = f * f * (3.0 - 2.0 * f); vec4 c = texture2D(tRuido, (i - 64.0 * floor(i / 64.0) + 0.5) / 64.0); return mix(mix(c.r, c.g, f.x), mix(c.b, c.a, f.x), f.y); }
float r3(vec3 b) { return (ru(b.xy + 5.0) + ru(b.yz + 21.0) + ru(b.zx + 43.0)) / 3.0; }
float franja(float x, float c, float a) { return smoothstep(a, a * 0.55, abs(x - c)); }
// los anillos: C apenas, B brillante, la división de Cassini, A
float anillo(float r) { float a = 0.16 * smoothstep(1.23, 1.27, r) * smoothstep(1.54, 1.52, r) + 0.95 * smoothstep(1.52, 1.55, r) * smoothstep(1.96, 1.94, r) + 0.62 * smoothstep(2.02, 2.04, r) * smoothstep(2.28, 2.26, r) + 0.06 * step(1.95, r) * step(r, 2.03); return a * (0.82 + 0.18 * ru(vec2(r * 46.0, 3.0))) * (1.0 - 0.5 * smoothstep(0.012, 0.0, abs(r - 2.214))); }
void main() {
  vec3 W = -uD; float q = dot(p, p), pix = 0.0009 / uR, z = sqrt(max(0.0, 1.0 - q)), cuerpo = smoothstep(1.0 + pix, 1.0 - pix, sqrt(q)); vec3 n = uX * p.x + uY * p.y + W * z, col = vec3(0.0);
  if (cuerpo > 0.0) {
    vec3 E = cross(uPolo, uX); float la = dot(n, uPolo), x = dot(n, uX), y = dot(n, E), c = cos(uGiro), s = sin(uGiro); vec3 b = vec3(c * x - s * y, s * x + c * y, la);
    float g = dot(n, uSol), borde = 0.55 + 0.45 * z;
    if (uQue > 7.5) {   // Plutón: ocre, el ecuador oscuro y el corazón claro
      float m = r3(b * 3.4) * 0.6 + r3(b * 9.0) * 0.4; col = mix(vec3(0.80, 0.69, 0.56), vec3(0.30, 0.20, 0.15), smoothstep(0.46, 0.60, m + 0.10) * smoothstep(0.42, 0.10, abs(la + 0.12)) * 0.9) * (0.85 + 0.35 * m);
      vec2 h = vec2(b.y, la - 0.30) / 0.46; h.y += 0.10; float co = pow(max(0.0, h.x * h.x + h.y * h.y - 0.55), 3.0) * 6.0 - h.x * h.x * h.y * h.y * h.y * 3.0; if (b.x > 0.0) col = mix(col, vec3(0.95, 0.89, 0.80), smoothstep(0.06, -0.01, co - 0.02 - 0.05 * (m - 0.5)) * smoothstep(1.3, 0.9, length(h))); col = mix(col, vec3(0.86, 0.76, 0.62), smoothstep(0.75, 0.95, la)); g = pow(max(0.0, g), 0.7);
    } else if (uQue > 6.5) {   // Neptuno: azul, franjas apenas y unas pocas nubes blancas
      vec3 v = vec3(b.xy * 2.6, la * 11.0); float tu = (ru(v.xz + 7.0) + ru(v.yz + 29.0)) * 0.5 - 0.5, nu = (ru(vec2(b.y * 5.0 + 9.0, la * 34.0)) + ru(vec2(b.x * 5.0 + 31.0, la * 34.0 + 5.0))) * 0.5; col = mix(vec3(0.42, 0.60, 0.88), vec3(0.33, 0.49, 0.80), 0.5 + 0.35 * sin(la * 13.0 + 1.6 * tu)); col += vec3(0.50, 0.46, 0.38) * smoothstep(0.68, 0.84, nu) * smoothstep(0.75, 0.45, abs(la)); g = pow(max(0.0, g), 0.85) * borde;
    } else if (uQue > 5.5) { col = mix(vec3(0.64, 0.85, 0.89), vec3(0.80, 0.93, 0.93), smoothstep(0.35, 0.95, abs(la))) * (0.985 + 0.03 * sin(la * 17.0)); g = pow(max(0.0, g), 0.85) * borde;   // Urano: casi liso, los polos más claros
    } else if (uQue > 4.5) {   // la Luna: x = su este, y = hacia la Tierra, z = su norte
      vec3 m = vec3(x, -y, la); float fi = r3(m * 7.0) - 0.5, gr = r3(m * 23.0) - 0.5, junta = 0.0, claro = 0.0;
      vec3 mm = normalize(m + 0.34 * (vec3(r3(m * 3.1 + 3.0), r3(m * 3.1 + 13.0), r3(m * 3.1 + 27.0)) - 0.5) + 0.13 * (vec3(r3(m * 9.0 + 2.0), r3(m * 9.0 + 17.0), r3(m * 9.0 + 31.0)) - 0.5));   // orillas irregulares
      for (int i = 0; i < ${CARA.length}; i++) { vec4 c = uCara[i]; float ra = length(c.xyz); vec3 e = c.xyz / ra; if (c.w > 0.0) junta += c.w * smoothstep(1.45, 0.55, acos(clamp(dot(mm, e), -1.0, 1.0)) / ra);   // los que están cerca se unen
        else { float a = acos(clamp(dot(m, e), -1.0, 1.0)) / ra; if (a < 14.0) { vec3 u = normalize(cross(vec3(0.0, 0.0, 1.0), e)); float an = atan(dot(m, cross(e, u)), dot(m, u)); claro = max(claro, -c.w * (smoothstep(1.2, 0.7, a) * 0.8 + 0.75 * smoothstep(14.0, 1.0, a) * smoothstep(0.50, 0.78, ru(vec2(an * 5.0 + 20.0, ra * 90.0 + a * 0.12))))); } } }
      float mar = smoothstep(0.34, 0.66, junta + 0.35 * fi), cr = smoothstep(0.60, 0.70, r3(m * 11.0 + 7.0)) * (1.0 - mar); col = mix(vec3(0.86, 0.84, 0.79), vec3(0.45, 0.45, 0.46), mar * (0.80 + 0.5 * fi)) * (0.96 + 0.30 * fi + 0.26 * gr * (1.0 - 0.5 * mar)) - 0.07 * cr; col = mix(col, vec3(1.0, 0.98, 0.94), claro * 0.55);
      g = pow(max(0.0, g), 0.45);
    } else if (uQue > 2.5) {
      vec3 v = vec3(b.xy * 3.6, la * 15.0); float tu = (ru(v.xz + 7.0) + ru(v.yz + 29.0)) * 0.5 - 0.5, fi = (ru(v.xz * 3.1 + 11.0) + ru(v.yz * 3.1 + 37.0)) * 0.5 - 0.5;
      if (uQue < 3.5) {
        float l = la + 0.075 * tu + 0.022 * fi, k = 0.95 * franja(l, 0.21, 0.10) + 0.85 * franja(l, -0.24, 0.13) + 0.45 * franja(l, 0.47, 0.055) + 0.40 * franja(l, -0.51, 0.06) + 0.25 * franja(l, 0.0, 0.025);
        col = mix(vec3(0.93, 0.88, 0.78), vec3(0.66, 0.42, 0.27), clamp(k * (0.85 + 0.9 * fi), 0.0, 1.0)); col = mix(col, vec3(0.58, 0.55, 0.53), smoothstep(0.62, 0.95, abs(la)) * 0.75);
        vec2 m = vec2(b.y, la + 0.375) / vec2(0.19, 0.105); float d = length(m) + 0.12 * fi; if (b.x > 0.0) col = mix(mix(col, vec3(0.92, 0.87, 0.78), smoothstep(1.35, 1.05, d)), vec3(0.76, 0.33, 0.20) * (0.9 + 0.15 * sin(d * 9.0)), smoothstep(1.02, 0.86, d));   // la gran mancha roja
      } else { float l = la + 0.03 * tu; col = mix(vec3(0.93, 0.83, 0.60), vec3(0.72, 0.58, 0.38), 0.5 + 0.28 * sin(l * 21.0) + 0.14 * sin(l * 47.0 + 1.0)); col = mix(col, vec3(0.62, 0.60, 0.50), smoothstep(0.72, 0.98, abs(la)) * 0.6); }
      g = pow(max(0.0, g), 0.85) * borde;
    } else if (uQue > 1.5) {
      float m = r3(b * 2.1) * 0.62 + r3(b * 5.3) * 0.26 + r3(b * 13.0) * 0.12, o = smoothstep(0.50, 0.40, m) * smoothstep(0.75, 0.35, abs(la + 0.12)); col = mix(vec3(0.80, 0.44, 0.23), vec3(0.33, 0.20, 0.15), o * 0.85) * (0.86 + 0.5 * (r3(b * 9.0) - 0.35));
      col = mix(col, vec3(0.93, 0.92, 0.90), max(smoothstep(0.955, 0.972, la + 0.05 * (m - 0.5)), smoothstep(0.975, 0.985, -la + 0.05 * (m - 0.5)))); g = pow(max(0.0, g), 0.7) * (0.8 + 0.2 * z);
    } else if (uQue > 0.5) { float m = r3(vec3(b.xy * 1.6, abs(la) * 3.4 + 0.8 * sqrt(max(0.0, 1.0 - la * la)) * b.x)); col = vec3(0.98, 0.92, 0.76) * (0.90 + 0.20 * (m - 0.5)); g = smoothstep(-0.05, 1.0, g) * borde; }
    else { float m = r3(b * 3.0) * 0.5 + r3(b * 8.0) * 0.3 + r3(b * 19.0) * 0.2, h = smoothstep(0.60, 0.72, r3(b * 6.5 + 9.0)); col = vec3(0.60, 0.56, 0.52) * (0.62 + 0.75 * m) + 0.16 * h; g = pow(max(0.0, g), 0.8); }
    if (uQue > 3.5 && uQue < 4.5) { float t = -la / (dot(uSol, uPolo) + 1e-5); if (t > 0.0) g *= 1.0 - 0.75 * anillo(length(n + uSol * t)); }   // la sombra de los anillos sobre Saturno
    col *= g * 1.12; if (uQue > 4.5 && uQue < 5.5) col += vec3(0.012, 0.015, 0.021);
  }
  float a = cuerpo;
  if (uQue > 3.5 && uQue < 4.5) {
    vec3 o = uX * p.x + uY * p.y; float w = dot(W, uPolo), wi = 1.0 / (abs(w) < 0.004 ? 0.004 * (w < 0.0 ? -1.0 : 1.0) : w), t = -dot(o, uPolo) * wi, k = 0.0; vec3 h = o + W * t;
    for (int i = 0; i < 5; i++) { vec3 m = o + uY * pix * 0.4 * (float(i) - 2.0); k += anillo(length(m - W * dot(m, uPolo) * wi)) * 0.2; }   // de canto, un punto de la pantalla abarca varios anillos: se promedian
    k *= ((t > z || q > 1.0) ? 1.0 : 1.0 - cuerpo);
    float s = dot(h, uSol), so = s < 0.0 ? smoothstep(0.98, 1.02, length(h - uSol * s)) : 1.0, lado = w * dot(uSol, uPolo) > 0.0 ? 1.0 : 0.3;   // la sombra de Saturno sobre los anillos; del lado que no recibe sol, apenas
    col = mix(col, vec3(0.88, 0.78, 0.60) * (0.03 + so * lado), k); a = max(a, k);
  }
  gl_FragColor = vec4(col * a * (1.0 - 0.45 * uDia), a * (1.0 - uDia)) * uVer;   // la luna de día: pálida, sobre el azul
}`;
export class Lupa {
  malla: any; n = ""; quiere = 0; k = 0; aumentos = 1; radio = 0; private real = 0; private U: any; private clave = "";
  constructor(E: any) {
    const v = () => ({ value: new THREE.Vector3(0, 1, 0) }); this.U = { tRuido: { value: texturaRuido() }, uD: v(), uX: v(), uY: v(), uPolo: v(), uSol: v(), uR: { value: .001 }, uLado: { value: 1.1 }, uQue: { value: 0 }, uVer: { value: 0 }, uGiro: { value: 0 }, uDia: { value: 0 }, uCara: { value: CARA.map((c) => { const a = c[0] * G, b = c[1] * G, r = c[2] * G; return new THREE.Vector4(Math.cos(b) * Math.sin(a) * r, Math.cos(b) * Math.cos(a) * r, Math.sin(b) * r, c[3]); }) } };
    this.malla = new THREE.Mesh(new THREE.PlaneBufferGeometry(2, 2), new THREE.ShaderMaterial({ vertexShader: VS, fragmentShader: FS, uniforms: this.U, transparent: true, depthTest: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.CustomBlending, blendEquation: THREE.AddEquation, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor }));
    this.malla.frustumCulled = false; this.malla.renderOrder = -56; this.malla.visible = false; this.malla.name = "lupa"; this.giro = E.t;
  }
  private giro: any;
  sirve(n: string): boolean { return !!CUERPOS[n]; }
  /** `v` = palanca × segundos. Otro planeta empieza de lejos */
  mover(n: string, v: number) { if (!CUERPOS[n]) return; if (n != this.n) { this.n = n; this.k = this.quiere = 0; this.clave = ""; } this.quiere = Math.max(0, Math.min(1, this.quiere + v * .55)); }
  soltar() { this.quiere = 0; }
  /** cada cuadro. `aca` = de la eclíptica a la dirección en el bosque · `sol` = dirección del Sol · `real` = cuánto de realista · `ver` = cuánto se ven los planetas · `luna` = su dirección, `grande` = cuánto se la agranda siempre */
  cuadro(dt: number, ms: number, clave: string, aca: (lon: number, lat: number) => number[], sol: number[], real: number, ver: number, luna: number[], grande: number, dia: number) {
    this.k += (this.quiere - this.k) * (1 - Math.exp(-Math.min(.1, Math.max(0, dt)) * 7)); if (this.k < .001 && !this.quiere) this.k = 0; const C = CUERPOS[this.n], U = this.U; if (!C || !this.k) { this.radio = 0; this.malla.visible = false; return; }
    if (clave + this.n != this.clave) {
      this.clave = clave + this.n; const L = this.n == "luna", o = L ? { lon: 0, lat: 0, lejos: 384400 / UA } : planeta(this.n, ms), T = (ms / 86400000 + 2440587.5 - 2451545) / 36525, t = sistema(ms).L[0].p, V = (a: number[]) => new THREE.Vector3(a[0], a[1], a[2]).normalize(), D = V(L ? luna : aca(o.lon, o.lat)); this.real = C.km / (o.lejos * UA);
      const a = L ? 0 : C.polo[0] * G, d = L ? 0 : C.polo[1] * G, e = 23.439 * G, x = Math.cos(d) * Math.cos(a), y = Math.cos(d) * Math.sin(a), z = Math.sin(d), P = L ? V(aca(0, 90)) : V(aca(Math.atan2(Math.cos(e) * y + Math.sin(e) * z, x) / G + 1.39697 * T, Math.asin(Math.cos(e) * z - Math.sin(e) * y) / G));
      const Y = P.clone().addScaledVector(D, -P.dot(D)).normalize(); U.uD.value.copy(D); U.uPolo.value.copy(P); U.uY.value.copy(Y); U.uX.value.crossVectors(D, Y); U.uSol.value.copy(V(sol)).multiplyScalar(Math.hypot(t[0], t[1], t[2])).addScaledVector(D, -o.lejos).normalize(); U.uQue.value = C.que; U.uLado.value = C.que == 4 ? 2.32 : 1.06;
    }
    const L = this.n == "luna", desde = L ? grande : 1; this.aumentos = desde * Math.pow(C.tope * G / this.real / desde, this.k); this.radio = this.real * this.aumentos; U.uR.value = this.radio; U.uGiro.value = this.giro.value * .03; U.uDia.value = L ? dia : 0; const x = L ? Math.min(1, this.k / .08) : Math.max(0, Math.min(1, (this.radio - .0012) / .003)); U.uVer.value = x * real * ver; this.malla.visible = U.uVer.value > .002;
  }
  /** cuánto queda del punto que se ve a ojo desnudo */
  punto(n: string): number { return n == this.n && this.k ? 1 - Math.max(0, Math.min(1, (this.radio - .0012) / .003)) : 1; }
  /** cuánto crece el dibujo del modo noche */
  crece(n: string): number { return n == this.n ? 1 + 3 * this.k : 1; }
  /** cuánto se abre alrededor del centro, para señalarlo y para poner el nombre debajo */
  borde(n: string): number { return n == this.n ? this.radio * (CUERPOS[n].que == 4 ? 1.6 : 1) : 0; }
  estado(): any { const U = this.U; return { n: this.n, k: this.k, aumentos: this.aumentos, radio: this.radio, real: this.real, luz: (1 - U.uSol.value.dot(U.uD.value)) / 2, inclina: Math.asin(-U.uPolo.value.dot(U.uD.value)) / G }; }
}
