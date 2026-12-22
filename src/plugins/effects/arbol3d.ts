import * as MO from "moldeojs";
import * as THREE from "three";
import { moCacheBust } from "../../app/mo-cache-bust";

/**
 * arbol3d — el ÁRBOL DE LA CARTA (LDP, ldps 26.690) en 3D, para rotarlo y girarlo (FCA 16-dic-2026).
 * Registrado como `arbol3d` (alias `arbol_carta`). Proyecto: molrepos/ldp/Arbol_Carta.
 *
 * DATOS: param `datos` (TEXT) = .json DEL PROYECTO (ruta relativa a la carpeta del .mol, o absoluta) con la salida de
 * `arbol_datos_puro()` de odoo_connector_api_ldps/models/ldps_arbol.py: planetas [{nombre, lon, signo, elemento, casa, frac, peso}],
 * aspectos [{a, b, aspecto, orbe, max}], cusps (12), signo/casa {Fuego,Tierra,Aire,Agua} en %, modalidad {Cardinal,Fija,Mutable},
 * motor, sueltos, nombre (opcional). Si la URL del player trae `?arbol=<url>` manda esa (para el iframe del escritorio).
 *
 * CÓMO SE ARMA (la misma lectura que el árbol 2D, llevada al espacio):
 *  · TRONCO en `capas` rodajas: cada rodaja es un cilindro partido en 4 SECTORES por elemento; abajo = elementos por CASA, arriba =
 *    elementos por SIGNO (se transforma de a poco), más ancho arriba. Cinturón a media altura = modalidades (C/F/M).
 *  · RAMAS = casas 7–12 (suben) y RAÍCES = casas 1–6 (bajan bajo el suelo), repartidas ALREDEDOR del tronco: `abanico` 0 = las 6 en
 *    360° (raíces corridas 30° para caer entre ramas); 1 = en un solo plano como el 2D (7 a la derecha → 12 a la izquierda; 1 a la
 *    izquierda → 6 a la derecha). Grosor = cuántos planetas lleva y su peso (Huber). Vacías = finas y tenues.
 *  · PLANETAS = esferas (color = elemento del signo, tamaño = peso Huber) sobre su rama/raíz, más lejos cuanto más avanzado en la casa
 *    (frac); varios en la misma casa se abren hacia los costados. Los del `motor` (T cuadrada) llevan un anillo.
 *  · ASPECTOS = tubos rectos entre planetas (rojo □ ☍ · azul △ ⚹ · amarillo ☌), más gruesos y opacos cuanto más exactos.
 *  · COPA = gajos translúcidos de un elipsoide, uno por elemento de SIGNO, proporcionales a su %. SUELO = disco translúcido.
 *  · ETIQUETAS (sprites que miran a la cámara): planeta (glifo + nombre) y punta de cada rama/raíz «C10 Piscis».
 *
 * CÁMARA ORBITAL propia: arrastrar = rotar (con inercia), rueda / pellizco = zoom, doble clic / doble toque = vista inicial;
 * `giro` = vueltas automáticas lentas (rad/s, se pausa al tocar y vuelve a los 4 s). `inclinacion` = pitch inicial (grados).
 */

const ORDEN = ["Fuego", "Tierra", "Aire", "Agua"];
// paleta del CARTAGRAMA (ldps.element / ldps.modality en prod, 16-dic-2026). arbol.json trae `colores` desde la base y pisa estos fallbacks.
const COL_SIGNO: { [k: string]: string } = { Fuego: "#FFB3B3", Tierra: "#B3D9B3", Aire: "#ecf000", Agua: "#B3D9FF" };
const COL_CASA: { [k: string]: string } = { Fuego: "#FFCCCC", Tierra: "#C7E6C7", Aire: "#FFFFCC", Agua: "#CCE5FF" };
const COL_MOD: { [k: string]: string } = { Cardinal: "#E34234", Fija: "#4B5320", Mutable: "#CD853F" };
const MODOS_SIGNO = ["Cardinal", "Fija", "Mutable"];   // signo k (0 = Aries) ⇒ MODOS_SIGNO[k % 3]
let COL: { [k: string]: number } = {}, COLC: { [k: string]: number } = {}, MODCOL: { [k: string]: number } = {};
const ASPCOL: { [k: string]: number } = { conjunction: 0xe0a800, opposition: 0xc0392b, square: 0xc0392b, trine: 0x2e6fd0, sextile: 0x2e6fd0 };
const GLIFO: { [k: string]: string } = { Sol: "☉", Luna: "☽", Mercurio: "☿", Venus: "♀", Marte: "♂", "Júpiter": "♃", Saturno: "♄",
  Urano: "♅", Neptuno: "♆", "Plutón": "♇" };
const SIGNOS = ["Aries", "Tauro", "Géminis", "Cáncer", "Leo", "Virgo", "Libra", "Escorpio", "Sagitario", "Capricornio", "Acuario", "Piscis"];

export enum moArbol3dParamIndex {
  A3_INLET = 0, A3_OUTLET, A3_SCRIPT, A3_ALPHA, A3_COLOR, A3_SYNC, A3_PHASE, A3_BLENDING, A3_FIRST_CUSTOM
};

export class moEffectArbol3d extends MO.moEffect {

  RM: MO.moRenderManager;
  GL: MO.moGLManager;
  Scene: any;

  /** públicos para el test headless */
  public datos: any = null; public datosUrl = ""; public error = "";
  public yaw = 0; public pitch = 0; public zoom = 1;

  private R: any;
  private raiz: any;          // grupo que gira (yaw/pitch)
  private arbol: any;         // contenido (se rehace al cambiar datos o params discretos)
  private cam: any;
  private clave = "";
  private vYaw = 0; private vPitch = 0;
  private drag: { id: number, x: number, y: number, t: number } = null;
  private ptrs: { [id: number]: { x: number, y: number, x0: number, y0: number, t0: number } } = {};
  private pinch: { d0: number, z0: number } = null;
  private lastTap = 0; private quietoHasta = 0; private bound = false; private drawT = 0; private lastT = 0;
  private texCache: any[] = [];

  constructor() {
    super();
    this.SetName("arbol3d");
  }

  Init(callback?: any): boolean {
    this.RM = this.m_pResourceManager.GetRenderMan();
    this.GL = this.m_pResourceManager.GetGLMan();
    if (this.PreInit((res) => { if (callback) callback(res); }) == false) return false;
    return true;
  }

  private has(n: string): boolean {
    const P = this.m_Config && this.m_Config.m_ParamsByName;
    return !!(P && P[n]);
  }
  private num(n: string, def: number): number {
    if (!this.has(n)) return def;
    try { const v = Number(this.m_Config.Eval(n)); return isNaN(v) ? def : v; } catch (e) { return def; }
  }
  private txt(n: string): string {
    if (!this.has(n)) return "";
    const P: any = this.m_Config.m_ParamsByName[n];
    let t = ""; try { t = ("" + P.m_Values[Math.max(0, P.GetIndexValue())].m_List[0].m_Text).trim(); } catch (e) {}
    return t == "default" ? "" : t;
  }

