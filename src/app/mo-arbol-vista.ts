/**
 * VISTA ÁRBOL de un proyecto .mol (FCA 20-dic-2026; forest-keeper 22-dic, paso 3b). URL del player: `?arbol_mol=animados`.
 * Lee la consola VIVA, arma los datos con mo-arbol-mol.ts y dibuja el árbol tapando la escena, que sigue corriendo debajo: de ahí salen
 * los valores. No evalúa nada: lee el último valor que cada efecto ya calculó. Sin el parámetro no se crea nada.
 *
 *  · tronco = el proyecto · ramas = objetos, más arriba cuanto más tarde se dibujan · hojas = parámetros que se mueven (reloj = color
 *    `reloj`, puntero = color `puntero`): suben y bajan dentro del rango que se les vio · arcos = un objeto usa a otro en sus fórmulas
 *  · disco = el horizonte (y sobre él, la entrada/salida) · raíces = archivos, debajo del objeto que los usa
 *
 * MODOS (`arbol_mol=`): `animados` (default) | `estructura` (todos los parámetros, quietos).
 * ESTILOS (`arbol_estilo=`): cada uno pisa sólo lo que cambia de `base` (misma herencia que mo-visual).
 * Cámara: arrastrar = rotar · rueda = zoom · `arbol_giro=0` la deja quieta.
 */
import * as THREE from "three";
import { moVisMerge } from "./mo-visual";
import { moArbolDeProyecto, moArbolMol, moArbolNodo, moArbolObjeto } from "./mo-arbol-mol";
import { moMoldeoObjectType, moMoldeoObjectTypeToText } from "./mo-moldeo-object-type.enum";

const ESTILOS: { [k: string]: any } = {
  base: { fondo: 0xf4efe4, tronco: 0x6b4f33, rama: 0x8a6a45, raiz: 0xa88d68, suelo: 0xc9b78f, sueloAlfa: 0.35, texto: "#3a2d1e", halo: "rgba(244,239,228,0.9)",
    reloj: 0x4f8f3a, puntero: 0xd98a2b, quieto: 0xb5a88f, archivo: 0x7f6a50, es: 0x2e6fd0, arco: 0x4f8f3a, arcoAlfa: 0.22, hoja: 0.034, largo: 1 },
  noche: { fondo: 0x0d1420, tronco: 0x5b6f8a, rama: 0x6f88a8, raiz: 0x3e5068, suelo: 0x24344a, sueloAlfa: 0.6, texto: "#dfe8f4", halo: "rgba(13,20,32,0.9)",
    reloj: 0x8fe07a, puntero: 0xffc766, quieto: 0x4a5a70, archivo: 0x6f88a8, arco: 0x8fe07a, arcoAlfa: 0.3 },
};
const AUREO = Math.PI * (3 - Math.sqrt(5));

interface Hoja { malla: any; valor: any; min: number; max: number; base: any; amp: number; }

/** los objetos de la consola como los pide moArbolDeProyecto; afuera la consola y los recursos internos del motor (sin .cfg) */
export function moArbolLeerConsola(consola: any): { objetos: moArbolObjeto[], valores: { [id: string]: any } } {
  const objetos: moArbolObjeto[] = [], valores: { [id: string]: any } = {};
  for (const o of consola.m_MoldeoObjects || []) {
    if (!o || o === consola || !o.m_Config) continue;
    const params = o.m_Config.m_Params || [];
    if (!params.length || (o.GetType() == moMoldeoObjectType.MO_OBJECT_RESOURCE && !o.m_Config.m_ConfigLoaded)) continue;
    const nombre = o.GetLabelName();
    objetos.push({ nombre, clase: o.GetName(), tipo: moMoldeoObjectTypeToText[o.GetType()],
      params: params.map((p: any) => {
        const activo = Math.max(0, p.GetIndexValue());
        valores[nombre + "." + p.GetName()] = p.m_Values[activo];
        return { nombre: p.GetName(), tipo: p.GetParamDefinition().m_TypeStr, activo,
          estados: p.m_Values.map((v: any) => v.m_List.map((b: any) => ("" + b.m_Text).trim())) };
      }) });
  }
  return { objetos, valores };
}

