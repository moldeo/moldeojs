import * as THREE from "three";
import { planeta, PLANETAS, ESPACIO } from "./bosque3d-planetas";
import { rotulo, deRotulo } from "./bosque3d-rotulo"; import { Signos } from "./bosque3d-signos";
/**
 * LOS TRÁNSITOS (FCA 28-dic-2026, #224: «cuando apunte con el joystick al planeta, ver en qué ángulo está, en qué signo y qué aspectos tiene con los otros… los tránsitos actuales»).
 * Se apunta al sol, la luna o un planeta: una ficha dice su grado y su signo, a qué altura está en el cielo y sus aspectos; en la cúpula, un arco de color va hacia cada uno de los que mira.
 * El gatillo la deja fija; otro gatillo la suelta. Posiciones geocéntricas, zodíaco tropical, los siete que se ven a simple vista. Se calcula acá, sin pedirle nada a nadie.
 */
const G = Math.PI / 180, SIGNOS = ["Aries", "Tauro", "Géminis", "Cáncer", "Leo", "Virgo", "Libra", "Escorpio", "Sagitario", "Capricornio", "Acuario", "Piscis"];
/** nombre, ángulo, orbe (cuánto se puede apartar), color */
export const ASPECTOS: [string, number, number, string][] = [["Conjunción", 0, 8, "#ffe6a3"], ["Sextil", 60, 5, "#7fd4ff"], ["Cuadratura", 90, 7, "#ff7a5c"], ["Trígono", 120, 7, "#79e6a0"], ["Oposición", 180, 8, "#ff8fd0"]];
const vuelta = (x: number) => ((x % 360) + 360) % 360, entre = (a: number, b: number) => Math.abs(vuelta(a - b + 180) - 180);
export function grado(lon: number): string { const l = vuelta(lon); return Math.floor(l % 30) + "° " + SIGNOS[Math.floor(l / 30)]; }
/** dónde está cada uno en el zodíaco y qué aspectos tiene. `A` = astros() de ese momento */
export function transitos(ms: number, A: any): any[] {
  const L: any[] = [{ n: "sol", t: "Sol", lon: vuelta(A.lonSol), lat: 0, dir: A.sol }, { n: "luna", t: "Luna", lon: vuelta(A.lonLuna), lat: A.latLuna, dir: A.luna }];
  for (const n of Object.keys(PLANETAS)) { const p = planeta(n, ms), q = planeta(n, ms + 43200000); L.push({ n, t: PLANETAS[n].t, lon: vuelta(p.lon), lat: p.lat, retro: vuelta(q.lon - p.lon + 180) < 180 }); }
  for (const o of L) { o.asp = []; for (const x of L) if (x !== o) for (const a of ASPECTOS) { const f = Math.abs(entre(o.lon, x.lon) - a[1]); if (f <= a[2]) o.asp.push({ a, con: x, orbe: f }); } o.asp.sort((x: any, y: any) => x.orbe - y.orbe); }
  return L;
}
const RUMBO = ["norte", "noreste", "este", "sureste", "sur", "suroeste", "oeste", "noroeste"];
/** x = este, y = arriba, z = sur */
export function donde(d: number[]): string { const h = Math.round(Math.asin(Math.max(-1, Math.min(1, d[1]))) / G), r = RUMBO[Math.round(vuelta(Math.atan2(d[0], -d[2]) / G) / 45) % 8]; return h < 0 ? "debajo del horizonte" : h + "° sobre el horizonte, al " + r; }

