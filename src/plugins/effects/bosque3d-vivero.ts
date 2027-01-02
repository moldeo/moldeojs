import * as THREE from "three";
import { azar, escalar } from "./bosque3d-arbol";
import { Follaje } from "./particlesfractal-follaje";
/**
 * EL VIVERO (FCA 26-dic-2026: «las mismas funcionalidades que teníamos antes, pero utilizando partículas fractales en el entrar al forest»).
 * Una ESPECIE es un .cfg de Partículas Fractales con `especie` = 1, anotado en la escena «bosque». No se dibuja a sí misma: de ella nace un individuo distinto por proyecto (misma semilla ⇒ mismo árbol).
 * bosque3d sigue mandando en todo lo demás. Acá se decide qué especie le toca a cada proyecto y de qué PUNTA real de rama (o de raíz) cuelga cada obra (o tarea): nombres, dibujos, obras y flores van a esa punta.
 * Especies por nombre del .cfg: gomero, arbol, arbusto, alamo y raices. El porte que eligió el autor manda; si no eligió, el proyecto con más actividad es el gomero.
 */
const PORTE: any = { grande: "gomero", mediano: "arbol", arbusto: "arbusto", alamo_negro: "alamo", alamo_blanco: "alamo", alamo_temblon: "alamo" };
export class Vivero {
  private M: any[] = []; private nacio: { [k: string]: number } = {}; private t = 0; private desde = 0; private ultimo = 0; private paso = "";
  /** lo da bosque3d: el dibujo de la obra que cuelga de una rama (null = todavía no está) */
  dibujo: (o: any, r: any) => any = () => null; follaje = 1; todos = 0; tope = 24000; calidad = 1; justo = 0; /** la persona prendió las sombras a mano (0 = no) */ pideSombra = 0; /** tiene un texto delante */ lee = false; private pidio = 0; private sobra = 0; private aguante = 20; private reloj = 0; private falta = 0;
  /** si el casco no llega a sus cuadros, la copa se dibuja con menos hojas y más grandes; vuelve de a poco cuando sobra */
  /** sobre el planeta el bosque no se dibuja: si ahí falta velocidad no es por sus hojas ni por sus sombras. Se guarda cómo estaba y al volver se retoma (FCA #278: «cuando volvieron a aparecer los árboles se perdieron las sombras») */
  private deja: number[] = null;
  aliviar(dt: number, vr: any, lejos = false) {
    this.escena.entorno.pasto = this.calidad;
    if (lejos && vr && vr.presente && vr.presente()) { if (!this.deja) this.deja = [this.calidad, this.justo, this.aguante, vr.nitidez]; this.falta = this.sobra = 0; if (vr.puedeNitidez) vr.nitidez = Math.max(.6, Math.min(1, vr.nitidez + (vr.ritmo < .85 ? -.15 : vr.ritmo > .97 ? .02 : 0) * dt)); vr.nota = "planeta nitidez " + (vr.puedeNitidez ? vr.nitidez.toFixed(2) : "no") + " calculo " + (vr.calculo || 0).toFixed(1); return; }
    if (this.deja) { [this.calidad, this.justo, this.aguante] = this.deja; if (vr && vr.puedeNitidez) vr.nitidez = this.deja[3]; this.deja = null; this.reloj = 0; this.falta = this.sobra = 0; }
    if (!vr || !vr.presente || !vr.presente()) { this.calidad = 1; this.reloj = this.justo = this.falta = this.sobra = this.pidio = 0; this.aguante = 20; return; } this.reloj += dt; const hay = this.M.some((m) => m.hojas && m.hojas.grupo.visible), so = this.escena.sombra.U.uSombra.value;
    // primero se baja la nitidez (la placa), después las hojas. Si el que no llega es el procesador, bajar la nitidez no sirve
    const mal = vr.ritmo < .85, placa = vr.puedeNitidez && !(vr.calculo > 11), minima = this.lee ? .9 : .6;   // leyendo, las letras no se empañan: ceden antes las hojas
    if (this.reloj > 3 && placa) { const piso = minima; if (vr.nitidez < piso) vr.nitidez = Math.min(piso, vr.nitidez + 1.5 * dt); else if (mal) vr.nitidez = Math.max(piso, vr.nitidez - .15 * dt); else if (vr.ritmo > .97 && this.calidad > .95) vr.nitidez = Math.min(1, vr.nitidez + .01 * dt); }
    // y si con todo eso no alcanza, por el resto de la visita: 1 = hojas sólo en el árbol mayor y en los de cerca, y la sombra se rehace menos · 2 = sin sombras. Vuelve de a un paso cuando sobra, y cada recaída lo hace esperar el doble: si no, las hojas aparecerían y desaparecerían. Las sombras que la persona prendió a mano no se tocan (FCA #222)
    const piso = this.calidad < .36 && (!placa || vr.nitidez < minima + .01); this.falta = piso && vr.ritmo < .8 ? this.falta + dt : 0; const tope = this.pideSombra > 0 ? 1 : 2; if (this.pideSombra != this.pidio) { this.pidio = this.pideSombra; this.falta = 0; } this.justo = Math.min(this.justo, tope); if (this.falta > 4 && this.justo < tope) { this.justo++; this.falta = this.sobra = 0; }
    this.sobra = this.justo && vr.ritmo > .96 && this.calidad > .9 ? this.sobra + dt : 0; if (this.sobra > this.aguante) { this.justo--; this.sobra = 0; this.aguante *= 2; }
    if ((hay || so > 0) && this.reloj > 4 && (!mal || !placa || vr.nitidez < Math.max(.8, minima + .01))) this.calidad = Math.max(.35, Math.min(1, this.calidad + (vr.ritmo < .85 ? -.10 : vr.ritmo > .97 ? .012 : 0) * dt));
    const R: any = this.especies(), n = Object.keys(R)[0]; vr.nota = "real " + (n ? R[n].realista || 0 : 0) + " hojas " + (hay ? (this.follaje * this.calidad).toFixed(2) : 0) + " sombra " + (so ? so.toFixed(2) + "/" + this.cadaSombra() : 0) + " nitidez " + (vr.puedeNitidez ? vr.nitidez.toFixed(2) : "no") + " calculo " + (vr.calculo || 0).toFixed(1) + " justo " + this.justo + (vr.que || "");
  }
  /** en el casco, cada cuántos cuadros se rehace el mapa de sombras: más espaciado si no llega */
  cadaSombra(): number { return this.justo ? 9 : this.calidad < .7 ? 4 : 2; }
  /** RAÍCES FIJAS (FCA #222: «las raíces crecen mientras me acerco… no me está agregando demasiado… si me acerco y sigue así, está todo bien»): siempre el mismo detalle, de cerca y de lejos, y aunque el casco no llegue */
  finoRaiz = 2;
  /** cuán fina la corteza según la distancia (0 = con las ramitas, 3 de cada 4 triángulos). Si el casco no llega, las ramitas se dibujan desde más cerca; 1 m de margen para que no parpadeen */
  private corteza(m: any, l: number): number {
    if (m.o.material.uniforms.uApoya.value > .5) return this.finoRaiz;
    const k = (this.calidad - .35) / .65, a = 6 + 8 * k, b = 14 + 8 * k, c = 20 + 8 * k, v = m.fino === undefined ? -1 : m.fino; m.fino = l < a + (v == 0 ? 1 : 0) ? 0 : l < b + (v == 0 || v == 1 ? 1 : 0) ? 1 : l < c + (v >= 0 && v < 3 ? 1 : 0) ? 2 : 3; return m.fino;
  }
  constructor(private escena: any) {}
  /** quiénes son las especies. Se arma una vez por cuadro (`turno` lo sube el bosque al empezar a dibujar): se preguntaba unas 28 veces, y cada una leía un ajuste por hijo. Es de sólo lectura */
  turno = 0; private sonT = -1; private son: any = null;
  especies(): any { if (this.son && this.sonT == this.turno) return this.son; const H = this.escena.hijos, R: any = {}; for (const n of Object.keys(H)) if (n != "nube" && H[n].esEspecie && H[n].esEspecie()) R[n] = H[n]; this.sonT = this.turno; return this.son = R; }
  /** cambia cuando nace una especie o termina de crecer un individuo: ahí se rehace el bosque, una vez */
  firma(): string { const E = this.especies(); if (!this.quieto()) return "creciendo"; return Object.keys(E).map((n) => n + E[n].version()).join(); }
  /** cuántas partículas del proyecto todavía no leyeron su .cfg: cada especie llega por separado, y sin esperarlas el bosque se creía completo. `espera` se apaga al entrar: una que nunca llega no traba nada */
  espera = true;
  private faltan(): number { if (!this.espera) return 0; try { return (window as any).MoldeoJSView.MoldeoCS.m_Console.m_EffectManager.m_Effects.filter((e: any) => e && e.GetName() == "particlesfractal" && e.Activated() && !Object.keys((e.m_Config && e.m_Config.m_ParamsByName) || {}).length).length; } catch (e) { return 0; } }
  quieto(): boolean { const E = this.especies(), L = Object.keys(E); return L.length > 0 && !this.faltan() && L.every((n) => E[n].criados()); }
  /** las copas de los árboles a la vista ya tienen sus hojas. Se entra recién ahí, y con las hojas abiertas: sin esto el bosque aparecía pelado. Espera hasta 5 s: si no llegan, se entra igual */
  vestido(now: number): boolean {
    if (!this.vela) this.vela = now; const F = this.M.filter((m) => m.hojas && m.o.visible).map((m) => m.hojas); if (now - this.vela < 5000 && F.some((h) => h.falta())) return false; for (const h of F) h.abrir(); return true;
  }
  private vela = 0;
  /** para no quedarse esperando si algo falla */
  tarde(now: number): boolean {
    const E = this.especies(), a = Object.keys(E).map((n) => E[n].avance()).join() + this.faltan(); if (!this.desde) this.desde = this.ultimo = now; if (a != this.paso) { this.paso = a; this.ultimo = now; }
    return now - this.ultimo > 9000 || now - this.desde > 60000;   // una máquina lenta que sigue creciendo no está trabada: si no, el bosque se rehace con el casco ya puesto
  }
  static vida(d: any): number { return (d.actividad || []).reduce((a: number, b: number) => a + b, 0) + d.piezas.length + d.raices.length + (d.senales || []).length; }
  /** cómo le fue al proyecto, en 12 períodos iguales entre que empezó y lo último que se hizo: 1 = lo normal para él, más = creció más. Lo de un período alimenta también al que sigue. null = todavía no tiene historia */
  static ciclos(d: any): number[] {
    const DIA = 864e5, n = 12, F = [].concat(...d.piezas.map((p: any) => [Date.parse(p.c), Date.parse(p.w)]), (d.senales || []).map((s: any) => Date.parse(s.c || s.f))).filter((x: number) => isFinite(x)), ini = Date.parse(d.inicio || d.creado), fin = Math.max.apply(null, F.concat(Date.parse(d.fin || d.creado))); if (!(fin - ini > 3 * DIA)) return null;
    const act: number[] = d.actividad && d.actividad.length > 2 ? d.actividad : null, a = Array.from({ length: n }, (_, i) => act ? act[Math.min(act.length - 1, Math.floor(i * act.length / n))] || 0 : F.filter((t) => Math.max(0, Math.min(n - 1, Math.floor((t - ini) / (fin - ini) * n))) == i).length).map((x) => Math.sqrt(x));
    let r = a.reduce((x, y) => x + y, 0) / n; const R = a.map((x) => r = .5 * r + .5 * x), m = R.reduce((x, y) => x + y, 0) / n || 1, C = R.map((x) => Math.max(.45, Math.min(1.8, .3 + .7 * x / m))); C[0] = 1; return C;   // el tronco no cambia: es la semilla
  }
  /** el proyecto que es el gomero: el que lo eligió, o el de más vida */
  static gomero(D: any[]): any { let m: any = null; for (const d of D) if (d.porte == "grande") return d; for (const d of D) if (!PORTE[d.porte] && d.piezas.length > 2 && (!m || Vivero.vida(d) > Vivero.vida(m))) m = d; return m; }
  /** le da a cada árbol su individuo y, si ya creció, pone las obras en sus puntas. Antes de levantar el terreno */
  sembrar(T: any[], todos: any[]) {
    const E = this.especies(), uso: any = {}, pide = (n: string, s: number) => { const e = E[n] || E.arbol || E[Object.keys(E)[0]], k = "" + s; (uso[n] = uso[n] || {})[k] = 1; return { e, i: e.individuo(k, s) }; }, conVida = (q: any, d: any) => { if (q.i.ciclos === undefined) q.i.ciclos = Vivero.ciclos(d); return q; };
    let mayor: any = null; for (const o of todos) if (o.d.piezas.length > 2 && (!mayor || Vivero.vida(o.d) > Vivero.vida(mayor))) mayor = o.d;
    for (const o of todos) {   // todos, también los que no están plantados ahora: así no vuelven a crecer
      const d = o.d, n = PORTE[d.porte] || (d === mayor ? "gomero" : d.piezas.length < 3 ? "arbusto" : "arbol"); d.pf = { n, copa: conVida(pide(E[n] ? n : "arbol", d.semilla), d), raiz: E.raices ? pide("raices", d.semilla) : null, gira: azar(d.semilla * 53 + 9)() * 6.2832, mayor: d === mayor };
    }
    for (const n of Object.keys(E)) E[n].soltar(uso[n] || {});
    for (const o of T) if (!o.A.colgado) this.colgar(o);
  }
  /** lo mismo, de a un árbol y antes: `o` lleva el árbol nuevo, el que está a la vista no se toca */
  preparar(o: any) { if (!o.d.pf || !o.d.pf.copa.i.listo || o.d.pf.raiz && !o.d.pf.raiz.i.listo) return; this.colgar(o); o.A.colgado = true; }
  private colgar(o: any) {
    const A = o.A, q = o.d.pf, I = q.copa.i, r = azar(o.d.semilla * 17 + 3); if (!I.listo) return; if (q.mayor && !A.vida) escalar(A, 1.35); const ta = +o.d.talla; if (ta > 0) { const l = (x: number) => Math.max(.3, Math.min(2.5, x)), an = +o.d.ancho; escalar(A, l(ta), l(an > 0 ? an : ta)); }   // el .json puede pedirlo más grande o más chico
    const s = A.alto / I.alto, c = Math.cos(q.gira), d = Math.sin(q.gira); A.vasto = I.vasto * s;
    const elegir = (L: any[], P: Float32Array, k: number, dy: number, vasto: number, aire: number) => {
      // de cada punta: dónde queda, su distancia al eje y cuánto le resta estar cerca de las ya elegidas, que se suma a medida que se eligen: recalcularlo para cada obra era el cuadro más largo al entrar al cuarto
      const n = P.length / 3, X = new Float64Array(n * 3), D = new Float64Array(n), F = new Float64Array(n); if (!n) return; for (let j = 0; j < n; j++) { const x = P[j * 3] * k, z = P[j * 3 + 2] * k; X[j * 3] = (x * c - z * d) * s; X[j * 3 + 1] = (P[j * 3 + 1] * k + dy) * s; X[j * 3 + 2] = (x * d + z * c) * s; D[j] = Math.sqrt(X[j * 3] * X[j * 3] + X[j * 3 + 2] * X[j * 3 + 2]); }
      for (const R of L) {
        const a = Math.atan2(R.punta[2], R.punta[0]), ca = Math.cos(a), sa = Math.sin(a), y = R.punta[1]; let m = -1e9, e = 0; for (let j = 0; j < n; j++) { const l = D[j], v = (l > 0 ? (X[j * 3] * ca + X[j * 3 + 2] * sa) / l : ca) + .7 * l / vasto - .5 * Math.abs(X[j * 3 + 1] - y) / A.alto - F[j]; if (v > m) { m = v; e = j; } }
        const p = [X[e * 3], X[e * 3 + 1], X[e * 3 + 2]]; for (let j = 0; j < n; j++) { const x = X[j * 3] - p[0], h = X[j * 3 + 1] - p[1], z = X[j * 3 + 2] - p[2], w = x * x + h * h + z * z; if (w < aire * aire) F[j] += 2 * (1 - Math.sqrt(w) / aire); }
        R.k = e; R.punta = p; R.L = D[e];
      }
    };
    elegir(A.ramas, I.puntas, 1, 0, A.vasto, Math.max(.5, 2.6 * A.vasto / Math.sqrt(A.ramas.length + 3)));
    const Z = q.raiz && q.raiz.i; if (Z && Z.listo) { A.kr = this.kRaiz(o); elegir(A.raices, q.raiz.e.puntasDe(Z, q.copa.e.grosor() / A.kr), A.kr, Z.base * A.kr, Z.vasto * A.kr * s, .8); }
    const ra = q.copa.e.grosor() * s, t = I.tronco * s, f = ra * .95 / Math.max(.01, A.radio); for (const h of A.trepadoras) for (let i = 0; i < h.pts.length; i += 3) { h.pts[i] *= f; h.pts[i + 2] *= f; h.pts[i + 1] *= Math.min(1, t / (A.alto * .78)); } A.radio = ra * .8;   // el tronco es otro: quien trepa se abraza a éste
  }
  /** las raíces, en proporción a la copa */
  private kRaiz(o: any): number { const q = o.d.pf; return q.copa.i.vasto / q.raiz.i.vasto * (q.n == "gomero" ? .85 : .5); }
  limpiar() { for (const m of this.M) { if (m.hojas) m.hojas.soltar(); if (m.o.parent) m.o.parent.remove(m.o); m.o.material.dispose(); if (m.o.userData.solido) m.o.userData.solido.material.dispose(); if (m.o.userData.aereas) for (const x of m.o.userData.aereas.children) { x.geometry.dispose(); x.material.dispose(); } } this.M = []; }
  /** los dibuja: uno por árbol y otro por sus raíces. `un` = los uniformes del bosque (tiempo, viento, bruma, luz) */
  plantar(o: any, G: any, E: any, un: any, x: number, y: number, z: number, alto: number, giraMas = 0, raiz = true) {
    const q = o.d.pf; if (!q || !q.copa.i.listo) return; const V: any = o.A.vida ? o.A.vida.P : {}, s = alto / q.copa.i.alto, c = (a: number[]) => new THREE.Vector3(a[0], a[1], a[2]), clave = q.n + o.d.semilla; if (!(clave in this.nacio)) this.nacio[clave] = this.espera ? this.t - 9 : this.t;   // lo que ya estaba al entrar está crecido: se veía un tocón creciendo cinco segundos
    
    const pone = (p: any, k: number, hoja: number[], palo: number[], pie: number, es: boolean) => {
      const m = p.e.malla(p.i); Object.assign(m.material.uniforms, { t: un.t, viento: un.viento, tinte: un.tinte }); const U = m.material.uniforms; U.uColor.value = c(hoja); U.uMadera.value = c(palo); U.uEsc.value = k; U.uGira.value = q.gira + giraMas; U.uSube.value = pie; U.uApoya.value = es ? 1 : 0; U.uRas.value = es && o.c ? 1 : 0; U.uBase.value.set(x, -z); m.userData.brillo = raiz ? 1 : .3;
      m.position.set(x, y, z); G.add(m); this.M.push({ o: m, e: p.e, c: q.copa.e, clave, chica: Math.min(8, Math.max(1, 3 / Math.max(.05, alto, (q.copa.i.vasto || 0) * s))), dir: new THREE.Vector3(x, y + alto * .4, z) });   // `chica`: una planta de 1 m a 5 m ocupa lo mismo que una de 3 m a 15 m: lleva el mismo detalle. En el valle, 24 arbustos de cliente se dibujaban como 24 árboles vistos de cerca (Quest 30-dic: 30 cuadros de 72)
    };
    pone(q.copa, s, V.hoja || E.colorHoja, V.corteza || E.colorTronco, 0, false);
    if (raiz && !o.A.brote) q.copa.e.colgarAereas(this.M[this.M.length - 1].o, q.copa.i);
    if (raiz && q.copa.e.num("follaje", 0) > 0) { const m = this.M[this.M.length - 1]; m.mayor = q.n == "gomero"; m.alto = o.A.alto; m.hojas = new Follaje(q.copa.e.R, q.copa.e, q.copa.i, m.o, q.gira + giraMas, s, o.A.ramas, o.d.semilla, (r) => this.dibujo(o, r), o.d.tono); }
    if (raiz && q.raiz && q.raiz.i.listo && !o.A.brote) { const k = this.kRaiz(o) * s; pone(q.raiz, k, E.colorRaiz, E.colorRaiz, q.raiz.i.base * k, true); this.M[this.M.length - 1].o.userData.haz = () => q.copa.e.grosor() * s / k * 1.15 / Math.sqrt(Math.max(1, q.raiz.e.repite.length)); this.M[this.M.length - 1].o.userData.tronco = () => q.copa.e.grosor() * s / k; this.M[this.M.length - 1].o.userData.de = q.copa.e; }   // mismo grosor total que el tronco
  }
  /** llevar un árbol a otro lado del cuarto, sin rehacerlo */
  agrandar(o: any, f: number) { const k = o.d.pf && o.d.pf.n + o.d.semilla; for (const m of this.M) if (m.clave == k) { const U = m.o.material.uniforms; U.uEsc.value *= f; U.uSube.value *= f; } }
  mover(o: any, dx: number, dz: number) { const k = o.d.pf && o.d.pf.n + o.d.semilla; for (const m of this.M) if (m.clave == k) { m.o.position.x += dx; m.o.position.z += dz; m.dir.x += dx; m.dir.z += dz; const b = m.o.material.uniforms.uBase.value; b.x += dx; b.y -= dz; } }
  /** crecer a la vista (bosque3d-brota.ts): `u` = 0 semilla, 1 entero · `va` = sigue solo */
  private brote: { [k: string]: { u: number, va: boolean, dura?: number, falta?: number } } = {};
  /** cuánto se marcan los ciclos al crecer a la vista: 0 = de una sola vez (perilla «Crecer por años») */
  porCiclos = 1;
  /** cuántos ciclos muestra el disco de este árbol */
  ciclosDe(o: any): number { const e = o && o.d && o.d.pf && o.d.pf.copa.e; return e && e.num("ciclo", 0) * this.porCiclos > .01 ? e.ciclos() : 12; }
  private claveDe(o: any): string { return o && o.d && o.d.pf ? o.d.pf.n + o.d.semilla : ""; }
  puedeCrecer(o: any): boolean { const k = this.claveDe(o); return !!k && this.M.some((m) => m.clave == k); }
  /** en qué momento del crecimiento (0–1) nace cada obra: el orden y el lugar los da su fecha. Las que se hicieron el mismo día se reparten hasta la fecha siguiente, para que no salgan todas juntas */
  static nacen(d: any): any {
    const P = d.piezas.map((p: any, i: number) => ({ id: p.id === undefined ? "i" + i : p.id, c: Date.parse(p.c) || 0 })).sort((a: any, b: any) => a.c - b.c), R: any = {}; if (!P.length) return R; const ini = Math.min(Date.parse(d.inicio || d.creado) || P[0].c, P[0].c), fin = Math.max(P[P.length - 1].c, Date.parse(d.fin || "") || 0, ini + 864e5), en = (x: number) => (x - ini) / (fin - ini);
    for (let i = 0; i < P.length;) { let j = i; while (j < P.length && P[j].c - P[i].c < 432e5) j++; const a = en(P[i].c), b = j < P.length ? en(P[j].c) : 1; for (let q = i; q < j; q++) R[P[q].id] = .14 + .76 * Math.min(1, a + (b - a) * (q - i) / (j - i)); i = j; } return R;
  }
  /** trae de la placa el recorrido de este árbol, una sola vez: se pide al aparecer el disco, antes de que haga falta */
  leer(o: any) { const q = o && o.d && o.d.pf && o.d.pf.copa; if (!q || !q.i.listo || !q.i.hist || q.i.recorrido) return; const W = q.i.hist.width, M = q.i.hist.height; q.i.recorrido = new Float32Array(W * M * 4); q.e.R.readRenderTargetPixels(q.i.hist, 0, 0, W, M, q.i.recorrido); q.i.quien = q.e.columnas(M); }
  /** al crecer a la vista: por dónde va cada obra. Nace en la punta que hay en su año y sube con la rama hasta su lugar. null = no está creciendo. `k` = la partícula que la lleva */
  obra(o: any, k: number, id: any): any {
    const b = this.brote[this.claveDe(o)]; if (!b || !(k >= 0)) return null; if (b.falta > 0) return { t: 0, x: 0, y: 0, z: 0 }; const q = o.d.pf.copa, Z = q.e.ciclo(b.u, this.porCiclos); if (!Z || !q.i.hist) return null; const W = q.i.hist.width, M = q.i.hist.height; if (k >= W) return null;
    this.leer(o); const m = this.M.find((x) => x.clave == this.claveDe(o)); if (!m) return null; const U = m.o.material.uniforms, H = q.i.recorrido, D = o.d.nacen || (o.d.nacen = Vivero.nacen(o.d)), t = id in D ? D[id] : .5, T = Math.max(0, Math.min(1, (b.u - t) / .05));
    const y = Math.max(0, Math.min(M - 1.001, q.e.frenteDe(k, b.u, Z.y) * M - .5)), i = Math.floor(y), f = y - i, a = (i * W + q.i.quien(i, k)) * 4, c = ((i + 1) * W + q.i.quien(i + 1, k)) * 4, z = ((M - 1) * W + k) * 4, e = U.uAncho.value * U.uEsc.value, p = [0, 1, 2].map((j) => (H[a + j] + (H[c + j] - H[a + j]) * f - H[z + j]) * e), C = Math.cos(U.uGira.value), S = Math.sin(U.uGira.value);
    return { t: T * T * (3 - 2 * T), x: p[0] * C - p[2] * S, y: p[1], z: p[0] * S + p[2] * C };
  }
  creciendo(o: any) { return this.brote[this.claveDe(o)] || { u: 1, va: false }; }
  crecer(o: any, u: number, va: boolean) { const k = this.claveDe(o), e = k && o.d.pf.copa.e; if (k) this.brote[k] = { u: Math.max(0, Math.min(1, u)), va, dura: e.num("ciclo", 0) * this.porCiclos > .01 ? e.ciclos() * Math.max(.3, Math.min(60, e.num("ciclo_dura", 2.5) * (1 + .6 * Math.max(0, Math.min(1, e.num("ciclo_suave", 1)))))) : 14 }; }
  /** la historia del bosque: todos crecen, y cada árbol empieza cuando empezó su proyecto. De la primera semilla a la última pasan `segundos` */
  crecerTodos(T: any[], segundos = 24) {
    const L = T.filter((o) => this.puedeCrecer(o)).map((o) => ({ o, c: Date.parse(o.d.inicio || o.d.creado) || 0 })).sort((a, b) => a.c - b.c); if (!L.length) return; const a = L[0].c, b = L[L.length - 1].c;
    L.forEach((x, i) => { this.crecer(x.o, 0, true); const n = L.length > 1 ? i / (L.length - 1) : 0, f = b > a ? (x.c - a) / (b - a) : n; this.brote[this.claveDe(x.o)].falta = segundos * (.7 * f + .3 * n); });   // la fecha manda; el orden separa a los que empezaron el mismo día
  }
  /** cada cuadro: crecen al aparecer, y de lejos se dibujan con menos hebras */
  cuadro(dt: number, cam: any) {
    Follaje.apuro = this.espera; this.t += dt; if (this.t > 6 && this.porCiclos > 0) for (const m of this.M) if (m.e === m.c && m.e.num("ciclo", 0) > 0 && !m.e.adelantar(6)) break; const f = new THREE.Vector3(0, 0, -1).applyQuaternion(cam.quaternion), v = new THREE.Vector3(), R = this.escena.texturas.relieve, L: any[] = [];
    for (const k of Object.keys(this.brote)) { const b = this.brote[k]; if (b.falta > 0) { b.falta -= dt; continue; } if (b.va) b.u = Math.min(1, b.u + dt / (b.dura || 14)); if (b.u >= 1) delete this.brote[k]; }
    for (const m of this.M) { v.copy(m.dir).sub(cam.position); const b = this.brote[m.clave], l = v.length(), u = b ? .03 + .97 * b.u : Math.min(1, (this.t - this.nacio[m.clave]) / 5), Z = b ? m.c.ciclo(b.u, this.porCiclos) : null; { const U = m.o.material.uniforms, d = Z ? m.e.desfase() : 0; U.uDes.value = d; if (d > 0) { U.tReloj.value = m.e.reloj(); U.uReloj.value = b.u; } } m.o.visible = l < (m.chica > 2 && !(m.hojas && m.hojas.falta()) ? 2.5 : 9) /* un arbusto a la espalda no se dibuja, pero antes arma sus hojas: si no, aparecerían al darse vuelta */ || v.dot(f) / l > (m.chica > 2 ? .4 : .2); const lv = l * m.chica; const raiz = m.o.material.uniforms.uApoya.value > .5 && m.chica < 2, le = (raiz ? 28 : 14) * Math.max(.5, Math.min(1, .25 + .75 * this.calidad)), lr = le * (raiz ? 1.25 : 2); /* si el casco no llega, el detalle se guarda antes; y una raíz lejana, casi enterrada, pasa enseguida a la más liviana: eran 148 mil de las 213 mil caras de corteza por ojo */ /* las raíces de un árbol grande cambian de lados recién donde no se nota (FCA #222: que no cambien al acercarse) */ m.o.userData.lejos = lv > (m.o.userData.lejos ? le - 1 : le); m.o.userData.ralo = lv > (m.o.userData.ralo ? lr - 2 : lr); if (m.o.visible) m.e.vestir(m.o, Z ? Z.y : u * (2 - u), (m.o.userData.brillo < 1 ? 1 : 0) + (lv < 16 ? 0 : lv < 28 ? 1 : 2), R, (m.o.userData.brillo < 1 ? 1 : 0) + this.corteza(m, lv), Z ? Z.gordo : 1); if (m.o.visible && m.chica > 2 && m.o.material.uniforms.uApoya.value > .5 && m.e.realista >= .5) { m.sinLuz = lv > (m.sinLuz ? 26 : 28); if (m.sinLuz) m.o.material.visible = false; } /* los hilos de luz de las raíces de un arbusto, de lejos: están bajo su corteza y eran casi la mitad de las líneas del valle */ if (m.o.visible && m.chica <= 2 && m.o.material.uniforms.uApoya.value > .5 && m.e.realista >= .5) { const k = Math.max(0, Math.min(1, (14 - lv) / 5)); m.o.material.uniforms.uLuzE.value *= k; if (k <= 0) m.o.material.visible = false; } /* y los de las raíces de un árbol se apagan de a poco entre 9 y 14 m, sin cortarse: ahí los tapa la corteza y cuentan para la placa como un árbol entero. La raíz misma no cambia */ if (m.hojas) { const U = m.o.material.uniforms; U.uJoven.value = Z ? m.e.filasDe() : 0; if (Z) { U.uPadre.value = m.e.padre(); U.uPobla.value = Z.pobla; U.uHojaC.value = Z.hoja; } U.uOtono.value = Z ? Z.otono : 0; } if (m.hojas) m.hojas.florece = b ? Math.max(0, Math.min(1, (b.u - .8) / .2)) : 1; if (m.hojas) L.push({ m, l, nivel: l < 12 ? 0 : l < 24 ? 1 : 2, va: (m.mayor ? 1 : this.justo && l > 7 ? 0 : this.todos) * (b && !Z ? Math.pow(Math.max(0, Math.min(1, (b.u - .5) / .5)), 1.5) : 1) }); }
    // el tope de hojas se reparte entre las copas que se ven, más para las cercanas; y se arma una por vez, primero la que más ocupa la vista: un árbol grande a lo lejos no espera a los arbustos de al lado
    const V = L.filter((x) => x.m.o.visible && x.va > .01).sort((a, b) => a.l - b.l); let suma = 0, peso = 0; for (const x of V) { x.pide = x.m.hojas.pide(x.nivel, this.calidad); x.w = x.pide / (1 + x.l * x.l / 100); suma += x.pide; peso += x.w; }
    const tope = this.tope * Math.max(.4, this.calidad);   // el tope baja con la calidad: si no, lo que dejaba un árbol se lo llevaba otro y no se aliviaba nada
    let queda = Math.max(100, tope); for (const x of V) { x.toca = suma > tope ? Math.min(x.pide, queda * x.w / Math.max(1e-6, peso)) : x.pide; queda -= x.toca; peso -= x.w; }
    let hizo = false; for (const x of V.slice().sort((a, b) => a.l / (a.m.alto || 1) - b.l / (b.m.alto || 1))) hizo = x.m.hojas.cuadro(dt, this.t * 1000, this.follaje * x.va, this.calidad, x.nivel, this.escena.entorno, x.toca / Math.max(1, x.pide), !hizo) || hizo;
    for (const x of L) if (x.va <= .01) x.m.hojas.grupo.visible = false;
  }
  plantas(): any[] { return this.M; }
  estado() { return { plantas: this.M.length, visibles: this.M.filter((m) => m.o.visible).length, especies: Object.keys(this.especies()), quieto: this.quieto() }; }
}
