import * as THREE from "three";
/**
 * LUCIÉRNAGAS (FCA #418, tarea #1280). De noche, entre los árboles y a la altura de la hierba. Con ellas cantan los grillos (bosque3d-sonido.ts).
 * Como las de verdad: casi siempre están apagadas y no se ven. Cada tanto prenden un segundo, subiendo un poco mientras brillan: queda dibujada una jota.
 * Las que rondan el mismo árbol prenden casi juntas, y cada árbol a su tiempo: el destello va de uno a otro.
 * Un solo dibujo, y el movimiento entero lo hace la placa. `luciernagas` = cuántas (0 = no hay). De día no se dibujan.
 */
const VS = `attribute vec4 a;uniform float t,px,n,niebla;varying float v;void main(){float P=5.2+1.6*a.w,s=mod(t+a.z,P),k=clamp(s/.95,0.,1.),f=s<.95?sin(3.14159*pow(k,.7)):0.;f*=n;
vec3 p=position+vec3(.9*sin(t*.13+a.x*6.3)+.35*sin(t*.41+a.y*9.),.18*sin(t*.23+a.y*6.3)+.34*k*k,.9*cos(t*.11+a.y*6.3)+.35*cos(t*.37+a.x*9.));p.x+=.22*k*sin(a.x*40.);p.z+=.22*k*cos(a.x*40.);
vec4 q=modelViewMatrix*vec4(p,1.);float z=max(.25,-q.z);v=f*exp(-z*niebla*.3);gl_PointSize=v<.004?0.:clamp(px*400./z,px*15.,px*200.);gl_Position=v<.004?vec4(2.,2.,2.,1.):projectionMatrix*q;}`;
const FS = `varying float v;void main(){float r=length(gl_PointCoord-.5)*2.;if(r>1.)discard;float h=pow(1.-r,2.2),c=smoothstep(.22,.05,r);gl_FragColor=vec4((vec3(.62,1.,.16)*h*.8+vec3(.95,1.,.62)*c)*v,1.);}`;
const azar = (s: number) => () => { s = (s * 16807) % 2147483647; return s / 2147483647; };
export class Luciernagas {
  malla: any = null; private clave = ""; private piso: number[] = []; private i = 0;
  private sembrar(B: any, N: number) {
    if (this.malla) { B.Scene.remove(this.malla); this.malla.geometry.dispose(); }
    this.piso = []; const r = azar(418), P = new Float32Array(N * 3), A = new Float32Array(N * 4), T = B.T;
    for (let i = 0; i < N; i++) { const k = i % T.length, o = T[k], g = r() * Math.PI * 2, d = 1.4 + 6 * Math.sqrt(r()), x = o.x + Math.cos(g) * d, z = o.z + Math.sin(g) * d; P[i * 3] = x; P[i * 3 + 1] = (this.piso[i] = B.alto(x, z)) + .35 + 1.3 * r() * r(); P[i * 3 + 2] = z; A[i * 4] = r(); A[i * 4 + 1] = r(); A[i * 4 + 2] = k * 1.37 + .9 * r(); A[i * 4 + 3] = (k * .618) % 1; }
    const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.BufferAttribute(P, 3)); g.setAttribute("a", new THREE.BufferAttribute(A, 4));
    const m = this.malla ? this.malla.material : new THREE.ShaderMaterial({ uniforms: { t: B.un.t, px: B.un.px, niebla: B.un.niebla, n: { value: 0 } }, vertexShader: VS, fragmentShader: FS, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending });
    this.malla = new THREE.Points(g, m); this.malla.name = "luciernagas"; this.malla.frustumCulled = false; this.malla.renderOrder = 4; B.Scene.add(this.malla);
  }
  /** cada cuadro. Con árboles todavía brotando espera: se siembran una vez, no una por árbol */
  cuadro(B: any) {
    const N = Math.round(Math.max(0, Math.min(600, B.num("luciernagas", 140)))), n = B.noche, si = N > 0 && n > .02 && !!B.datos && !B.plantado && !B.nave.va && !(B.aguila.tapa > .5) && B.T.length > 0; if (!si) { if (this.malla) this.malla.visible = false; return; }
    /* el relieve llega después que los árboles: se mira una por cuadro y, si su suelo cambió, se siembra de nuevo */ if (this.malla) { const g = this.malla.geometry.attributes.position, j = this.i = (this.i + 1) % g.count; if (Math.abs(B.alto(g.getX(j), g.getZ(j)) - this.piso[j]) > .05) this.clave = ""; }
    if (!B.porPlantar.length) { const k = N + "|" + B.T.map((o: any) => o.x.toFixed(1) + "," + o.z.toFixed(1)).join(); if (k != this.clave) { this.clave = k; this.sembrar(B, N); } }
    if (this.malla) { this.malla.visible = true; this.malla.material.uniforms.n.value = n; }
  }
}