const TRAMOS = 40, MAXARCOS = 6;
const ARCO_VS = `
attribute vec3 lado, color; attribute float va; uniform float uEsp; varying vec3 c; varying float s, x, arriba;
void main() { vec3 d = normalize(position + lado * 0.0045); c = color; s = va; x = lado == vec3(0.0) ? 0.0 : sign(uv.x - 0.5); arriba = max(uEsp, smoothstep(-0.02, 0.06, d.y)); vec4 q = projectionMatrix * vec4(mat3(modelViewMatrix) * d * 100.0, 1.0); gl_Position = vec4(q.xy, q.w * 0.99996, q.w); }`;
const ARCO_FS = `precision highp float; uniform float t, uVer; varying vec3 c; varying float s, x, arriba;
void main() { float b = 1.0 - abs(x), luz = b * b * (0.55 + 0.75 * smoothstep(0.75, 1.0, sin(s * 26.0 - t * 2.2))) * smoothstep(0.0, 0.05, s) * smoothstep(1.0, 0.95, s); gl_FragColor = vec4(c * luz * arriba * uVer, 1.0); }`;

export class Transito {
  ficha: any; arcos: any; signos: Signos; fijo = ""; es = ""; L: any[] = []; private cv = document.createElement("canvas"); private tx: any; private clave = ""; private hecha = ""; private dicho = 0; private ve = 0; private U: any;
  constructor(private B: any) {
    this.cv.width = 1024; this.cv.height = 512; this.tx = rotulo(this.cv);
    this.ficha = new THREE.Mesh(new THREE.PlaneBufferGeometry(1, 1), deRotulo(new THREE.MeshBasicMaterial({ map: this.tx, transparent: true, depthTest: false, depthWrite: false, side: THREE.DoubleSide }))); this.ficha.renderOrder = 45; this.ficha.visible = false; this.ficha.name = "transito";
    const n = MAXARCOS * (TRAMOS + 1) * 2, g = new THREE.BufferGeometry(), I: number[] = []; for (const [k, w] of [["position", 3], ["lado", 3], ["color", 3], ["uv", 2], ["va", 1]] as any[]) g.setAttribute(k, new THREE.BufferAttribute(new Float32Array(n * w), w));
    for (let a = 0; a < MAXARCOS; a++) for (let i = 0; i < TRAMOS; i++) { const o = (a * (TRAMOS + 1) + i) * 2; I.push(o, o + 1, o + 2, o + 1, o + 3, o + 2); } g.setIndex(I);
    this.U = { t: B.un.t, uVer: { value: 0 }, uEsp: ESPACIO }; this.arcos = new THREE.Mesh(g, new THREE.ShaderMaterial({ vertexShader: ARCO_VS, fragmentShader: ARCO_FS, uniforms: this.U, transparent: true, depthTest: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending })); this.arcos.frustumCulled = false; this.arcos.renderOrder = -57; this.arcos.visible = false; this.arcos.name = "aspectos"; this.signos = new Signos(B.un);
  }
  /** en el realista de día los planetas no se ven, y lo que no se ve no se señala */
  private seVe(n: string, d: number[]): boolean { const C = this.B.cielo; return !!C && C.malla.visible && C.ver > .3 && !!d && (d[1] > -.01 || ESPACIO.value > .5) && (n == "sol" || n == "luna" || this.B.num("planetas", 1) > .05 && C.aLaVista() > .3); }
  /** desde la altura, la Tierra puede estar adelante */
  private tapado(v: any): boolean { const A = this.B.aguila, g = A && A.k > .5 && A.grupo; if (!g) return false; const c = g.position.clone().sub(this.B.cam.position), b = c.dot(v); return b > 0 && c.lengthSq() - b * b < g.scale.x * g.scale.x; }
  private lista(): any[] { const C = this.B.cielo; if (!C || !C.ahora) return this.L = []; const k = "" + Math.round(C.ms / 60000); if (k != this.clave) { this.clave = k; this.hecha = ""; this.L = transitos(C.ms, C.ahora); } const P = C.planetas.estado(); this.L[0].dir = C.ahora.sol; this.L[1].dir = C.ahora.luna; for (const o of this.L) for (const p of P) if (p.n == o.n) o.dir = p.dir; return this.L; }
  private mundo(d: number[]): any { return new THREE.Vector3(d[0], d[1], d[2]).applyQuaternion(this.B.cielo.malla.quaternion); }
  /** ¿qué astro hay en esa dirección? */
  apuntar(hacia: any): string { const C = this.B.cielo; let m = .055, r = ""; for (const o of this.lista()) if (this.seVe(o.n, o.dir)) { const v = this.mundo(o.dir), g = Math.max(0, v.angleTo(hacia) - C.lupa.borde(o.n)); if (g < m && !this.tapado(v)) { m = g; r = o.n; } } return r; }
  tocar(n: string) { this.fijo = this.fijo == n ? "" : n; this.hecha = ""; }
  /** la palanca, con un planeta fijo y señalado: lo acerca o lo aleja (#233). true = era para esto */
  acercar(n: string, v: number): boolean { const C = this.B.cielo; if (!n || n != this.fijo || !C || !C.lupa.sirve(n)) return false; if (v) C.lupa.mover(n, v); return true; }
  soltar() { this.fijo = this.es = ""; if (this.B.cielo) this.B.cielo.lupa.soltar(); this.ve = 0; this.ficha.visible = this.arcos.visible = this.signos.malla.visible = false; }
  /** cada cuadro. `n` = el que se señala ahora, o "" · `ojo` = desde dónde se mira */
  cuadro(n: string, ojo: any, dt: number) {
    const q = n || this.fijo, L = q || this.ve > .01 ? this.lista() : this.L, C = this.B.cielo; if (q) this.es = q; const o = L.filter((x) => x.n == this.es)[0], si = !!q && !!o && this.seVe(o.n, o.dir); if (this.fijo && q == this.fijo && !si) this.fijo = "";
    if (C) { const p = C.lupa; if (this.fijo != p.n) p.soltar(); const x = p.n == this.es && p.k > .02 && this.B.num("realista", 0) > .5 ? +p.aumentos.toPrecision(2) : 0; if (x != this.dicho && Math.abs(p.quiere - p.k) < .01) { this.dicho = x; this.hecha = ""; } }
    this.ve += ((si ? 1 : 0) - this.ve) * (1 - Math.exp(-dt * 9)); const v = this.ve > .02 && !!o && !!C && C.malla.visible; this.ficha.visible = this.arcos.visible = v; if (!v) { this.signos.cuadro(0); return; }
    if (this.arcos.parent != C.malla) C.malla.add(this.arcos, this.signos.malla); const h = o.n + this.clave + this.fijo; if (h != this.hecha) { this.hecha = h; this.escribir(o); this.trazar(o); this.signos.poner(h, C.aca, o); }
    this.U.uVer.value = this.ve; this.signos.cuadro(this.ve * Math.max(0, Math.min(1, this.B.num("signos", 1)))); this.ficha.material.opacity = this.ve; const d = this.mundo(o.dir), w = 1.05, l = 2.6, der = new THREE.Vector3(-d.z, 0, d.x); if (der.lengthSq() < 1e-4) der.set(1, 0, 0); der.normalize();
    this.ficha.position.copy(d).multiplyScalar(l).addScaledVector(der, .36 + w / 2); this.ficha.position.add(ojo); this.ficha.scale.set(w, w * this.cv.height / this.cv.width, 1); this.ficha.lookAt(this.ficha.position.clone().sub(d));   // de frente a la mirada: derecha aunque el astro esté alto
  }
  private escribir(o: any) {
    const R = o.asp.slice(0, MAXARCOS), cv = this.cv, c = cv.getContext("2d"), F = "px system-ui, 'DejaVu Sans', sans-serif", une = this.B.num("realista", 0) < .5 && this.B.num("espiral", 1) > 0 ? this.B.cielo.espiral.frase(o.n) : "", alto = 250 + Math.max(1, R.length) * 66 + 60 + (une ? 112 : 0); cv.width = 1024; cv.height = alto; c.clearRect(0, 0, 1024, alto);
    c.fillStyle = "rgba(6,12,17,.86)"; c.strokeStyle = this.fijo == o.n ? "#dff5b0" : "rgba(150,190,190,.55)"; c.lineWidth = 5; const r = 34; c.beginPath(); c.moveTo(r, 4); c.arcTo(1020, 4, 1020, alto - 4, r); c.arcTo(1020, alto - 4, 4, alto - 4, r); c.arcTo(4, alto - 4, 4, 4, r); c.arcTo(4, 4, 1020, 4, r); c.closePath(); c.fill(); c.stroke();
    c.textBaseline = "middle"; const pon = (t: string, x: number, y: number, f: string, k: string) => { c.font = f + F; c.fillStyle = k; c.fillText(t, x, y, 960 - x); };
    const z = this.B.num("hora", -1), ya = z < 0 && !Math.round(this.B.num("dias", 0)), D = new Date(this.B.cielo.ms + this.B.num("huso", -3) * 3600000), dd = (x: number) => ("0" + x).slice(-2);
    pon(o.t + " en " + grado(o.lon).replace(/^(\d+°) (.*)$/, "$2, $1") + (o.retro ? " · retrógrado" : ""), 44, 66, "600 58", "#f6efdc"); pon(donde(o.dir), 44, 134, "38", "#b9cfd0");
    pon(ya ? "Tránsitos de ahora" : "Tránsitos del " + dd(D.getUTCDate()) + "/" + dd(D.getUTCMonth() + 1) + ", " + dd(D.getUTCHours()) + ":" + dd(D.getUTCMinutes()), 44, 200, "600 34", "#dff5b0"); let y = 262;
    for (const x of R) { c.fillStyle = x.a[3]; c.beginPath(); c.arc(60, y, 14, 0, 7); c.fill(); pon(x.a[0] + " con " + (x.con.n == "luna" ? "la Luna" : x.con.n == "sol" ? "el Sol" : x.con.t) + ", " + grado(x.con.lon), 96, y, "42", "#f2ead6"); y += 66; } if (!R.length) { pon("Sin aspectos mayores", 44, y, "42", "#b9cfd0"); y += 66; }
    if (une) { pon("Visto desde el Sol", 44, y + 4, "600 34", "#dff5b0"); pon(une, 44, y + 60, "38", "#f2ead6"); y += 112; }
    pon(this.fijo == o.n ? "gatillo: soltar" + (this.B.cielo.lupa.sirve(o.n) ? " · palanca: acercar" + (this.dicho > 1 ? " · ahora × " + this.dicho : "") : "") : "gatillo: dejar fija", 44, y + 4, "30", "#8fa9aa"); this.tx.needsUpdate = true;
  }
  /** un arco por aspecto: va por la eclíptica y se levanta un poco, cada uno a su altura, para que no se tapen */
  private trazar(o: any) {
    const R = o.asp.slice(0, MAXARCOS), g = this.arcos.geometry, A = g.attributes, aca = this.B.cielo.aca, k = new THREE.Color(); let i = 0;
    R.forEach((x: any, j: number) => { k.set(x.a[3]); const d = vuelta(x.con.lon - o.lon + 180) - 180, P: any[] = []; for (let s = 0; s <= TRAMOS; s++) { const u = s / TRAMOS, q = aca(o.lon + d * u, o.lat + (x.con.lat - o.lat) * u + (4 + 3.5 * j) * Math.min(1, Math.abs(d) / 40) * Math.sin(Math.PI * u)); P.push(new THREE.Vector3(q[0], q[1], q[2])); }
      for (let s = 0; s <= TRAMOS; s++) { const T = P[Math.min(TRAMOS, s + 1)].clone().sub(P[Math.max(0, s - 1)]), N = new THREE.Vector3().crossVectors(P[s], T).normalize(); for (const m of [-1, 1]) { A.position.setXYZ(i, P[s].x, P[s].y, P[s].z); A.lado.setXYZ(i, N.x * m, N.y * m, N.z * m); A.color.setXYZ(i, k.r, k.g, k.b); A.uv.setXY(i, m < 0 ? 0 : 1, 0); A.va.setX(i, s / TRAMOS); i++; } } });
    for (const n of Object.keys(A)) A[n].needsUpdate = true; g.setDrawRange(0, R.length * TRAMOS * 6);
  }
}
