import * as THREE from "three";
/**
 * BANDADA: un modo más de Partículas Fractales. El comportamiento de un grupo: hormigas, abejas, pájaros (FCA, 1-ene-2027; viene de Acousmatic Flow, marzo de 2020).
 * Dice dónde está cada uno y para dónde va. Qué se dibuja ahí es otra cosa: un punto, una gota, una tela o un organismo de otro sistema, que lee `textura`.
 *
 *  tInd   (N×N)   cada individuo: x, y · para dónde va (en radianes) · a qué velocidad. La unidad es el largo de un cuerpo, y el segundo.
 *  tCerca         el CAMPO de cerca: cada uno estampa un disco con el empuje que le haría a otro puesto ahí, y cuenta 1.
 *  tLejos         el campo de lejos, más grueso: cada uno estampa para dónde va, y para dónde queda él.
 * Los discos se suman al dibujarse: leer un punto es sentir a todos los vecinos a la vez, y cada uno resta lo suyo. Nadie busca a nadie.
 *
 * Las tres reglas: SEPARARSE de los que están encima · ALINEARSE con los de alrededor · JUNTARSE con ellos. Cada una con su fuerza; 0 la apaga.
 */
const QUAD_VS = `void main() { gl_Position = vec4(position.xy, 0.0, 1.0); }`;
const AZAR = `vec3 azar(vec3 p) { p = fract(p * vec3(0.1031, 0.1030, 0.0973)); p += dot(p, p.yxz + 33.33); return fract((p.xxy + p.yxx) * p.zyx); }`;
/** lo que un individuo pone en el campo, a `d` de él */
const CERCA = `uniform float uCerca; vec4 pone(vec2 d, float a) { float l = max(length(d), 1e-4), k = max(0.0, 1.0 - l / uCerca); return vec4(d / l * k, l < uCerca ? 1.0 : 0.0, 1.0); }`;
const LEJOS = `uniform float uLejos; vec4 pone(vec2 d, float a) { float k = max(0.0, 1.0 - dot(d, d) / (uLejos * uLejos)); k *= k; return vec4(cos(a), sin(a), -d / uLejos) * k; }`;
const ESTAMPA_VS = `uniform sampler2D tInd; uniform vec2 uMundo; uniform float uPunto; attribute vec2 aI; varying vec3 vI; void main() { vec4 c = texture2D(tInd, aI); vI = c.xyz; gl_PointSize = uPunto; gl_Position = vec4(c.xy / uMundo * 2.0, 0.0, 1.0); }`;
const ESTAMPA_FS = (q: string) => `precision highp float; uniform vec2 uMundo, uLado; varying vec3 vI; ` + q + ` void main() { gl_FragColor = pone((gl_FragCoord.xy / uLado - 0.5) * uMundo - vI.xy, vI.z); }`;
/** lee un campo entre cuatro puntos y le resta lo que puso el propio individuo */
const siente = (n: string) => `vec4 siente${n}(vec4 c) { vec2 q = (c.xy / uMundo + 0.5) * uLado${n} - 0.5, b = floor(q), f = q - b; vec4 s = vec4(0.0); for (int i = 0; i < 4; i++) { vec2 e = vec2(i == 1 || i == 3 ? 1.0 : 0.0, i > 1 ? 1.0 : 0.0), t = (b + e + 0.5) / uLado${n}, w = mix(1.0 - f, f, e); s += w.x * w.y * (texture2D(t${n}, t) - pone${n}((t - 0.5) * uMundo - c.xy, c.z)); } return s; }`;
const ANDA_FS = `precision highp float; uniform sampler2D tInd, tCerca, tLejos; uniform vec2 uMundo, uLadoC, uLadoL, uRapido; uniform float uN, uDt, uPaso, uSem, uSepara, uAlinea, uJunta, uAzar, uGiro; uniform vec3 uRumbo; ` + AZAR
  + CERCA.replace("pone(", "poneC(") + LEJOS.replace("pone(", "poneL(") + siente("C").replace("tC,", "tCerca,") + siente("L").replace("tL,", "tLejos,") + `
void main() { vec2 yo = floor(gl_FragCoord.xy); vec4 c = texture2D(tInd, gl_FragCoord.xy / uN), C = sienteC(c), L = sienteL(c); vec2 u = vec2(cos(c.z), sin(c.z));
  /* lo que deambula: un rumbo que cambia de a poco, distinto en cada uno */ float s = uPaso * uDt * 1.5 + azar(vec3(yo, uSem)).x * 64.0, k = floor(s), f = s - k; f = f * f * (3.0 - 2.0 * f); float va = mix(azar(vec3(yo, k + uSem)).y, azar(vec3(yo, k + 1.0 + uSem)).y, f) * 2.0 - 1.0;
  vec2 q = u + vec2(-u.y, u.x) * va * uAzar, al = L.xy / (0.5 + length(L.xy)), ju = L.zw / (0.5 + length(L.zw)); q += uSepara * C.xy * 2.0 + uAlinea * al + uJunta * ju / (1.0 + uSepara * C.z) /* el que ya está apretado no busca más */ + uRumbo.z * normalize(uRumbo.xy - c.xy + 1e-4);
  /* la orilla */ vec2 o = smoothstep(uMundo * 0.5 - 4.0, uMundo * 0.5 - 0.5, abs(c.xy)); q -= sign(c.xy) * o * 3.0;
  float g = atan(u.x * q.y - u.y * q.x, dot(u, q)), tope = uGiro * uDt; c.z += clamp(g, -tope, tope); c.z -= 6.2831853 * floor((c.z + 3.14159265) / 6.2831853); u = vec2(cos(c.z), sin(c.z));
  /* si tiene a alguien adelante, frena */ float quiere = mix(uRapido.x, uRapido.y, 0.65 + 0.35 * azar(vec3(yo, uSem + 77.0)).z) * (1.0 - 0.7 * clamp(-dot(C.xy, u) * step(1e-4, uSepara), 0.0, 1.0)); c.w = clamp(mix(c.w, quiere, min(1.0, 3.0 * uDt)), uRapido.x, uRapido.y);
  vec2 em = uSepara * C.xy * 9.0; c.xy += (u * c.w + em / max(1.0, length(em) / 6.0)) * uDt; /* los cuerpos se corren aunque no giren */ c.xy = clamp(c.xy, -uMundo * 0.5 + 0.3, uMundo * 0.5 - 0.3); gl_FragColor = c; }`;
