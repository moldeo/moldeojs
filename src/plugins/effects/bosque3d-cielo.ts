import * as THREE from "three";
import { Via, cuantoSeVe } from "./bosque3d-via"; import { Lupa } from "./bosque3d-lupa";
import { texturaRuido } from "./particlesfractalgpu";
import { NUBES, texturaNubes } from "./bosque3d-nubes";
import { Manto, techo } from "./bosque3d-capa";
import { NubesVolumen } from "./particlesfractal-volumen";
import { PLANETAS, Planetas, Nombre, sistema, ESPACIO } from "./bosque3d-planetas";
import { Espiral } from "./bosque3d-espiral"; import { Sol, SIMBOLO } from "./bosque3d-sol";
/**
 * EL CIELO del Forest (FCA 27-dic-2026: «el cielo representa los ciclos más largos… primero noche, día, sol, luna»).
 * El sol y la luna están donde están de verdad a esa hora y en ese lugar, y la luna tiene su fase. Se calcula acá, sin pedirle nada a nadie.
 *  · modo realista (`realista` 1): lo que ve el ojo. · modo flujo (0): el sol y la luna como luz, sin cielo que los tape.
 * La luz del terreno sale de acá: la escena la reparte en `entorno`. Parámetros: cielo, hora (-1 = ahora), dias, latitud, longitud, huso, luna_tamano, nubes.
 */
const G = Math.PI / 180, sen = (g: number) => Math.sin(g * G), cos = (g: number) => Math.cos(g * G);

/** de coordenadas de la eclíptica a la dirección en el bosque: x = este, y = arriba, z = sur */
function haciaAca(lon: number, lat: number, d: number, latitud: number, longitud: number): number[] {
  const e = 23.439 - .00000036 * d, x = cos(lat) * cos(lon), y = cos(e) * cos(lat) * sen(lon) - sen(e) * sen(lat), z = sen(e) * cos(lat) * sen(lon) + cos(e) * sen(lat);
  const h = 280.46061837 + 360.98564736629 * d + longitud, a = x * cos(h) + y * sen(h), o = x * sen(h) - y * cos(h);   // a = hacia el meridiano, o = hacia el oeste
  return [-o, a * cos(latitud) + z * sen(latitud), -(z * cos(latitud) - a * sen(latitud))];
}
/** dónde están el sol y la luna. `ms` = momento (Date). Fórmulas cortas de Meeus: error menor a un grado */
export function astros(ms: number, latitud: number, longitud: number): any {
  const d = ms / 86400000 + 2440587.5 - 2451545, T = d / 36525, g = 357.529 + .98560028 * d, sol = 280.459 + .98564736 * d + 1.915 * sen(g) + .02 * sen(2 * g);
  const luna = 218.32 + 481267.881 * T + 6.29 * sen(135 + 477198.87 * T) - 1.27 * sen(259.3 - 413335.36 * T) + .66 * sen(235.7 + 890534.22 * T) + .21 * sen(269.9 + 954397.74 * T) - .19 * sen(357.5 + 35999.05 * T) - .11 * sen(186.5 + 966404.03 * T);
  const lat = 5.13 * sen(93.3 + 483202.02 * T) + .28 * sen(228.2 + 960400.89 * T) - .28 * sen(318.3 + 6003.15 * T) - .17 * sen(217.6 - 407332.21 * T);
  const S = haciaAca(sol, 0, d, latitud, longitud), L = haciaAca(luna, lat, d, latitud, longitud); L[1] -= .01655; const n = Math.hypot(L[0], L[1], L[2]);   // la luna está cerca: vista desde la superficie queda un poco más abajo
  return { sol: S, luna: L.map((v) => v / n), fase: (1 - cos(lat) * cos(luna - sol)) / 2, edad: (((luna - sol) % 360) + 360) % 360, lonSol: sol, lonLuna: luna, latLuna: lat };
}
export function nombreFase(edad: number): string { return ["Luna nueva", "Creciente", "Cuarto creciente", "Gibosa creciente", "Luna llena", "Gibosa menguante", "Cuarto menguante", "Menguante"][Math.floor((edad + 22.5) / 45) % 8]; }