export class moArbolVista {
  modo = ""; estilo = "base"; error = "";
  datos: moArbolMol = null;
  private E: any; private consola: any;
  private escena: any; private raiz: any; private arbol: any; private cam: any;
  private hojas: Hoja[] = []; private firma = ""; private revisar = 0;
  private yaw = 0.4; private pitch = 0.16; private zoom = 1; private giro = 0.12; private lastT = 0; private quietoHasta = 0;

  constructor(busca: string = window.location.search) {
    const q = new URLSearchParams(busca);
    if (!q.has("arbol_mol")) return;
    this.modo = q.get("arbol_mol") == "estructura" ? "estructura" : "animados";
    const e = q.get("arbol_estilo"); this.estilo = e && ESTILOS[e] ? e : "base";
    this.E = moVisMerge(ESTILOS.base, ESTILOS[this.estilo]);
    const g = Number(q.get("arbol_giro")); if (q.has("arbol_giro") && !isNaN(g)) this.giro = g;
  }
  activa(): boolean { return this.modo != ""; }

  /** se cuelga de EndDraw: dibuja en el mismo destino que los efectos, después del último */
  arrancar(consola: any) {
    if (!this.activa()) return;
    this.consola = consola; (window as any).moArbolVista = this;
    const RM = consola.GetResourceManager().GetRenderMan(), fin = RM.EndDraw.bind(RM);
    this.camara(RM.m_Renderer.domElement);
    RM.EndDraw = () => { try { this.dibujar(RM.m_Renderer); } catch (e) { if (!this.error) { this.error = "" + e; console.error("arbol_mol:", e); } } fin(); };
  }

  /** qué estado tiene cada parámetro: si cambia, el árbol se rehace */
  private leerFirma(): string {
    return (this.consola.m_MoldeoObjects || []).map((o: any) => o && o.m_Config ? o.m_Config.m_Params.map((p: any) => p.GetIndexValue()).join() : "").join("|");
  }

  private mat(color: number, alfa = 1): any { return new THREE.MeshLambertMaterial({ color, transparent: alfa < 1, opacity: alfa, depthWrite: alfa >= 1 }); }
  private rotulo(t: string, alto: number): any {
    const cv = document.createElement("canvas"), cx = cv.getContext("2d"), fs = 44, pad = 10, font = fs + "px 'DejaVu Sans', sans-serif";
    cx.font = font; cv.width = Math.ceil(cx.measureText(t).width) + pad * 2; cv.height = fs + pad * 2;
    cx.font = font; cx.textBaseline = "middle"; cx.lineWidth = 9; cx.strokeStyle = this.E.halo; cx.strokeText(t, pad, cv.height / 2);
    cx.fillStyle = this.E.texto; cx.fillText(t, pad, cv.height / 2);
    const map = new THREE.CanvasTexture(cv); map.minFilter = THREE.LinearFilter;
    const s = new THREE.Sprite(new THREE.SpriteMaterial({ map, transparent: true, depthWrite: false, depthTest: false }));
    s.scale.set(alto * cv.width / cv.height, alto, 1); s.renderOrder = 10;
    return s;
  }
  private tubo(a: any, m: any, b: any, r: number, color: number, alfa = 1): any {
    const c = new THREE.QuadraticBezierCurve3(a, m, b);
    this.arbol.add(new THREE.Mesh(new THREE.TubeBufferGeometry(c, 20, r, 6, false), this.mat(color, alfa)));
    return c;
  }

