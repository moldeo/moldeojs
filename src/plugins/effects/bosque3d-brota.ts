import * as THREE from "three";
/**
 * VER CRECER UN ÁRBOL (FCA 27-dic-2026, #214: «una vez que le cliqué encima… un disco alrededor del tronco, un poquito más arriba que el piso… un stop, play, un reset»).
 * Gatillo a un árbol = aparece el disco, por encima de las raíces. El arco encendido es cuánto creció: tocarlo lleva al árbol a ese momento. Doble disparo = crece de nuevo desde la semilla.
 * Se va al alejarse, al volar, o con un disparo al aire. Quien hace crecer es el vivero (bosque3d-vivero.ts); acá sólo está el mando.
 */
const VS = "varying vec2 q;void main(){q=position.xz;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}";
const FS = "uniform float u,ap,ve,n;varying vec2 q;void main(){float a=fract(atan(q.x,q.y)/6.2831853+1.),r=length(q),b=smoothstep(1.,1.02,r)*(1.-smoothstep(1.16,1.18,r)),l=step(a,u),p=exp(-abs(a-u)*90.)*step(.002,u)*step(u,.998);vec3 c=mix(vec3(.10,.22,.24),vec3(.45,.95,.62),l)+vec3(1.,.95,.6)*p;float m=smoothstep(.96,1.,fract(a*n))*.25;gl_FragColor=vec4(c+m+ap*.18,b*ve*mix(.55,.92,max(l,p)));}";
export class Brota {
  o: any = null; disco: any = null; private ve = 0; private ultimo: any = null; private cuando = 0; private U = { u: { value: 1 }, ap: { value: 0 }, ve: { value: 0 }, n: { value: 12 } };
  constructor(private B: any, public fila: any) { fila.malla.visible = false; fila.malla.name = "brota"; }
  /** gatillo sobre el árbol `o` */
  tocar(o: any) {
    const ya = performance.now(), V = this.B.viv, doble = this.ultimo == o && ya - this.cuando < 600; this.ultimo = o; this.cuando = ya; if (!V.puedeCrecer(o)) return;
    if (this.o != o) { V.leer(o); this.o = o; this.ve = 0; const c = this.B.cam.position; this.armar(); this.disco.rotation.y = Math.atan2(c.x - o.x, c.z - o.z); } if (doble) V.crecer(o, 0, true);
  }
  soltar() { this.o = null; if (this.disco) this.disco.visible = false; this.fila.malla.visible = false; }
  private armar() {
    if (this.disco) return; const g = new THREE.RingBufferGeometry(1, 1.18, 96, 1); g.rotateX(-Math.PI / 2);
    this.disco = new THREE.Mesh(g, new THREE.ShaderMaterial({ vertexShader: VS, fragmentShader: FS, uniforms: this.U, transparent: true, depthTest: true, depthWrite: false, side: THREE.DoubleSide })); this.disco.renderOrder = 18.5; this.disco.frustumCulled = false; this.disco.name = "brota";
  }
  /** cada cuadro. `G` = donde cuelga la interfaz del casco · `sobre` = lo que señala cada mano */
  cuadro(G: any, dt: number, sobre: any[]) {
    const B = this.B, o = this.o, p = B.cam.position; if (!o) return; if (B.vuela.va || B.T.indexOf(o) < 0 || !o.A || B.plantado || Math.hypot(p.x - o.x, p.z - o.z) > 14 && !B.vuelo && performance.now() - this.cuando > 1500) { this.soltar(); return; }
    this.ve = Math.min(1, this.ve + dt * 3); const D = this.disco, m = this.fila.malla, C = B.viv.creciendo(o), R = o.A.radio * 1.9 + .35, y = B.alto(o.x, o.z) + Math.max(.42, Math.min(1.05, o.A.radio * 1.5)); if (D.parent != G) { G.add(D); G.add(m); }
    D.visible = m.visible = true; D.position.set(o.x, y, o.z); D.scale.set(R * (.6 + .4 * this.ve), 1, R * (.6 + .4 * this.ve)); this.U.u.value = C.u; this.U.n.value = B.viv.ciclosDe(o); this.U.ve.value = this.ve; this.U.ap.value = sobre.some((s) => s && s.brota) ? 1 : 0;
    const a = Math.atan2(p.x - o.x, p.z - o.z), r = R * 1.18 + .12, l = Math.max(.6, Math.hypot(p.x - o.x, p.z - o.z) - r); this.fila.pintar([C.va ? { id: "b-para", t: "Detener", on: true } : C.u < 1 ? { id: "b-sigue", t: "Seguir", on: true } : { id: "", t: "Doble disparo:" }, { id: "b-nuevo", t: "Crecer de nuevo", on: !C.va && C.u >= 1 }, { id: "b-todos", t: "Todo el bosque" }], sobre.map((s) => s && s.id)); this.fila.medir(); const k = Math.min(2.6, .75 + l * .42); m.scale.multiplyScalar(k);
    m.position.set(o.x + Math.sin(a) * r, y + .10 * k, o.z + Math.cos(a) * r); m.rotation.set(-.25, a, 0, "YXZ");
  }
  /** ¿el rayo toca el disco? Devuelve a qué momento corresponde, y a qué distancia */
  rayo(r: any): any { const h = this.o && this.disco && this.disco.visible ? r.intersectObject(this.disco)[0] : null; if (!h) return null; const q = this.disco.worldToLocal(h.point.clone()), a = Math.atan2(q.x, q.z) / 6.2831853; return { u: (a + 1) % 1, l: h.distance }; }
  hacer(id: string) { const V = this.B.viv, o = this.o; if (!o) return; if (id == "b-nuevo") V.crecer(o, 0, true); else if (id == "b-todos") V.crecerTodos(this.B.T); else V.crecer(o, V.creciendo(o).u, id == "b-sigue"); }
  llevar(u: number) { if (this.o) this.B.viv.crecer(this.o, u, false); }
}
