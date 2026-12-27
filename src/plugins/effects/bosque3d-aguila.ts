import * as THREE from "three";
import { Planeta } from "./planeta-geodesico";
/**
 * LA MIRADA DEL ÁGUILA (FCA 27-dic-2026): del bosque se sube entre las nubes hasta ver el planeta, con una isla por proyecto; tocar una isla baja al bosque, frente a su árbol.
 * `aguila` 1 en el .cfg muestra el botón; 0 (por defecto) = no existe: no crea ni calcula nada. El bosque y el planeta son dos escenas: se cambian adentro de la nube.
 * CON CASCO no se mueve a la persona (marea): el bosque se apaga y el planeta aparece adelante, como un globo de metro y medio. Las palancas lo giran; apuntar a una isla y gatillo = estar frente a su árbol.
 */
const SU = (a: number, b: number, x: number) => { const k = Math.max(0, Math.min(1, (x - a) / (b - a))); return k * k * (3 - 2 * k); }, CERCA = .035, MAX = 24;
export class Aguila {
  /** 0 en el bosque · 1 sube entre los árboles · 2 en el planeta · 3 baja hacia una isla · 4 baja entre los árboles */
  fase = 0; P: Planeta = null; private S: any = null; private cam: any = null; private u = 0; private L: any[] = []; private B: any; private d = new THREE.Vector3(0, 0, 1); private n = new THREE.Vector3(0, 1, 0); private h = CERCA; private viaje: any = null; private t = 0; private yaw = 0; private pitch = 0; private nube: HTMLElement = null; private caja: HTMLElement = null; private isla = 0; private gira = true; private hay = false;
  constructor(B: any) { this.B = B; }
  // ---- con el casco. `modo`: 0 no · 1 se apaga el bosque · 2 el globo · 3 se guarda el globo · 4 vuelve el bosque
  modo = 0; private k = 0; private globo: any = null; private noche: any = null; private bola: any = null; private nombres: any[] = []; private ap = [-1, -1]; private ocultos: any[] = []; private rot = 0; private inc = 0; private debe = false; private claveN: string = null; private claveI = "";
  get enCasco(): boolean { return this.modo > 0; }
  /** el globo tapa todo: el bosque no hace falta dibujarlo */
  get llena(): boolean { return this.modo == 2 || this.modo == 3; }
  /** los nombres sobre el globo: se rehacen sólo si cambió algún proyecto */
  private letreros() {
    const c = this.L.map((o: any) => o.d.nombre + "|" + o.d.piezas.length).join("\n"); if (c == this.claveN) return; this.claveN = c;
    for (const n of this.nombres) { this.globo.remove(n); n.material.map.dispose(); n.material.dispose(); } this.nombres = this.L.map((o: any) => { const n = this.letrero(o.d.nombre, o.d.piezas.length == 1 ? "1 obra" : o.d.piezas.length + " obras"); this.globo.add(n); return n; });
  }
  private armarGlobo() {
    if (!this.globo) {
      this.globo = new THREE.Group(); this.bola = new THREE.Group(); this.globo.add(this.bola);
      this.noche = new THREE.Mesh(new THREE.SphereBufferGeometry(60, 24, 16), new THREE.ShaderMaterial({ side: THREE.BackSide, transparent: true, depthTest: false, depthWrite: false, uniforms: { k: { value: 0 } }, vertexShader: "varying float y;void main(){y=normalize(position).y;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}", fragmentShader: "uniform float k;varying float y;void main(){gl_FragColor=vec4(mix(vec3(.010,.016,.026),vec3(.020,.034,.055),smoothstep(-.6,.7,y)),k);}" })); this.noche.frustumCulled = false; this.globo.add(this.noche);
    }
  }
  /** Con la tapa de carga puesta: arma el planeta y lo dibuja una vez, chiquito y lejos, para que al tocar «Águila» no haya tirón. Una cosa por cuadro; da true cuando terminó. */
  private prep = 0;
  preparado(R: any): boolean {
    const B = this.B; if (this.prep > 5 || B.num("aguila", 0) < .5) return true; const n = this.prep++;
    try {
      if (n == 0) this.islas(); else if (n == 1) { this.P.conCielo(true); this.armarGlobo(); this.letreros(); for (const e of this.nombres) { e.visible = true; e.scale.set(1e-4, 1e-4, 1); e.position.set(0, -50, 0); } if (this.P.lugares.length) this.P.cuadro(this.P.lugares[0].clone().multiplyScalar(2.8), .0015, 1.8, 1, 0); }
      else if (n == 2) R.compile(this.S, this.cam);
      else if (n == 3) { this.bola.add(this.P.grupo); this.P.grupo.visible = true; this.bola.scale.setScalar(1e-4); this.bola.position.set(0, -50, 0); this.noche.material.uniforms.k.value = 0; this.globo.traverse((o: any) => { o.frustumCulled = false; }); B.Scene.add(this.globo); }
      else if (n == 5) { B.Scene.remove(this.globo); this.S.add(this.P.grupo); }
    } catch (e) { this.prep = 9; if (this.globo && this.globo.parent) this.globo.parent.remove(this.globo); }
    return this.prep > 5;
  }
  subirVR() {
    const B = this.B; if (this.modo == 1 || this.modo == 2 || !B.todos.length) return; if (this.modo) { this.modo = this.modo == 3 ? 2 : 1; return; } this.islas(); this.modo = 1; this.k = 0; this.isla = -1; B.vuelo = null; B.cerrar3D();
    this.armarGlobo();
    const P = this.P; this.bola.add(P.grupo); P.grupo.visible = false; P.tope = 24000; P.ms = 2; P.conCielo(true); P.U.uSol.value.set(-.45, .5, .74).normalize(); B.Scene.add(this.globo);
    this.letreros();
    const c = B.cam, d = new THREE.Vector3(0, 0, -1).applyQuaternion(c.quaternion), l = Math.hypot(d.x, d.z) || 1; this.bola.position.set(c.position.x + d.x / l * 2.1, c.position.y - .12, c.position.z + d.z / l * 2.1);
    let m = 1e9, i0 = 0; this.L.forEach((o, i) => { const q = Math.hypot(o.x - B.pos.x, o.z - B.pos.z); if (q < m) { m = q; i0 = i; } }); const v = P.lugares[i0]; this.rot = Math.atan2(-d.x, -d.z) - Math.atan2(v.x, v.z); this.inc = 0;   // de frente, la isla del árbol más cercano
  }
  /** `i` = frente a qué árbol se aparece; -1 = donde se estaba */
  bajarVR(i = -1) { if (this.modo == 1) this.modo = 4; else if (this.modo == 2) { this.modo = 3; this.isla = i; } }
  private letrero(a: string, b: string): any {
    const c = document.createElement("canvas"), g = c.getContext("2d"), F = "600 44px system-ui,sans-serif", G = "400 34px system-ui,sans-serif"; g.font = F; const w = g.measureText(a).width; g.font = G; c.width = Math.ceil(Math.max(w, g.measureText(b).width)) + 48; c.height = 122;
    g.fillStyle = "rgba(5,10,16,.72)"; const r = 22, W = c.width, H = c.height; g.beginPath(); g.moveTo(r, 0); g.arcTo(W, 0, W, H, r); g.arcTo(W, H, 0, H, r); g.arcTo(0, H, 0, 0, r); g.arcTo(0, 0, W, 0, r); g.fill(); g.textAlign = "center"; g.fillStyle = "#f1fbf8"; g.font = F; g.fillText(a, W / 2, 54); g.font = G; g.fillText(b, W / 2, 100);
    const t = new THREE.CanvasTexture(c); t.minFilter = THREE.LinearFilter; t.generateMipmaps = false; const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: t, transparent: true, depthTest: false, depthWrite: false })); s.userData.ar = W / H; s.renderOrder = 15; s.visible = false; return s;
  }
  /** en lugar de caminar: las palancas giran el globo y el gatillo elige. Se llama una vez por cuadro */
  mandos(vr: any, dt: number) {
    if (this.debe) { this.debe = false; this.aparecer(); }   // acá `pos` es dónde está parado; más adelante en el cuadro es la cabeza
    const m = vr.mando(1), t = this.B.adentro; if (this.modo == 2) { const g = Math.abs(m.gira) > .15 ? m.gira : 0; this.rot += (g + m.lado) * dt * 1.4; this.inc = Math.max(-.9, Math.min(.9, this.inc + m.avanza * dt)); }
    if (m.gatillo < 0 || t.tocar(m.gatillo)) return; const i = this.ap[m.gatillo]; if (this.modo == 2 && i >= 0) { vr.pulso(m.gatillo); this.bajarVR(i); this.B.botones(); }
  }
  apuntar(vr: any) {
    const c = this.bola.position, v = new THREE.Vector3(), R = this.bola.scale.x; this.ap = [-1, -1]; vr.rayos().forEach((q: any, i: number) => {
      if (!q || this.B.adentro.rayo(vr, i, q)) return; v.copy(c).sub(q.de); const b = v.dot(q.hacia), h = v.lengthSq() - b * b; let l = b > 0 && h < R * R ? b - Math.sqrt(R * R - h) : 3;
      if (this.modo == 2) { let m = .24; this.P.lugares.forEach((p, j) => { const e = this.nombres[j]; if (!e.visible) return; for (const o of [v.copy(p).applyQuaternion(this.bola.quaternion).multiplyScalar(R).add(c).clone(), e.position]) { const w = o.clone().sub(q.de), k = w.dot(q.hacia), a = Math.sqrt(Math.max(0, w.lengthSq() - k * k)); if (k > 0 && a < m) { m = a; this.ap[i] = j; if (l == 3) l = k; } } }); }
      vr.largo(i, l, this.ap[i] >= 0);   // la isla o el nombre que tenga más cerca el rayo
    });
  }
  /** después de poner la cabeza y antes de dibujar. `px` = cuánto mide un punto de la imagen a un metro */
  cuadroVR(dt: number, px: number, vr: any) {
    const B = this.B, P = this.P, ojo = B.cam.position, va = dt / (.55 * this.corto + .05), n = this.noche;
    if (this.modo == 1) { this.k = Math.min(1, this.k + va); if (this.k >= 1) { this.modo = 2; this.t = 0; } } else if (this.modo == 2) this.t = Math.min(1, this.t + (P.listas ? va * .7 : 0)); else if (this.modo == 3) { this.t = Math.max(0, this.t - va * 1.4); if (this.t <= 0) { this.modo = 4; this.debe = true; } }
    else if (this.modo == 4) { this.k = Math.max(0, this.k - va); if (this.k <= 0) { this.cortarVR(); return; } }
    const lleno = this.llena; n.position.copy(ojo); n.material.uniforms.k.value = SU(0, 1, this.k); if (n.material.transparent == lleno) { n.material.transparent = !lleno; n.material.needsUpdate = true; } n.renderOrder = lleno ? -1000 : 20.5;   // de noche cerrada va primero, como fondo; mientras se apaga, encima de todo
    const s = .75 * (.12 + .88 * SU(0, 1, this.t)); this.bola.scale.setScalar(s); this.bola.rotation.set(this.inc, this.rot, 0, "XYZ"); this.bola.updateMatrixWorld(true); P.grupo.visible = lleno && this.t > 0;
    if (lleno) { P.dibujo = Math.max(0, Math.min(2, Math.round(B.num("aguila_dibujo", 0)))); const o = this.bola.worldToLocal(ojo.clone()), l = o.length(); P.U.uPunto.value = 3; P.U.uSol.value.set(-.45, .5, .74).applyAxisAngle(new THREE.Vector3(0, 1, 0), Math.atan2(ojo.x - this.bola.position.x, ojo.z - this.bola.position.z)).applyQuaternion(this.bola.quaternion.clone().inverse()).normalize(); P.cuadro(o, px * 1.6, Math.max(.05, l - 1), 1, this.B.un.t.value); if (vr) vr.nota = "aguila"; }
    const v = new THREE.Vector3(), c = this.bola.position; this.nombres.forEach((e, i) => { v.copy(P.lugares[i]).applyQuaternion(this.bola.quaternion); const de = ojo.clone().sub(c).normalize().dot(v), on = this.ap.indexOf(i) >= 0, h = .085 * (on ? 1.3 : 1); e.visible = lleno && this.t > .95 && de > .3; if (e.visible) { e.position.copy(v).multiplyScalar(s * (1.06 + P.U.uQ.value[i].x * 1.2)).add(c); e.position.y += .07; e.scale.set(h * e.userData.ar, h, 1); e.material.opacity = on ? 1 : Math.min(1, (de - .3) * 5); } });
  }
  /** lo último antes de dibujar: con el globo, el bosque no se dibuja; al cuadro siguiente se le devuelve lo que tenía */
  esconder(deja: any[]) { if (!this.llena) return; for (const x of this.B.Scene.children) if (x != this.globo && deja.indexOf(x) < 0 && x.visible) { x.visible = false; this.ocultos.push(x); } }
  devolver() { for (const x of this.ocultos) x.visible = true; this.ocultos.length = 0; }
  private aparecer() { const B = this.B, o = this.L[this.isla]; if (!o || !o.A) return; const h = [B.cam.position.x - B.pos.x, B.cam.position.z - B.pos.z], k = o.A.brote ? 1.7 : 3.4, dx = B.cam.position.x - o.x, dz = B.cam.position.z - o.z, l = Math.hypot(dx, dz) || 1, m = new THREE.Vector3(0, 0, -1).applyQuaternion(B.cam.quaternion), g = Math.atan2(dx, dz) - Math.atan2(-m.x, -m.z), c = Math.cos(g), s = Math.sin(g); B.yaw += g; B.vuela.posar(); B.pos.x = o.x + dx / l * k - (h[0] * c + h[1] * s); B.pos.z = o.z + dz / l * k - (h[1] * c - h[0] * s); B.piso = null; }
  cortarVR() { if (!this.modo) return; this.modo = 0; this.debe = false; this.k = this.t = 0; this.devolver(); if (this.globo.parent) this.globo.parent.remove(this.globo); this.P.tope = 66000; this.P.ms = 3; this.B.botones(); }
  get va(): boolean { return this.fase == 1 || this.fase == 2 || this.modo == 1 || this.modo == 2; }
  get activa(): boolean { return this.fase > 0; }
  private get corto(): number { return window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches ? .15 : 1; }
  /** ¿cambió el .cfg? Entonces la barra de miradas se rehace */
  mira(): boolean { const h = this.B.num("aguila", 0) > .5, c = h != this.hay; this.hay = h; return c; }
  subir() {
    if (this.va || !this.B.todos.length) return; const B = this.B; if (this.fase == 3) { this.viaje = null; this.fase = 2; this.trepar(); return; }
    this.fase = 1; this.u = 0; B.viaje = null; let m = 1e9; this.islas(); this.isla = 0; this.L.forEach((o, i) => { const l = Math.hypot(o.x - B.pos.x, o.z - B.pos.z); if (l < m) { m = l; this.isla = i; } });   // se sale por la isla del árbol más cercano
  }
  /** `i` = a qué isla; sin decir nada, a la que se tiene enfrente */
  bajar(i = -1) {
    if (this.modo) { this.bajarVR(i); return; }
    if (this.fase == 1) { this.fase = 4; this.u = 1 - this.u; this.isla = -1; return; } if (this.fase != 2) return;
    if (i < 0) { let m = -2; this.P.lugares.forEach((v, j) => { const k = v.dot(this.d); if (k > m) { m = k; i = j; } }); }
    this.isla = i; this.fase = 3; const v = this.P.lugares[i].clone(); this.viaje = { a: this.d.clone(), b: v.addScaledVector(this.n, -.06).normalize(), h0: this.h, h1: CERCA, u: 0, T: 3.2 * this.corto };
  }
  /** al ponerse el casco, o si el bosque cambia: vuelve al suelo sin viaje */
  cortar() { if (!this.fase) return; this.fase = 0; this.viaje = null; this.tapar(0); if (this.caja) this.caja.style.display = "none"; this.B.botones(); }
  private islas() {
    const L = this.B.todos.slice().sort((a: any, b: any) => b.d.piezas.length - a.d.piezas.length).slice(0, MAX), m = Math.max(1, ...L.map((o: any) => o.d.piezas.length)), s = Math.max(1, ...L.map((o: any) => (o.d.senales || []).length)), I = L.map((o: any) => ({ alto: o.d.piezas.length / m, color: (o.d.senales || []).length / s }));
    const c = JSON.stringify([I, L.map((o: any) => o.d.nombre + o.d.piezas.length)]);
    if (this.P && this.P.islas.length != L.length) { this.P.soltar(); this.P = null; } if (!this.S) { this.S = new THREE.Scene(); this.cam = new THREE.PerspectiveCamera(45, 1, .01, 200); }
    if (!this.P) { this.P = new Planeta(I, 130000); } else if (c != this.claveI) this.P.setIslas(I); this.S.add(this.P.grupo); this.P.grupo.visible = true; this.L = L; if (c != this.claveI) { this.claveI = c; this.carteles(); }
  }
  /** los nombres son botones de verdad: se llega con el teclado */
  private carteles() {
    if (!this.caja) { this.caja = document.createElement("div"); this.caja.id = "bosque3d-islas"; this.caja.style.cssText = "position:fixed;inset:0;z-index:38;pointer-events:none;overflow:hidden;display:none"; document.body.appendChild(this.caja); } this.caja.innerHTML = "";
    this.L.forEach((o, i) => { const b = document.createElement("button"), n = o.d.piezas.length, s = document.createElement("span"); b.style.cssText = "position:absolute;left:0;top:0;border:0;border-radius:10px;background:rgba(5,10,16,.62);color:#f1fbf8;font:600 15px/1.25 system-ui,sans-serif;padding:6px 12px;min-height:44px;white-space:nowrap;cursor:pointer;pointer-events:auto"; b.textContent = o.d.nombre; s.style.cssText = "display:block;font-weight:400;font-size:13px"; s.textContent = n == 1 ? "1 obra" : n + " obras"; b.appendChild(s); b.onclick = () => this.bajar(i); this.caja.appendChild(b); });
  }
  private tapar(k: number) {
    if (!this.nube) { if (k <= 0) return; this.nube = document.createElement("div"); this.nube.id = "bosque3d-nube"; this.nube.style.cssText = "position:fixed;inset:0;z-index:37;pointer-events:none;background:radial-gradient(circle at 50% 40%,#dfe8ee,#9fb4c2)"; document.body.appendChild(this.nube); } this.nube.style.opacity = "" + k; this.nube.style.display = k > .002 ? "" : "none";
  }
  private get lejos(): number { return Math.max(2.1, 1.35 / Math.sin(Math.atan(Math.tan(this.cam.fov * Math.PI / 360) * Math.min(1, this.cam.aspect))) - 1); }
  private trepar() { this.viaje = { a: this.d.clone(), b: this.d.clone(), h0: this.h, h1: this.lejos, u: 0, T: 3.4 * this.corto }; }
  /** mientras se sube o se baja entre los árboles, sólo mueve la cámara del bosque. Devuelve true cuando lo que se ve es el planeta y el bosque descansa */
  cuadro(R: any, dt: number, w: number, h: number): boolean {
    const B = this.B; if (!this.fase) return false;
    if (this.fase == 1 || this.fase == 4) {
      this.u = Math.min(1, this.u + dt / (1.7 * this.corto)); const k = this.fase == 1 ? this.u : 1 - this.u, e = k * k; B.cam.position.y += 24 * e; B.cam.rotation.x += (-.75 - B.cam.rotation.x) * SU(0, 1, k); B.cam.updateMatrixWorld(); this.tapar(SU(.5, .97, k));
      if (this.u < 1) return false; if (this.fase == 4) { this.fase = 0; this.tapar(0); return false; }
      this.fase = 2; this.t = 0; this.P.listas = 0; this.gira = true; this.d.copy(this.P.lugares[this.isla]); this.n.set(0, 1, 0).addScaledVector(this.d, -this.d.y).normalize(); this.d.addScaledVector(this.n, -.06).normalize(); this.h = CERCA; this.viaje = null; this.yaw = B.yaw; this.pitch = B.pitch; this.cam.fov = w < h ? 58 : 45; this.cam.aspect = w / h;
    }
    const P = this.P, dy = B.yaw - this.yaw, dp = B.pitch - this.pitch, k = B.tecla, x = ((k.ArrowRight || k.KeyD ? 1 : 0) - (k.ArrowLeft || k.KeyA ? 1 : 0)) * dt * .9, y = ((k.ArrowUp || k.KeyW ? 1 : 0) - (k.ArrowDown || k.KeyS ? 1 : 0)) * dt * .9; B.yaw = this.yaw; B.pitch = this.pitch;
    if (P.listas) this.t += dt; if (P.listas && !this.viaje && this.fase == 2 && this.h == CERCA) this.trepar();
    if (dy || dp || x || y) { this.gira = false; const s = Math.min(1, this.h) * .8; this.girar(dy * s - x * s, dp * s + y * s); } else if (this.gira && !this.viaje) this.girar(-dt * .04, 0);
    const v = this.viaje; if (v) {
      v.u = Math.min(1, v.u + dt / v.T); const s = SU(0, 1, v.u), an = v.a.angleTo(v.b); this.h = Math.exp(Math.log(v.h0) + (Math.log(v.h1) - Math.log(v.h0)) * s);
      if (an > 1e-4) { const d = v.a.clone().applyAxisAngle(v.a.clone().cross(v.b).normalize(), an * SU(0, 1, Math.min(1, s * 1.5))); this.n.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(this.d, d)); this.d.copy(d); this.n.addScaledVector(d, -this.n.dot(d)).normalize(); }
      if (v.u >= 1) { this.viaje = null; if (this.fase == 3) { this.llegar(); return true; } }
    }
    P.dibujo = Math.max(0, Math.min(2, Math.round(B.num("aguila_dibujo", 0)))); this.cam.fov = w < h ? 58 : 45; this.cam.aspect = w / h; if (!this.viaje && this.fase == 2 && P.listas) this.h = this.lejos; P.mirar(R, this.cam, this.d, this.n, this.h, dt, h);
    this.tapar(Math.max(1 - SU(0, .8 * this.corto, this.t), this.fase == 3 && v ? SU(.8, .99, v.u) : 0)); try { R.clearDepth(); } catch (e) {} B.RM.Render(this.S, this.cam); this.nombrar(w, h); return true;
  }
  private girar(a: number, b: number) { const L = this.n.clone().cross(this.d).normalize(), q = new THREE.Quaternion().setFromAxisAngle(this.n, -a).multiply(new THREE.Quaternion().setFromAxisAngle(L, -b)); this.d.applyQuaternion(q).normalize(); this.n.applyQuaternion(q); this.n.addScaledVector(this.d, -this.n.dot(this.d)).normalize(); }
  /** adentro de la nube: el bosque de verdad, frente al árbol de esa isla */
  private llegar() {
    const B = this.B, o = this.L[this.isla]; this.fase = 4; this.u = 0; this.tapar(1); this.caja.style.display = "none"; if (o && o.A) { B.ir(o); B.pos.x = B.viaje.x; B.pos.z = B.viaje.z; B.viaje = null; B.yaw = Math.atan2(B.pos.x - o.x, B.pos.z - o.z); B.pitch = .22; B.vuela.posar(); B.piso = null; } B.botones();
  }
  private nombrar(w: number, h: number) {
    const c = this.cam.position, v = new THREE.Vector3(), ver = this.fase == 2 && this.t > .5 && this.h > .5, r = (this.B.RM.m_Renderer.domElement as HTMLElement).getBoundingClientRect(); this.caja.style.display = ver ? "" : "none"; if (!ver) return;
    this.P.lugares.forEach((p, i) => { const b = this.caja.children[i] as HTMLElement; v.copy(p).multiplyScalar(1.03 + this.P.U.uQ.value[i].x * 1.2); const ve = v.clone().sub(c).normalize().dot(p) < -.12; v.project(this.cam); b.style.display = ve ? "" : "none"; if (ve) b.style.transform = `translate(${r.left + (v.x + 1) / 2 * r.width}px,${r.top + (1 - v.y) / 2 * r.height}px) translate(-50%,-100%)`; });
  }
}
