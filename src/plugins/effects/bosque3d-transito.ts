import * as THREE from "three";
import { planeta, PLANETAS, ESPACIO, Nombre } from "./bosque3d-planetas"; import { astros } from "./bosque3d-cielo";
import { rotulo, deRotulo } from "./bosque3d-rotulo"; import { Signos, TRAZOS } from "./bosque3d-signos"; import { casas, casaDe, figuras, rueda, Figura } from "./bosque3d-casas"; import { Ventanas, equis, chinche } from "./bosque3d-ventanas";
/**
 * LOS TRÁNSITOS (FCA 28-dic-2026, #224: «cuando apunte con el joystick al planeta, ver en qué ángulo está, en qué signo y qué aspectos tiene con los otros… los tránsitos actuales»).
 * Se apunta al sol, la luna o un planeta: una ficha dice su grado y su signo, a qué altura está en el cielo y sus aspectos; en la cúpula, un arco de color va hacia cada uno de los que mira.
 * El gatillo la deja fija; otro gatillo la suelta. Posiciones geocéntricas, zodíaco tropical. Se calcula acá, sin pedirle nada a nadie.
 */
const G = Math.PI / 180, SIGNOS = ["Aries", "Tauro", "Géminis", "Cáncer", "Leo", "Virgo", "Libra", "Escorpio", "Sagitario", "Capricornio", "Acuario", "Piscis"];
/** nombre, ángulo, orbe (cuánto se puede apartar), color: los de LDP */
export const ASPECTOS: [string, number, number, string][] = [["Conjunción", 0, 8, "#ffb84d"], ["Sextil", 60, 5, "#5a9cff"], ["Cuadratura", 90, 8, "#ff6250"], ["Trígono", 120, 5, "#5a9cff"], ["Oposición", 180, 8, "#ff6250"]];
const vuelta = (x: number) => ((x % 360) + 360) % 360, entre = (a: number, b: number) => Math.abs(vuelta(a - b + 180) - 180);
export function grado(lon: number): string { const l = vuelta(lon); return Math.floor(l % 30) + "° " + SIGNOS[Math.floor(l / 30)]; }
/** dónde está cada uno en el zodíaco y qué aspectos tiene. `A` = astros() de ese momento */
export function transitos(ms: number, A: any): any[] {
  const L: any[] = [{ n: "sol", t: "Sol", lon: vuelta(A.lonSol), lat: 0, dir: A.sol }, { n: "luna", t: "Luna", lon: vuelta(A.lonLuna), lat: A.latLuna, dir: A.luna }];
  for (const n of Object.keys(PLANETAS)) { const p = planeta(n, ms), q = planeta(n, ms + 43200000); L.push({ n, t: PLANETAS[n].t, lon: vuelta(p.lon), lat: p.lat, retro: vuelta(q.lon - p.lon + 180) < 180 }); }
  for (const o of L) { o.asp = []; for (const x of L) if (x !== o) for (const a of ASPECTOS) { const f = Math.abs(entre(o.lon, x.lon) - a[1]); if (f <= a[2]) o.asp.push({ a, con: x, orbe: f }); } o.asp.sort((x: any, y: any) => x.orbe - y.orbe); }
  return L;
}
const DIA = 86400000, lonDe = (n: string, ms: number) => { if (n != "sol" && n != "luna") return vuelta(planeta(n, ms).lon); const A = astros(ms, 0, 0); return vuelta(n == "sol" ? A.lonSol : A.lonLuna); };
/** hacia dónde va: cuánto se corre en un día, a qué grado pasa y en cuánto tiempo (FCA #237) */
export function rumboDe(n: string, ms: number): { v: number; gr: number; falta: number; pasa: number } {
  const a = lonDe(n, ms), g0 = Math.floor(a), v = vuelta(lonDe(n, ms + DIA) - a + 180) - 180, paso = n == "luna" ? DIA / 24 : DIA / 4; let i = 1; while (i < 1600 && Math.floor(lonDe(n, ms + i * paso)) == g0) i++;
  let x = (i - 1) * paso, y = i * paso; for (let k = 0; k < 14; k++) { const m = (x + y) / 2; if (Math.floor(lonDe(n, ms + m)) == g0) x = m; else y = m; } const sube = vuelta(lonDe(n, ms + y) - a + 180) > 180; return { v, gr: sube ? g0 + 1 : g0, falta: y, pasa: ((sube ? g0 + 1 : g0 - 1) + 360) % 30 };
}
const minutos = (lon: number) => { const m = Math.floor(vuelta(lon) * 60 + 1e-6), g = Math.floor(m / 60); return SIGNOS[Math.floor(g / 30) % 12] + ", " + g % 30 + "° " + ("0" + m % 60).slice(-2) + "′"; };
export function enCuanto(ms: number): string { const h = ms / 3600000; return h < 1 ? "en " + Math.max(1, Math.round(h * 60)) + " min" : h < 48 ? "en " + Math.round(h) + " h" : "en " + (h < 240 ? ("" + Math.round(h / 2.4) / 10).replace(".", ",") : Math.round(h / 24)) + " días"; }
const RUMBO = ["norte", "noreste", "este", "sureste", "sur", "suroeste", "oeste", "noroeste"];
/** x = este, y = arriba, z = sur */
export function donde(d: number[]): string { const h = Math.round(Math.asin(Math.max(-1, Math.min(1, d[1]))) / G), r = RUMBO[Math.round(vuelta(Math.atan2(d[0], -d[2]) / G) / 45) % 8]; return h < 0 ? "debajo del horizonte" : h + "° sobre el horizonte, al " + r; }