  private construir() {
    if (this.arbol) {
      this.raiz.remove(this.arbol);
      this.arbol.traverse((c: any) => { if (c.geometry) c.geometry.dispose(); if (c.material) { if (c.material.map) c.material.map.dispose(); c.material.dispose(); } });
    }
    this.arbol = new THREE.Group(); this.raiz.add(this.arbol); this.hojas = [];
    const E = this.E, V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
    const { objetos, valores } = moArbolLeerConsola(this.consola);
    const D = this.datos = moArbolDeProyecto("proyecto", objetos);
    const de = (c: string, z: string) => D.nodos.filter((n) => n.clase == c && n.zona == z);
    const objs = de("objeto", "arriba"), alto = 2.2, punta: { [id: string]: any } = {}, rumbo: { [id: string]: number } = {};

    const suelo = new THREE.Mesh(new THREE.CircleBufferGeometry(1.9, 64), this.mat(E.suelo, E.sueloAlfa));
    (suelo.material as any).side = THREE.DoubleSide; suelo.rotation.x = -Math.PI / 2; this.arbol.add(suelo);
    const tronco = new THREE.Mesh(new THREE.CylinderBufferGeometry(0.025, 0.09, alto, 12), this.mat(E.tronco));
    tronco.position.y = alto / 2; this.arbol.add(tronco);

    objs.forEach((o, i) => {
      const f = objs.length > 1 ? i / (objs.length - 1) : 0.5, y = 0.45 + f * (alto - 0.5), az = i * AUREO;
      const L = (1.25 - 0.6 * f) * E.largo, dir = V(Math.cos(az), 0, Math.sin(az));
      const b = dir.clone().multiplyScalar(L).add(V(0, y + 0.35, 0));
      const c = this.tubo(V(0, y, 0), dir.clone().multiplyScalar(L * 0.55).add(V(0, y + 0.02, 0)), b, 0.011, E.rama);
      punta[o.id] = b; rumbo[o.id] = az;
      const r = this.rotulo(o.nombre, 0.075); r.position.copy(b).add(dir.clone().multiplyScalar(0.1)).add(V(0, 0.09, 0)); this.arbol.add(r);
      const ps = D.nodos.filter((n) => n.padre == o.id && (this.modo == "estructura" || n.tiempo || n.puntero));
      const lado = V(-Math.sin(az), 0, Math.cos(az));
      ps.forEach((p, j) => this.hoja(p, valores[p.id], c.getPoint(0.4 + 0.58 * (j + 0.5) / ps.length).add(lado.clone().multiplyScalar((j % 2 ? 1 : -1) * 0.06))));
    });
    de("objeto", "horizonte").forEach((o, i) => {
      const q = V(1.75 * Math.cos(i * AUREO), 0.03, 1.75 * Math.sin(i * AUREO)); punta[o.id] = q;
      const m = new THREE.Mesh(new THREE.BoxBufferGeometry(0.09, 0.06, 0.09), this.mat(E.es)); m.position.copy(q); this.arbol.add(m);
      const r = this.rotulo(o.nombre, 0.07); r.position.copy(q).add(V(0, 0.1, 0)); this.arbol.add(r);
    });
    // raíces: cada archivo cae debajo de la primera rama que lo usa; los recursos sin archivo, a continuación
    const abajo = D.nodos.filter((n) => n.zona == "abajo" && (n.clase == "archivo" || n.clase == "objeto"));
    abajo.forEach((a, i) => {
      const u = D.enlaces.find((e) => e.clase == "archivo" && e.a == a.id), az = u && rumbo[u.de] !== undefined ? rumbo[u.de] : i * AUREO;
      const L = 0.75 + 0.35 * (i % 3) / 2, b = V(L * Math.cos(az), -0.4 - 0.22 * (i % 4), L * Math.sin(az));
      this.tubo(V(0, 0.02, 0), V(b.x * 0.6, -0.12, b.z * 0.6), b, 0.007, E.raiz); punta[a.id] = b;
      const m = new THREE.Mesh(new THREE.OctahedronBufferGeometry(0.028), this.mat(E.archivo)); m.position.copy(b); this.arbol.add(m);
      const r = this.rotulo(a.nombre, 0.05); r.position.copy(b).add(V(0, -0.06, 0)); this.arbol.add(r);
    });
    // dependencias agrupadas objeto → objeto (el detalle param → param sería una maraña)
    const hechos: { [k: string]: boolean } = {}, obj = (id: string) => id.substring(0, id.lastIndexOf("."));
    for (const e of D.enlaces) {
      if (e.clase != "formula") continue;
      const a = obj(e.de), b = obj(e.a), k = a + ">" + b;
      if (a == b || hechos[k] || !punta[a] || !punta[b]) continue;
      hechos[k] = true;
      const m = punta[a].clone().add(punta[b]).multiplyScalar(0.5); m.y += 0.35;
      this.tubo(punta[a], m, punta[b], 0.003, E.arco, E.arcoAlfa);
    }
  }

  private hoja(p: moArbolNodo, valor: any, base: any) {
    const E = this.E, m = new THREE.Mesh(new THREE.SphereBufferGeometry(E.hoja, 12, 8), this.mat(p.tiempo ? E.reloj : p.puntero ? E.puntero : E.quieto));
    m.scale.set(1, 0.55, 1); m.position.copy(base); m.userData.id = p.id; this.arbol.add(m);
    if (this.modo == "animados" && valor) this.hojas.push({ malla: m, valor, min: Infinity, max: -Infinity, base, amp: 0.16 });
  }

