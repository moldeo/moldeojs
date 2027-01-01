import * as THREE from "three";
import { texturaRuido } from "./particlesfractalgpu";
import { ESPACIO, PLANETAS, fueraDeVista } from "./bosque3d-planetas";
/**
 * EL SOL DEL MODO FLUJO (FCA 28-dic-2026, #227: «el símbolo del sol en la astrología, que es un círculo con un punto en el centro… que por lo menos se vean las líneas del sol… influenciado por el campo magnético de todos los planetas»).
 * Un círculo, un punto, la corona y las líneas de su campo. Las líneas se dibujan UNA vez en una textura (las de un imán); el shader las estira hacia donde está cada planeta y las tiñe con su color: del lado donde hay más planetas, el campo se abre más.
 * Que los planetas estiren el campo es ilustrativo: de verdad es el Sol el que manda, y los que están cerca del plano reciben su viento. En el realista no se dibuja: ahí está el disco del cielo.
 */
const R = .11, N = 512;
function lineas(): any {
  const D = new Uint8Array(N * N * 4), su = (a: number, b: number, x: number) => { const k = Math.max(0, Math.min(1, (x - a) / (b - a))); return k * k * (3 - 2 * k); }, f = (x: number, y: number) => Math.log(Math.pow(x * x + y * y, 1.5) / Math.max(1e-6, x * x) / R) / .36;
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) { const x = (i + .5) / N * 2 - 1, y = (j + .5) / N * 2 - 1, h = 2 / N, v = f(x, y), g = Math.hypot(f(x + h, y) - v, f(x, y + h) - v) / h, c = Math.abs(v - Math.round(v)) / Math.max(g, 1e-3), k = (j * N + i) * 4; D[k] = 255 * Math.min(1, (Math.exp(-Math.pow(c / .0042, 2)) + .26 * Math.exp(-c / .014)) * su(400, 40, g)); D[k + 1] = 255 * (Math.atan2(Math.abs(y), Math.abs(x)) / Math.PI * 2); D[k + 2] = 0; D[k + 3] = 255; }
  const T = new THREE.DataTexture(D, N, N, THREE.RGBAFormat); T.magFilter = THREE.LinearFilter; T.minFilter = THREE.LinearMipmapLinearFilter; T.generateMipmaps = true; T.anisotropy = 4; T.needsUpdate = true; return T;
}
const VS = `
uniform vec3 uD, uA, uB; uniform float uTam, uEsp; varying vec2 u; varying float arriba;
void main() { vec3 d = normalize(uD + (position.x * uA + position.y * uB) * uTam); u = position.xy; arriba = max(uEsp, smoothstep(-0.02, 0.05, d.y)); vec4 q = projectionMatrix * vec4(mat3(modelViewMatrix) * d * 100.0, 1.0); gl_Position = vec4(q.xy, q.w * 0.999982, q.w); }`;
const FS = `precision highp float;
uniform sampler2D tLineas, tRuido; uniform float t, uFuerza; uniform vec3 uHacia[5], uTono[5]; varying vec2 u; varying float arriba;
float ru(vec2 p) { vec2 i = floor(p), f = p - i; f = f * f * (3.0 - 2.0 * f); vec4 c = texture2D(tRuido, (i - 64.0 * floor(i / 64.0) + 0.5) / 64.0); return mix(mix(c.r, c.g, f.x), mix(c.b, c.a, f.x), f.y); }
void main() {
  float r = length(u); if (r > 1.0) discard; float x = r / ${R.toFixed(2)}; vec2 e = u / max(r, 1e-4); vec3 col = vec3(0.0), oro = vec3(1.0, 0.72, 0.30);
  // cada planeta estira las líneas hacia su lado
  float tira = 0.0; vec3 tinte = vec3(0.0); for (int i = 0; i < 5; i++) { float k = max(0.0, dot(e, uHacia[i].xy)); k = k * k * k * uHacia[i].z; tira += k; tinte += uTono[i] * k; }
  float lejos = smoothstep(1.0, 4.0, x); vec2 o = vec2(ru(u * 5.0 + vec2(3.0, -t * 0.15)), ru(u * 5.0 + vec2(40.0, t * 0.13))) - 0.5, p = u / (1.0 + tira * lejos) + o * 0.05 * lejos;
  vec2 T = texture2D(tLineas, p * 0.5 + 0.5).rg; float pulso = 0.6 + 0.9 * smoothstep(0.55, 1.0, sin(T.y * 9.0 + x * 0.5 - t * 1.1)), afuera = smoothstep(1.05, 1.35, x);
  col += T.x * pulso * afuera * mix(oro, tinte / max(tira, 1e-3), clamp(tira * 1.6, 0.0, 0.8) * lejos) * exp(-x * 0.20) * 1.7 * (0.7 + tira);
  // la corona, como aceite. Se lee sobre la dirección y no sobre el ángulo: así no hay costura
  if (x < 6.0) { float a = ru(e * 2.3 + vec2(9.0, x * 0.5 - t * 0.12)) * 0.6 + ru(e * 4.7 + vec2(30.0 - t * 0.1, x * 1.1)) * 0.4; vec3 aceite = mix(vec3(1.0, 0.42, 0.12), mix(vec3(1.0, 0.85, 0.35), vec3(0.85, 0.30, 0.75), smoothstep(0.45, 0.75, a)), smoothstep(0.25, 0.6, a)); col += aceite * smoothstep(1.0, 1.25, x) * exp(-(x - 1.0) * (0.9 + 1.6 * a)) * a * 1.1; }
  // el símbolo: el círculo y el punto
  float late = 1.0 + 0.05 * sin(t * 0.8); col += vec3(1.0, 0.80, 0.36) * (smoothstep(0.13, 0.05, abs(x - 1.0)) + 0.35 * exp(-abs(x - 1.0) * 6.0)) + vec3(1.0, 0.93, 0.66) * (smoothstep(0.30 * late, 0.20 * late, x) * 1.2 + 0.35 * exp(-x * 5.0));
  gl_FragColor = vec4(col * smoothstep(1.0, 0.55, r) * arriba * uFuerza, 1.0);
}`;
/** cuántas veces el disco del realista mide el símbolo */
export const SIMBOLO = 2;
export class Sol {
  malla: any; private U: any; hacia: number[][] = [];
  constructor(E: any) {
    const v = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), n = Object.keys(PLANETAS); this.U = { uD: { value: v(0, -1) }, uA: { value: v(1) }, uB: { value: v(0, 0, 1) }, uTam: { value: .25 }, uEsp: ESPACIO, t: E.t, uFuerza: { value: 0 }, tLineas: { value: null }, tRuido: { value: texturaRuido() }, uHacia: { value: n.map(() => v(1)) }, uTono: { value: n.map((k) => v(PLANETAS[k].luz[0], PLANETAS[k].luz[1], PLANETAS[k].luz[2])) } };
    this.malla = new THREE.Mesh(new THREE.PlaneBufferGeometry(2, 2, 8, 8), new THREE.ShaderMaterial({ vertexShader: VS, fragmentShader: FS, uniforms: this.U, transparent: true, depthTest: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide })); this.malla.frustumCulled = false; this.malla.renderOrder = -58.8; this.malla.name = "sol"; this.malla.visible = false;
  }
  /** `sol` = hacia dónde está · `sigue` = un punto más adelante en la eclíptica · `P` = [dirección, a cuántas unidades astronómicas del Sol] de cada planeta */
  poner(sol: number[], sigue: number[], P: any[]) {
    const U = this.U, D = U.uD.value.fromArray(sol).normalize(), A = U.uA.value.fromArray(sigue); A.addScaledVector(D, -A.dot(D)).normalize(); const B = U.uB.value.crossVectors(D, A).normalize(), v = new THREE.Vector3(), n = Object.keys(PLANETAS);
    this.hacia = P.map((p, i) => { const q = PLANETAS[n[i]]; v.fromArray(p[0]); const x = v.dot(A), y = v.dot(B), l = Math.max(1e-5, Math.hypot(x, y)), k = 1.5 * q.tam * (.3 + .7 * q.campo) / Math.sqrt(p[1]); U.uHacia.value[i].set(x / l, y / l, k); return [x / l, y / l, k]; });
  }
  saltear(f: any) { if (this.malla.visible && fueraDeVista(this.U.uD.value, f, this.U.uTam.value * 1.8)) this.malla.visible = false; }
  cuadro(fuerza: number, radio: number) { this.malla.visible = fuerza > .001; if (!this.malla.visible) return; if (!this.U.tLineas.value) this.U.tLineas.value = lineas(); this.U.uFuerza.value = fuerza; this.U.uTam.value = radio * SIMBOLO / R; }
}
/** LAS ESTRELLAS: UNA SOLA CÚPULA, EN EL INFINITO (FCA 28-dic-2026, #228: «desaparece un campo de estrellas y aparece otro… como si yo lo atravesara»). Antes el bosque tenía la suya a 90 m y el planeta otra. No se acercan ni se alejan; giran con el cielo, y los planetas se corren delante de ellas. */
export function estrellas(azar: () => number): any {
  const P: number[] = [], B: number[] = []; for (let i = 0; i < 1800; i++) { const y = azar() * 2 - 1, a = azar() * 6.2832, q = Math.sqrt(1 - y * y); P.push(q * Math.cos(a), y, q * Math.sin(a)); B.push(Math.pow(azar(), 3)); }
  const g = new THREE.BufferGeometry(), at = (n: string, v: number[], k: number) => { const a = new THREE.BufferAttribute(new Float32Array(v), k); if (g.setAttribute) g.setAttribute(n, a); else (g as any).addAttribute(n, a); }; at("position", P, 3); at("brillo", B, 1);
  const e = new THREE.Points(g, new THREE.ShaderMaterial({ uniforms: { uEsp: ESPACIO, uVer: { value: 1 }, uCuad: { value: 0 } }, transparent: true, depthTest: true, depthWrite: false, blending: THREE.AdditiveBlending,
    vertexShader: "attribute float brillo;uniform mediump float uCuad;uniform float uEsp;varying float b;void main(){vec3 d=mat3(modelMatrix)*position;b=(.30+.70*brillo)*max(uEsp,smoothstep(0.,.10,d.y));vec4 q=projectionMatrix*vec4(mat3(viewMatrix)*d*100.,1.);gl_Position=vec4(q.xy,q.w*.999992,q.w);gl_PointSize=mix(2.4+2.6*brillo,1.5+1.7*brillo,uCuad);}",
    fragmentShader: "precision mediump float;uniform float uVer,uCuad;varying float b;void main(){vec2 c=gl_PointCoord*2.-1.;float r=max(0.,1.-dot(c,c));gl_FragColor=vec4(vec3(.56,.66,.74)*b*uVer*mix(r*r*1.7,1.,uCuad),1.);}" })); e.frustumCulled = false; e.renderOrder = -59.8; e.name = "estrellas"; return e;
}
