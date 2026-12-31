import * as THREE from "three";
/**
 * LAS NUBES SON UNA CAPA DEL PLANETA (FCA 28-dic-2026, #234: que no desaparezcan al subir; una capa alrededor del planeta, que se atraviesa).
 *  · desde abajo, la cúpula de siempre (bosque3d-nubes.ts): se abre a medida que uno se acerca · `nubes_alto` metros: se cruza, y por un momento todo es niebla · desde arriba, esta esfera: gira con el planeta y la alumbra el mismo sol.
 * El bosque está agrandado al lado del planeta, y las nubes también: al alejarse, la capa se arrima al suelo. Sólo en realista, y sólo al volar: en el suelo no existe.
 */
const SU = (a: number, b: number, x: number) => { const k = Math.max(0, Math.min(1, (x - a) / (b - a))); return k * k * (3 - 2 * k); };
const VS = "varying vec3 p;void main(){p=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}";
const FS = `precision highp float; uniform sampler2D tNubes; uniform vec3 uSol, uOjo; uniform float uNubes, uSopla, uVer, uR, uVol, uRad, uVelo; uniform sampler2D tMapa; uniform mat3 uCarta; uniform vec4 uCorre; varying vec3 p; vec3 b;
vec4 T(vec3 q) { return texture2D(tNubes, q.zy) * b.x + texture2D(tNubes, q.xz + 0.31) * b.y + texture2D(tNubes, q.xy + 0.67) * b.z; }
// el mismo vapor que se ve de cerca, repartido sobre el planeta: dos hojas, una con centro donde se cruzó la capa y otra del lado opuesto
vec4 hoja(vec3 m) { float a = acos(clamp(m.y, -1.0, 1.0)); vec2 x = m.xz * (a / max(sin(a), 0.001)) * uRad; return texture2D(tMapa, (vec2(uCorre.z * x.x - uCorre.w * x.y, uCorre.w * x.x + uCorre.z * x.y) + uCorre.xy) / 9.0, 1.0 + 2.4 * uVelo); }   // desde lejos, el vapor más blando
void main() {
  vec3 n = normalize(p), o = vec3(uSopla * 0.40, 0.0, uSopla * 0.16); b = n * n; b *= b; b /= b.x + b.y + b.z;
  vec4 g = T(n * 0.55 + o), m = T(n * 1.9 + o * 1.7 + 0.05 * (g.rga - 0.5)); vec4 h = T(n * 6.0 + o * 3.0 + 0.04 * (m.rga - 0.5)); float f = 0.6 * h.r + 0.4 * T(n * 21.0 + o * 5.0).g, x = 0.46 * m.r + 0.22 * g.r + 0.32 * f + 0.50 * (g.a - 0.5), corte = 0.86 - 0.42 * uNubes, a = smoothstep(corte - 0.02, corte + 0.17, x);
  vec3 m3 = uCarta * n; vec4 vap = vec4(0.0); if (uVol > 0.5) { float w = smoothstep(-0.35, 0.05, m3.y), lejos = smoothstep(0.80, 0.30, m3.y); if (w > 0.001) vap += w * hoja(m3); if (w < 0.999) vap += (1.0 - w) * hoja(vec3(m3.x, -m3.y, m3.z)); float ve = 0.62 * a * uVelo; a = 0.95 * smoothstep(0.04, 0.95, vap.r * (1.22 + 0.25 * uVelo) - (0.50 + 0.25 * uVelo) * (1.0 - f) * (1.15 - 0.75 * vap.r) - lejos * 0.6 * (0.55 - g.a)); a += (1.0 - a) * ve; }
  if (a < 0.004) discard;
  float s = dot(n, uSol), dia = smoothstep(-0.10, 0.22, s), oc = exp(-pow((s - 0.02) / 0.14, 2.0)), otro = T((n + uSol * 0.035) * 1.9 + o * 1.7 + 0.05 * (g.rga - 0.5)).r, cara = uVol > 0.5 ? clamp(0.25 + 0.75 * vap.g + (f - 0.5) * 0.7, 0.0, 1.0) : clamp(0.62 + (m.r - otro) * 2.6 + (f - 0.5) * 0.9, 0.0, 1.0);   // mirando un poco hacia el sol se sabe qué lado está en sombra
  vec3 col = mix(vec3(0.020, 0.026, 0.042), mix(vec3(0.42, 0.50, 0.62), vec3(1.12, 1.09, 1.03), cara), dia) + oc * vec3(0.34, 0.13, 0.05) * cara;
  vec3 V = normalize(uOjo - n * uR); a *= smoothstep(0.0, 0.22, dot(n, V)) * uVer; gl_FragColor = vec4(col * a, a);   // en el borde del planeta se pierde en el aire
}`;
const NVS = "varying vec3 d;void main(){vec3 v=vec3((position.x+projectionMatrix[2][0])/projectionMatrix[0][0],(position.y+projectionMatrix[2][1])/projectionMatrix[1][1],-1.);d=v*mat3(viewMatrix);gl_Position=vec4(position.xy,0.,1.);}";
const NFS = "precision highp float;uniform sampler2D tNubes;uniform float k,s;uniform vec3 c;varying vec3 d;void main(){vec3 q=normalize(d);float n=texture2D(tNubes,q.xz*.22+vec2(s,q.y*.2)).r*.6+texture2D(tNubes,q.zy*.31+vec2(q.x*.2,s*1.7)).r*.4,a=clamp(k*1.75-(1.-n)*.75,0.,1.)*min(1.,k*4.);gl_FragColor=vec4(c*(.86+.28*n+.10*q.y)*a,a);}";
export class Capa {
  malla: any; niebla: any; /** a cuántos metros sobre el bosque está ahora */ alto = 0; private U: any = { tNubes: { value: null }, uSol: { value: new THREE.Vector3(0, 1, 0) }, uOjo: { value: new THREE.Vector3() }, uNubes: { value: 0 }, uSopla: { value: 0 }, uVer: { value: 0 }, uR: { value: 1 }, uVol: { value: 0 }, uRad: { value: 1 }, uVelo: { value: 0 }, tMapa: { value: null }, uCarta: { value: new THREE.Matrix3() }, uCorre: { value: new THREE.Vector4(0, 0, 1, 0) } }; /** el centro de la hoja, en el planeta: desde el espacio no se mueve */ private fija = false; private c0 = new THREE.Vector2(); private g0 = 0; private N: any = { tNubes: this.U.tNubes, k: { value: 0 }, s: this.U.uSopla, c: { value: new THREE.Vector3() } };
  constructor() {
    const m = (v: string, f: string, u: any, x: any) => new THREE.ShaderMaterial(Object.assign({ vertexShader: v, fragmentShader: f, uniforms: u, transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendEquation: THREE.AddEquation, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor }, x));
    this.malla = new THREE.Mesh(new THREE.SphereBufferGeometry(1, 96, 64), m(VS, FS, this.U, { depthTest: true })); this.malla.renderOrder = 19.3; this.malla.name = "capa";
    this.niebla = new THREE.Mesh(new THREE.PlaneBufferGeometry(2, 2), m(NVS, NFS, this.N, { depthTest: false, side: THREE.DoubleSide })); this.niebla.renderOrder = 29; this.niebla.name = "niebla"; for (const x of [this.malla, this.niebla]) { x.frustumCulled = false; x.visible = false; }
  }
  /** cada cuadro que se vuela. `al` = altura · `hc` = a cuántos metros están las nubes · `RP`, `su` = radio del planeta y del suelo · `o` = el ojo, en radios · `C` = uniformes del cielo */
  cuadro(S: any, grupo: any, al: number, hc: number, RP: number, su: number, o: any, sol: any, C: any, T: any = null, V: any = null, he = 0) {
    const vol = C.uVol.value;   // con volumen, de cerca las pone el manto: ésta es la vista de lejos
    const re = C.uReal.value * C.uVer.value, si = !!C.tNubes.value && C.uNubes.value > .01 && re > .001; if (this.malla.parent != grupo) grupo.add(this.malla); if (this.niebla.parent != S) S.add(this.niebla);
    const q = si ? Math.max(0, 1 - Math.abs(al - hc) / 13) : 0, k = q * q * (3 - 2 * q) * re * (1 - vol); this.niebla.visible = k > .003; this.malla.visible = si && al > (vol > .99 ? 100 : hc); if (!si) { this.fija = false; return; }
    this.U.tNubes.value = C.tNubes.value; this.U.uSopla.value = C.uSopla.value; this.U.uNubes.value = C.uNubes.value; this.N.k.value = k; const d = C.uDia.value, oc = C.uOcaso.value; this.N.c.value.set(.035 + .60 * d + .22 * oc, .045 + .68 * d + .10 * oc, .070 + .76 * d + .06 * oc);
    this.alto = hc + (Math.max(.045, 1.175 - su) * RP - hc) * SU(hc, 175, al); this.U.uVer.value = re * ((1 - vol) * SU(hc, hc + 6, al) + vol * SU(102, 126, al)); if (V && V.mapa && vol > .99) this.carta(grupo, o, T, V, al, RP, he, C); else this.U.uVol.value = 0; if (this.U.uVol.value) this.alto = he * 1.2; this.U.uSol.value = sol; this.U.uOjo.value.copy(o); this.U.uR.value = su + this.alto / RP; this.malla.scale.setScalar(this.U.uR.value);
  }
  /** dónde va cada nube: hasta los 150 m la hoja acompaña a la persona, igual que el manto; más arriba queda quieta en el planeta. Al volver a bajar, el manto toma las nubes que hay ahí */
  private carta(grupo: any, o: any, T: any, V: any, al: number, RP: number, he: number, C: any) {
    const U = this.U, q = grupo.quaternion.clone().inverse().multiply(T), ex = new THREE.Vector3(1, 0, 0).applyQuaternion(q), ey = o.clone().normalize(), ez = new THREE.Vector3(0, 0, 1).applyQuaternion(q), M = U.uCarta.value, rad = RP / he, sx = C.uSopla.value * 5;
    if (this.fija && al < 150) { const e = M.elements, v = ey.clone().applyMatrix3(M), a = Math.acos(Math.max(-1, Math.min(1, v.y))), k = a / Math.max(.001, Math.sin(a)) * rad, c = Math.cos(this.g0), s = Math.sin(this.g0), h = ex.clone().applyMatrix3(M), x = v.x * k, z = v.z * k; if (e && v.y > -.3) { V.corre.set(this.c0.x + c * x - s * z, this.c0.y + s * x + c * z); V.giro = this.g0 + Math.atan2(h.z, h.x); } this.fija = false; }
    if (!this.fija) { M.set(ex.x, ex.y, ex.z, ey.x, ey.y, ey.z, ez.x, ez.y, ez.z); this.c0.copy(V.corre); this.g0 = V.giro; if (al >= 150) this.fija = true; }
    U.uVol.value = 1; U.uVelo.value = SU(135, 215, al); U.uRad.value = rad; U.tMapa.value = V.mapa.texture; U.uCorre.value.set(this.c0.x + sx, this.c0.y + sx * .35, Math.cos(this.g0), Math.sin(this.g0));
  }
  apagar() { this.malla.visible = this.niebla.visible = false; if (this.niebla.parent) this.niebla.parent.remove(this.niebla); }
}
/** la cúpula, vista desde más cerca: cuánto se abre y cuánto queda */
export function techo(U: any, al: number, hc: number) { U.uAbre.value = 1 / Math.max(.3, 1 - Math.max(0, al) / hc); U.uTecho.value = 1 - SU(hc - 9, hc - 2, al); }
/**
 * EL MANTO: las nubes con volumen, puestas DELANTE de las estrellas y los planetas (FCA 29-dic-2026, #235: «los píxeles se ven a través de la nube… la idea es que exista la opacidad»). Antes las dibujaba el cielo, y todo lo demás se le sumaba encima.
 * Parado en el suelo lee la cúpula; al volar, la misma nube recorrida desde esa altura: por debajo, adentro y por arriba es un solo dibujo, así que no hay salto. De más lejos sigue la esfera de arriba.
 */