  /** cada hoja se ubica en el rango que ella misma recorrió hasta ahora: compara movimiento, no magnitudes */
  private mover() {
    for (const h of this.hojas) {
      let v = NaN;
      for (const b of h.valor.m_List) { const x = Number(b.m_LastEval); if (!isNaN(x) && !/^[-+\d.\s]*$/.test("" + b.m_Text)) { v = x; break; } }
      if (isNaN(v)) continue;
      h.min = Math.min(h.min, v); h.max = Math.max(h.max, v);
      const r = h.max - h.min, u = r > 1e-9 ? (v - h.min) / r : 0.5;
      h.malla.position.y = h.base.y + (u - 0.5) * h.amp;
      const s = 0.75 + 0.6 * u; h.malla.scale.set(s, s * 0.55, s);
    }
  }

  private dibujar(R: any) {
    if (!this.escena) {
      this.escena = new THREE.Scene(); this.raiz = new THREE.Group(); this.escena.add(this.raiz);
      this.escena.add(new THREE.AmbientLight(0xffffff, 0.7));
      const sol = new THREE.DirectionalLight(0xffffff, 0.5); sol.position.set(2, 4, 3); this.escena.add(sol);
      this.cam = new THREE.PerspectiveCamera(36, 1, 0.01, 50);
    }
    const now = performance.now(), dt = this.lastT ? Math.min(0.1, (now - this.lastT) / 1000) : 0; this.lastT = now;
    if (now > this.revisar) { this.revisar = now + 400; const f = this.leerFirma(); if (f != this.firma) { this.firma = f; this.construir(); } }
    this.mover();
    if (now > this.quietoHasta) this.yaw += this.giro * dt;
    this.raiz.rotation.set(this.pitch, this.yaw, 0, "XYZ"); this.raiz.position.y = -0.72;
    const t = R.getSize(new THREE.Vector2()), aspecto = t.x / Math.max(1, t.y), k = Math.tan(18 * Math.PI / 180);
    this.cam.aspect = aspecto; this.cam.updateProjectionMatrix();
    this.cam.position.set(0, 0, Math.max(2.3 / k, 2.0 / (k * aspecto)) / this.zoom); this.cam.lookAt(0, 0, 0);
    const antes = new THREE.Color().copy(R.getClearColor()), alfa = R.getClearAlpha();
    R.setClearColor(this.E.fondo, 1); R.clear(true, true, false); R.setClearColor(antes, alfa);
    const auto = R.autoClear; R.autoClear = false; R.render(this.escena, this.cam); R.autoClear = auto;
  }

  private camara(el: HTMLElement) {
    let x = 0, y = 0, id = -1;
    const sobre = (e: any) => { const t = e.target as HTMLElement; return t === el || t.tagName == "CANVAS" || t.id == "moCanvas" || t.id == "moConnect"; };
    window.addEventListener("pointerdown", (e) => { if (sobre(e)) { id = e.pointerId; x = e.clientX; y = e.clientY; } });
    window.addEventListener("pointermove", (e) => {
      if (e.pointerId != id) return;
      this.yaw += (e.clientX - x) * 0.008; this.pitch = Math.max(-1.2, Math.min(1.2, this.pitch + (e.clientY - y) * 0.008));
      x = e.clientX; y = e.clientY; this.quietoHasta = performance.now() + 4000;
    });
    for (const n of ["pointerup", "pointercancel"]) window.addEventListener(n, () => { id = -1; });
    window.addEventListener("wheel", (e) => { if (sobre(e)) this.zoom = Math.max(0.4, Math.min(6, this.zoom * Math.exp(-e.deltaY * 0.0015))); }, { passive: true });
  }

  /** para las pruebas sin mirar la pantalla */
  resumen(): any {
    const n = (c: string) => this.datos ? this.datos.nodos.filter((x) => x.clase == c).length : 0;
    const y: any = {}; for (const h of this.hojas) y[h.malla.userData.id] = +h.malla.position.y.toFixed(4);
    return { modo: this.modo, estilo: this.estilo, error: this.error, objetos: n("objeto"), params: n("param"), archivos: n("archivo"), hojas: this.hojas.length,
      movidas: this.hojas.filter((h) => h.max - h.min > 1e-9).length, y };
  }
}
