import * as THREE from "three";

/**
 * MODO CÓDIGO dentro del casco (FCA 26-dic-2026: «poder saber, entender cómo estás codificando cada cosa»).
 * Se apunta a algo y un panel dice qué es, qué plugin y qué .cfg lo hacen, qué función lo dibuja y qué parámetros lo mueven, con su valor de AHORA.
 * Los parámetros se leen del motor (m_Config); si una pieza tiene su obra corriendo, también los plugins y .cfg de esa obra. A mano sólo está `QUE`: qué función dibuja cada cosa.
 */
const F = "px system-ui, 'DejaVu Sans', sans-serif", M = "px ui-monospace, 'DejaVu Sans Mono', monospace";
const QUE: any = {
  arbol: { t: "Árbol", hace: [["arbol()", "bosque3d-arbol.ts"], ["malla()", "bosque3d.ts"]], p: ["tronco", "apertura", "torsion", "hilos", "savia", "viento", "relieve", "bruma"] },
  pieza: { t: "Pieza en su rama", hace: [["dibujar()", "bosque3d.ts"], ["injertar()", "bosque3d.ts"], ["pfGenealogia()", "particlesfractalgpu.ts"]], p: ["dibujos", "obras_vivas", "ciclo_obra", "recuerdo_grueso", "recuerdo_fino", "viento"] },
  raiz: { t: "Raíz (tarea)", hace: [["arbol()", "bosque3d-arbol.ts"], ["levantar()", "bosque3d.ts"]], p: ["hilos", "relieve", "etiquetas"] },
  flor: { t: "Flor (comentario o tarea)", hace: [["florecer()", "bosque3d.ts"], ["flor()", "bosque3d-senderos.ts"]], p: ["mirada", "viento"] },
  sendero: { t: "Sendero", hace: [["rizoma()", "bosque3d-senderos.ts"], ["andar()", "bosque3d.ts"]], p: ["senderos", "relieve", "savia"] },
  suelo: { t: "Suelo y curvas de nivel", hace: [["alto()", "bosque3d.ts"], ["levantar()", "bosque3d.ts"]], p: ["relieve", "bruma"] },
  abeja: { t: "Abeja", hace: [["abejaFractal()", "bosque3d-vr.ts"], ["volar()", "bosque3d-vr.ts"]], p: ["abejas", "abeja_forma", "abeja_apertura", "abeja_generaciones", "abeja_aleteo", "abeja_tamano"] },
};
const v2 = (n: number) => "" + Math.round(n * 100) / 100, archivo = (u: string) => decodeURIComponent(("" + u).split("?")[0].split("/").pop());
const fuera = /^(inlet|outlet|script)$/;

/** un efecto del motor, en datos: { plugin, cfg, P: [[nombre, valor, expresión]] } */
export function leerEfecto(e: any): any {
  const c = e.m_Config, P: any[] = []; for (const n of Object.keys((c && c.m_ParamsByName) || {})) {
    if (fuera.test(n)) continue; const p = c.m_ParamsByName[n]; let ex = "", v = "";
    try { const L = p.m_Values[Math.max(0, p.GetIndexValue())].m_List; ex = L.map((d: any) => ("" + (d.m_Text === undefined ? "" : d.m_Text)).trim()).join(" "); } catch (x) {}
    const ty = p.GetParamDefinition().m_Type; if (ty >= 6 && ty <= 15) v = ex; else if (p.m_Values[0] && p.m_Values[0].m_List.length == 1) try { const z = Number(c.Eval(n)); v = isNaN(z) ? ex : v2(z); } catch (x) { v = ex; } else v = ex;
    P.push([n, v, ex != "" && isNaN(Number(ex)) && ex != v ? ex : ""]);
  }
  let cfg = ""; try { cfg = "" + e.GetMobDefinition().GetConfigName(); } catch (x) {} if (!cfg) try { cfg = "" + e.GetConfigName(); } catch (x) {} return { plugin: "" + e.GetName(), cfg: cfg && archivo(cfg).replace(/\.cfg$/, "") + ".cfg", P };
}

