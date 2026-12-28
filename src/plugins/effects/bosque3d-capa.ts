import * as THREE from "three";
/**
 * LAS NUBES SON UNA CAPA DEL PLANETA (FCA 28-dic-2026, #234: que no desaparezcan al subir; una capa alrededor del planeta, que se atraviesa).
 *  · desde abajo, la cúpula de siempre (bosque3d-nubes.ts): se abre a medida que uno se acerca · `nubes_alto` metros: se cruza, y por un momento todo es niebla · desde arriba, esta esfera: gira con el planeta y la alumbra el mismo sol.
 * El bosque está agrandado al lado del planeta, y las nubes también: al alejarse, la capa se arrima al suelo. Sólo en realista, y sólo al volar: en el suelo no existe.
 */
const SU = (a: number, b: number, x: number) => { const k = Math.max(0, Math.min(1, (x - a) / (b - a))); return k * k * (3 - 2 * k); };
const VS = "varying vec3 p;void main(){p=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}";
const FS = `precision highp float; uniform sampler2D tNubes; uniform vec3 uSol, uOjo; uniform float uNubes, uSopla, uVer, uR; varying vec3 p; vec3 b;
vec4 T(vec3 q) { return texture2D(tNubes, q.zy) * b.x + texture2D(tNubes, q.xz + 0.31) * b.y + texture2D(tNubes, q.xy + 0.67) * b.z; }
void main() {
  vec3 n = normalize(p), o = vec3(uSopla * 0.03, 0.0, uSopla * 0.012); b = n * n; b *= b; b /= b.x + b.y + b.z;
  vec4 g = T(n * 0.55 + o), m = T(n * 1.9 + o * 1.7 + 0.05 * (g.rga - 0.5)); vec4 h = T(n * 6.0 + o * 3.0 + 0.04 * (m.rga - 0.5)); float f = 0.6 * h.r + 0.4 * T(n * 21.0 + o * 5.0).g, x = 0.46 * m.r + 0.22 * g.r + 0.32 * f + 0.50 * (g.a - 0.5), corte = 0.82 - 0.42 * uNubes, a = smoothstep(corte - 0.01, corte + 0.11, x);
  if (a < 0.004) discard;
  float s = dot(n, uSol), dia = smoothstep(-0.10, 0.22, s), oc = exp(-pow((s - 0.02) / 0.14, 2.0)), otro = T((n + uSol * 0.035) * 1.9 + o * 1.7 + 0.05 * (g.rga - 0.5)).r, cara = clamp(0.62 + (m.r - otro) * 2.6 + (f - 0.5) * 0.9, 0.0, 1.0);   // mirando un poco hacia el sol se sabe qué lado está en sombra
  vec3 col = mix(vec3(0.020, 0.026, 0.042), mix(vec3(0.42, 0.50, 0.62), vec3(1.12, 1.09, 1.03), cara), dia) + oc * vec3(0.34, 0.13, 0.05) * cara;
  vec3 V = normalize(uOjo - n * uR); a *= smoothstep(0.0, 0.22, dot(n, V)) * uVer; gl_FragColor = vec4(col * a, a);   // en el borde del planeta se pierde en el aire
}`;
const NVS = "varying vec3 d;void main(){vec3 v=vec3((position.x+projectionMatrix[2][0])/projectionMatrix[0][0],(position.y+projectionMatrix[2][1])/projectionMatrix[1][1],-1.);d=v*mat3(viewMatrix);gl_Position=vec4(position.xy,0.,1.);}";
const NFS = "precision highp float;uniform sampler2D tNubes;uniform float k,s;uniform vec3 c;varying vec3 d;void main(){vec3 q=normalize(d);float n=texture2D(tNubes,q.xz*.22+vec2(s,q.y*.2)).r*.6+texture2D(tNubes,q.zy*.31+vec2(q.x*.2,s*1.7)).r*.4,a=clamp(k*1.75-(1.-n)*.75,0.,1.)*min(1.,k*4.);gl_FragColor=vec4(c*(.86+.28*n+.10*q.y)*a,a);}";
export class Capa {
  malla: any; niebla: any; /** a cuántos metros sobre el bosque está ahora */ alto = 0; private U: any = { tNubes: { value: null }, uSol: { value: null }, uOjo: { value: new THREE.Vector3() }, uNubes: { value: 0 }, uSopla: { value: 0 }, uVer: { value: 0 }, uR: { value: 1 } }; private N: any = { tNubes: this.U.tNubes, k: { value: 0 }, s: this.U.uSopla, c: { value: new THREE.Vector3() } };
  constructor() {
    const m = (v: string, f: string, u: any, x: any) => new THREE.ShaderMaterial(Object.assign({ vertexShader: v, fragmentShader: f, uniforms: u, transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendEquation: THREE.AddEquation, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor }, x));
    this.malla = new THREE.Mesh(new THREE.SphereBufferGeometry(1, 96, 64), m(VS, FS, this.U, { depthTest: true })); this.malla.renderOrder = 19.3; this.malla.name = "capa";
    this.niebla = new THREE.Mesh(new THREE.PlaneBufferGeometry(2, 2), m(NVS, NFS, this.N, { depthTest: false, side: THREE.DoubleSide })); this.niebla.renderOrder = 29; this.niebla.name = "niebla"; for (const x of [this.malla, this.niebla]) { x.frustumCulled = false; x.visible = false; }
  }
  /** cada cuadro que se vuela. `al` = altura · `hc` = a cuántos metros están las nubes · `RP`, `su` = radio del planeta y del suelo · `o` = el ojo, en radios · `C` = uniformes del cielo */
  cuadro(S: any, grupo: any, al: number, hc: number, RP: number, su: number, o: any, sol: any, C: any) {
    const re = C.uReal.value * C.uVer.value, si = !!C.tNubes.value && C.uNubes.value > .01 && re > .001; if (this.malla.parent != grupo) grupo.add(this.malla); if (this.niebla.parent != S) S.add(this.niebla);
    const q = si ? Math.max(0, 1 - Math.abs(al - hc) / 13) : 0, k = q * q * (3 - 2 * q) * re; this.niebla.visible = k > .003; this.malla.visible = si && al > hc; if (!si) return;
    this.U.tNubes.value = C.tNubes.value; this.U.uSopla.value = C.uSopla.value; this.U.uNubes.value = C.uNubes.value; this.N.k.value = k; const d = C.uDia.value, oc = C.uOcaso.value; this.N.c.value.set(.035 + .60 * d + .22 * oc, .045 + .68 * d + .10 * oc, .070 + .76 * d + .06 * oc);
    this.alto = hc + (Math.max(.05, 1.19 - su) * RP - hc) * SU(hc, 175, al); this.U.uVer.value = re * SU(hc, hc + 6, al); this.U.uSol.value = sol; this.U.uOjo.value.copy(o); this.U.uR.value = su + this.alto / RP; this.malla.scale.setScalar(this.U.uR.value);
  }
  apagar() { this.malla.visible = this.niebla.visible = false; if (this.niebla.parent) this.niebla.parent.remove(this.niebla); }
}
/** la cúpula, vista desde más cerca: cuánto se abre y cuánto queda */
export function techo(U: any, al: number, hc: number) { U.uAbre.value = 1 / Math.max(.3, 1 - Math.max(0, al) / hc); U.uTecho.value = 1 - SU(hc - 9, hc - 2, al); }