const MVS = NVS.replace("gl_Position=vec4(position.xy,0.,1.);", "gl_Position=vec4(position.xy,z,1.);").replace("varying vec3 d;", "varying vec3 d;uniform float z;uniform mat3 uT;").replace("d=v*mat3(viewMatrix);", "d=uT*(v*mat3(viewMatrix));");
const MFS = `precision highp float; uniform sampler2D tCupA, tCupB, tVivA, tVivB; uniform float uCupK, uVivK, uVuela, k; varying vec3 d;
void main() {
  vec3 q = normalize(d); vec4 a = vec4(0.0), b = vec4(0.0);
  if (uVuela < 0.999 && q.y > 0.0) { vec2 c = q.xz / (1.0 + q.y) * 0.5 + 0.5; a = mix(texture2D(tCupA, c), texture2D(tCupB, c), uCupK); }
  if (uVuela > 0.001) { vec3 o = q / (abs(q.x) + abs(q.y) + abs(q.z)); vec2 c = o.xz; if (o.y < 0.0) c = (1.0 - abs(o.zx)) * vec2(o.x < 0.0 ? -1.0 : 1.0, o.z < 0.0 ? -1.0 : 1.0); c = c * 0.5 + 0.5; vec2 e = vec2(0.6, 0.0) / 640.0; b = 0.25 * (mix(texture2D(tVivA, c + e.xy), texture2D(tVivB, c + e.xy), uVivK) + mix(texture2D(tVivA, c - e.xy), texture2D(tVivB, c - e.xy), uVivK) + mix(texture2D(tVivA, c + e.yx), texture2D(tVivB, c + e.yx), uVivK) + mix(texture2D(tVivA, c - e.yx), texture2D(tVivB, c - e.yx), uVivK)); }   // cuatro lecturas: se dibuja en chico y no se tiene que ver la trama
  a = mix(a, b, uVuela) * k; if (a.a < 0.003) discard; gl_FragColor = vec4(a.rgb * 1.6, a.a);
}`;
export class Manto {
  /** a cuántos metros están ahora: al alejarse, la capa se arrima al suelo */ hc = 0; malla: any; private U: any = { tCupA: { value: null }, tCupB: { value: null }, tVivA: { value: null }, tVivB: { value: null }, uCupK: { value: 0 }, uVivK: { value: 0 }, uVuela: { value: 0 }, k: { value: 0 }, z: { value: .99999 }, uT: { value: new THREE.Matrix3() } };
  constructor() { this.malla = new THREE.Mesh(new THREE.PlaneBufferGeometry(2, 2), new THREE.ShaderMaterial({ vertexShader: MVS, fragmentShader: MFS, uniforms: this.U, transparent: true, depthTest: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.CustomBlending, blendEquation: THREE.AddEquation, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor })); this.malla.frustumCulled = false; this.malla.visible = false; this.malla.name = "manto"; }
  /** cada cuadro. `V` = las nubes de vóxeles · `C` = uniformes del cielo · `al`, `hc` = altura de la persona y de las nubes · `comba` = curva del planeta, por metro · `T` = cuánto se inclinó el mundo · `cam` */
  cuadro(R: any, S: any, V: any, C: any, visto: boolean, al: number, hc: number, comba: number, T: any, cam: any) {
    const U = this.U, k = C.uReal.value * C.uVer.value * C.uVol.value * (1 - SU(124, 148, al)); if (this.malla.parent != S) S.add(this.malla); this.malla.visible = (visto || al > 60) && k > .003 && !!C.tCupA.value; if (al <= 0 && (V.vivaB || V.alto)) V.posar(); if (!this.malla.visible) { V.alto = false; return; }
    const he = this.hc = hc * (1 - .66 * SU(hc - 2, 104, al)); if (al > 0) V.vivir(R, C, al / he, comba * he); const hay = !!V.vivaA; U.uVuela.value = hay ? SU(2, 14, al) : 0; V.alto = hay && al > 30; U.tVivA.value = hay ? V.vivaA.texture : null; U.tVivB.value = hay ? V.vivaB.texture : null; U.uVivK.value = V.vk; U.tCupA.value = C.tCupA.value; U.tCupB.value = C.tCupB.value; U.uCupK.value = C.uCupK.value; U.k.value = k;
    U.uT.value.setFromMatrix4(new THREE.Matrix4().makeRotationFromQuaternion(T.clone().inverse()));
    // debajo, detrás de los árboles; adentro y arriba, delante de todo menos de lo que se tiene a mano (la nave, los paneles)
    const n = cam.near, f = cam.far, d = 6, arriba = al > hc; this.malla.renderOrder = arriba ? 19.4 : -56.5; U.z.value = arriba ? (f + n) / (f - n) - 2 * f * n / ((f - n) * d) : .99999;
  }
}