const TRAMOS = 40, MAXARCOS = 6;
const ARCO_VS = `
attribute vec3 lado, color; attribute float va; uniform float uEsp; varying vec3 c; varying float s, x, arriba;
void main() { vec3 d = normalize(position + lado * 0.0045); c = color; s = va; x = lado == vec3(0.0) ? 0.0 : sign(uv.x - 0.5); arriba = max(uEsp, smoothstep(-0.02, 0.06, d.y)); vec4 q = projectionMatrix * vec4(mat3(modelViewMatrix) * d * 100.0, 1.0); gl_Position = vec4(q.xy, q.w * 0.99996, q.w); }`;
const ARCO_FS = `precision highp float; uniform float t, uVer; varying vec3 c; varying float s, x, arriba;
void main() { float b = 1.0 - abs(x), luz = b * b * (0.55 + 0.75 * smoothstep(0.75, 1.0, sin(s * 26.0 - t * 2.2))) * smoothstep(0.0, 0.05, s) * smoothstep(1.0, 0.95, s); gl_FragColor = vec4(c * luz * arriba * uVer, 1.0); }`;

/** LAS MARCAS: cuatro rayitas alrededor de cada astro mientras la banda está prendida (FCA #239: «donde hay un planeta, como una suerte de cursor»; #244: sin el círculo), así se encuentran también los que no se ven */
const MARCA_VS = `
attribute vec3 donde, color; attribute float fuerte; uniform float uEsp; varying vec2 u; varying vec3 c; varying float arriba;
void main() { u = uv * 2.0 - 1.0; vec3 X = normalize(cross(donde, vec3(0.0, 1.0, 0.0)) + vec3(1e-5, 0.0, 0.0)), Y = cross(X, donde), d = normalize(donde + (X * u.x + Y * u.y) * 0.021 * (1.0 + 0.25 * fuerte)); arriba = max(uEsp, smoothstep(-0.02, 0.05, donde.y)); c = color * (0.55 + 0.45 * fuerte); vec4 q = projectionMatrix * vec4(mat3(modelViewMatrix) * d * 100.0, 1.0); gl_Position = vec4(q.xy, q.w * 0.99995, q.w); }`;
const MARCA_FS = `precision highp float; uniform float uVer; varying vec2 u; varying vec3 c; varying float arriba;
void main() { float r = length(u), pata = exp(-pow(min(abs(u.x), abs(u.y)) * 26.0, 2.0)) * smoothstep(0.56, 0.64, r) * smoothstep(0.99, 0.93, r); gl_FragColor = vec4(c * pata * arriba * uVer, 1.0); }`;
export const deMarca = (U: any) => new THREE.ShaderMaterial({ vertexShader: MARCA_VS, fragmentShader: MARCA_FS, uniforms: U, transparent: true, depthTest: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending });
const TOPEM = 12;
export class Transito {
  /** moverla y dejarla fija (#421) */ ventanas: Ventanas;
  marcas: any;
  ficha: any; arcos: any; signos: Signos; fijo = ""; es = ""; L: any[] = []; private cv = document.createElement("canvas"); private tx: any; private clave = ""; private hecha = ""; private dicho = 0; private sena = new Nombre(); private ejes = [0, 1, 2, 3].map(() => new Nombre()); K: any = null; private figs: Figura[] = []; private UM: any; private va: any = null; private vaDe = ""; private traza = ""; private marcha = 0; /** el botón que se señala */ boton = ""; private cajas: any[] = []; private ancla: any = null; private mano: number[] = null; private ultima: any = null; private ve = 0; private U: any;
  constructor(private B: any) {
    this.cv.width = 1024; this.cv.height = 512; this.tx = rotulo(this.cv);
    this.ficha = new THREE.Mesh(new THREE.PlaneBufferGeometry(1, 1), deRotulo(new THREE.MeshBasicMaterial({ map: this.tx, transparent: true, depthTest: false, depthWrite: false, side: THREE.DoubleSide }))); this.ficha.renderOrder = 45; this.ficha.visible = false; this.ficha.name = "transito"; this.ventanas = new Ventanas(B, this);
    const n = MAXARCOS * (TRAMOS + 1) * 2, g = new THREE.BufferGeometry(), I: number[] = []; for (const [k, w] of [["position", 3], ["lado", 3], ["color", 3], ["uv", 2], ["va", 1]] as any[]) g.setAttribute(k, new THREE.BufferAttribute(new Float32Array(n * w), w));
    for (let a = 0; a < MAXARCOS; a++) for (let i = 0; i < TRAMOS; i++) { const o = (a * (TRAMOS + 1) + i) * 2; I.push(o, o + 1, o + 2, o + 1, o + 3, o + 2); } g.setIndex(I);
    this.U = { t: B.un.t, uVer: { value: 0 }, uEsp: ESPACIO }; this.arcos = new THREE.Mesh(g, new THREE.ShaderMaterial({ vertexShader: ARCO_VS, fragmentShader: ARCO_FS, uniforms: this.U, transparent: true, depthTest: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending })); this.arcos.frustumCulled = false; this.arcos.renderOrder = -57; this.arcos.visible = false; this.arcos.name = "aspectos"; this.signos = new Signos(B.un);
    { const g = new THREE.BufferGeometry(), I: number[] = [], V = new Float32Array(TOPEM * 8); for (let i = 0; i < TOPEM; i++) { V.set([0, 0, 1, 0, 0, 1, 1, 1], i * 8); const o = i * 4; I.push(o, o + 1, o + 2, o + 1, o + 3, o + 2); } for (const [k, w] of [["position", 3], ["donde", 3], ["color", 3], ["fuerte", 1]] as any[]) g.setAttribute(k, new THREE.BufferAttribute(new Float32Array(TOPEM * 4 * w), w)); g.setAttribute("uv", new THREE.BufferAttribute(V, 2)); g.setIndex(I);
      this.marcas = new THREE.Mesh(g, deMarca(this.UM = { uVer: { value: 0 }, uEsp: ESPACIO })); this.marcas.frustumCulled = false; this.marcas.renderOrder = -57.5; this.marcas.visible = false; this.marcas.name = "marcas"; }
  }
  /** en el realista de día los planetas no se ven, y lo que no se ve no se señala; salvo con la regla puesta, que dice dónde está cada uno */
  private seVe(n: string, d: number[]): boolean { const C = this.B.cielo; return !!C && C.malla.visible && C.ver > .3 && !!d && (d[1] > -.01 || ESPACIO.value > .5) && (n == "sol" || n == "luna" || this.B.num("planetas", 1) > .05 && (C.dibujados() > .12 || this.ve > .25)); }
  /** desde la altura, la Tierra puede estar adelante */
  private tapado(v: any): boolean { const A = this.B.aguila, g = A && A.k > .5 && A.grupo; if (!g) return false; const c = g.position.clone().sub(this.B.cam.position), b = c.dot(v); return b > 0 && c.lengthSq() - b * b < g.scale.x * g.scale.x; }
  lista(): any[] { const C = this.B.cielo; if (!C || !C.ahora) return this.L = []; const k = "" + Math.round(C.ms / (C.apura ? 1800000 : 60000)); if (k != this.clave) { this.clave = k; this.hecha = ""; this.L = transitos(C.ms, C.ahora); this.figs = figuras(this.L); this.K = casas(C.ms, this.B.num("latitud", -34.6), this.B.num("longitud", -58.4)); } const P = C.planetas.estado(); this.L[0].dir = C.ahora.sol; this.L[1].dir = C.ahora.luna; for (const o of this.L) for (const p of P) if (p.n == o.n) o.dir = p.dir; return this.L; }
  mundo(d: number[]): any { return new THREE.Vector3(d[0], d[1], d[2]).applyQuaternion(this.B.cielo.malla.quaternion); }
  /** ¿qué astro hay en esa dirección? */
  apuntar(hacia: any): string { const C = this.B.cielo; let m = .055, r = ""; for (const o of this.lista()) if (this.seVe(o.n, o.dir)) { const v = this.mundo(o.dir), g = Math.max(0, v.angleTo(hacia) - C.lupa.borde(o.n)); if (g < m && !this.tapado(v)) { m = g; r = o.n; } } return r; }
  tocar(n: string) { this.fijo = this.fijo == n ? "" : n; this.hecha = ""; this.marcha = 0; this.ancla = null; this.ventanas.olvidar(); }
  /** la agarran de la barrita: de ahí en más no sigue a su astro */
  quieta() { if (!this.ancla && this.ultima) this.ancla = this.ultima.clone(); this.mano = null; }
  /** el lienzo de la ficha tal como queda al fijarla: con la fecha escrita y sin los avisos del gatillo */
  copia(): any { const o = this.lista().filter((x) => x.n == this.fijo)[0]; this.boton = ""; if (o) this.escribir(o, true); this.hecha = ""; return this.cv; }
  /** qué botón de la ficha hay en ese punto. Sólo los tiene cuando el astro está fijo (FCA #237) */
  en(uv: any): string { const x = uv.x * this.cv.width, y = (1 - uv.y) * this.cv.height, q = this.cajas.filter((c) => x >= c.x && x <= c.x + c.w && y >= c.y && y <= c.y + c.h)[0]; return q ? q.id : this.cajas.length && x < 1024 ? "cerrar" : ""; }   // sobre el texto, el gatillo cierra, y la ✕ dice que se puede (FCA #272)
  /** un día más, un día menos, de corrido, o volver a hoy: el mismo «Días desde hoy» de los ajustes del cielo */
  hacer(id: string) { const B = this.B, d = Math.round(B.num("dias", 0)); if (!id) return; if (id == "cerrar") { if (this.fijo) this.tocar(this.fijo); this.boton = ""; return; } if (!this.ancla && this.ultima) this.ancla = this.ultima.clone();   // de ahí en más la ficha no se mueve: el astro corre, se pone y vuelve a salir, y el botón sigue bajo la mano
    if (id == "mas" || id == "menos") { this.marcha = 0; B.ajuste.dias = d + (id == "mas" ? 1 : -1); } else if (id == "hoy") { this.marcha = 0; B.ajuste.dias = 0; delete B.ajuste.tiempo; if (B.cielo) B.cielo.salto = 0; } else if (id == "sigue") this.marcha = this.marcha ? 0 : .01; this.hecha = ""; }
  /** la palanca, con un planeta fijo y señalado: lo acerca o lo aleja (#233). true = era para esto */
  acercar(n: string, v: number): boolean { const C = this.B.cielo; if (!n || n != this.fijo || !C || !C.lupa.sirve(n)) return false; if (v) C.lupa.mover(n, v); return true; }
  soltar() { this.ventanas.soltar(); this.ventanas.olvidar(); if (this.B.cielo) this.B.cielo.regla = 0; for (const e of this.ejes) e.malla.visible = false; this.fijo = this.es = this.boton = ""; this.marcha = 0; this.ancla = null; this.sena.malla.visible = this.marcas.visible = false; if (this.B.cielo) this.B.cielo.mirado = 0; if (this.B.cielo) this.B.cielo.lupa.soltar(); this.ve = 0; this.ficha.visible = this.arcos.visible = this.signos.malla.visible = false; }
  /** sin casco la ficha entra entera: a la derecha en una pantalla ancha, abajo en un teléfono */
  private enPantalla() {
    const c = this.B.cam, l = 1.5, H = 2 * l * Math.tan(c.fov * Math.PI / 360), W = H * c.aspect, f = this.ficha, r = this.cv.width / this.cv.height, ancha = c.aspect > 1.1; let w = ancha ? Math.min(W * .46, H * .72 * r) : W * .94 * (this.cv.width > 1306 ? this.cv.width / 1294 : 1); if (w / r > H * .8) w = H * .8 * r;   // en vertical el texto y los botones van de lado a lado, para que se lean; la rueda queda afuera
    f.scale.set(w, w / r, 1); f.quaternion.copy(c.quaternion); f.position.set(ancha ? W / 2 - w / 2 - W * .03 : Math.max(0, w / 2 - W * .47), ancha ? 0 : -H / 2 + w / r / 2 + H * .14, -l).applyQuaternion(c.quaternion).add(c.position);
  }
  /** cada cuadro. `n` = el que se señala ahora, o "" · `ojo` = desde dónde se mira */
  cuadro(n: string, ojo: any, dt: number) {
    if (this.fijo && !this.ficha.visible && this.ve < .01) this.ventanas.olvidar(); this.mirar(n, ojo, dt); const R = this.B.astros, C = this.B.cielo; this.UM.uVer.value = this.ve; if (!R || !R.va || !C || !C.aca) return;   // en el cielo real las marcas están siempre: dicen dónde buscar
    const L = this.lista(), k = this.clave + this.es; if (this.marcas.parent != C.malla) C.malla.add(this.marcas); if (k != this.marcada) { this.marcada = k; this.marcar(L); } this.marcas.visible = true; this.UM.uVer.value = 1;
  }
  private marcada = "";
  private mirar(n: string, ojo: any, dt: number) {
    const q = n || this.fijo, L = q || this.ve > .01 ? this.lista() : this.L, C = this.B.cielo; if (q) this.es = q; const o = L.filter((x) => x.n == this.es)[0], si = !!q && !!o && (!!this.ancla && this.fijo == o.n || this.seVe(o.n, o.dir)); if (this.fijo && q == this.fijo && !si) this.fijo = "";
    if (this.marcha && this.fijo) { this.marcha += dt; if (this.marcha > .7) { this.marcha = .01; this.B.ajuste.dias = Math.round(this.B.num("dias", 0)) + 1; } }
    if (C) { C.mirado += ((this.fijo ? 1 : 0) - C.mirado) * (1 - Math.exp(-dt * 4)); const p = C.lupa; if (this.fijo != p.n) p.soltar(); const x = p.n == this.es && p.k > .02 && this.B.num("realista", 0) > .5 ? +p.aumentos.toPrecision(2) : 0; if (x != this.dicho && Math.abs(p.quiere - p.k) < .01) { this.dicho = x; this.hecha = ""; } }
    this.ve += ((si ? 1 : 0) - this.ve) * (1 - Math.exp(-dt * (si ? 6 : 2.6)));   /* la regla eclíptica aparece al señalar un astro y se va despacio (FCA #258) */ if (C) C.regla = this.ve > .02 ? this.ve : 0; const v = this.ve > .02 && !!o && !!C && C.malla.visible; this.ficha.visible = this.arcos.visible = v; if (!v) { this.signos.cuadro(0); this.marcas.visible = this.sena.malla.visible = false; for (const e of this.ejes) e.malla.visible = false; return; }
    if (this.arcos.parent != C.malla) C.malla.add(this.arcos, this.signos.malla, this.sena.malla, this.marcas, ...this.ejes.map((e) => e.malla)); const h = o.n + this.clave + this.fijo + this.boton + (this.marcha ? 1 : 0), tr = o.n + this.clave + Math.round(C.ms / 5000); if (this.vaDe != o.n + this.clave) { this.vaDe = o.n + this.clave; this.va = rumboDe(o.n, C.ms); }
    if (h != this.hecha) { this.hecha = h; this.escribir(o); } this.marcas.visible = true; if (tr != this.traza) { this.traza = tr; this.marcar(L); this.trazar(o); this.signos.poner(tr, C.aca, o); }
    { const f = this.fijo == o.n ? this.ve : 0, V = this.va; this.signos.flecha(f, o.lon, o.lat, V.v, V.gr); this.sena.poner("mañana " + minutos(o.lon + V.v).replace(/^.*, /, "") + " · pasa a " + V.pasa + "° " + enCuanto(V.falta), C.aca(o.lon + V.v / 2, -Signos.borde), .035, f * Math.min(1, this.B.num("signos", 1))); }
    { const f = this.ve * Math.max(0, Math.min(1, this.B.num("casas", 1))) * Math.min(1, this.B.num("signos", 1)), K = this.K; this.signos.casas(K.c, f); ["Ascendente", "Fondo del cielo", "Descendente", "Medio cielo"].forEach((t, i) => { const l = K.c[i * 3], q = C.aca(l, 0), h = i == 1 ? 0 : .09, m = Math.hypot(q[0], q[1] + h, q[2]); this.ejes[i].poner(t + " · " + minutos(l), [q[0] / m, (q[1] + h) / m, q[2] / m], 0, f); }); }
    this.U.uVer.value = this.ve; this.signos.cuadro(this.ve * Math.max(0, Math.min(1, this.B.num("signos", 1)))); this.ficha.material.opacity = this.ve; const d = this.ancla && this.fijo == o.n ? this.ancla : this.mundo(o.dir); if (d !== this.ancla) this.ultima = d; const w = 1.05 * this.cv.width / 1024, l = 2.6, der = new THREE.Vector3(-d.z, 0, d.x); if (der.lengthSq() < 1e-4) der.set(1, 0, 0); der.normalize();
    this.ficha.position.copy(d).multiplyScalar(l).addScaledVector(der, .36 + w / 2); this.ficha.position.add(ojo); this.ficha.scale.set(w, w * this.cv.height / this.cv.width, 1); this.ficha.lookAt(this.ficha.position.clone().sub(d)); const pu = this.fijo == o.n && this.ventanas.puesta(); if (pu) { this.ficha.position.copy(pu.p); this.ficha.quaternion.copy(pu.q); }
    { const k = this.cajas.filter((q) => q.id == "mas")[0]; if (d !== this.ancla) this.mano = null; if (k) { const m = [((k.x + k.w / 2) / this.cv.width - .5) * w, (.5 - (k.y + k.h / 2) / this.cv.height) * this.ficha.scale.y, w / 2]; if (d !== this.ancla || !this.mano) this.mano = m; else this.ficha.position.add(new THREE.Vector3(this.mano[0] - m[0], this.mano[1] - m[1], 0).applyQuaternion(this.ficha.quaternion)).addScaledVector(der, pu ? 0 : this.mano[2] - m[2]); } }   // la ficha cambia de tamaño con lo que dice; el botón se queda bajo la mano   // de frente a la mirada: derecha aunque el astro esté alto
    if (!this.B.enVR && this.fijo == o.n) this.enPantalla();
  }
  private escribir(o: any, sello = false) {
    const R = o.asp.slice(0, MAXARCOS), cv = this.cv, c = cv.getContext("2d"), F = "px system-ui, 'DejaVu Sans', sans-serif", une = this.B.num("realista", 0) < .5 && this.B.num("espiral", 1) > 0 ? this.B.cielo.espiral.frase(o.n) : "", fija = this.fijo == o.n, FI = this.figs.filter((f) => f.de.indexOf(o) >= 0).slice(0, 2), alto = Math.max(fija ? 620 : 0, 306 + Math.max(1, R.length) * 66 + 60 + (une ? 112 : 0) + (FI.length ? 14 + FI.length * 60 : 0)), RR = Math.min(alto, 760) / 2 - 8; cv.width = fija ? 1306 + 2 * RR + 14 : 1024; cv.height = alto; c.clearRect(0, 0, cv.width, alto); this.cajas = [];
    c.fillStyle = "rgba(6,12,17,.86)"; c.strokeStyle = this.fijo == o.n ? "#dff5b0" : "rgba(150,190,190,.55)"; c.lineWidth = 5; const r = 34; c.beginPath(); c.moveTo(r, 4); c.arcTo(1020, 4, 1020, alto - 4, r); c.arcTo(1020, alto - 4, 4, alto - 4, r); c.arcTo(4, alto - 4, 4, 4, r); c.arcTo(4, 4, 1020, 4, r); c.closePath(); c.fill(); c.stroke();
    c.textBaseline = "middle"; const pon = (t: string, x: number, y: number, f: string, k: string) => { c.font = f + F; c.fillStyle = k; c.fillText(t, x, y, (fija && y < 100 ? 785 : 960) - x); };
    const z = this.B.num("hora", -1), ya = !sello && z < 0 && !Math.round(this.B.num("dias", 0)) && !this.B.cielo.salto, D = new Date(this.B.cielo.ms + this.B.num("huso", -3) * 3600000), dd = (x: number) => ("0" + x).slice(-2);
    pon(o.t + " en " + grado(o.lon).replace(/^(\d+°) (.*)$/, "$2, $1") + (o.retro ? " · retrógrado" : ""), 44, 66, "600 58", "#f6efdc"); pon(donde(o.dir) + " · casa " + casaDe(this.K.c, o.lon), 44, 134, "38", "#b9cfd0"); pon("Mañana: " + minutos(o.lon + this.va.v) + " · pasa a " + this.va.pasa + "° " + enCuanto(this.va.falta), 44, 190, "38", "#ffe9b0");
    pon(ya ? "Tránsitos de ahora" : "Tránsitos del " + dd(D.getUTCDate()) + "/" + dd(D.getUTCMonth() + 1) + ", " + dd(D.getUTCHours()) + ":" + dd(D.getUTCMinutes()), 44, 256, "600 34", "#dff5b0"); let y = 318;
    for (const x of R) { c.fillStyle = x.a[3]; c.beginPath(); c.arc(60, y, 14, 0, 7); c.fill(); pon(x.a[0] + " con " + (x.con.n == "luna" ? "la Luna" : x.con.n == "sol" ? "el Sol" : x.con.t) + ", " + grado(x.con.lon), 96, y, "42", "#f2ead6"); y += 66; } if (!R.length) { pon("Sin aspectos mayores", 44, y, "42", "#b9cfd0"); y += 66; }
    if (une) { pon("Visto desde el Sol", 44, y + 4, "600 34", "#dff5b0"); pon(une, 44, y + 60, "38", "#f2ead6"); y += 112; }
    if (FI.length) { y += 6; for (const f of FI) { pon(f.t + ", con " + f.de.filter((x) => x !== o).map((x) => x.n == "luna" ? "la Luna" : x.n == "sol" ? "el Sol" : x.t).join(", ").replace(/, ([^,]*)$/, " y $1"), 44, y, "38", "#dff5b0"); y += 60; } y += 8; }
    if (fija) rueda(c, 1306 + RR, alto / 2, RR, this.L, this.K, FI[0] || null, o.n, TRAZOS, F);
    if (!sello) pon(!this.B.enVR ? "✕: cerrar" : this.fijo == o.n ? "gatillo: cerrar" + (this.B.cielo.lupa.sirve(o.n) ? " · palanca: acercar" + (this.dicho > 1 ? " · ahora × " + this.dicho : "") : "") : "gatillo: dejar fija", 44, y + 4, "30", "#8fa9aa");
    if (fija) { equis(c, this.boton == "cerrar"); if (!sello && this.B.enVR) { chinche(c, this.boton == "fijar"); this.cajas.push({ id: "fijar", x: 794, y: 12, w: 108, h: 108 }); } }
    if (fija) { const K: string[][] = [["mas", "+ 1 día"], ["menos", "− 1 día"], ["sigue", this.marcha ? "parar" : "seguir"], ["hoy", "hoy"]], h = (alto - 8 - 3 * 14) / 4; c.textAlign = "center"; K.forEach(([id, t], i) => { const q = { id, x: 1046, y: 4 + i * (h + 14), w: 238, h }, on = this.boton == id || id == "sigue" && !!this.marcha; this.cajas.push(q); c.beginPath(); const r = 30; c.moveTo(q.x + r, q.y); c.arcTo(q.x + q.w, q.y, q.x + q.w, q.y + h, r); c.arcTo(q.x + q.w, q.y + h, q.x, q.y + h, r); c.arcTo(q.x, q.y + h, q.x, q.y, r); c.arcTo(q.x, q.y, q.x + q.w, q.y, r); c.closePath(); c.fillStyle = on ? "#dff5b0" : "rgba(14,30,36,.94)"; c.fill(); c.lineWidth = 4; c.strokeStyle = on ? "#f4ffd8" : "#4f8a86"; c.stroke(); c.font = "600 48" + F; c.fillStyle = on ? "#10201f" : "#f2ead6"; c.fillText(t, q.x + q.w / 2, q.y + h / 2, q.w - 24); }); c.textAlign = "left"; }
    this.tx.needsUpdate = true;
  }
  private marcar(L: any[]) { const A = this.marcas.geometry.attributes, k = new THREE.Color(); let n = 0; for (const o of L.slice(0, TOPEM)) { if (!o.dir) continue; const l = PLANETAS[o.n] ? PLANETAS[o.n].luz : o.n == "sol" ? [1, .8, .4] : [.85, .9, 1]; k.setRGB(l[0], l[1], l[2]); for (let j = 0; j < 4; j++) { A.donde.setXYZ(n, o.dir[0], o.dir[1], o.dir[2]); A.color.setXYZ(n, k.r, k.g, k.b); A.fuerte.setX(n, o.n == this.es ? 1 : 0); n++; } } for (const x of ["donde", "color", "fuerte"]) A[x].needsUpdate = true; this.marcas.geometry.setDrawRange(0, n / 4 * 6); }
  /** un arco por aspecto: va por la eclíptica y se levanta un poco, cada uno a su altura, para que no se tapen */
  private trazar(o: any) {
    const R = o.asp.slice(0, MAXARCOS), g = this.arcos.geometry, A = g.attributes, aca = this.B.cielo.aca, k = new THREE.Color(); let i = 0;
    R.forEach((x: any, j: number) => { k.set(x.a[3]); const d = vuelta(x.con.lon - o.lon + 180) - 180, P: any[] = []; for (let s = 0; s <= TRAMOS; s++) { const u = s / TRAMOS, q = aca(o.lon + d * u, o.lat + (x.con.lat - o.lat) * u + (4 + 3.5 * j) * Math.min(1, Math.abs(d) / 40) * Math.sin(Math.PI * u)); P.push(new THREE.Vector3(q[0], q[1], q[2])); }
      for (let s = 0; s <= TRAMOS; s++) { const T = P[Math.min(TRAMOS, s + 1)].clone().sub(P[Math.max(0, s - 1)]), N = new THREE.Vector3().crossVectors(P[s], T).normalize(); for (const m of [-1, 1]) { A.position.setXYZ(i, P[s].x, P[s].y, P[s].z); A.lado.setXYZ(i, N.x * m, N.y * m, N.z * m); A.color.setXYZ(i, k.r, k.g, k.b); A.uv.setXY(i, m < 0 ? 0 : 1, 0); A.va.setX(i, s / TRAMOS); i++; } } });
    for (const n of Object.keys(A)) A[n].needsUpdate = true; g.setDrawRange(0, R.length * TRAMOS * 6);
  }
}