const NACE_FS = `precision highp float; uniform vec2 uMundo, uRapido; uniform float uSem; ` + AZAR + ` void main() { vec2 yo = floor(gl_FragCoord.xy); vec3 h = azar(vec3(yo, uSem + 11.0)), g = azar(vec3(yo, uSem + 29.0)); gl_FragColor = vec4((h.xy - 0.5) * (uMundo - 4.0), (h.z * 2.0 - 1.0) * 3.14159265, mix(uRapido.x, uRapido.y, g.x)); }`;
/** una gota que apunta hacia donde va. Entre paso y paso de la cuenta, sigue de largo */
const GOTA_VS = `uniform sampler2D tInd; uniform vec2 uMundo; uniform float uResto, uCuerpo, uAlto, uSem, uVeRumbo; uniform vec3 uCol; attribute vec2 aI; varying vec3 vC; varying vec2 vR; ` + AZAR + `
void main() { vec4 c = texture2D(tInd, aI); vec2 u = vec2(cos(c.z), sin(c.z)), p = c.xy + u * c.w * uResto; vec4 a = projectionMatrix * modelViewMatrix * vec4(p, 0.0, 1.0), b = projectionMatrix * modelViewMatrix * vec4(p + u * 0.25, 0.0, 1.0); vec2 d = b.xy / b.w - a.xy / a.w; d.x *= projectionMatrix[1][1] / projectionMatrix[0][0];
  vR = length(d) > 1e-6 ? normalize(d) : vec2(1.0, 0.0); float h = azar(vec3(aI * 512.0, uSem)).y; vC = mix(uCol, 0.55 + 0.45 * cos(c.z + vec3(0.0, 2.1, 4.2)), uVeRumbo) * (0.72 + 0.28 * h); gl_Position = a; gl_PointSize = max(2.0, uCuerpo * (0.9 + 0.2 * h) * uAlto * 0.5 * projectionMatrix[1][1] / a.w); }`;
const GOTA_FS = `precision highp float; uniform float uAlpha; varying vec3 vC; varying vec2 vR; void main() { vec2 p = gl_PointCoord * 2.0 - 1.0; p.y = -p.y; float x = dot(p, vR), y = dot(p, vec2(-vR.y, vR.x)), w = 0.62 * sqrt(max(0.0, 1.0 - x)) * (x + 1.0) * 0.5, m = w - abs(y); if (m < 0.0 || abs(x) > 1.0) discard; gl_FragColor = vec4(vC * (0.55 + 0.75 * smoothstep(0.0, 0.25, m)) * (0.75 + 0.25 * x), uAlpha * smoothstep(0.0, 0.06, m)); }`;
const POR_SEG = 30;

