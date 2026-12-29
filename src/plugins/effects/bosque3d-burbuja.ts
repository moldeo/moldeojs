import * as THREE from "three";
/**
 * EL VIAJE DE UN COMENTARIO (FCA, 29-dic-2026: «cuando vos das de alta un comentario, que una animación muestre cómo viaja… puede ser una burbujita… a la rama que le corresponde»;
 * «una nueva hoja es un nuevo comentario»). La burbuja sale de quien lo mandó, sube, va hasta su flor y ahí la flor nace. Un comentario de una pantalla, sin rama, sube y se suelta en el aire.
 * `burbuja` = velocidad del viaje (1 = normal, 0 = sin viaje). No decide nada: sólo muestra lo que ya está guardado.
 */
const N = 28, CV = `uniform float g;uniform vec3 c;varying vec3 v;void main(){v=c*g;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`, CF = `varying vec3 v;void main(){gl_FragColor=vec4(v,1.);}`;
const PV = `attribute float k;uniform float g,px,tam;uniform vec3 c;varying vec3 v;void main(){vec4 q=modelViewMatrix*vec4(position,1.);v=c*g*k*k;gl_PointSize=min(px*70.,px*tam*k/max(.2,-q.z));gl_Position=projectionMatrix*q;}`, PF = `varying vec3 v;void main(){float r=length(gl_PointCoord-.5)*2.;gl_FragColor=vec4(v*pow(max(0.,1.-r),1.6),1.);}`;
const suave = (x: number) => x * x * x * (x * (x * 6 - 15) + 10);
/** UNA HOJA POR COMENTARIO (FCA #267: «que se vean en el árbol, que haya más hojas»). Un gajo bajo la flor; `v` = cuántas ya nacieron. Va con la flor */
const GV = `attribute vec4 h;uniform float v,g,t;varying vec3 c;varying vec2 q;void main(){float k=clamp(v-h.x,0.,1.);k=k*k*(3.-2.*k)*(1.+.25*sin(3.1416*k));vec2 e=position.xy*k;float a=h.y+.07*sin(t*1.3+h.x*2.1);vec3 p=vec3(cos(a)*e.x-sin(a)*e.y,sin(a)*e.x+cos(a)*e.y-h.z,.02);q=position.xy;c=mix(vec3(.20,.42,.16),vec3(.52,.86,.34),h.w)*g;gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);}`;
const GF = `varying vec3 c;varying vec2 q;void main(){float m=smoothstep(.0,.035,abs(q.y));gl_FragColor=vec4(c*(.62+.38*m),1.);}`;
export function gajo(n: number, unT: any): any {
  const P: number[] = [], H: number[] = [], M = Math.min(24, n); for (let i = 0; i < M; i++) {   // de a pares, bajando por el gajo; la más nueva es la de más abajo y la más clara
    const lado = i % 2 ? 1 : -1, a = (lado > 0 ? 0 : Math.PI) - lado * (.45 + .12 * Math.sin(i * 2.4)), ap = Math.min(1, 9 / M), y = 1.05 + .26 * i * ap, L = .95 * Math.sqrt(ap), A = .27 * Math.sqrt(ap); for (const [x0, x1] of [[0, .3], [.3, .65], [.65, 1]]) { const an = (x: number) => A * Math.sin(Math.PI * Math.pow(x, .8)); for (const [x, s] of [[x0, -1], [x1, -1], [x1, 1], [x0, -1], [x1, 1], [x0, 1]]) { P.push(x * L, s * an(x), 0); H.push(i, a, y, M > 1 ? i / (M - 1) : 1); } } }
  const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.BufferAttribute(new Float32Array(P), 3)); g.setAttribute("h", new THREE.BufferAttribute(new Float32Array(H), 4));
  const o: any = new THREE.Mesh(g, new THREE.ShaderMaterial({ vertexShader: GV, fragmentShader: GF, side: THREE.DoubleSide, uniforms: { v: { value: M }, g: { value: 1 }, t: unT } })); o.frustumCulled = false; o.renderOrder = 6; o.name = "gajo"; o.userData.n = M; return o;
}
export class Burbujas {
  private L: any[] = [];
  constructor(private B: any) {}
  private listo: any = null; private vistos = 0;
  /** los tres dibujos se arman al empezar y quedan: si no, la placa compila justo cuando se manda el comentario, y otra vez en el siguiente (medido en el casco: 476 ms) */
  private preparar() {
    const g: any = new THREE.Group(), u = { g: { value: 0 }, c: { value: new THREE.Vector3() }, px: this.B.un.px, tam: { value: 0 } }, h = gajo(1, this.B.un.t); h.material.uniforms.v.value = 0;
    g.add(new THREE.Points(this.B.geo({ position: [[0, 0, 0], 3], k: [[0], 1] }), this.mat(PV, PF, u)), new THREE.LineSegments(this.B.geo({ position: [[0, 0, 0, 0, 0, 0], 3] }), this.mat(CV, CF, u)), h); for (const x of g.children) x.frustumCulled = false; g.name = "burbuja-lista"; this.listo = g; this.B.Scene.add(g);
  }
  get volando(): number { return this.L.length; }
  private mat(vs: string, fs: string, u: any): any { return new THREE.ShaderMaterial({ transparent: true, depthWrite: false, depthTest: false, blending: THREE.AdditiveBlending, vertexShader: vs, fragmentShader: fs, uniforms: u }); }
  /** `f` = la flor adonde va (o null). `orden` = si llegan varias, salen de a una */
  soltar(f: any, orden: number, nuevas = 1) {
    const B = this.B, vel = B.num("burbuja", 1); if (!(vel > 0) || this.L.length > 11) return;
    B.bosque.updateMatrixWorld(); const o = B.cam.getWorldPosition(new THREE.Vector3()).add(new THREE.Vector3(.12, -.22, -.9).applyQuaternion(B.cam.getWorldQuaternion(new THREE.Quaternion()))); B.bosque.worldToLocal(o);
    const z = f ? f.F.position.clone() : o.clone().add(new THREE.Vector3(0, 3.2, 0)), d = o.distanceTo(z), u = { g: { value: 0 }, c: { value: new THREE.Vector3(1, .62, .42) }, px: B.un.px, tam: { value: 170 } };
    const P: number[] = [], K: number[] = [], C: number[] = []; for (let i = 0; i < N; i++) { P.push(o.x, o.y, o.z); K.push(1 - i / N); } for (let i = 0; i < 40; i++) for (const j of [i, i + 1]) C.push(Math.cos(j * Math.PI / 20), Math.sin(j * Math.PI / 20), 0);
    const E: any = new THREE.Points(B.geo({ position: [P, 3], k: [K, 1] }), this.mat(PV, PF, u)), A: any = new THREE.LineSegments(B.geo({ position: [C, 3] }), this.mat(CV, CF, u)); for (const x of [E, A]) { x.frustumCulled = false; x.renderOrder = 9; x.visible = false; B.bosque.add(x); }
    this.L.push({ f, o, z, E, A, u, t: -.35 * orden, dura: Math.max(1.8, Math.min(5.5, d / 5)) / vel, alto: Math.min(4, .5 + d * .22), tam: f ? (this.L.filter((b) => b.f == f).map((b) => b.tam)[0] || f.F.scale.x) : 0, flor: !!f && f.L.length <= nuevas }); if (f) { if (f.L.length <= nuevas) f.F.scale.setScalar(1e-4); if (f.H) f.H.material.uniforms.v.value = Math.max(0, f.H.userData.n - nuevas); }
  }
  cuadro(dt: number) {
    if (!this.listo) this.preparar(); else if (this.listo.visible && ++this.vistos > 8) this.listo.visible = false;   // con el material vivo, el programa no se descarta
    for (const b of this.L.slice()) {
      b.t += dt; if (b.t < 0) continue; const x = Math.min(1, b.t / b.dura), k = suave(x), q = b.f ? b.f.F.position : b.z, V = b.A.position, a = b.E.geometry.attributes.position, tira = Math.sin(Math.PI * k);
      V.set(b.o.x + (q.x - b.o.x) * k + .12 * tira * Math.sin(b.t * 3.1), b.o.y + (q.y - b.o.y) * k + b.alto * tira, b.o.z + (q.z - b.o.z) * k + .12 * tira * Math.cos(b.t * 2.6));
      const n = Math.min(N - 1, Math.max(1, Math.round(dt * 60))); a.array.copyWithin(n * 3, 0, (N - n) * 3); for (let i = 0; i < n; i++) a.array.set([V.x, V.y, V.z], i * 3); a.needsUpdate = true;
      const llega = Math.max(0, b.t - b.dura), fin = llega / 1.2; b.A.quaternion.copy(this.B.cam.quaternion); b.A.scale.setScalar((.10 + .015 * Math.sin(b.t * 5)) * (1 + 5 * fin)); b.u.g.value = Math.min(1, b.t * 3) * Math.max(0, 1 - fin) * (b.f ? 1 : 1 - .8 * x); b.E.visible = b.A.visible = true;
      if (b.f && b.f.H && llega > 0) { const v = b.f.H.material.uniforms.v; v.value = Math.min(b.f.H.userData.n, v.value + dt / 1.1); }   // llega y nace una hoja
      if (b.f && b.flor && llega > 0) { const y = Math.min(1, llega / 1.1); b.f.F.scale.setScalar(b.tam * (1 - Math.pow(1 - y, 3) + .35 * Math.sin(Math.PI * y) * (1 - y))); }   // la flor nace, se pasa un poco y se acomoda
      if (fin >= 1) this.sacar(b);
    }
  }
  private sacar(b: any) { const i = this.L.indexOf(b); if (i >= 0) this.L.splice(i, 1); if (b.f) { b.f.F.scale.setScalar(b.tam); if (b.f.H && !this.L.some((x) => x.f == b.f)) b.f.H.material.uniforms.v.value = b.f.H.userData.n; } for (const x of [b.E, b.A]) { if (x.parent) x.parent.remove(x); x.geometry.dispose(); x.material.dispose(); } }
  /** el bosque se rearma o cambian las señales: nada queda a mitad de camino */
  soltarTodo() { for (const b of this.L.slice()) this.sacar(b); }
}