const CIELO_VS = `
varying vec3 r;
void main() { r = position; vec4 q = projectionMatrix * vec4(mat3(modelViewMatrix) * position * 100.0, 1.0); gl_Position = vec4(q.xy, q.w * 0.99999, q.w); }`;
/** el cielo: color según la altura del sol, el disco del sol y la luna con su sombra real (la parte clara mira al sol) */
const CIELO_FS = `precision highp float;
uniform vec3 uSol, uLuna, uHorizonte; uniform float uReal, uVer, uDia, uOcaso, uGrande, uCerca, uEsp, uAbre, uTecho, t; uniform vec4 uBorde; uniform sampler2D tRuido; varying vec3 r;
` + NUBES + `
float ru(vec2 p) { vec2 i = floor(p), f = p - i; f = f * f * f * (f * (f * 6.0 - 15.0) + 10.0); vec4 c = texture2D(tRuido, (i - 64.0 * floor(i / 64.0) + 0.5) / 64.0); return mix(mix(c.r, c.g, f.x), mix(c.b, c.a, f.x), f.y); }
void main() {
  vec3 d = normalize(r); float ye = (dot(d, uBorde.xyz) - uBorde.w) / (1.0 - uBorde.w), alto = max(0.0, ye), suelo = smoothstep(-0.03, 0.02, d.y);
  // SÓLO DONDE HACE FALTA: debajo del horizonte es un color parejo (salvo junto a la luna), y las coronas y la cara de la luna se calculan cerca de ellas. Se ve igual
  if (ye < -0.03 && uEsp < 0.001 && dot(d, uLuna) < 0.85) { gl_FragColor = vec4(uHorizonte * uReal * uVer, uReal * uVer); return; }
  vec3 noche = mix(vec3(0.020, 0.030, 0.055), vec3(0.004, 0.007, 0.018), pow(alto, 0.45 + 0.2 * uBorde.w)), dia = mix(vec3(0.36, 0.47, 0.58), vec3(0.07, 0.17, 0.40), pow(alto, 0.5 + 0.25 * uBorde.w));   // uBorde = arriba y a qué altura está el borde de la Tierra: subiendo baja, y el cielo con él. Si no, debajo del horizonte quedaba una pared gris (FCA #260)
  float junto = max(0.0, dot(normalize(d.xz + 1e-4), normalize(uSol.xz + 1e-4)));
  vec3 col = mix(noche, dia, uDia) + uOcaso * exp(-alto * 5.0) * mix(vec3(0.10, 0.05, 0.08), vec3(0.55, 0.22, 0.06), junto * junto * junto);
  col = mix(uHorizonte, col, smoothstep(-0.02, 0.05, ye));   // abajo sigue el color en el que se pierde el terreno: sin borde
  col = mix(col, vec3(0.004, 0.007, 0.016), uEsp);   // más alto que el aire: negro, y se ve también lo que está debajo del horizonte
  float cs = dot(d, uSol), as = acos(clamp(cs, -1.0, 1.0)), rs = 0.0047 * uGrande; vec3 tono = mix(vec3(1.0, 0.45, 0.16), vec3(1.0, 0.94, 0.82), smoothstep(0.0, 0.35, uSol.y));
  col += tono * (smoothstep(rs * 1.08, rs * 0.92, as) * 1.4 + 0.30 * exp(-as * 9.0) * max(uDia, uOcaso) * (1.0 - 0.7 * uEsp)) * max(uEsp, smoothstep(-0.02, 0.0, ye));
  // la luna: una esfera. n = la cara que se ve en ese punto; la luz le llega desde el sol
  vec3 a = normalize(cross(vec3(0.0, 1.0, 0.0), uLuna) + 1e-5), b = cross(uLuna, a); float rl = 0.0045 * uGrande * uCerca; vec2 p = vec2(dot(d, a), dot(d, b)) / rl; float q = dot(p, p), dentro = dot(d, uLuna) > 0.0 ? smoothstep(1.06, 0.94, q) : 0.0;
  vec3 n = a * p.x + b * p.y - uLuna * sqrt(max(0.0, 1.0 - q)); float luz = smoothstep(-0.04, 0.22, dot(n, uSol)), mar = q < 1.2 ? smoothstep(0.42, 0.62, 0.65 * ru(p * 1.9 + 11.0) + 0.35 * ru(p * 5.0 + 3.0)) : 0.0;
  vec3 piedra = vec3(0.95, 0.93, 0.86) * (0.62 + 0.38 * mar) * luz + vec3(0.02, 0.025, 0.035);
  float al = acos(clamp(dot(d, uLuna), -1.0, 1.0)), claro = 0.5 - 0.5 * dot(uLuna, uSol); col = mix(col, mix(piedra, col + piedra * 0.4, uDia * (1.0 - uEsp)), dentro) + vec3(0.30, 0.36, 0.46) * 0.16 * claro * exp(-al * 14.0) * (1.0 - uDia) * (1.0 - dentro);
  if (uReal > 0.001 && uTecho > 0.001) col = mix(col, nubes(uAbre > 1.001 ? normalize(vec3(d.x, d.y * uAbre, d.z)) : d, col, tono, claro), uTecho);   // subiendo, las nubes se acercan y se abren (bosque3d-capa.ts)
  // modo flujo: el borde de la luna que recibe luz se enciende. El sol de este modo está en bosque3d-sol.ts
  vec3 flujo = vec3(0.0);
  float s = sqrt(q); if (uReal < 0.999 && s < 16.0 && dot(d, uLuna) > 0.0) flujo += vec3(0.62, 0.90, 0.95) * (exp(-abs(s - 1.0) * 14.0) * (0.12 + 0.88 * smoothstep(-0.25, 0.3, dot(a * p.x + b * p.y, uSol) / max(s, 0.01) + 0.9 * (claro - 0.5))) + dentro * luz * (0.10 + 0.42 * smoothstep(0.55, 0.95, sin(p.y * 22.0 + 3.0 * mar))) + 0.10 * claro * exp(-max(0.0, s - 1.0) * 0.8) * step(1.0, s));
  gl_FragColor = vec4(mix(flujo * max(suelo, uEsp), col, uReal) * uVer, uReal * uVer);
}`;
const pasa = (a: number, b: number, x: number) => { const k = Math.max(0, Math.min(1, (x - a) / (b - a))); return k * k * (3 - 2 * k); };
export class Cielo {
  /** la Vía Láctea (#422) */ via: Via;
  malla: any; planetas: Planetas; lupa: Lupa; private antesL = 0; espiral: Espiral; sol: Sol; private nombres: Nombre[] = []; ahora: any = null; ver = 0; private antes = 0; private U: any; private clave = "";
  constructor(E: any) {
    this.U = { uSol: { value: new THREE.Vector3(0, -1, 0) }, uLuna: { value: new THREE.Vector3(0, 1, 0) }, uReal: { value: 0 }, uVer: { value: 0 }, uDia: { value: 0 }, uOcaso: { value: 0 }, uGrande: { value: 3 }, uEsp: ESPACIO, uAbre: { value: 1 }, uCerca: { value: 1 }, uTecho: { value: 1 }, uBorde: { value: new THREE.Vector4(0, 1, 0, 0) }, t: E.t, uHorizonte: { value: new THREE.Color(0, 0, 0) }, tRuido: { value: texturaRuido() }, tNubes: { value: null }, uNubes: { value: 0 }, uSopla: { value: 0 }, tCupA: { value: null }, tCupB: { value: null }, uVol: { value: 0 }, uCupK: { value: 0 } };
    this.malla = new THREE.Mesh(new THREE.SphereBufferGeometry(1, 48, 32), new THREE.ShaderMaterial({ vertexShader: CIELO_VS, fragmentShader: CIELO_FS, uniforms: this.U, side: THREE.BackSide, transparent: true, depthTest: true, depthWrite: false, blending: THREE.CustomBlending, blendEquation: THREE.AddEquation, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor }));
    this.malla.frustumCulled = false; this.malla.renderOrder = -60; this.malla.name = "cielo"; this.planetas = new Planetas(E); this.malla.add(this.planetas.grupo); this.lupa = new Lupa(E); this.malla.add(this.lupa.malla); this.espiral = new Espiral(E); this.malla.add(this.espiral.malla); this.sol = new Sol(E); this.malla.add(this.sol.malla); this.via = new Via(E.t, this.U.uReal); this.malla.add(this.via.malla); this.nombres = [0, 1].concat(this.planetas.estado().map(() => 2)).map(() => new Nombre()); for (const n of this.nombres) this.malla.add(n.malla);
  }
  /** el momento que se muestra: ahora, o el que eligió la persona */
  momento(num: (n: string, d: number) => number): number { return this.momento0(num) + this.salto; }
  /** el tiempo rápido (FCA #238: «ponerle un play»): cuánto se adelantó, en ms. Con «Tiempo rápido» en 0 se queda donde llegó; «Como estaba» o salir lo devuelven a ahora */
  salto = 0; apura = 0; /** hay un astro fijo: las estrellas bajan para que se lo aprecie (#236) */ mirado = 0;
  private momento0(num: (n: string, d: number) => number): number {
    const h = num("hora", -1), z = num("huso", -3) * 3600000, ya = Date.now() + Math.round(num("dias", 0)) * 86400000; if (h < 0) return ya; return Math.floor((ya + z) / 86400000) * 86400000 + Math.min(24, h) * 3600000 - z;
  }
  /** a qué altura se está, y a cuál están las nubes */
  subir(al: number, hc: number, R: any, comba: number, T: any, cam: any, borde = 0) { techo(this.U, al, hc); { const q = this.malla.quaternion, u = new THREE.Vector3(0, 1, 0).applyQuaternion(q.clone().inverse()); this.U.uBorde.value.set(u.x, u.y, u.z, borde); } this.manto.cuadro(R, this.malla.parent, this.volumen, this.U, this.malla.visible, al, hc, comba, T, cam); }
  /** se avanzó volando (x, z) metros */
  avanza(x: number, z: number, hc: number) { const h = this.manto.hc || hc; this.volumen.avanza(x / h, z / h); }
  get uniformes(): any { return this.U; }
  /** cuánto se salió del aire, de 0 a 1 (bosque3d-aguila.ts) */
  set espacio(e: number) { this.U.uEsp.value = e; }
  /** MENOS DIBUJOS: lo del cielo que no puede verse desde acá no se manda a la placa; los nombres, sólo cerca de donde se mira. `modo` = con o sin casco: al cambiar, tres segundos con todo, para que lo que se compila al entrar se compile al entrar */
  saltear(cam: any, modo: any, now: number) {
    if (modo !== this.modo) { this.modo = modo; this.desdeModo = now; } if (!this.malla.visible || now - this.desdeModo < 3000) return; const f = this.haciaF.set(0, 0, -1).applyQuaternion(cam.quaternion).applyQuaternion(this.giroF.copy(this.malla.quaternion).inverse());
    for (const n of this.nombres) n.saltear(f); this.planetas.saltear(f); this.sol.saltear(f);
  }
  private modo: any = null; private desdeModo = 0; private haciaF = new THREE.Vector3(); private giroF = new THREE.Quaternion();
  /** cada cuadro. `E` = entorno de la escena: de acá sale la luz del terreno */
  /** el momento que se muestra, y de la eclíptica a la dirección en el bosque (bosque3d-transito.ts) */
  ms = 0; aca: (lon: number, lat: number) => number[] = null;
  /** cuánto se ven los planetas, de 0 a 1: en el realista, de día, nada */
  aLaVista(): number { return 1 - this.U.uReal.value * this.U.uDia.value * (1 - this.U.uEsp.value); }
  /** cuánto se ve la regla eclíptica (bosque3d-transito.ts): con ella, los diez astros dicen su nombre y se pueden señalar, también de día (FCA #261) */
  regla = 0;
  /** cuánto se ve el dibujo de los planetas, de 0 a 1: el del campo se va con el realista; el punto, con el día */
  dibujados(): number { return Math.max(this.aLaVista(), 1 - this.U.uReal.value); }
  /** qué tan de día es a la hora elegida, de 0 a 1 */
  get dia(): number { return this.U.uDia.value; }
  /** `cuarto`: en la habitación real no se dibuja el cielo, pero la hora elegida igual da su luz (FCA 28-dic, #225) */
  cuadro(num: (n: string, d: number) => number, E: any, muestra: boolean, cuarto = false) {
    { const n = Math.max(0, Math.min(1, num("nubes", .45))), q = this.U, t = q.t.value; if (!q.tNubes.value) { if (n > 0) q.tNubes.value = texturaNubes(); } else q.uNubes.value += (n - q.uNubes.value) * Math.min(1, Math.max(0, t - this.antes) * 1.5); const dt = Math.max(0, Math.min(.1, t - this.antes)), ap = num("tiempo", -1); this.apura = Math.max(0, ap); if (ap < 0) this.salto = 0; else this.salto += ap * 3600000 * dt; q.uSopla.value += dt * (.006 + .02 * num("viento", .35)) * (1 + 6 * this.apura); this.antes = t; }
    const U = this.U, v = this.ver = muestra ? pasa(0, 1, num("cielo", 0)) : 0, re = Math.max(0, Math.min(1, num("realista", 0))); this.malla.visible = v > .001; U.uVer.value = v; U.uReal.value = re; U.uGrande.value = Math.max(1, Math.min(12, num("luna_tamano", 3)));
    const m = this.momento(num), la = num("latitud", -34.6), lo = num("longitud", -58.4), k = [Math.round(m / 5000), la, lo].join(); if (k != this.clave) { this.clave = k; const A = this.ahora = astros(m, la, lo); U.uSol.value.fromArray(A.sol); U.uLuna.value.fromArray(A.luna); const aca = (a: number, b: number) => haciaAca(a, b, m / 86400000 + 2440587.5 - 2451545, la, lo), S0 = sistema(m), S = { L: S0.L.filter((o) => !(PLANETAS[o.n] && PLANETAS[o.n].lejano)), desde: S0.desde }; this.ms = m; this.aca = aca; this.via.poner(aca); this.planetas.poner(m, A.sol, aca); this.espiral.poner(S.L, (p) => { const q = S.desde(p); return aca(q[0], q[1]); }); this.sol.poner(A.sol, aca(A.lonSol + 5, 0), S.L.slice(1).map((o) => { const q = S.desde(o.p); return [aca(q[0], q[1]), Math.hypot(o.p[0], o.p[1], o.p[2])]; })); U.uDia.value = pasa(-.12, .22, A.sol[1]); U.uOcaso.value = Math.exp(-Math.pow((A.sol[1] - .02) / .13, 2)); }
    { const de = 1 - U.uDia.value * (1 - U.uEsp.value), L = this.lupa.n == "luna"; this.lupa.cuadro(U.t.value - this.antesL, this.ms, this.clave, this.aca, this.ahora.sol, re, L ? v : v * Math.min(1, num("planetas", 1)) * de, this.ahora.luna, U.uGrande.value, 1 - de); const kl = this.lupa.n == "luna" ? this.lupa.k : 0; U.uCerca.value = (1 + (this.lupa.crece("luna") - 1) * 2) * (1 - re) + re * Math.max(.02, 1 - Math.max(0, kl - .08) * 12);   /* en el realista, la chica se va cuando la grande ya la tapó: de día se transparenta */ } this.antesL = U.t.value;
    this.planetas.cuadro(v * Math.max(0, Math.min(2, num("planetas", 1))), num("planetas_tamano", 20) * (1 - .6 * re) /* cuanto más realista, más chicos: al 75 % parecían gigantes (FCA #273) */, re, U.uDia.value * (1 - U.uEsp.value), this.lupa);
    this.via.cuadro(v * Math.max(0, Math.min(2, num("via_lactea", 1))) * cuantoSeVe(re, U.uDia.value, U.uOcaso.value, this.ahora.fase, this.ahora.luna[1], U.uEsp.value) * (1 - .8 * this.mirado));
    const es = Math.max(0, Math.min(2, num("espiral", 1))); this.espiral.cuadro(v * es * (1 - re)); this.sol.cuadro(v * (1 - re), U.uGrande.value * .0047); this.planetas.unir((n) => es > 0 ? this.espiral.con(n).k * Math.min(1, es) : 0);
    { const A = this.ahora, e = v * (num("etiquetas", 1) > .5 ? 1 : 0), g = U.uGrande.value * .0047, P = this.planetas.estado(), real = re > .5, f = nombreFase(A.edad), fp = Math.max(0, Math.min(1, num("planetas", 1)));
      this.nombres[0].poner("Sol", A.sol, g * (real ? 1 : SIMBOLO) + .035, e, this.regla); this.nombres[1].poner(/^Luna/.test(f) ? f : "Luna · " + f.toLowerCase(), A.luna, Math.max(g * U.uCerca.value, re > .5 ? this.lupa.borde("luna") : 0) + .03, e, this.regla); P.forEach((o, i) => { if (o.dir) this.nombres[i + 2].poner(o.t, o.dir, (real ? .03 + this.lupa.borde(o.n) : o.baja + .035) + (o.dir[0] * A.sol[0] + o.dir[1] * A.sol[1] + o.dir[2] * A.sol[2] > .994 ? g + .055 : 0), e * fp * (real ? Math.max(this.regla, 1 - U.uDia.value * (1 - U.uEsp.value)) : 1), this.regla); }); }
    const A = this.ahora, d = U.uDia.value, oc = U.uOcaso.value, hay = pasa(-.03, .12, A.luna[1]), cl = A.fase * hay, di = E.luna.dir.value, x = (de: any, a: number[], q: number) => de.value.setRGB(de.base[0] + (a[0] - de.base[0]) * q, de.base[1] + (a[1] - de.base[1]) * q, de.base[2] + (a[2] - de.base[2]) * q);
    const v0 = v; { const v = cuarto ? 1 : v0;
    di.set(-.46, .66, .59).lerp(new THREE.Vector3(A.luna[0] * hay, A.luna[1] * hay + (1 - hay), A.luna[2] * hay).normalize(), v).normalize(); // de noche los árboles se tienen que distinguir: `luz_noche` sube el claro de estrellas y el aire, no el cielo
    const ln = 1 + (Math.max(.2, num("luz_noche", 3)) - 1) * (1 - d) * (1 - oc), nk = (.22 * ln + 1.0 * cl) * (1 - d), su = pasa(-.02, .12, A.sol[1]);
    x(E.luna.col, [1.35 * nk, 1.42 * nk, 1.5 * nk], v); E.sol.dir.value.copy(U.uSol.value); x(E.sol.col, [1.9 * su, (.95 + .8 * d) * su, (.45 + 1.0 * d) * su], v);
    U.uHorizonte.value = E.horizonte.value; x(E.ambiente, [.24 * ln + .10 * cl + .42 * d + .30 * oc, .31 * ln + .11 * cl + .52 * d + .16 * oc, .48 * ln + .12 * cl + .66 * d + .16 * oc], v); x(E.horizonte, [.010 + .30 * d + .12 * oc, .015 + .39 * d + .06 * oc, .028 + .48 * d + .06 * oc], v); }
  }
  volumen = new NubesVolumen(); manto = new Manto();
  /** las nubes hechas de vóxeles: un pedazo por cuadro, antes de dibujar la escena. `e` = la especie «nube» de Partículas Fractales */
  nublar(R: any, e: any, modo: number) {
    const U = this.U, V = this.volumen, si = modo > .5 && !!e && this.malla.visible && U.uReal.value > .001; if (si) { try { V.cuadro(R, e, U); } catch (x) { console.error("nubes:", x); } if (V.vieja && V.nueva) { U.tCupA.value = V.vieja.texture; U.tCupB.value = V.nueva.texture; U.uCupK.value = V.k; } }
    U.uVol.value += ((si && V.listo ? 1 : 0) - U.uVol.value) * .06; if (U.uVol.value < .002) U.uVol.value = 0; if (U.uVol.value > .99) U.uVol.value = 1;
  }
  /** la cúpula de nubes, para la sombra que dan (bosque3d-sombra.ts). Sólo las hechas de vóxeles, en realista y debajo del aire */
  cupula(): any { const U = this.U; return this.malla.visible && U.tCupA.value && U.uVol.value > .004 ? { a: U.tCupA.value, b: U.tCupB.value, k: U.uCupK.value, va: U.uVol.value * U.uReal.value * this.ver * (1 - U.uEsp.value) } : null; }
  /** cuánto se ven las estrellas */
  estrellas(): number { return (1 - this.ver * this.U.uReal.value * Math.min(1, this.U.uDia.value * 1.6 + this.U.uNubes.value * .5)) * (1 - .92 * this.mirado); }
}
