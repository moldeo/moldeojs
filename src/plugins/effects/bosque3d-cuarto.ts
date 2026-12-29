import * as THREE from "three";
/**
 * EDITAR EL CUARTO desde el casco (FCA 26-dic-2026, #178: «además de guardar cuarto, poder editar el cuarto»).
 * Parte de lo que el casco escaneó: cada pared, puerta y mueble es un polígono en su plano. Se señala, se elige con el gatillo, y se borra, se mueve, se gira o se le cambia el nombre.
 * Nada cambia hasta «Guardar», y guardar suma una versión: la anterior queda. Las mallas (los puntos sueltos) van como vinieron.
 */
const NOMBRES: [string, string][] = [["table", "Mesa"], ["couch", "Sillón"], ["bed", "Cama"], ["shelf", "Estante"], ["storage", "Placard"], ["door", "Puerta"], ["window", "Ventana"], ["wall", "Pared"], ["wall art", "Cuadro"], ["screen", "Pantalla"], ["lamp", "Lámpara"], ["plant", "Planta"], ["other", "Otro"], ["floor", "Piso"], ["ceiling", "Techo"]];
const ICONO: any = {};
const nombre = (l: string): string => (NOMBRES.filter((n) => n[0] == l)[0] || ["", l || "Sin nombre"])[1], COLOR: any = { wall: [.35, .5, .5], floor: [.12, .3, .3], ceiling: [.12, .3, .3], door: [1, .62, .25], window: [.35, .7, 1] };
const adentro = (x: number, z: number, P: number[][]) => { let c = false; for (let i = 0, j = P.length - 1; i < P.length; j = i++) if ((P[i][1] > z) != (P[j][1] > z) && x < (P[j][0] - P[i][0]) * (z - P[i][1]) / (P[j][1] - P[i][1]) + P[i][0]) c = !c; return c; };
export class EditaCuarto {
  G = new THREE.Group(); piezas: any[]; elegida = -1; moviendo = -1; cambios = 0; private sobre = [-1, -1]; private antes: any[] = []; private agarre: any = null; private lineas: any; private relleno: any; private cartel: any; private cv = document.createElement("canvas"); private tex: any; private clave = ""; private llena = "";
  constructor(private scan: any, private rig: any) {
    this.piezas = scan.planes.map((p: any) => ({ l: p.semanticLabel, o: p.orientation, m: p.matrix.slice(), P: p.polygon, fuera: false }));
    const m = (o: number) => ({ transparent: true, opacity: o, blending: THREE.AdditiveBlending, depthTest: false, depthWrite: false, side: THREE.DoubleSide }); this.lineas = new THREE.LineSegments(new THREE.BufferGeometry(), new THREE.LineBasicMaterial({ ...m(.95), vertexColors: THREE.VertexColors as any } as any));
    this.relleno = new THREE.Mesh(new THREE.BufferGeometry(), new THREE.MeshBasicMaterial({ ...m(.22), color: 0x8ff0d8 } as any)); this.cv.width = 512; this.cv.height = 96; this.tex = new THREE.CanvasTexture(this.cv); this.tex.generateMipmaps = false; this.tex.minFilter = THREE.LinearFilter;
    this.cartel = new THREE.Mesh(new THREE.PlaneBufferGeometry(.48, .09), new THREE.MeshBasicMaterial({ map: this.tex, transparent: true, depthTest: false, depthWrite: false, side: THREE.DoubleSide })); for (const o of [this.relleno, this.lineas, this.cartel]) { o.frustumCulled = false; o.renderOrder = 18; o.visible = false; this.G.add(o); }
  }
  private mundo(k: any): any { return new THREE.Matrix4().multiplyMatrices(this.rig.matrixWorld, new THREE.Matrix4().fromArray(k.m)); }
  private centro(k: any): any { let x = 0, z = 0; for (const q of k.P) { x += q[0] / k.P.length; z += q[1] / k.P.length; } return new THREE.Vector3(x, 0, z); }
  /** dónde corta el rayo al plano de la pieza, en sus propias medidas (y = 0), y a qué distancia */
  private corte(k: any, r: any): any { const M = new THREE.Matrix4().getInverse(this.mundo(k)), o = r.de.clone().applyMatrix4(M), d = r.hacia.clone().transformDirection(M), t = -o.y / d.y; return t > 0 && t < 15 ? { p: o.addScaledVector(d, t), t } : null; }
  /** el rayo de la mano `i`: qué pieza señala, o a dónde lleva la que se está moviendo. Devuelve hasta dónde llega */
  apuntar(i: number, r: any): number {
    if (this.moviendo == i) { this.llevar(r); return this.agarre ? this.agarre.lejos : 3; }
    let mejor = 1e9, k = -1, t = 3; this.piezas.forEach((p, j) => { if (p.fuera) return; const c = this.corte(p, r); if (!c || !adentro(c.p.x, c.p.z, p.P)) return; const v = c.t - (/^(wall|floor|ceiling)$/.test(p.l) ? 0 : .35); if (v < mejor) { mejor = v; k = j; t = c.t; } }); this.sobre[i] = k; return k < 0 ? 3 : t;
  }
  soltarRayo(i: number) { if (this.moviendo != i) this.sobre[i] = -1; }
  /** gatillo: elige lo señalado, o deja la pieza donde está */
  gatillo(i: number) { this.nombrando = false; if (this.moviendo >= 0) { this.moviendo = -1; this.agarre = null; return; } this.elegida = this.sobre[i] == this.elegida ? -1 : this.sobre[i]; }
  /** puertas, ventanas y cuadros se deslizan sobre su pared; una pared, por el piso; un mueble, a su altura */
  private llevar(r: any) {
    const k = this.piezas[this.elegida]; if (!k) return; let p: any, lejos = 3;
    if (k.o == "vertical" && k.l != "wall") { const c = this.corte(k, r); if (!c) return; p = c.p.applyMatrix4(new THREE.Matrix4().fromArray(k.m)); lejos = c.t; }
    else { const I = new THREE.Matrix4().getInverse(this.rig.matrixWorld), o = r.de.clone().applyMatrix4(I), d = r.hacia.clone().transformDirection(I), y = k.l == "wall" ? 0 : k.m[13], t = (y - o.y) / d.y; if (!(t > 0 && t < 8)) return; p = o.addScaledVector(d, t); lejos = t; }
    if (!this.agarre) this.agarre = { p, m: k.m.slice(), lejos }; this.agarre.lejos = lejos; for (let e = 0; e < 3; e++) k.m[12 + e] = +(this.agarre.m[12 + e] + (e == 1 && k.o != "vertical" ? 0 : p.getComponent(e) - this.agarre.p.getComponent(e))).toFixed(5);
  }
  private recordar() { this.antes.push({ e: this.elegida, k: { ...this.piezas[this.elegida], m: this.piezas[this.elegida].m.slice() } }); this.cambios++; }
  borrar() { this.recordar(); this.piezas[this.elegida].fuera = true; this.elegida = this.moviendo = -1; }
  mover(mano: number) { this.recordar(); this.moviendo = mano; this.agarre = null; }
  girar() { this.recordar(); const k = this.piezas[this.elegida], M = new THREE.Matrix4().fromArray(k.m), c = this.centro(k).applyMatrix4(M), R = new THREE.Matrix4().makeTranslation(c.x, c.y, c.z).multiply(new THREE.Matrix4().makeRotationY(Math.PI / 12)).multiply(new THREE.Matrix4().makeTranslation(-c.x, -c.y, -c.z)); k.m = R.multiply(M).elements.map((n: number) => +n.toFixed(5)); }
  /** qué es: se elige de una lista (FCA #243: pasando de a uno «qué difícil»; una pared puede pasar a ser ventana) */ nombrando = false;
  llamar(l: string) { this.nombrando = false; if (this.elegida < 0 || this.piezas[this.elegida].l == l) return; this.recordar(); this.piezas[this.elegida].l = l; }   // piso y techo no se ofrecen: de ahí sale dónde crece cada árbol
  deshacer() { const a = this.antes.pop(); if (!a) return; this.piezas[a.e] = a.k; this.elegida = a.e; this.moviendo = -1; this.agarre = null; this.cambios--; }
  guardados = 0;
  sinGuardar(): boolean { return this.cambios != this.guardados; }
  salida(): any { return { edited: this.cambios > 0 || !!this.scan.edited, planes: this.piezas.filter((p) => !p.fuera).map((p) => ({ semanticLabel: p.l, orientation: p.o, matrix: p.m, polygon: p.P })), meshes: this.scan.meshes }; }
  botones(sigue = false): any[] {
    if (this.nombrando && this.elegida >= 0) return NOMBRES.slice(0, 13).map(([l, t]) => ({ id: "e-es:" + l, ic: ICONO[l] || "texto", t, on: this.piezas[this.elegida].l == l })); this.nombrando = false;
    if (this.moviendo >= 0) return [{ id: "e-soltar", ic: "quedarme", t: "Dejar acá", on: true }, { id: "e-deshacer", ic: "deshacer", t: "Deshacer" }];
    const k = this.piezas[this.elegida], L: any[] = k ? [{ id: "e-borrar", ic: "borrar", t: "Borrar", rojo: true }, { id: "e-mover", ic: "mover", t: "Mover" }, { id: "e-girar", ic: "otro", t: "Girar" }] : []; if (k && !/^(floor|ceiling)$/.test(k.l)) L.push({ id: "e-nombre", ic: "texto", t: "Es: " + nombre(k.l) });
    if (this.antes.length) L.push({ id: "e-deshacer", ic: "deshacer", t: "Deshacer" }); if (this.scan.edited) L.push({ id: "e-casco", ic: "escanear", t: "Como lo lee el casco" }); if (sigue) L.push({ id: "escanear", ic: "escanear", t: "Seguir escaneando" }); L.push({ id: "e-guardar", ic: "guardar", t: "Guardar" }, { id: "e-listo", ic: "quedarme", t: "Listo" }); return L;
  }
  cuadro(cam: any) {
    const k = JSON.stringify([this.piezas.map((p) => p.fuera ? 0 : [p.l, p.m]), this.sobre, this.elegida, Array.from(this.rig.matrixWorld.elements as any[]).map((n: number) => +n.toFixed(3))]), v = this.elegida >= 0 ? this.elegida : Math.max(this.sobre[0], this.sobre[1]), z = this.piezas[v];
    if (k != this.clave) {
      this.clave = k; const A: number[] = [], C: number[] = []; this.piezas.forEach((p, j) => { if (p.fuera) return; const M = this.mundo(p), c = j == this.elegida ? [.91, .97, .78] : this.sobre.indexOf(j) >= 0 ? [.56, .94, .85] : COLOR[p.l] || [.75, .68, .35], Q = p.P.map((q: number[]) => new THREE.Vector3(q[0], 0, q[1]).applyMatrix4(M)); Q.forEach((q: any, i: number) => { const w = Q[(i + 1) % Q.length]; A.push(q.x, q.y, q.z, w.x, w.y, w.z); C.push(...c, ...c); }); });
      const g = this.lineas.geometry; g.setAttribute("position", new THREE.BufferAttribute(new Float32Array(A), 3)); g.setAttribute("color", new THREE.BufferAttribute(new Float32Array(C), 3)); this.lineas.visible = A.length > 0; this.relleno.visible = this.cartel.visible = !!z;
      if (z) {
        const M = this.mundo(z), t = THREE.ShapeUtils.triangulateShape(z.P.map((q: number[]) => new THREE.Vector2(q[0], q[1])), []), B: number[] = []; for (const f of t) for (const j of f) { const q = new THREE.Vector3(z.P[j][0], 0, z.P[j][1]).applyMatrix4(M); B.push(q.x, q.y, q.z); } this.relleno.geometry.setAttribute("position", new THREE.BufferAttribute(new Float32Array(B), 3));
        const X = z.P.map((q: number[]) => q[0]), Z = z.P.map((q: number[]) => q[1]), s = nombre(z.l) + " · " + (Math.max(...X) - Math.min(...X)).toFixed(2) + " × " + (Math.max(...Z) - Math.min(...Z)).toFixed(2) + " m"; if (s != this.llena) { this.llena = s; const c = this.cv.getContext("2d"); c.clearRect(0, 0, 512, 96); c.fillStyle = "rgba(11,21,27,.92)"; c.fillRect(0, 0, 512, 96); c.fillStyle = "#eef9f6"; c.font = "600 40px system-ui, 'DejaVu Sans', sans-serif"; c.textAlign = "center"; c.textBaseline = "middle"; c.fillText(s, 256, 50, 490); this.tex.needsUpdate = true; }
      }
    }
    if (z) { const p = this.centro(z).applyMatrix4(this.mundo(z)), d = cam.position.clone().sub(p), l = d.length(); this.cartel.position.copy(p).addScaledVector(d, Math.min(.3, .12 / Math.max(.1, l))); this.cartel.scale.setScalar(Math.max(.6, l * .45)); this.cartel.lookAt(cam.position); }
  }
  cerrar() { if (this.G.parent) this.G.parent.remove(this.G); for (const o of [this.lineas, this.relleno, this.cartel]) { o.geometry.dispose(); o.material.dispose(); } this.tex.dispose(); }
}