  // ---------------------------------------------------------------- datos
  private urlDatos(): string {
    try {
      const q = new URLSearchParams(window.location.search).get("arbol");
      if (q) return q;
    } catch (e) {}
    return this.txt("datos");
  }
  private cargar(url: string) {
    this.datosUrl = url; this.datos = null; this.clave = ""; this.error = "";
    if (!url) { this.error = "sin `datos`"; return; }
    let base = ""; try { base = "" + this.m_pResourceManager.GetDataMan().GetDataPath(); } catch (e) {}
    const full = /^(https?:)?\/\//.test(url) || url[0] == "/" ? url : base + url;
    fetch(moCacheBust(full), { cache: "no-cache", credentials: "same-origin" })
      .then((r) => { if (!r.ok) throw new Error("HTTP " + r.status); return r.json(); })
      .then((j: any) => { if (this.datosUrl == url) { this.datos = j; this.clave = ""; } })
      .catch((e) => { this.error = "" + e; console.warn("arbol3d: no pude leer `datos` " + full + ": " + e); });
  }

  // ---------------------------------------------------------------- construcción
  private mat(color: number, opacity = 1, extra: any = {}): any {
    const m = new THREE.MeshLambertMaterial(Object.assign({ color, transparent: opacity < 1, opacity }, extra));
    return m;
  }
  private etiqueta(texto: string, color = "#4a3b28", alto = 0.07, negrita = false): any {
    const fs = 48, pad = 10;
    const cv = document.createElement("canvas");
    const cx = cv.getContext("2d");
    const font = (negrita ? "bold " : "") + fs + "px 'DejaVu Sans', 'Segoe UI Symbol', sans-serif";
    cx.font = font;
    const w = Math.ceil(cx.measureText(texto).width) + pad * 2, h = fs + pad * 2;
    cv.width = w; cv.height = h;
    cx.font = font; cx.textBaseline = "middle";
    cx.lineWidth = 8; cx.strokeStyle = "rgba(251,247,238,0.92)"; cx.strokeText(texto, pad, h / 2);
    cx.fillStyle = color; cx.fillText(texto, pad, h / 2);
    const tex = new THREE.CanvasTexture(cv); tex.minFilter = THREE.LinearFilter;
    this.texCache.push(tex);
    const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true, depthWrite: false, depthTest: false }));
    sp.scale.set(alto * w / h, alto, 1);
    sp.renderOrder = 10;
    return sp;
  }
  private limpiar(o: any) {
    if (!o) return;
    o.traverse((c: any) => {
      if (c.geometry) c.geometry.dispose();
      if (c.material) { if (c.material.map) c.material.map.dispose(); c.material.dispose(); }
    });
    this.texCache = [];
  }

  private construir(d: any) {
    if (this.arbol) { this.raiz.remove(this.arbol); this.limpiar(this.arbol); }
    const A = new THREE.Group();
    this.arbol = A; this.raiz.add(A);
    this.paleta(d.colores || {}, Math.round(this.num("paleta", 1)));
    const abanico = this.num("abanico", 0) > 0.5;
    const capas = Math.max(4, Math.min(40, Math.round(this.num("capas", 14))));
    const altoT = this.num("alto_tronco", 1.1), rb = this.num("radio_base", 0.17), rt = this.num("radio_copa", 0.4);
    const verEtiquetas = this.num("etiquetas", 1) > 0.5;
    const op = this.num("copa", 0.13);
    const signo = d.signo || {}, casa = d.casa || {}, modal = d.modalidad || {};
    const totS = ORDEN.reduce((s, k) => s + (signo[k] || 0), 0) || 1;
    const totC = ORDEN.reduce((s, k) => s + (casa[k] || 0), 0) || 1;

    // --- suelo
    const suelo = new THREE.Mesh(new THREE.CircleBufferGeometry(2.0, 72), this.mat(0xd9c9a6, this.num("suelo", 0.22), { side: THREE.DoubleSide, depthWrite: false }));
    suelo.rotation.x = -Math.PI / 2; A.add(suelo);
    const borde = new THREE.Mesh(new THREE.RingBufferGeometry(1.985, 2.0, 96), this.mat(0xb9a98a, 0.8, { side: THREE.DoubleSide }));
    borde.rotation.x = -Math.PI / 2; A.add(borde);

    // ángulos de la rueda (modo grados y vistas nuevas): azimut = longitud − ASC, ASC a la izquierda, antihorario visto desde arriba
    const cuspsT: number[] = d.cusps || [];
    const ascT = cuspsT.length == 12 ? cuspsT[0] : 180;
    const phiT = (lon: number) => Math.PI + (lon - ascT) * Math.PI / 180;
    const pesoEn = (pred: (p: any) => boolean) => (d.planetas || []).filter(pred).reduce((s: number, p: any) => s + (p.peso || 2), 0);
    const tronco = Math.round(this.num("tronco", 1)), eclip = Math.round(this.num("ecliptica", 1));

    // --- tronco 1: TUBO DE LAS CASAS — la circunferencia del tronco es la rueda de casas (cada casa en su sector real),
    //     color = elemento natural de la casa (1·5·9 fuego, 2·6·10 tierra, 3·7·11 aire, 4·8·12 agua), se ensancha con el peso de sus planetas
    if (tronco == 1 && cuspsT.length == 12) {
      const ws = [...Array(12).keys()].map((c) => pesoEn((p: any) => p.casa == c + 1));
      const wmax = Math.max(1, ...ws);
      for (let c = 0; c < 12; c++) {
        const f0 = phiT(cuspsT[c]), da = ((((cuspsT[(c + 1) % 12] - cuspsT[c]) % 360) + 360) % 360) * Math.PI / 180;
        const k = (0.6 + 0.6 * ws[c] / wmax) * 0.62;   // fino y alargado (FCA)
        const g = new THREE.CylinderBufferGeometry(rt * 0.72 * k, rb * 1.05 * k, altoT, Math.max(3, Math.round(da * 20)), 1, false, f0 + Math.PI / 2, da);
        const m = new THREE.Mesh(g, this.mat(COLC[ORDEN[c % 4]], ws[c] ? 1 : 0.75));
        m.position.y = altoT / 2; A.add(m);
      }
    }
    // --- tronco 0: rodajas en sectores (casa abajo → signo arriba)
    const hc = altoT / capas;
    for (let i = 0; i < capas && !(tronco == 1 && cuspsT.length == 12); i++) {
      const t0 = i / capas, t1 = (i + 1) / capas, tm = (i + 0.5) / (capas - 0);
      const r0 = rb + (rt - rb) * Math.pow(t0, 1.6), r1 = rb + (rt - rb) * Math.pow(t1, 1.6);
      let a0 = 0;
      for (const k of ORDEN) {
        const p = (casa[k] || 0) / totC * (1 - tm) + (signo[k] || 0) / totS * tm;
        if (p <= 0.001) continue;
        const da = 2 * Math.PI * p;
        const g = new THREE.CylinderBufferGeometry(r1, r0, hc * 1.01, Math.max(3, Math.round(48 * p)), 1, false, a0, da);
        const m = new THREE.Mesh(g, this.mat(COL[k]));
        m.position.y = hc * (i + 0.5);
        A.add(m);
        a0 += da;
      }
    }
    // modalidades: 0 cinturón · 1 triskel en el suelo · 2 trenza que sube el tronco · 3 halo por planeta (ver hoja())
    const formaMod = Math.round(this.num("modalidades", 0));
    this.formaMod = formaMod;
    const ym = altoT * 0.45, rmod = rb + (rt - rb) * Math.pow(0.45, 1.6) + 0.035;
    const totM = (modal.Cardinal || 0) + (modal.Fija || 0) + (modal.Mutable || 0) || 1;
    if (formaMod == 1) this.triskel(A, modal, totM);
    if (formaMod == 2) this.trenza(A, modal, totM, altoT, rb, rt);
    this.anim = null;
    if (formaMod == 4) this.cicloMod(A, modal, totM, ym, rmod);
    let am = 0;
    for (const k of (formaMod == 0 ? MODOS_SIGNO : [])) {
      const da = 2 * Math.PI * (modal[k] || 0) / totM; if (da <= 0) continue;
      const tor = new THREE.Mesh(new THREE.TorusBufferGeometry(rmod, 0.028, 10, Math.max(4, Math.round(64 * da / (2 * Math.PI))), da), this.mat(MODCOL[k]));
      tor.rotation.x = Math.PI / 2; tor.rotation.z = am; tor.position.y = ym;
      A.add(tor); am += da;
    }

    // --- copa: gajos por elemento de signo
    const copaY = altoT + 0.45;
    let ac = 0;
    // --- eclíptica 1/2: el ZODÍACO como toro — cada signo en su arco real de 30°, color de su elemento, grosor ∝ peso de sus planetas
    if (eclip > 0) {
      const ws = [...Array(12).keys()].map((k) => pesoEn((p: any) => Math.floor((((p.lon % 360) + 360) % 360) / 30) == k));
      const wmax = Math.max(1, ...ws);
      for (let k = 0; k < 12; k++) {
        const env = eclip == 1;
        // envolvente: tubo de sección constante (no escalones); el peso del signo se lee en la opacidad + una cinta fina en el ecuador
        const R = env ? 1.15 : 2.0, tub = env ? 0.95 : 0.025 + 0.06 * ws[k] / wmax;
        const tor = new THREE.Mesh(new THREE.TorusBufferGeometry(R, tub, 24, 16, Math.PI / 6),
          this.mat(COL[ORDEN[k % 4]], env ? 0.035 + 0.17 * ws[k] / wmax : 0.9, { side: THREE.DoubleSide, depthWrite: !env }));
        if (env) {
          const cinta = new THREE.Mesh(new THREE.TorusBufferGeometry(R + tub, 0.012 + 0.04 * ws[k] / wmax, 8, 16, Math.PI / 6), this.mat(COL[ORDEN[k % 4]], 0.85));
          cinta.rotation.x = -Math.PI / 2; const gc = new THREE.Group(); gc.add(cinta); gc.rotation.y = phiT(k * 30); gc.position.y = (altoT + 0.2) / 2; A.add(gc);
        }
        tor.rotation.x = -Math.PI / 2;
        const gk = new THREE.Group(); gk.add(tor); gk.rotation.y = phiT(k * 30);
        if (env) { gk.position.y = (altoT + 0.2) / 2; gk.scale.set(1, 1.45, 1); tor.renderOrder = -1; } else gk.position.y = 0.01;
        A.add(gk);
      }
    }
    for (const k of ORDEN) {
      if (eclip > 0) break;
      const da = 2 * Math.PI * (signo[k] || 0) / totS; if (da <= 0) continue;
      const g = new THREE.SphereBufferGeometry(1.35, Math.max(4, Math.round(48 * da / (2 * Math.PI))), 24, ac, da);
      const m = new THREE.Mesh(g, this.mat(COL[k], op, { side: THREE.DoubleSide, depthWrite: false }));
      m.scale.set(1, 0.62, 1); m.position.y = copaY; m.renderOrder = -1;
      A.add(m); ac += da;
    }

    // --- ramas (7–12) y raíces (1–6)
    const pos: { [n: string]: any } = {};
    const porCasa: { [c: number]: any[] } = {};
    for (const p of (d.planetas || [])) (porCasa[p.casa] = porCasa[p.casa] || []).push(p);
    const cusps: number[] = d.cusps || [];
    const motor = new Set<string>(d.motor || []);
    const modoGrados = Math.round(this.num("modo", 1)) == 1;
    if (modoGrados) this.ramasGrados(A, d, pos, motor, altoT, verEtiquetas);
    for (let c = 1; c <= 12 && !modoGrados; c++) {
      const arriba = c >= 7, k = arriba ? c - 7 : c - 1;
      let az: number, ang: number;
      if (abanico) {
        // en un plano, como el 2D: rama 7 a la derecha (+x) → 12 a la izquierda; raíz 1 a la izquierda → 6 a la derecha
        az = 0;
        ang = arriba ? (12 + k * 156 / 5) : (192 + k * 156 / 5);
      } else {
        az = (k * 60 + (arriba ? 0 : 30)) * Math.PI / 180;
        ang = arriba ? 48 : -35;
      }
      const ps = (porCasa[c] || []).slice().sort((a, b) => a.frac - b.frac);
      const peso = ps.reduce((s, p) => s + (p.peso || 2), 0);
      const grosor = (0.008 + 0.007 * ps.length + 0.0008 * peso) * this.num("grosor_ramas", 1);
      let o: any, m: any, tip: any;
      if (abanico) {
        const r = ang * Math.PI / 180, L = arriba ? 1.45 : 1.25;
        o = new THREE.Vector3(0, arriba ? altoT - 0.08 : 0, 0);
        tip = new THREE.Vector3(L * Math.cos(r) * (arriba ? 1 : 1.15), o.y + L * Math.sin(r) * (arriba ? 0.95 : 0.85), 0);
        m = o.clone().lerp(tip, 0.5).add(new THREE.Vector3(0, arriba ? -0.18 : 0.14, 0));
      } else {
        const dir = new THREE.Vector3(Math.cos(az), 0, -Math.sin(az));
        if (arriba) {
          o = new THREE.Vector3(0, altoT - 0.08, 0);
          m = dir.clone().multiplyScalar(0.55).add(new THREE.Vector3(0, altoT + 0.2, 0));
          tip = dir.clone().multiplyScalar(1.35).add(new THREE.Vector3(0, altoT + 0.75, 0));
        } else {
          o = new THREE.Vector3(0, 0.02, 0);
          m = dir.clone().multiplyScalar(0.6).add(new THREE.Vector3(0, -0.22, 0));
          tip = dir.clone().multiplyScalar(1.3).add(new THREE.Vector3(0, -0.85, 0));
        }
      }
      const curva = new THREE.QuadraticBezierCurve3(o, m, tip);
      const tubo = new THREE.Mesh(new THREE.TubeBufferGeometry(curva, 32, grosor, 10, false),
        this.mat(arriba ? 0x7a5a35 : 0x9c7b52, ps.length ? 1 : 0.4));
      A.add(tubo);
      if (verEtiquetas && cusps.length == 12) {
        const et = this.etiqueta("C" + c + " " + SIGNOS[Math.floor(((cusps[c - 1] % 360) + 360) % 360 / 30)], "#7a6a50", 0.055);
        et.position.copy(tip).add(new THREE.Vector3(0, arriba ? 0.08 : -0.08, 0));
        A.add(et);
      }
      // hojas: planetas a lo largo de la rama; varios en la misma casa se abren a los costados
      const lado = new THREE.Vector3().subVectors(tip, o).cross(new THREE.Vector3(0, 1, 0));
      if (lado.lengthSq() < 1e-6) lado.set(0, 0, 1);
      if (abanico) lado.set(0, 0, 1);
      lado.normalize();
      ps.forEach((p: any, j: number) => {
        const f = 0.35 + 0.6 * p.frac;
        const off = (j - (ps.length - 1) / 2) * 0.13;
        const q = curva.getPoint(f).add(lado.clone().multiplyScalar(off));
        pos[p.nombre] = q;
        this.hoja(A, p, q, motor, verEtiquetas);
      });
    }

    // --- aspectos
    const grosA = this.num("grosor_aspectos", 1);
    for (const a of (d.aspectos || [])) {
      const pa = pos[a.a], pb = pos[a.b]; if (!pa || !pb) continue;
      const ex = Math.max(0, Math.min(1, 1 - (a.orbe || 0) / (a.max || 8)));
      const g = new THREE.TubeBufferGeometry(new THREE.LineCurve3(pa, pb), 1, (0.003 + 0.007 * ex) * grosA, 6, false);
      const m = new THREE.Mesh(g, this.mat(ASPCOL[a.aspecto] || 0x999999, 0.35 + 0.5 * ex, { depthWrite: false }));
      A.add(m);
    }

    // centrar verticalmente: pivote a media altura del conjunto
    const box = new THREE.Box3().setFromObject(A);
    const c = box.getCenter(new THREE.Vector3());
    A.position.set(0, -c.y, 0);
    this.altoTotal = box.max.y - box.min.y;
  }
  public altoTotal = 3;

  private formaMod = 0;

  /** colores del cartagrama: 0 = tal cual (pastel) · 1 = «impresión»: mismo tono, saturación ≤ 0.7 y luz ≤ 0.55 (sobre crema el pastel se lava) */
  private paleta(c: any, modo: number) {
    const fuerte = (hex: string) => {
      const col = new THREE.Color(hex);
      if (modo == 1) { const h: any = {}; col.getHSL(h); col.setHSL(h.h, Math.min(h.s, 0.7), Math.min(h.l, 0.55)); }
      return col.getHex();
    };
    const sig = Object.assign({}, COL_SIGNO, c.signo || {}), cas = Object.assign({}, COL_CASA, c.casa || {}), mod = Object.assign({}, COL_MOD, c.modalidad || {});
    COL = {}; COLC = {}; MODCOL = {};
    for (const k of ORDEN) { COL[k] = fuerte(sig[k]); COLC[k] = fuerte(cas[k]); }
    // la casa, más clara que el signo aun en «impresión»: misma luz que el signo + 0.12
    if (modo == 1) for (const k of ORDEN) { const col = new THREE.Color(COL[k]); const h: any = {}; col.getHSL(h); col.setHSL(h.h, h.s * 0.85, Math.min(0.8, h.l + 0.12)); COLC[k] = col.getHex(); }
    for (const k of MODOS_SIGNO) MODCOL[k] = new THREE.Color(mod[k]).getHex();
  }

  /**
   * CICLO DE LAS MODALIDADES (FCA 16-dic, v5): animación de partículas que se repite, duración de cada etapa ∝ % de su modalidad,
   * color de la etapa = color de la modalidad, con transición de forma y color:
   *   Cardinal = un punto que nace y crece · Fija = el punto se abre en un anillo que queda, creciendo apenas ·
   *   Mutable = el anillo se parte en pedazos de arco que se dispersan y se desvanecen. Se dibuja sobre el tronco (sin depth test).
   */
  private anim: any = null;
  private cicloMod(A: any, modal: any, tot: number, y: number, rmod: number) {
    const N = 900, FR = 7;
    const pos = new Float32Array(N * 3), th = new Float32Array(N), rj = new Float32Array(N * 3);
    for (let i = 0; i < N; i++) {
      th[i] = Math.random() * 2 * Math.PI;
      // dirección aleatoria en la esfera (para el punto) + jitter radial/vertical (para el anillo)
      const u = Math.random() * 2 - 1, a = Math.random() * 2 * Math.PI, q = Math.sqrt(1 - u * u);
      rj[i * 3] = q * Math.cos(a) * Math.cbrt(Math.random()); rj[i * 3 + 1] = u * Math.cbrt(Math.random()); rj[i * 3 + 2] = q * Math.sin(a) * Math.cbrt(Math.random());
    }
    const g = new THREE.BufferGeometry(); g.addAttribute("position", new THREE.BufferAttribute(pos, 3));
    const cv = document.createElement("canvas"); cv.width = cv.height = 64; const cx = cv.getContext("2d");
    const gr = cx.createRadialGradient(32, 32, 0, 32, 32, 32); gr.addColorStop(0, "rgba(255,255,255,1)"); gr.addColorStop(0.45, "rgba(255,255,255,0.8)"); gr.addColorStop(1, "rgba(255,255,255,0)");
    cx.fillStyle = gr; cx.fillRect(0, 0, 64, 64);
    const mat = new THREE.PointsMaterial({ size: 0.045 * this.num("tam_particulas", 1), map: new THREE.CanvasTexture(cv), transparent: true, depthWrite: false, depthTest: false, color: MODCOL.Cardinal });
    const pts = new THREE.Points(g, mat); pts.position.y = y; pts.renderOrder = 10; A.add(pts);
    const ciclo = Math.max(2, this.num("ciclo", 9));
    const f = MODOS_SIGNO.map((k) => Math.max(0.08, (modal[k] || 0) / tot));   // ninguna etapa desaparece del todo
    const sf = f[0] + f[1] + f[2];
    this.anim = { pts, pos, th, rj, N, FR, Rf: rmod + 0.22, dur: f.map((x) => ciclo * x / sf), ciclo, t0: performance.now() };
  }
  private animarMod(now: number) {
    const an = this.anim; if (!an) return;
    const t = ((now - an.t0) / 1000) % an.ciclo;
    let et = 0, t0 = 0; while (et < 2 && t > t0 + an.dur[et]) { t0 += an.dur[et]; et++; }
    const u = Math.min(1, (t - t0) / an.dur[et]);
    const ease = (x: number) => x < 0 ? 0 : x > 1 ? 1 : x * x * (3 - 2 * x);
    const Rf = an.Rf, P = an.pos, FR = an.FR;
    // color: transición desde la modalidad anterior en el primer 30 % de la etapa
    const cA = new THREE.Color(MODCOL[MODOS_SIGNO[(et + 2) % 3]]), cB = new THREE.Color(MODCOL[MODOS_SIGNO[et]]);
    an.pts.material.color.copy(cA.lerp(cB, ease(u / 0.3)));
    let op = 1;
    for (let i = 0; i < an.N; i++) {
      const th = an.th[i], jx = an.rj[i * 3], jy = an.rj[i * 3 + 1], jz = an.rj[i * 3 + 2];
      let x = 0, yy = 0, z = 0;
      if (et == 0) {                       // CARDINAL: el punto nace y crece
        const s = 0.015 + 0.09 * ease(u);
        x = jx * s; yy = jy * s; z = jz * s;
      } else if (et == 1) {                // FIJA: el punto se abre en anillo y queda, creciendo apenas
        const k = ease(u / 0.35), r = (0.1 + (Rf - 0.1) * k) * (1 + 0.07 * u), sp = 0.105 * (1 - k) + 0.02;
        x = Math.cos(th) * r * k + jx * sp; yy = jy * sp * 0.6; z = -Math.sin(th) * r * k + jz * sp;
      } else {                             // MUTABLE: el anillo se parte en arcos que se dispersan y se desvanecen
        const fr = Math.floor(th / (2 * Math.PI / FR)), mid = (fr + 0.5) * 2 * Math.PI / FR;
        const sep = ease(u / 0.25);        // primero se abren los huecos entre pedazos
        const tt = mid + (th - mid) * (1 - 0.35 * sep) + 0.25 * u * (fr % 2 ? 1 : -1);
        const r = Rf * 1.07 + 0.9 * ease(u) * (0.6 + 0.4 * ((fr * 37) % 7) / 7);
        x = Math.cos(tt) * r + jx * 0.02; yy = jy * 0.012 + (fr % 3 - 1) * 0.35 * ease(u); z = -Math.sin(tt) * r + jz * 0.02;
        op = Math.pow(1 - u, 1.3);
      }
      if (et == 0) op = ease(u / 0.25);
      P[i * 3] = x; P[i * 3 + 1] = yy; P[i * 3 + 2] = z;
    }
    an.pts.material.opacity = op;
    an.pts.geometry.attributes.position.needsUpdate = true;
  }

  /** TRISKEL celta en el suelo: un brazo-espiral por modalidad (cardinal / fija / mutable), largo y grosor ∝ su % */
  private triskel(A: any, modal: any, tot: number) {
    MODOS_SIGNO.forEach((k, i) => {
      const f = (modal[k] || 0) / tot; if (f <= 0) return;
      const pts: any[] = [], a0 = Math.PI / 2 + i * 2 * Math.PI / 3, vueltas = 0.6 + 1.1 * f, r0 = 0.3, r1 = 0.3 + 1.1 * f;
      for (let j = 0; j <= 40; j++) {
        const t = j / 40, a = a0 + t * vueltas * 2 * Math.PI, r = r0 + (r1 - r0) * t;
        pts.push(new THREE.Vector3(r * Math.cos(a), 0.015, -r * Math.sin(a)));
      }
      const g = new THREE.TubeBufferGeometry(new THREE.CatmullRomCurve3(pts), 80, 0.012 + 0.05 * f, 8, false);
      A.add(new THREE.Mesh(g, this.mat(MODCOL[k])));
      const fin = new THREE.Mesh(new THREE.SphereBufferGeometry(0.014 + 0.05 * f, 16, 12), this.mat(MODCOL[k]));
      fin.position.copy(pts[pts.length - 1]); A.add(fin);
    });
  }

  /** TRENZA: tres hebras helicoidales que suben por el tronco (raíz → copa), grosor ∝ % de cada modalidad */
  private trenza(A: any, modal: any, tot: number, altoT: number, rb: number, rt: number) {
    MODOS_SIGNO.forEach((k, i) => {
      const f = (modal[k] || 0) / tot; if (f <= 0) return;
      const pts: any[] = [];
      for (let j = 0; j <= 60; j++) {
        const t = j / 60, y = -0.05 + (altoT + 0.05) * t, r = (rb + (rt - rb) * Math.pow(t, 1.6)) * 0.62 * 1.1 + 0.03;
        const a = i * 2 * Math.PI / 3 + t * 2.5 * 2 * Math.PI;
        pts.push(new THREE.Vector3(r * Math.cos(a), y, -r * Math.sin(a)));
      }
      const g = new THREE.TubeBufferGeometry(new THREE.CatmullRomCurve3(pts), 160, 0.008 + 0.035 * f, 8, false);
      A.add(new THREE.Mesh(g, this.mat(MODCOL[k])));
    });
  }

  /** planeta = esfera (color del elemento, tamaño Huber) + anillo si es del motor (T cuadrada) + etiqueta */
  private hoja(A: any, p: any, q: any, motor: Set<string>, verEtiquetas: boolean) {
    const rad = 0.03 + 0.006 * (p.peso || 2);
    const esf = new THREE.Mesh(new THREE.SphereBufferGeometry(rad, 24, 16), this.mat(COL[p.elemento] || 0x888888));
    esf.position.copy(q); A.add(esf);
    if (motor.has(p.nombre)) {
      const an = new THREE.Mesh(new THREE.TorusBufferGeometry(rad * 1.45, 0.006, 8, 32), this.mat(0x222222));
      an.position.copy(q); A.add(an);
    }
    if (this.formaMod == 3 && p.lon != null) {
      // halo horizontal con la modalidad del signo del planeta
      const mk = MODOS_SIGNO[Math.floor((((p.lon % 360) + 360) % 360) / 30) % 3];
      const ha = new THREE.Mesh(new THREE.TorusBufferGeometry(rad * 2.0, 0.011, 8, 40), this.mat(MODCOL[mk]));
      ha.rotation.x = Math.PI / 2; ha.position.copy(q); A.add(ha);
    }
    if (verEtiquetas) {
      const et = this.etiqueta((GLIFO[p.nombre] || "") + " " + p.nombre, "#2b2219", 0.075, true);
      et.position.copy(q).add(new THREE.Vector3(0, rad + 0.06, 0));
      A.add(et);
    }
  }

  /**
   * MODO GRADOS (FCA 16-dic, v2): la rueda de la carta llevada al árbol.
   *  · azimut de cada planeta = su longitud − ASC (ASC a la izquierda, sentido antihorario visto DESDE ARRIBA) ⇒ desde arriba o desde
   *    abajo el árbol es la carta natal; el suelo es el HORIZONTE (eje ASC–DSC): lo que estaba bajo la tierra al nacer (casas 1–6) son
   *    RAÍCES (mundo subterráneo), lo que estaba en el cielo (7–12) son RAMAS (mundo celestial); el tronco es lo terrenal.
   *  · las ramas se bifurcan por CERCANÍA EN GRADOS: agrupamiento jerárquico sobre el círculo (se unen primero los más cercanos) ⇒ una
   *    conjunción comparte rama y se separa cerca de la punta; planetas lejanos se separan cerca del tronco. Grosor = Σ peso Huber.
   *  · distancia al tronco (`radio`): 0 = rápidos afuera (Luna en la punta, Plutón cerca del tronco) · 1 = lentos afuera · 2 = por la
   *    fracción recorrida de su casa.
   *  · suelo: las 12 cúspides (rayos) con su número y los 12 signos en el borde.
   */
  private ramasGrados(A: any, d: any, pos: { [n: string]: any }, motor: Set<string>, altoT: number, verEtiquetas: boolean) {
    const cusps: number[] = d.cusps || [];
    const asc = cusps.length == 12 ? cusps[0] : 180;
    const RAP = ["Luna", "Mercurio", "Venus", "Sol", "Marte", "Júpiter", "Saturno", "Urano", "Neptuno", "Plutón"];
    const modoR = Math.round(this.num("radio", 1));
    const rIn = 0.5, rOut = 1.5;
    const radioDe = (p: any) => {
      if (modoR == 2) return 0.6 + 0.85 * (p.frac == null ? 0.5 : p.frac);
      let i = RAP.indexOf(p.nombre); if (i < 0) i = 5;
      const t = i / (RAP.length - 1);                       // 0 = el más rápido
      return modoR == 1 ? rIn + (rOut - rIn) * t : rIn + (rOut - rIn) * (1 - t);
    };
    const phi = (lon: number) => Math.PI + (lon - asc) * Math.PI / 180;
    const dir = (f: number) => new THREE.Vector3(Math.cos(f), 0, -Math.sin(f));
    const cdist = (a: number, b: number) => { const x = Math.abs(((a - b) % 360 + 360) % 360); return Math.min(x, 360 - x); };
    const cmean = (items: { ang: number, w: number }[]) => {
      let x = 0, y = 0; for (const it of items) { x += it.w * Math.cos(it.ang * Math.PI / 180); y += it.w * Math.sin(it.ang * Math.PI / 180); }
      return ((Math.atan2(y, x) * 180 / Math.PI) % 360 + 360) % 360;
    };
    const yDe = (arriba: boolean, r: number) => arriba ? altoT - 0.04 + 0.62 * Math.pow(r, 0.85) : 0.02 - 0.6 * Math.pow(r, 0.9);
    const gr = this.num("grosor_ramas", 1);

    // suelo = la rueda: 12 cúspides + signos
    if (cusps.length == 12) {
      for (let c = 0; c < 12; c++) {
        const f = phi(cusps[c]), ang = c == 0 || c == 3 || c == 6 || c == 9;
        const g = new THREE.Geometry();
        g.vertices.push(dir(f).multiplyScalar(0.45).setY(0.004), dir(f).multiplyScalar(2.0).setY(0.004));
        A.add(new THREE.Line(g, new THREE.LineBasicMaterial({ color: ang ? 0x6b5a40 : 0xb9a98a, transparent: true, opacity: ang ? 0.9 : 0.6 })));
        if (verEtiquetas) {
          const mid = cusps[c] + (((cusps[(c + 1) % 12] - cusps[c]) % 360 + 360) % 360) / 2;
          const et = this.etiqueta(String(c + 1), "#8a7a5a", 0.06);
          et.position.copy(dir(phi(mid)).multiplyScalar(1.85)).setY(0.03); A.add(et);
        }
      }
      if (verEtiquetas) for (const [n, l] of [["ASC", cusps[0]], ["MC", cusps[9]]] as [string, number][]) {
        const et = this.etiqueta(n, "#4a3b28", 0.07, true); et.position.copy(dir(phi(l)).multiplyScalar(2.12)).setY(0.03); A.add(et);
      }
    }
    for (let k = 0; k < 12; k++) {
      const f0 = phi(k * 30);
      const g = new THREE.Geometry();
      g.vertices.push(dir(f0).multiplyScalar(1.94).setY(0.005), dir(f0).multiplyScalar(2.0).setY(0.005));
      A.add(new THREE.Line(g, new THREE.LineBasicMaterial({ color: 0x8a7a5a })));
      if (verEtiquetas) { const et = this.etiqueta(SIGNOS[k], "#a0906e", 0.045); et.position.copy(dir(phi(k * 30 + 15)).multiplyScalar(2.06)).setY(0.01); A.add(et); }
    }

    // un dendrograma por mundo: arriba (7–12) y abajo (1–6)
    for (const arriba of [true, false]) {
      const ps = (d.planetas || []).filter((p: any) => (p.casa ? p.casa >= 7 : Math.sin(phi(p.lon)) > 0) == arriba);
      if (!ps.length) continue;
      type N = { ang: number, w: number, r: number, spread: number, hijos: N[], p?: any, pos?: any };
      let nodos: N[] = ps.map((p: any) => ({ ang: p.lon, w: p.peso || 2, r: radioDe(p), spread: 0, hijos: [], p }));
      const hojas: N[] = nodos.slice();
      while (nodos.length > 1) {
        let bi = 0, bj = 1, bd = 1e9;
        for (let i = 0; i < nodos.length; i++) for (let j = i + 1; j < nodos.length; j++) {
          const dd = cdist(nodos[i].ang, nodos[j].ang); if (dd < bd) { bd = dd; bi = i; bj = j; }
        }
        const a = nodos[bi], b = nodos[bj];
        const n: N = { ang: cmean([a, b]), w: a.w + b.w, r: 0, spread: bd + Math.max(a.spread, b.spread), hijos: [a, b] };
        nodos = nodos.filter((x, k) => k != bi && k != bj); nodos.push(n);
      }
      const raizN = nodos[0];
      // radio de cada bifurcación: cerca de la punta si los hijos están pegados, cerca del tronco si están lejos
      const ubicar = (n: N): number => {
        if (!n.hijos.length) return n.r;
        const rmin = Math.min(...n.hijos.map(ubicar));
        n.r = rmin * Math.max(0.12, Math.min(0.82, 1 - n.spread / 110));
        return n.r;
      };
      ubicar(raizN);
      const P = (n: N) => dir(phi(n.ang)).multiplyScalar(n.r).setY(yDe(arriba, n.r));
      const origen = new THREE.Vector3(0, arriba ? altoT - 0.06 : 0.03, 0);
      const color = arriba ? 0x7a5a35 : 0x9c7b52;
      const tramo = (a: any, b: any, w: number) => {
        const m = a.clone().lerp(b, 0.5).add(new THREE.Vector3(0, arriba ? 0.06 : -0.05, 0));
        const g = new THREE.TubeBufferGeometry(new THREE.QuadraticBezierCurve3(a, m, b), 20, (0.006 + 0.0045 * Math.sqrt(w)) * gr, 8, false);
        A.add(new THREE.Mesh(g, this.mat(color)));
      };
      const dibujar = (n: N, desde: any) => {
        const q = P(n);
        tramo(desde, q, n.w);
        if (n.p) { pos[n.p.nombre] = q; this.hoja(A, n.p, q, motor, verEtiquetas); }
        for (const h of n.hijos) dibujar(h, q);
      };
      dibujar(raizN, origen);
      void hojas;
    }
  }

  // ---------------------------------------------------------------- dibujo
  Draw(p_tempo: MO.moTempo, p_parentstate: MO.moEffectState = null): void {
    this.BeginDraw(p_tempo, p_parentstate);
    if (this.RM == undefined) { this.EndDraw(); return; }
    const R = this.RM.m_Renderer; this.R = R;
    const now = performance.now(), dt = this.lastT ? Math.min(0.1, (now - this.lastT) / 1000) : 0; this.lastT = now;
    this.animarMod(now);

    if (!this.Scene) {
      this.Scene = new MO.moSceneNode();
      this.raiz = new THREE.Group(); this.Scene.add(this.raiz);
      this.Scene.add(new THREE.AmbientLight(0xffffff, 0.62));
      const sol = new THREE.DirectionalLight(0xffffff, 0.55); sol.position.set(2, 4, 3); this.Scene.add(sol);
      const contra = new THREE.DirectionalLight(0xffffff, 0.25); contra.position.set(-3, 1, -2); this.Scene.add(contra);
      this.pitch = this.num("inclinacion", 12) * Math.PI / 180;
    }
    const url = this.urlDatos();
    if (url != this.datosUrl) this.cargar(url);
    const clave = JSON.stringify([!!this.datos, Math.round(this.num("modo", 1)), Math.round(this.num("radio", 1)), Math.round(this.num("tronco", 1)), Math.round(this.num("ecliptica", 1)), Math.round(this.num("modalidades", 0)), Math.round(this.num("paleta", 1)), this.num("abanico", 0) > 0.5, Math.round(this.num("capas", 14)), this.num("etiquetas", 1) > 0.5,
      this.num("copa", 0.13), this.num("suelo", 0.22), this.num("grosor_ramas", 1), this.num("grosor_aspectos", 1), this.num("alto_tronco", 1.1), this.num("radio_base", 0.17), this.num("radio_copa", 0.4)]);
    if (this.datos && clave != this.clave) { this.clave = clave; try { this.construir(this.datos); } catch (e) { this.error = "" + e; console.error("arbol3d:", e); } }

    // alpha general
    const alpha = this.num("alpha", 1);
    this.raiz.visible = alpha > 0.001;

    this.drawT = now;
    this.bind(R);
    const rs: MO.moVector2 = new MO.moVector2(); R.getSize(rs);
    const vr = (window as any).moSalidaVR; if (vr && vr.presente()) { this.enVR(vr, dt); this.EndDraw(); return; }
    if (this.sala) this.salirVR();
    this.orbita(rs.width, rs.height, dt, now);
    try { R.clearDepth(); } catch (e) {}
    this.RM.Render(this.Scene, this.cam);
    this.EndDraw();
  }

  private sala: any = null;   // sólo dentro del casco: el piso y dónde está parado quien mira
  /** En VR (`?salida=vr`, mo-salida-vr.ts): el árbol delante de quien mira, de 1,4 m de alto y centrado casi a la altura de los ojos; se camina alrededor. No gira solo.
   *  Palanca: a los lados lo gira, adelante / atrás acerca y aleja; la derecha también lo gira de a 30°. Gatillo = volver a tenerlo de frente. */
  private enVR(vr: any, dt: number) {
    let q = this.sala; const m = vr.mando(), k = 1.4 / Math.max(1, this.altoTotal), lejos = 1.9;
    if (!q) {
      const piso = new THREE.Mesh(new THREE.CircleBufferGeometry(3.5, 64), new THREE.MeshBasicMaterial({ color: 0xc4b9a3 })); piso.rotation.x = -Math.PI / 2; this.Scene.add(piso);
      q = this.sala = { piso, x: 0, z: 0, giro: 0, n: 0, sesion: vr.sesion }; this.Scene.background = new THREE.Color(0xd6cdbb);   // el papel del cartagrama, más bajo: en el casco un fondo casi blanco encandila
      this.vYaw = this.vPitch = 0; this.drag = this.pinch = null;
    }
    if (q.sesion != vr.sesion) { q.sesion = vr.sesion; q.n = 0; }
    const en = () => [q.x + m.x * Math.cos(q.giro) + m.z * Math.sin(q.giro), q.z + m.z * Math.cos(q.giro) - m.x * Math.sin(q.giro)];
    if (q.n++ < 5 || m.gatillo >= 0) { q.giro = -m.mira; q.x = q.z = 0; const [x, z] = en(); q.x = -x; q.z = lejos - z; }   // los primeros cuadros el casco puede no saber todavía dónde está
    const [x, z] = en(), d = Math.max(.01, Math.hypot(x, z)), a = Math.max(Math.min(0, d - 4), Math.min(Math.max(0, d - .6), Math.max(-1, Math.min(1, m.avanza)) * dt)); q.x -= x / d * a; q.z -= z / d * a;
    this.yaw += m.lado * 1.6 * dt - m.giro;
    this.raiz.scale.setScalar(k); this.raiz.position.set(0, 1.25, 0); this.raiz.rotation.set(0, this.yaw, 0);
    for (const i of [0, 1]) vr.largo(i, .001, false);   // acá no hay nada que apuntar
    vr.espacio(this.Scene, q.x, q.z, q.giro, 1.6);
  }
  private salirVR() {
    this.Scene.remove(this.sala.piso); this.sala.piso.geometry.dispose(); this.sala.piso.material.dispose(); this.sala = null; this.Scene.background = null;
    this.raiz.scale.setScalar(1); this.raiz.position.set(0, 0, 0);
  }

  private orbita(w: number, h: number, dt: number, now: number) {
    if (!this.drag && !this.pinch) {
      if (this.vYaw || this.vPitch) {
        this.yaw += this.vYaw * dt; this.pitch = Math.max(-1.4, Math.min(1.4, this.pitch + this.vPitch * dt));
        const f = Math.pow(0.04, dt); this.vYaw *= f; this.vPitch *= f;
        if (Math.abs(this.vYaw) + Math.abs(this.vPitch) < 0.01) this.vYaw = this.vPitch = 0;
      } else if (now > this.quietoHasta) this.yaw += this.num("giro", 0.15) * dt;
    }
    this.raiz.rotation.set(this.pitch, this.yaw, 0, "XYZ");
    const aspect = w / Math.max(1, h), fov = 40;
    if (!this.cam) this.cam = new THREE.PerspectiveCamera(fov, aspect, 0.01, 100);
    this.cam.aspect = aspect; this.cam.updateProjectionMatrix();
    // a zoom 1 entra el árbol entero (alto y ancho ~ 3 unidades) con margen
    const alto = Math.max(2.2, this.altoTotal * 1.12), ancho = 3.3;
    const dh = (alto / 2) / Math.tan(fov / 2 * Math.PI / 180);
    const dw = (ancho / 2) / (Math.tan(fov / 2 * Math.PI / 180) * aspect);
    const D = Math.max(dh, dw) * this.num("distancia", 1.3);
    this.cam.position.set(0, 0, D / this.zoom); this.cam.lookAt(0, 0, 0); this.cam.updateMatrixWorld();
  }

  /** ¿el gesto es para la órbita? dibujada hace poco, fuera de modo Edit y sobre el lienzo (no sobre la interfaz) */
  private quiere(e: any): boolean {
    if (performance.now() - this.drawT > 500) return false;
    const te = (window as any).moTouchEdit; if (te && te.enabled) return false;
    const t = e.target as HTMLElement;
    return !!t && (t === (this.R && this.R.domElement) || t.tagName == "CANVAS" || t.id == "moCanvas" || t.id == "moConnect");
  }

  private bind(R: any) {
    if (this.bound) return;
    this.bound = true;
    try { (R.domElement as HTMLElement).style.touchAction = "none"; } catch (x) {}
    const ids = () => Object.keys(this.ptrs).map(Number);
    const reset = () => { this.yaw = 0; this.pitch = this.num("inclinacion", 12) * Math.PI / 180; this.zoom = 1; this.vYaw = this.vPitch = 0; };
    window.addEventListener("pointerdown", (e: PointerEvent) => {
      if (!this.quiere(e)) return;
      this.quietoHasta = performance.now() + 4000;
      if (e.pointerType != "mouse") {
        this.ptrs[e.pointerId] = { x: e.clientX, y: e.clientY, x0: e.clientX, y0: e.clientY, t0: performance.now() };
        if (ids().length == 2) {
          const [a, b] = ids().map((i) => this.ptrs[i]);
          this.pinch = { d0: Math.max(10, Math.hypot(a.x - b.x, a.y - b.y)), z0: this.zoom }; this.drag = null;
          if (e.cancelable) e.preventDefault(); return;
        }
        if (ids().length > 2) return;
      } else if (e.button !== 0) return;
      this.drag = { id: e.pointerId, x: e.clientX, y: e.clientY, t: performance.now() }; this.vYaw = this.vPitch = 0;
    });
    window.addEventListener("pointermove", (e: PointerEvent) => {
      const q = this.ptrs[e.pointerId]; if (q) { q.x = e.clientX; q.y = e.clientY; }
      if (this.pinch && q && ids().length == 2) {
        const [a, b] = ids().map((i) => this.ptrs[i]);
        this.zoom = Math.max(0.4, Math.min(6, this.pinch.z0 * Math.hypot(a.x - b.x, a.y - b.y) / this.pinch.d0));
        this.quietoHasta = performance.now() + 4000;
        if (e.cancelable) e.preventDefault(); return;
      }
      const d = this.drag; if (!d || e.pointerId !== d.id) return;
      const now = performance.now(), dx = e.clientX - d.x, dy = e.clientY - d.y, k = 0.008;
      this.yaw += dx * k; this.pitch = Math.max(-1.4, Math.min(1.4, this.pitch + dy * k));
      const dts = Math.max(1, now - d.t) / 1000;
      this.vYaw = dx * k / dts; this.vPitch = dy * k / dts;
      d.x = e.clientX; d.y = e.clientY; d.t = now;
      this.quietoHasta = now + 4000;
    });
    const up = (e: PointerEvent) => {
      const q = this.ptrs[e.pointerId];
      if (q) {
        delete this.ptrs[e.pointerId];
        if (this.pinch) { if (ids().length < 2) this.pinch = null; this.drag = null; return; }
        const now = performance.now();
        if (e.type == "pointerup" && now - q.t0 < 250 && Math.hypot(q.x - q.x0, q.y - q.y0) < 12) {
          if (now - this.lastTap < 350) { reset(); this.lastTap = 0; } else this.lastTap = now;
        }
      }
      const d = this.drag; if (!d || e.pointerId !== d.id) return;
      if (performance.now() - d.t > 80) this.vYaw = this.vPitch = 0;
      this.drag = null;
    };
    window.addEventListener("pointerup", up); window.addEventListener("pointercancel", up);
    const cv: HTMLElement = R.domElement || window as any;
    cv.addEventListener("wheel", (e: WheelEvent) => {
      if (!this.quiere(e)) return;
      if (e.cancelable) e.preventDefault();
      const dy = e.deltaMode == 1 ? e.deltaY * 16 : e.deltaY;
      this.zoom = Math.max(0.4, Math.min(6, this.zoom * Math.exp(-dy * 0.0015)));
      this.quietoHasta = performance.now() + 4000;
    }, { passive: false });
    window.addEventListener("dblclick", (e: MouseEvent) => { if (this.quiere(e)) reset(); });
  }

  /** para el test headless */
  public estado(): any {
    let mallas = 0; if (this.arbol) this.arbol.traverse((c: any) => { if (c.isMesh) mallas++; });
    return { datos: !!this.datos, url: this.datosUrl, error: this.error, mallas, planetas: this.datos ? (this.datos.planetas || []).length : 0,
      aspectos: this.datos ? (this.datos.aspectos || []).length : 0, yaw: this.yaw, pitch: this.pitch, zoom: this.zoom };
  }

  Update(p_Event: MO.moEventList): void { super.Update(p_Event); }

  GetDefinition(p_configdefinition?: MO.moConfigDefinition): MO.moConfigDefinition {
    p_configdefinition = super.GetDefinition(p_configdefinition);
    const F = MO.moParamType.MO_PARAM_FUNCTION;
    let idx = moArbol3dParamIndex.A3_FIRST_CUSTOM;
    p_configdefinition.Add("blending", MO.moParamType.MO_PARAM_BLENDING, moArbol3dParamIndex.A3_BLENDING, new MO.moValue("0", "NUM"));
    const defs: [string, string][] = [
      ["modo", "1"], ["radio", "1"], ["tronco", "1"], ["ecliptica", "1"], ["modalidades", "0"], ["paleta", "1"], ["abanico", "0"], ["capas", "14"], ["alto_tronco", "1.1"], ["radio_base", "0.17"], ["radio_copa", "0.4"],
      ["copa", "0.13"], ["suelo", "0.22"], ["grosor_ramas", "1"], ["grosor_aspectos", "1"], ["etiquetas", "1"], ["giro", "0.15"], ["inclinacion", "12"], ["distancia", "1.3"]];
    for (const [n, v] of defs) p_configdefinition.Add(n, F, idx++, new MO.moValue(v, "FUNCTION"));
    p_configdefinition.Add("datos", MO.moParamType.MO_PARAM_TEXT, idx++, new MO.moValue("", "TXT"));
    return this.m_Config.GetConfigDefinition();
  }
}

/** alias */
export class moEffectArbolCarta extends moEffectArbol3d { constructor() { super(); this.SetName("arbol_carta"); } }
