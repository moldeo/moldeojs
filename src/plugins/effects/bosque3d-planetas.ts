import * as THREE from "three";
import { rotulo } from "./bosque3d-rotulo";
import { texturaRuido } from "./particlesfractalgpu";
/**
 * LA CAPA DEL SISTEMA SOLAR (FCA 27-dic-2026: «es una cúpula y lo que dibujamos son las texturas… cada planeta tiene su propio campo magnético y según donde mires se va a iluminar más uno que el otro»).
 * Cada planeta se dibuja UNA vez en una textura: rojo = líneas del campo, verde = la cola que arrastra el viento solar, azul = en qué punto de la línea está, alfa = el cuerpo. Después un shader la altera apenas y la enciende según cuánto se la mira.
 * Se suman todos sobre la misma cúpula. Los cinco que se ven a simple vista y, desde el 29-dic (#239), Urano, Neptuno y Plutón. Cuando dos quedan juntos (conjunción) sus campos se interfieren. El tamaño está exagerado a propósito: `planetas_tamano` = grados del centro al borde del dibujo.
 */
const G = Math.PI / 180;
/** elementos orbitales (JPL, válidos 1800–2050): semieje, excentricidad, inclinación, longitud media, perihelio, nodo; y cuánto cambian por siglo */
const TIERRA = [1.00000261, .01671123, -.00001531, 100.46457166, 102.93768193, 0, .00000562, -.00004392, -.01294668, 35999.37244981, .32327364, 0];
/* cuerpo = radio sobre el dibujo · iman = cuánto cabecea · tam = tamaño respecto de Júpiter · campo = 1 propio, 0 no tiene (sólo la cola), en el medio a parches · punto y brillo = a ojo desnudo */
export const PLANETAS: any = { 
  jupiter: { e: [5.202887, .04838624, 1.30439695, 34.39644051, 14.72847983, 100.47390909, -.00011607, -.00013253, -.00183714, 3034.74612775, .21252668, .20469106], cuerpo: .045, iman: 10, luz: [1, .62, .30], cola: [.55, .30, .95], t: 'Júpiter', tam: 1, campo: 1, bandas: 1, anillo: 0, punto: [1, .93, .80], brillo: 1 },
  mercurio: { e: [.38709927, .20563593, 7.00497902, 252.2503235, 77.45779628, 48.33076593, .00000037, .00001906, -.00594749, 149472.67411175, .16047689, -.12534081], cuerpo: .10, iman: 1, luz: [.80, .84, .90], cola: [.35, .60, .85], t: "Mercurio", tam: .38, campo: .8, bandas: 0, anillo: 0, punto: [1, .92, .82], brillo: .45 },
  venus: { e: [.72333566, .00677672, 3.39467605, 181.9790995, 131.60246718, 76.67984255, .0000039, -.00004107, -.0007889, 58517.81538729, .00268329, -.27769418], cuerpo: .085, iman: 0, luz: [1, .88, .62], cola: [.95, .55, .75], t: "Venus", tam: .62, campo: 0, bandas: .35, anillo: 0, punto: [1, .98, .90], brillo: 1.7 },
  marte: { e: [1.52371034, .0933941, 1.84969142, -4.55343205, -23.94362959, 49.55953891, .00001847, .00007882, -.00813131, 19140.30268499, .44441088, -.29257343], cuerpo: .085, iman: 0, luz: [1, .36, .20], cola: [.85, .25, .30], t: "Marte", tam: .5, campo: .4, bandas: 0, anillo: 0, punto: [1, .58, .36], brillo: .7 },
  saturno: { e: [9.53667594, .05386179, 2.48599187, 49.95424423, 92.59887831, 113.66242448, -.0012506, -.00050991, .00193609, 1222.49362201, -.41897216, -.28867794], cuerpo: .072, iman: 0, luz: [.95, .82, .50], cola: [.25, .75, .70], t: "Saturno", tam: .9, campo: 1, bandas: .7, anillo: 1, punto: [1, .90, .68], brillo: .6 },
  // los tres que no se ven a simple vista (FCA #239). Urano tiene el eje acostado y el imán a 59° de él; Neptuno, a 47°; Plutón no tiene campo conocido
  urano: { e: [19.18916464, .04725744, .77263783, 313.23810451, 170.9542763, 74.01692503, -.00196176, -.00004397, -.00242939, 428.48202785, .40805281, .04240589], cuerpo: .08, iman: 26, luz: [.55, .90, .95], cola: [.40, .55, .95], t: "Urano", tam: .55, campo: 1, bandas: .2, anillo: 0, punto: [.68, .94, 1], brillo: .34, lejano: 1 },
  neptuno: { e: [30.06992276, .00859048, 1.77004347, -55.12002969, 44.96476227, 131.78422574, .00026291, .00005105, .00035372, 218.45945325, -.32241464, -.00508664], cuerpo: .08, iman: 22, luz: [.32, .52, 1], cola: [.55, .35, .95], t: "Neptuno", tam: .52, campo: 1, bandas: .4, anillo: 0, punto: [.50, .68, 1], brillo: .26, lejano: 1 },
  pluton: { e: [39.48211675, .2488273, 17.14001206, 238.92903833, 224.06891629, 110.30393684, -.00031596, .0000517, .00004818, 145.20780515, -.04062942, -.01183482], cuerpo: .08, iman: 0, luz: [.86, .70, .56], cola: [.60, .45, .55], t: "Plutón", tam: .32, campo: 0, bandas: 0, anillo: 0, punto: [1, .86, .72], brillo: .22, lejano: 1 },
};
function orbita(q: number[], T: number): number[] {
  const [a, e, i, L, w, n] = [0, 1, 2, 3, 4, 5].map((k) => q[k] + q[k + 6] * T), M = (((L - w) % 360) + 540) % 360 - 180; let E = M * G; for (let k = 0; k < 6; k++) E -= (E - e * Math.sin(E) - M * G) / (1 - e * Math.cos(E));
  const x = a * (Math.cos(E) - e), y = a * Math.sqrt(1 - e * e) * Math.sin(E), o = (w - n) * G, c = Math.cos(o), s = Math.sin(o), C = Math.cos(n * G), S = Math.sin(n * G), I = Math.cos(i * G), J = Math.sin(i * G);
  return [(c * C - s * S * I) * x + (-s * C - c * S * I) * y, (c * S + s * C * I) * x + (-s * S + c * C * I) * y, s * J * x + c * J * y];
}
/** longitud y latitud en la eclíptica de la fecha, vistas desde la Tierra */
export function planeta(nombre: string, ms: number): { lon: number; lat: number; lejos: number } {
  const T = (ms / 86400000 + 2440587.5 - 2451545) / 36525, P = orbita(PLANETAS[nombre].e, T), E = orbita(TIERRA, T), x = P[0] - E[0], y = P[1] - E[1], z = P[2] - E[2];
  return { lon: Math.atan2(y, x) / G + 1.39697 * T, lat: Math.atan2(z, Math.hypot(x, y)) / G, lejos: Math.hypot(x, y, z) };
}
/** la Tierra y los cinco, respecto del Sol; y cómo se ve desde acá un punto cualquiera (longitud y latitud) */
export function sistema(ms: number): { L: any[]; desde: (p: number[]) => number[] } {
  const T = (ms / 86400000 + 2440587.5 - 2451545) / 36525, E = orbita(TIERRA, T), L: any[] = [{ n: "tierra", t: "la Tierra", p: E, luz: [.35, .75, 1] }]; for (const n of Object.keys(PLANETAS)) L.push({ n, t: PLANETAS[n].t, p: orbita(PLANETAS[n].e, T), luz: PLANETAS[n].luz });
  return { L, desde: (p) => { const x = p[0] - E[0], y = p[1] - E[1]; return [Math.atan2(y, x) / G + 1.39697 * T, Math.atan2(p[2] - E[2], Math.hypot(x, y)) / G]; } };
}
/** el dibujo, una sola vez. El planeta está en (-0.4, 0); el sol, a la izquierda; la cola se va a la derecha */
export const CENTRO = -.4;
export function dibujar(q: any, N = 512): any {
  const D = new Uint8Array(N * N * 4), R = q.cuerpo, parche = (x: number, y: number) => q.campo >= .7 || q.campo <= 0 ? q.campo : su(.1, .7, Math.sin(Math.atan2(y, x) * 5 + 1) * .6 + Math.sin(Math.atan2(y, x) * 3) * .5) * su(.45, .15, Math.hypot(x, y)), su = (a: number, b: number, x: number) => { const k = Math.max(0, Math.min(1, (x - a) / (b - a))); return k * k * (3 - 2 * k); };
  /** qué línea del campo pasa por acá: un imán aplastado del lado del sol y estirado del otro */
  const linea = (x: number, y: number) => { const X = x < 0 ? x * (1 + 1.1 * su(0, .5, -x)) : x / (1 + 3.4 * su(.05, 1.2, x)), r2 = X * X + y * y; return Math.log(Math.pow(r2, 1.5) / Math.max(1e-6, X * X) / R) / .34; };
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
    const x = (i + .5) / N * 2 - 1 - CENTRO, y = (j + .5) / N * 2 - 1, r = Math.hypot(x, y), k = (j * N + i) * 4, h = 2 / N, f = linea(x, y), g = Math.hypot(linea(x + h, y) - f, linea(x, y + h) - f) / h, borde = (y * y) / .30 - (x + .34), dentro = su(.05, -.10, borde), orilla = su(1, .8, Math.abs(y)) * su(1, -.1, x + CENTRO);
    const cerca = Math.abs(f - Math.round(f)) / Math.max(g, 1e-3), l = Math.exp(-Math.pow(cerca / .0045, 2)) + .28 * Math.exp(-cerca / .016), fuera = su(R * .95, R * 1.15, r), apaga = 1 / (1 + 2.2 * r) * su(420, 30, g);
    const choque = Math.exp(-Math.pow(borde / .035, 2)) * .5 + .25 * Math.exp(-Math.abs(borde) / .10), hoja = x > 0 ? Math.exp(-Math.pow(y / (.035 + .05 * x), 2)) * su(.05, .3, x) * .8 : 0;
    D[k] = 255 * Math.min(1, l * parche(x, y) * dentro * fuera * apaga * orilla); D[k + 1] = 255 * Math.min(1, (choque * .6 * su(1.5, .1, x) + hoja + .22 * dentro * su(0, .5, x)) * fuera * orilla); D[k + 2] = 255 * (Math.atan2(y, x) / Math.PI * .5 + .5); D[k + 3] = 255 * su(R * 1.03, R * .97, r);
  }
  const T = new THREE.DataTexture(D, N, N, THREE.RGBAFormat); T.magFilter = THREE.LinearFilter; T.minFilter = THREE.LinearMipmapLinearFilter; T.generateMipmaps = true; T.anisotropy = 4; T.needsUpdate = true; return T;
}
const PLANETA_VS = `
uniform vec3 uD, uCola, uVec; uniform float uTam, uEsp; varying vec2 u; varying float arriba, foco, otro;
void main() {
  vec3 A = uCola, B = cross(uD, A), d = normalize(uD + ((position.x + 0.4) * A + position.y * B) * uTam); otro = distance(d, uVec); u = position.xy; arriba = max(uEsp, smoothstep(-0.02, 0.05, d.y));
  vec3 mira = -vec3(modelViewMatrix[0][2], modelViewMatrix[1][2], modelViewMatrix[2][2]); foco = smoothstep(0.80, 0.985, dot(mira, uD));   // cuánto se lo está mirando
  vec4 q = projectionMatrix * vec4(mat3(modelViewMatrix) * d * 100.0, 1.0); gl_Position = vec4(q.xy, q.w * 0.99998, q.w);
}`;
const PLANETA_FS = `precision highp float;
uniform sampler2D tDibujo, tRuido; uniform float t, uReal, uDia, uFuerza, uCuerpo, uIman, uBandas, uAnillo, uBrillo, uJunto, uUne, uTam; uniform vec3 uLuz, uColaCol, uPunto, uVecCol; varying vec2 u; varying float arriba, foco, otro;
float ru(vec2 p) { vec2 i = floor(p), f = p - i; f = f * f * f * (f * (f * 6.0 - 15.0) + 10.0); vec4 c = texture2D(tRuido, (i - 64.0 * floor(i / 64.0) + 0.5) / 64.0); return mix(mix(c.r, c.g, f.x), mix(c.b, c.a, f.x), f.y); }
void main() {
  vec2 p = u - vec2(-0.4, 0.0); float r = length(p), lejos = smoothstep(uCuerpo, 0.7, r), a = uIman * 0.01745 * sin(t * 0.21) * (1.0 - lejos), c = cos(a), s = sin(a);   // el imán está inclinado: al girar el planeta, cabecea
  vec2 o = vec2(ru(p * 2.6 + vec2(-t * 0.16, 3.0)), ru(p * 2.6 + vec2(-t * 0.16, 40.0))) - 0.5, w = vec2(c * p.x - s * p.y, s * p.x + c * p.y) * (1.0 - 0.035 * sin(t * 0.33) * lejos) + o * 0.13 * lejos * (0.5 + 0.5 * smoothstep(-0.2, 0.9, p.x));
  vec4 T = texture2D(tDibujo, (w + vec2(-0.4, 0.0)) * 0.5 + 0.5); float aceite = ru(p * 3.2 + vec2(-t * 0.13, 11.0)) * 0.65 + ru(p * 7.0 + vec2(-t * 0.22, 27.0)) * 0.35;
  float pulso = 0.75 + 0.5 * smoothstep(0.7, 1.0, sin(abs(T.b - 0.5) * 38.0 - t * 0.9));   // algo baja por las líneas hacia los polos
  vec3 col = T.r * pulso * mix(uLuz, mix(vec3(0.30, 0.85, 0.95), uColaCol, smoothstep(0.35, 0.65, aceite)), smoothstep(0.06, 0.55, r)) + T.g * mix(uColaCol, mix(vec3(0.95, 0.35, 0.60), uLuz, smoothstep(0.55, 0.7, aceite)), smoothstep(0.3, 0.6, aceite)) * (0.35 + 0.9 * aceite);
  // conjunción: las ondas de uno chocan con las del otro; donde coinciden se encienden con el color de los dos, donde no, se apagan
  float dos = sin(r * uTam * 95.0 - t * 0.7) * sin(otro * 95.0 - t * 0.7), roce = uJunto * smoothstep(0.55, 0.05, otro) * smoothstep(1.0, 0.45, r);
  col = col * (1.0 + 1.1 * roce * dos) + roce * smoothstep(0.35, 1.0, dos) * mix(uLuz, uVecCol, 0.5) * 0.30;
  // el cuerpo: bandas que giran, más claras en el borde
  vec2 b = p / uCuerpo; float q = length(b), z = sqrt(max(0.0, 1.0 - q * q)), cuerpo = smoothstep(1.03, 0.95, q), banda = 0.5 + 0.5 * sin(b.y * 15.0 + 1.6 * ru(vec2(atan(b.x, z + 0.01) * 2.0 - t * 0.12 + 20.0, b.y * 5.0 + 9.0))); banda = mix(smoothstep(0.25, 0.75, ru(b * 2.3 + vec2(-t * 0.05 + 5.0, 21.0))), banda, uBandas);
  vec2 an = mat2(0.94, -0.34, 0.34, 0.94) * b; float ra = length(vec2(an.x, an.y * 3.1)), aro = uAnillo * smoothstep(1.30, 1.42, ra) * smoothstep(2.45, 2.30, ra) * (0.55 + 0.45 * sin(ra * 21.0)) * (1.0 - 0.85 * smoothstep(0.05, 0.0, abs(ra - 2.0))) * (an.y > 0.0 ? 1.0 - cuerpo : 1.0);
  float e = 0.16 + 1.0 * max(foco, 0.6 * uUne); col = col * e * (1.0 - cuerpo) + cuerpo * uLuz * (0.35 + 0.65 * banda) * (0.35 + 0.65 * z) * (0.45 + 0.55 * foco) + exp(-abs(q - 1.0) * 5.0) * uLuz * 0.35 * e; col = mix(col, uLuz * vec3(1.0, 0.96, 0.9) * (0.35 + 0.65 * foco), aro * 0.85);
  // a ojo desnudo: del tamaño de verdad no llegan a un punto de la pantalla. Un punto que se distingue por su brillo y su color, y titila apenas (FCA #233)
  float tit = 0.72 + 0.56 * ru(vec2(t * 4.3, uCuerpo * 700.0 + uBrillo * 90.0));
  col = mix(col, uPunto * uBrillo * tit * (exp(-r * r * uTam * uTam * 330000.0) * 1.7 + 0.07 * exp(-r * uTam * 260.0)) * (1.0 - uDia), uReal);
  gl_FragColor = vec4(col * arriba * uFuerza, 1.0);
}`;
/** cuánto se salió del aire, de 0 a 1: ahí no hay horizonte, se ve también lo de abajo. Uno solo para todo el cielo */
export const ESPACIO = { value: 0 };
const NOMBRE_VS = `
uniform vec3 uD; uniform float uAlto, uAncho, uBaja, uEsp, uSi; varying vec2 u; varying float ve;
void main() {
  vec3 X = normalize(cross(uD, vec3(modelMatrix[0][1], modelMatrix[1][1], modelMatrix[2][1])) + vec3(1e-5, 0.0, 0.0)), Y = cross(X, uD), d = normalize(uD + X * position.x * uAlto * uAncho + Y * (position.y * uAlto - uBaja)), mira = -vec3(modelViewMatrix[0][2], modelViewMatrix[1][2], modelViewMatrix[2][2]);
  u = uv; ve = max(uSi, smoothstep(0.975, 0.993, dot(mira, uD))) * max(uEsp, smoothstep(-0.01, 0.02, uD.y)); vec4 q = projectionMatrix * vec4(mat3(modelViewMatrix) * d * 100.0, 1.0); gl_Position = vec4(q.xy, q.w * 0.99997, q.w);
}`;
/** `D` queda fuera de lo que puede verse mirando hacia `f`, contando su tamaño `k` (tangente). Con margen: la vista de un casco llega a unos 65° en la esquina */
export const fueraDeVista = (D: any, f: any, k: number) => D.dot(f) / Math.max(1e-6, D.length()) < Math.cos(Math.min(3.1, 1.31 + Math.atan(k)));
/** el nombre de lo que se está mirando, justo debajo (FCA #194: «no sé qué planetas están viendo») */
export class Nombre {
  malla: any; private U: any = { uEsp: ESPACIO, uSi: { value: 0 }, uD: { value: new THREE.Vector3(0, -1, 0) }, uAlto: { value: .016 }, uAncho: { value: 1 }, uBaja: { value: .06 }, uVer: { value: 1 }, m: { value: null } }; private dice = "";
  constructor() {
    this.malla = new THREE.Mesh(new THREE.PlaneBufferGeometry(2, 2), new THREE.ShaderMaterial({ vertexShader: NOMBRE_VS, fragmentShader: "precision highp float;uniform sampler2D m;uniform float uVer;varying vec2 u;varying float ve;void main(){vec4 c=texture2D(m,u);gl_FragColor=vec4(c.rgb,c.a*ve*uVer);}", uniforms: this.U, transparent: true, depthTest: true, depthWrite: false, side: THREE.DoubleSide }));
    this.malla.frustumCulled = false; this.malla.renderOrder = -58; this.malla.visible = false; this.malla.name = "nombre";
  }
  /** el sombreador lo apaga a más de 13° de donde se mira (0,975): ahí no se dibuja */
  saltear(f: any) { if (this.malla.visible && this.U.uSi.value <= .001 && this.U.uD.value.dot(f) / Math.max(1e-6, this.U.uD.value.length()) < .95) this.malla.visible = false; }
  /** `siempre` = cuánto se lee aunque no se lo mire de frente */
  poner(texto: string, dir: number[], baja: number, ver: number, siempre = 0) {
    this.U.uSi.value = siempre;
    this.malla.visible = ver > .01 && (dir[1] > 0 || ESPACIO.value > .01); if (!this.malla.visible) return; this.U.uD.value.fromArray(dir); this.U.uBaja.value = baja; this.U.uVer.value = ver; if (texto == this.dice) return; this.dice = texto;
    const cv = document.createElement("canvas"), c = cv.getContext("2d"), f = "600 44px system-ui, 'DejaVu Sans', sans-serif"; c.font = f; cv.width = Math.ceil(c.measureText(texto).width) + 24; cv.height = 68; c.font = f; c.textBaseline = "middle"; c.lineWidth = 9; c.strokeStyle = "rgba(4,7,11,.8)"; c.strokeText(texto, 12, 34); c.fillStyle = "#f2ead6"; c.fillText(texto, 12, 34);
    if (this.U.m.value) this.U.m.value.dispose(); const t = this.U.m.value = rotulo(cv); this.U.uAncho.value = cv.width / cv.height;
  }
}
export class Planetas {
  grupo = new THREE.Group(); private L: any[] = [];
  constructor(E: any) {
    this.grupo.name = "planetas"; for (const n of Object.keys(PLANETAS)) {
      const q = PLANETAS[n], v = (a: number[]) => ({ value: new THREE.Vector3(a[0], a[1], a[2]) }), U: any = { uD: v([0, 1, 0]), uCola: v([1, 0, 0]), uTam: { value: .3 }, t: E.t, tDibujo: { value: null }, tRuido: { value: texturaRuido() }, uReal: { value: 0 }, uDia: { value: 0 }, uFuerza: { value: 1 }, uCuerpo: { value: q.cuerpo }, uIman: { value: q.iman }, uLuz: v(q.luz), uColaCol: v(q.cola), uPunto: v(q.punto), uBrillo: { value: q.brillo }, uBandas: { value: q.bandas }, uAnillo: { value: q.anillo }, uVec: v([0, -1, 0]), uVecCol: v([0, 0, 0]), uJunto: { value: 0 }, uUne: { value: 0 } };
      const m = new THREE.Mesh(new THREE.PlaneBufferGeometry(2, 2, 16, 16), new THREE.ShaderMaterial({ vertexShader: PLANETA_VS, fragmentShader: PLANETA_FS, uniforms: Object.assign(U, { uEsp: ESPACIO }), transparent: true, depthTest: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide }));
      m.frustumCulled = false; m.renderOrder = -59; m.name = n; m.visible = false; this.grupo.add(m); this.L.push({ n, m, U, q });
    }
  }
  /** cuando cambia el momento o el lugar: hacia dónde está cada uno. `donde` = de la eclíptica a la dirección en el bosque */
  poner(ms: number, sol: number[], donde: (lon: number, lat: number) => number[]) {
    const S = new THREE.Vector3().fromArray(sol); for (const o of this.L) { const p = planeta(o.n, ms); o.dir = donde(p.lon, p.lat); o.U.uD.value.fromArray(o.dir); const D = o.U.uD.value, A = o.U.uCola.value.copy(S).addScaledVector(D, -S.dot(D)).negate(); if (A.length() < 1e-4) A.set(0, 1, 0).addScaledVector(D, -D.y); A.normalize(); }
    for (const o of this.L) { let c = -2, x: any = null; for (const z of this.L) if (z !== o) { const k = o.U.uD.value.dot(z.U.uD.value); if (k > c) { c = k; x = z; } } o.U.uVec.value.copy(x.U.uD.value); o.U.uVecCol.value.fromArray(x.q.luz); const k = Math.max(0, Math.min(1, (25 - Math.acos(Math.min(1, c)) / G) / 17)); o.U.uJunto.value = k * k * (3 - 2 * k); o.junto = k > 0 ? x.n : ""; }
  }
  cuadro(fuerza: number, tam: number, real: number, dia: number, lupa: any) {
    let uno = false; for (const o of this.L) { const U = o.U; o.m.visible = fuerza > .001 && !!o.dir && (o.dir[1] > -.5 || ESPACIO.value > .001); if (fuerza <= .001) continue;   /* en el espacio no hay horizonte: se ven todos (FCA #226) */ if (!U.tDibujo.value) { if (uno) { o.m.visible = false; continue; } uno = true; U.tDibujo.value = dibujar(o.q, o.q.tam < .7 ? 256 : 512); }   // un dibujo por cuadro: sin tirón
      if (!o.m.visible) continue; U.uFuerza.value = fuerza * (1 - real * (1 - lupa.punto(o.n))); U.uTam.value = Math.tan(Math.max(2, Math.min(45, tam)) * G) * o.q.tam * lupa.crece(o.n); U.uReal.value = real; U.uDia.value = dia; }
  }
  /** no se manda a la placa el que queda a la espalda o entero bajo el horizonte. `f` = hacia dónde se mira, en el cielo */
  saltear(f: any) { for (const o of this.L) if (o.m.visible) { const D = o.U.uD.value, k = o.U.uTam.value * 1.8; if (fueraDeVista(D, f, k) || ESPACIO.value < .001 && D.y + k < -.03) o.m.visible = false; } }
  /** el que está conectado con otro se enciende aunque no se lo mire (bosque3d-espiral.ts) */
  unir(k: (n: string) => number) { for (const o of this.L) o.U.uUne.value = k(o.n); }
  estado() { return this.L.map((o) => ({ n: o.n, t: o.q.t, dir: o.dir, visible: o.m.visible, junto: o.junto, baja: o.U.uTam.value * o.q.cuerpo * (o.q.anillo ? 1.5 : 1) })); }
}