export class Codigo {
  prendido = false; completo = false; fondo = .55; malla: any; que: any = null; texto: string[] = []; private cv = document.createElement("canvas"); private tex: any; private clave = ""; private t = 0;
  /** qué tan opaco es el fondo del panel: lo elige la persona y queda en su casco */
  cambiarFondo() { const N = [.15, .35, .55, .75, 1], i = N.findIndex((n) => n > this.fondo + .01); this.fondo = N[i < 0 ? 0 : i]; this.clave = ""; try { localStorage.setItem("mo_codigo_fondo", "" + this.fondo); } catch (e) { /* sin guardar */ } }
  constructor(private B: any) {
    try { const f = parseFloat(localStorage.getItem("mo_codigo_fondo")); if (f >= .1 && f <= 1) this.fondo = f; } catch (e) { /* el de siempre */ }
    this.tex = new THREE.CanvasTexture(this.cv); this.tex.minFilter = THREE.LinearFilter; this.tex.generateMipmaps = false;
    this.malla = new THREE.Mesh(new THREE.PlaneBufferGeometry(1, 1), new THREE.MeshBasicMaterial({ map: this.tex, transparent: true, depthTest: false, depthWrite: false, side: THREE.DoubleSide })); this.malla.renderOrder = 23; this.malla.frustumCulled = false; this.malla.visible = false;
  }
  /** qué señala el rayo `q`; las piezas y los árboles ya los buscó bosque3d */
  private senala(i: number, q: any, abeja: any): any {
    const B = this.B, a = B.piezaAp[i]; if (abeja) return { k: "abeja", de: abeja.de, id: "" }; if (a) return a.flor ? { k: "flor", de: a.flor.o, n: a.flor.L[0].n, a } : { k: a.raiz ? "raiz" : "pieza", de: B.T.find((o: any) => o.d == a.de), n: a.ficha.n, a };
    if (B.apuntado[i]) return { k: "arbol", de: B.apuntado[i], n: B.apuntado[i].d.nombre }; if (!q) return null;
    const p = q.de.clone(); for (let s = 0; s < 90; s++) { p.addScaledVector(q.hacia, .3); if (p.y > B.alto(p.x, p.z)) continue; for (const e of B.sen) for (const c of e.eje) if (Math.hypot(c[0] - p.x, c[1] - p.z) < .6) return { k: "sendero", e, n: B.T[e.a].d.nombre + " – " + B.T[e.b].d.nombre }; return { k: "suelo", x: p.x, z: p.z }; }
    return null;
  }
  /** lo propio de ESTE objeto: de dónde sale su forma */
  private suyo(q: any): string[][] {
    const B = this.B, o = q.de, A = o && o.A, L: string[][] = [];
    if (q.k == "arbol") L.push(["semilla", "" + o.d.semilla], ["alto", v2(A.alto) + " m"], ["radio", v2(A.radio) + " m"], ["piezas", "" + o.d.piezas.length], ["hilos dibujados", "" + A.hilos.length], ["suelo", v2(o.y) + " m"]);
    else if (q.k == "pieza") L.push(["id", "" + q.a.ficha.id], ["árbol", o ? o.d.nombre : ""], ["dibujo", q.a.ficha.vineta ? archivo(q.a.ficha.vineta) : "espiral (sin imagen)"], ["obra", q.a.ficha.mol ? q.a.ficha.mol + ".mol" : "no tiene"]);
    else if (q.k == "raiz") L.push(["árbol", o ? o.d.nombre : ""]); else if (q.k == "flor") L.push(["árbol", o ? o.d.nombre : ""], ["conversaciones", "" + q.a.flor.L.length], ["sin responder", "" + q.a.flor.sin], ["perfume", v2(q.a.flor.hu)]);
    else if (q.k == "sendero") L.push(["tipo", q.e.principal ? "principal" : "secundario"], ["largo", v2(q.e.largo) + " m"], ["marca", v2(B.marca(q.e))]); else if (q.k == "suelo") L.push(["altura acá", v2(B.alto(q.x, q.z)) + " m"]);
    else if (q.k == "abeja") L.push(["ronda", o ? o.d.nombre : "a quien camina"], ["células", B.adentro.molde ? "" + B.adentro.molde.celulas : ""]);
    return L;
  }
  /** los efectos de la obra que está corriendo en esa pieza */
  private obra(q: any): any[] {
    const v = this.B.viva; if (q.k != "pieza" || !v || v.a != q.a) return []; try { const W: any = v.f.contentWindow, m = W.MoldeoJSView.MoldeoCS.m_Console.m_EffectManager; return [].concat(m.m_PreEffects, m.m_Effects, m.m_PostEffects).filter((e: any) => e && e.m_Config).map(leerEfecto); } catch (e) { return []; }
  }
  /** cada cuadro. `sobre` = abeja apuntada por cada mano */
  cuadro(vr: any, abejas: any[], rumbo: number, p: any, now: number) {
    this.malla.visible = this.prendido; if (!this.prendido) { this.que = null; return; }
    const R = vr.rayos(); let q: any = null; for (let i = 0; i < 2 && !q; i++) if (R[i] && !(this.B.adentro.sobre[i] && this.B.adentro.sobre[i].id !== undefined)) q = this.senala(i, R[i], abejas[i]); if (q) this.que = q;
    const a = rumbo, m = this.malla; m.position.set(p.x - Math.sin(a) * 1.15, p.y - .06, p.z - Math.cos(a) * 1.15); m.rotation.set(0, a, 0, "YXZ"); if (now - this.t > 150) { this.t = now; try { this.pintar(); } catch (e) { this.prendido = false; console.error("bosque3d código:", e); } }
  }
  private pintar() {
    const q = this.que, W = 920, m = 36, L: any[] = [], ti = (t: string) => L.push({ t, f: "650 40" + F, c: "#f1fbf8", h: 54 }), su = (t: string) => L.push({ t, f: "600 25" + F, c: "#8ff0d8", h: 44, a: 12 }), fi = (a: string, b: string, c = "#f1fbf8") => L.push({ t: a, b, f: "400 27" + M, c: "#a9c6c2", d: c, h: 36 });
    const yo = leerEfecto(this.B); let mol = "Bosque_Forest.mol"; try { mol = archivo(new URLSearchParams(window.location.search).get("mol") || mol); } catch (e) {}
    if (this.completo) { ti("Todos los parámetros"); fi(yo.plugin, mol + " › " + yo.cfg); su("Nombre y valor de ahora"); for (const x of yo.P) fi(x[0], x[1] + (x[2] ? "  = " + x[2] : "")); }
    else if (!q) { ti("Modo código"); L.push({ t: "Apuntá a un árbol, una pieza, un sendero, el suelo o una abeja.", f: "400 28" + F, c: "#a9c6c2", h: 44 }); }
    else {
      const D = QUE[q.k]; ti(D.t + (q.n ? ": " + q.n : "")); su("Plugin y configuración"); fi(yo.plugin, mol + " › " + yo.cfg); su("Lo dibuja"); for (const h of D.hace) fi(h[0], h[1]);
      su("Parámetros que lo mueven"); for (const n of D.p) { const x = yo.P.find((k: any) => k[0] == n); fi(n, x ? x[1] + (x[2] ? "  = " + x[2] : "") : "falta en el .cfg", x ? "#ffe59a" : "#ffb3a4"); }
      const s = this.suyo(q); if (s.length) { su("De este objeto"); for (const x of s) fi(x[0], x[1]); }
      const O = this.obra(q); if (O.length) { su("La obra que corre acá: " + q.a.ficha.mol + ".mol"); for (const e of O) fi(e.plugin, e.cfg + " · " + e.P.length + " parámetros"); }
    }
    L.push({ t: this.completo ? "Gatillo: volver" : "Gatillo: todos los parámetros", f: "400 25" + F, c: "#8ff0d8", h: 40, a: 16 });
    const k = JSON.stringify(L); if (k == this.clave) return; this.clave = k; this.texto = L.map((l) => l.t + (l.b !== undefined ? " | " + l.b : "")); const c = this.cv.getContext("2d"), H = 2 * m + L.reduce((s, l) => s + l.h + (l.a || 0), 0); this.cv.width = W; this.cv.height = H; c.fillStyle = "rgba(11,21,27," + this.fondo + ")"; c.fillRect(0, 0, W, H); c.strokeStyle = "#2f5a58"; c.lineWidth = 4; c.strokeRect(2, 2, W - 4, H - 4); c.textBaseline = "top";
    const corta = (t: string, w: number) => { if (c.measureText(t).width <= w) return t; while (t.length > 1 && c.measureText(t + "…").width > w) t = t.slice(0, -1); return t + "…"; };
    let y = m; for (const l of L) { y += l.a || 0; c.font = l.f; c.fillStyle = l.c; c.fillText(corta(l.t, l.b === undefined ? W - 2 * m : 330), m, y); if (l.b !== undefined) { c.fillStyle = l.d; c.fillText(corta("" + l.b, W - 2 * m - 350), m + 350, y); } y += l.h; }
    const e = Math.min(.74 / W, 1.25 / H); this.malla.scale.set(W * e, H * e, 1); this.tex.needsUpdate = true;
  }
}