export class Bandada {
  /** segundos que lleva */ t = 0; paso = 0; N = 0; Scene = new THREE.Scene(); cam = new THREE.PerspectiveCamera(40, 1, 1, 4000); giro = new THREE.Group(); mundo = new THREE.Vector2(96, 54);
  private ind: any[] = []; private i = 0; private cerca: any = null; private lejos: any = null; private U: any = {}; private M: any = {}; private pts: any = null; private gota: any = null; private quad: any; private E = new THREE.Scene(); private C = new THREE.Camera(); private clave = ""; private p: any = null;
  constructor(private R: any) { for (const x of ["EXT_color_buffer_half_float", "EXT_color_buffer_float", "WEBGL_color_buffer_float", "EXT_float_blend"]) try { R.extensions.get(x); } catch (e) {} this.quad = new THREE.Mesh(new THREE.PlaneBufferGeometry(2, 2)); this.quad.frustumCulled = false; this.Scene.add(this.giro); }
  private rt(x: number, y: number, medio = false) { return new THREE.WebGLRenderTarget(x, y, { type: medio ? THREE.HalfFloatType : THREE.FloatType, format: THREE.RGBAFormat, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter, depthBuffer: false, stencilBuffer: false, generateMipmaps: false } as any); }
  private mat(vs: string, fs: string, u: string[], mas: any = {}) { const w: any = {}; for (const k of u) w[k] = this.U[k] || (this.U[k] = { value: 0 }); return new THREE.ShaderMaterial(Object.assign({ vertexShader: vs, fragmentShader: fs, uniforms: w, depthTest: false, depthWrite: false, blending: THREE.NoBlending }, mas)); }
  soltar() { for (const x of this.ind.concat(this.cerca || [], this.lejos || [])) x.dispose(); for (const k of Object.keys(this.M)) this.M[k].dispose(); for (const o of [this.pts, this.gota]) if (o) { o.geometry.dispose(); o.material.dispose(); } this.ind = []; this.M = {}; this.U = {}; this.giro.children.length = 0; }
  private armar(p: any) {
    this.soltar(); let N = 8; while (N * N < p.cuantos && N < 256) N *= 2; this.N = N; const U = this.U, m = this.mundo.set(p.espacio, Math.round(p.espacio * .5625)), /* puntos por cuerpo */ fc = Math.min(4 / p.cerca, 2040 / m.x), fl = Math.min(7 / p.lejos, 2040 / m.x), lc = new THREE.Vector2(Math.ceil(m.x * fc), Math.ceil(m.y * fc)), ll = new THREE.Vector2(Math.ceil(m.x * fl), Math.ceil(m.y * fl));
    this.ind = [this.rt(N, N), this.rt(N, N)]; this.cerca = this.rt(lc.x, lc.y, true); this.lejos = this.rt(ll.x, ll.y, true); Object.assign(U, { uN: { value: N }, uMundo: { value: m }, uLadoC: { value: lc }, uLadoL: { value: ll }, uLado: { value: lc }, uRapido: { value: new THREE.Vector2() }, uRumbo: { value: new THREE.Vector3() }, uCol: { value: new THREE.Vector3() }, tInd: { value: null }, tCerca: { value: this.cerca.texture }, tLejos: { value: this.lejos.texture }, uCerca: { value: p.cerca }, uLejos: { value: p.lejos }, uDt: { value: 1 / POR_SEG } });
    const suma = { blending: THREE.CustomBlending, blendEquation: THREE.AddEquation, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, blendSrcAlpha: THREE.OneFactor, blendDstAlpha: THREE.OneFactor, transparent: true }, e = ["tInd", "uMundo", "uPunto", "uLado"];
    this.M = { cerca: this.mat(ESTAMPA_VS, ESTAMPA_FS(CERCA), e.concat("uCerca"), suma), lejos: this.mat(ESTAMPA_VS, ESTAMPA_FS(LEJOS), e.concat("uLejos"), suma), nace: this.mat(QUAD_VS, NACE_FS, ["uMundo", "uRapido", "uSem"]), anda: this.mat(QUAD_VS, ANDA_FS, ["tInd", "tCerca", "tLejos", "uMundo", "uLadoC", "uLadoL", "uRapido", "uN", "uDt", "uPaso", "uSem", "uSepara", "uAlinea", "uJunta", "uAzar", "uGiro", "uRumbo", "uCerca", "uLejos"]) };
    const n = Math.min(N * N, p.cuantos), I = new Float32Array(n * 2), geo = () => { const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.BufferAttribute(new Float32Array(n * 3), 3)); g.setAttribute("aI", new THREE.BufferAttribute(I, 2)); return g; }; for (let k = 0; k < n; k++) { I[k * 2] = (k % N + .5) / N; I[k * 2 + 1] = (Math.floor(k / N) + .5) / N; }
    this.pts = new THREE.Points(geo(), this.M.cerca); this.gota = new THREE.Points(geo(), this.mat(GOTA_VS, GOTA_FS, ["tInd", "uMundo", "uResto", "uCuerpo", "uAlto", "uSem", "uVeRumbo", "uCol", "uAlpha"], { transparent: true, blending: THREE.NormalBlending })); this.pts.frustumCulled = this.gota.frustumCulled = false; this.giro.add(this.gota); U.uPuntoC = 2 * p.cerca * fc + 2; U.uPuntoL = 2 * p.lejos * fl + 2;
  }
  private pinta(m: any, rt: any, que: any = null) { const o = que || this.quad; o.material = m; this.E.children.length = 0; this.E.children.push(o); this.R.setRenderTarget(rt); if (que) this.R.clear(true, false, false); this.R.render(this.E, this.C); }
  private unPaso() { const U = this.U; U.uPaso.value = this.paso; U.tInd.value = this.ind[this.i].texture; U.uLado.value = U.uLadoC.value; U.uPunto.value = U.uPuntoC; this.pinta(this.M.cerca, this.cerca, this.pts); U.uLado.value = U.uLadoL.value; U.uPunto.value = U.uPuntoL; this.pinta(this.M.lejos, this.lejos, this.pts); this.pinta(this.M.anda, this.ind[1 - this.i]); this.i = 1 - this.i; this.paso++; }
  private empezar() { this.t = 0; this.paso = 0; this.i = 0; this.pinta(this.M.nace, this.ind[0]); }
  /** cada cuadro. `p` = los parámetros del .cfg · `dt` = segundos (0 = quieto) */
  cuadro(p: any, dt: number) {
    const R = this.R, antes = R.getRenderTarget(), ac = R.autoClear, col = R.getClearColor().clone(), al = R.getClearAlpha(), k = [p.cuantos, p.espacio, p.cerca, p.lejos].join(), nuevo = k + "|" + p.semilla != this.clave; R.autoClear = false; R.setClearColor(0, 0); this.p = p;
    try {
      if (k != this.clave.split("|")[0]) this.armar(p); this.clave = k + "|" + p.semilla; const U = this.U; U.uSem.value = p.semilla % 997 * 1.37; U.uSepara.value = p.separar; U.uAlinea.value = p.alinear; U.uJunta.value = p.juntar; U.uAzar.value = p.deambula; U.uGiro.value = p.giro; U.uRapido.value.set(Math.min(p.lento, p.rapido), p.rapido); U.uRumbo.value.set(p.rumbo[0], p.rumbo[1], p.rumbo[2]);
      if (nuevo || p.nuevo || p.momento >= 0 && p.momento < this.t - 1e-4) this.empezar(); this.t = p.momento >= 0 ? p.momento : this.t + dt; const hasta = Math.floor(this.t * POR_SEG + 1e-6); let n = p.momento >= 0 ? 1e5 : 4; while (this.paso < hasta && n-- > 0) this.unPaso(); if (this.paso < hasta) this.t = this.paso / POR_SEG; U.tInd.value = this.ind[this.i].texture; U.uResto.value = this.t - this.paso / POR_SEG;
    } finally { R.setRenderTarget(antes); R.autoClear = ac; R.setClearColor(col, al); }
  }
  vestir(w: number, h: number, v: { gx: number, gy: number, zoom: number, x: number, y: number }) {
    const U = this.U, p = this.p, c = this.cam, m = this.mundo, D = m.x * 2.5, e = Math.max(w / m.x, h / m.y) * v.zoom; U.uCuerpo.value = p.cuerpo; U.uAlto.value = h; U.uAlpha.value = p.alpha; U.uVeRumbo.value = p.veRumbo; U.uCol.value.set(p.color[0], p.color[1], p.color[2]);
    c.fov = 2 * Math.atan(h / (2 * e * D)) * 180 / Math.PI; c.aspect = w / h; c.near = D * .2; c.far = D * 3; c.updateProjectionMatrix(); c.position.set(-v.x * h / e, -v.y * h / e, D); c.updateMatrixWorld(); this.giro.rotation.set(-v.gx, v.gy, 0);
  }
  /** dónde está cada uno: x, y, rumbo, velocidad. Para que otro sistema ponga algo ahí */ get textura(): any { return this.ind.length ? this.ind[this.i].texture : null; }
  /** lo mismo, leído. Para medir */ leer(): number[][] { const b = new Float32Array(this.N * this.N * 4); this.R.readRenderTargetPixels(this.ind[this.i], 0, 0, this.N, this.N, b); return Array.from({ length: Math.min(this.N * this.N, this.p.cuantos) }, (_, i) => Array.from(b.slice(i * 4, i * 4 + 4))); }
}
