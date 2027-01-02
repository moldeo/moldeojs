import { Suelo } from "./bosque3d-suelo"; import { acota } from "./bosque3d-animales";
import { estrellas } from "./bosque3d-sol"; import { CieloReal, deEstrella } from "./bosque3d-real"; import { deMarca } from "./bosque3d-transito"; import { ESPACIO } from "./bosque3d-planetas";
import { Cielo } from "./bosque3d-cielo";
import { moEscena, SOPLO } from "../../app/mo-escena";
import { Vivero } from "./bosque3d-vivero";
import { Tunel } from "./bosque3d-tunel";
import { Luciernagas } from "./bosque3d-luciernagas"; import { corte, decir } from "./bosque3d-anillos"; import { Condor } from "./bosque3d-condor"; import { BandadaBosque, EnjambreBosque } from "./bosque3d-bandada";
import { Follaje } from "./particlesfractal-follaje";
import { Rio } from "./bosque3d-rio";
import { adentro as enPiso, lugarDe, anotarLugar } from "../../app/mo-cuarto";
import { Relieve } from "./bosque3d-relieve";
import { Aguila, comba } from "./bosque3d-aguila"; import { Sigue, DE } from "./bosque3d-sigue";
import { Vuelo } from "./bosque3d-vuelo";
import * as MO from "moldeojs";
import * as THREE from "three"; import { Espera, arrancar } from "./bosque3d-espera"; import { Guia } from "./bosque3d-guia"; import { Comentar } from "./bosque3d-comentar";
import { rotulo, deRotulo } from "./bosque3d-rotulo"; import { Nave, materialesNave } from "./bosque3d-nave";
import { Gente } from "./bosque3d-gente";
import { moCacheBust } from "../../app/mo-cache-bust";
import { arbol, colonia, sembrar, escalar, azar, ESPECIE } from "./bosque3d-arbol";
import { MEMO, pfGenealogia } from "./particlesfractalgpu";
import { MemoriaViva } from "./memoria-viva";
import { dibujoDe } from "./bosque3d-dibujo";
import { BosqueVR, materialesAbeja } from "./bosque3d-vr";
import { OrganoBosque } from "./bosque3d-organo"; import { Organo } from "./particlesfractal-organo";
import { Burbujas, gajo } from "./bosque3d-burbuja";
import { red, ruta, rizoma, flor, perfume, Huella, COLOR_SENDERO, capullo, fruto, tallo, estadoDe, comoVa, contestado, COLOR, TINTA } from "./bosque3d-senderos";

/**
 * bosque3d — «Entrar al Forest» (FCA 22-dic-2026): los proyectos de un autor como un bosque que se camina en primera persona.
 *
 * DATOS: param `datos` (TEXT) = .json (ruta relativa al .mol, o absoluta); `?bosque=<url>` en el player manda sobre el param.
 *   { arboles: [{ proyecto, nombre, semilla, creado, piezas: [{ id, n, c, w }], raices: [{ id, n }], colaboradores: [{ n, estado }] }],
 *     vinculos: [{ a, b }] }
 * árbol = proyecto · rama = pieza · raíz = tarea · hilo rosa = colaborador (corto si todavía no aceptó) · sin piezas = brote.
 * PARÁMETROS: `tronco` proporción del tronco (alto desnudo y grosor; 1 = primer dibujo) · `apertura` de las ramas · `torsion` ·
 *   `hilos` por pieza · `savia` velocidad de la luz que sube · `bruma` · `etiquetas` · `velocidad` al caminar · `altura_ojos` · `giro` automático.
 * DIBUJOS: la viñeta de cada pieza hecha línea en la punta de su rama (`vineta` = url de su imagen: la dibuja el navegador; o ya hecha: `url_dibujo` con {id} + `dibujo: true`); sin imagen = espiral. `dibujos` 0 los apaga; `obras_vivas` 0 apaga las obras.
 * VIENTO (FCA 26-dic): `viento` = cuánto se doblan árboles y ramas (0 = quietos). OBRAS: `ciclo_obra` = segundos de cada vuelta: se construye, imagen completa, vuelve a empezar (0 = sin ciclo).
 * RELIEVE (FCA 26-dic): `relieve` = metros de desnivel; los árboles más altos quedan en lo más elevado (0 = plano). Curvas de nivel cada 1/16.
 * ABEJAS en el casco (FCA 26-dic): `abejas` = cuántas (0 = ninguna; las que no acompañan rondan los árboles con actividad) · `abeja_forma` 0 nube – 1 cuerpo (mirarla la completa) · `abeja_apertura` grados de cada división · `abeja_generaciones` · `abeja_aleteo` · `abeja_tamano` metros · `abejas_visitan` 1 = cada abeja va de comentario en comentario y cada mariposa de tarea en tarea; 0 = dan vueltas al árbol.
 * EN TU CUARTO (realidad mixta): un árbol por cuarto escaneado, a la medida del techo; `penumbra` 0–1 = cuánto se oscurece la habitación para que se vean los hilos.
 * VIAJE en el casco: `viaje` = velocidad máxima, en m/s, al ir a un árbol con el gatillo (0 = salto).
 * NOMBRES: no se pisan (gana el más cercano). Clic / toque en un árbol = ir; en una pieza con `mol` = la obra corre ahí mismo (`url_obra`); en otra pieza o raíz = ficha (con link si el .json trae `url_pieza` con {id}).
 * SENDEROS (FCA 24-dic): todos los proyectos están unidos por un rizoma a ras del suelo; lo que pasa entre dos suma en cada tramo del camino. Al caminar se marcan (huella: sólo en este navegador). `senderos` = brillo, 0 los apaga.
 * ÁGUILA: `aguila` 1 muestra dos botones que son la misma subida: Águila = volar sobre estos árboles (bosque3d-vuelo.ts); Planeta = seguir hasta verlo entero, una isla por proyecto (bosque3d-aguila.ts) · `tierra` 1 = ese planeta es la Tierra · `aguila_dibujo` 0 piel, 1 red, 2 partículas. 0 = apagada.
 * MIRADAS: `mirada` 0 = todo · 1 = abeja (el bosque se atenúa y se encienden las flores = comentarios y tareas abiertas: `senales` de cada árbol y `sueltas`). Los botones salen sólo si el .json trae `senales`.
 * BURBUJA (FCA 29-dic): un comentario nuevo viaja hasta su rama y ahí nace su flor. `burbuja` = velocidad (0 = sin viaje).
 * CAMINAR: flechas / WASD, arrastrar = mirar; táctil: arrastrar = mirar, dos dedos = avanzar. En VR (`?salida=vr`): se está adentro, a escala real (mo-salida-vr.ts).
 */
export enum moBosque3dParamIndex { B3_INLET = 0, B3_OUTLET, B3_SCRIPT, B3_ALPHA, B3_COLOR, B3_SYNC, B3_PHASE, B3_BLENDING, B3_FIRST_CUSTOM }

const BR = `uniform float niebla;float bruma(float z){return exp(-max(0.,z-6.)*niebla);}`;
/** VIENTO: el mismo soplo en la placa (hilos) y acá (nombres, flores, dibujos). `p` = punto del árbol, `b` = dónde está plantado; la ráfaga recorre el bosque */
const SO = SOPLO;
/** quien todavía no tiene proyectos entra igual a su tierra: un brote donde va a crecer el primero. No es un dato: no se guarda ni se le puede dejar un comentario (proyecto 0) */
const PRIMERO = () => ({ nombre: "Acá crece tu primer proyecto", piezas: [] as any[], raices: [] as any[], colaboradores: [] as any[], especie: "moldeolab", semilla: 5, proyecto: 0, creado: new Date().toISOString().slice(0, 10) });
function soplo(v: any, x: number, y: number, z: number, bx: number, by: number, bz: number, t: number, viento: number) {
  const h = Math.max(0, y - by), px = x - bx, pz = z - bz, f = (bx * .8 + bz * .6) * .22, k = .5 * (.55 + .45 * Math.sin(t * .55 - f) + .25 * Math.sin(t * 1.9 - f * 2)) * Math.pow(h * .25, 1.6);
  v.set(x + viento * .8 * k, y + viento * .13 * Math.hypot(px, pz) * Math.min(1, h * .4) * Math.sin(t * 1.4 + px * .9 - pz * .7 - f), z + viento * .6 * k);
}
/** la misma BRISA de particlesfractalgpu.ts, para lo que cuelga de la PUNTA de una rama (recorrido 1) */
function brisa(v: any, x: number, y: number, z: number, bx: number, by: number, bz: number, t: number, viento: number) {
  const px = x - bx, py = y - by, pz = z - bz, k = viento * Math.hypot(px, py, pz), f = (bx * .8 + bz * .6) * .22 + px * .10 + pz * .07, e = .055 * (.5 + .5 * Math.sin(t * .45 - f)) * k;
  v.set(x + .8 * e, y + .018 * Math.sin(t * .8 - f * 1.3) * k, z + .6 * e);
}
/** curvas de nivel: se pierden con la distancia, como todo lo demás */
const VN = `uniform float g;uniform vec3 c,tinte;varying vec3 v;${BR}void main(){vec4 q=modelViewMatrix*vec4(position,1.);v=c*tinte*g*bruma(-q.z*1.3);gl_Position=projectionMatrix*q;}`;
const VT = `uniform float t;${SO}void main(){gl_Position=projectionMatrix*modelViewMatrix*vec4(position+soplo(position,t),1.);}`;
const VH = `attribute vec3 c;attribute float u,f;uniform float t,g,fino;uniform vec3 tinte;varying vec3 v;${BR}${SO}void main(){float s=fract(u*.9-t*.06+f);float p=smoothstep(.93,1.,s);float b=mix(.10,.032,smoothstep(.04,.24,u))+.075*smoothstep(.56,.82,u);vec4 m=modelViewMatrix*vec4(position+soplo(position,t),1.);v=c*tinte*(b+p*mix(.5,.22,step(.2,u)*step(u,.58)))*g*fino*bruma(-m.z);gl_Position=projectionMatrix*m;}`;
const FH = `varying vec3 v;void main(){gl_FragColor=vec4(v,1.);}`;
const VS = `attribute float u,f;uniform float t,g,m,fino;uniform vec3 c,tinte;varying vec3 v;${BR}void main(){float s=fract(u-t*.05+f);float p=smoothstep(.94,1.,s);vec4 q=modelViewMatrix*vec4(position,1.);v=mix(c,vec3(1.,.95,.6),p*.5)*tinte*(.035+.13*m+p*(.10+.42*m))*g*fino*bruma(-q.z);gl_Position=projectionMatrix*q;}`;
const VF = `uniform float t,g,f;uniform vec3 c;varying vec3 v;${BR}void main(){vec3 p=position*(1.+.05*sin(t*1.6+f*40.));vec4 q=modelViewMatrix*vec4(p,1.);v=c*g*bruma(-q.z*.6);gl_Position=projectionMatrix*q;}`;
const VA = `attribute float f;uniform float t,px,g;uniform vec3 c;varying vec3 v;${BR}void main(){float s=fract(t*.10+f);vec3 p=position*(.4+1.5*s)+vec3(.22*sin(t*.7+f*50.),s*1.3,.22*cos(t*.6+f*37.));vec4 q=modelViewMatrix*vec4(p,1.);v=c*g*sin(s*3.1416)*bruma(-q.z*.6);gl_PointSize=min(px*22.,px*70./-q.z);gl_Position=projectionMatrix*q;}`;
const VP = `attribute vec3 c;attribute float f;uniform float t,px,g,w,ch;uniform vec3 tinte;varying vec3 v;${BR}${SO}void main(){vec3 p=position+soplo(position,t)+w*.03*vec3(sin(t*17.+f*90.),.4*sin(t*21.+f*70.),cos(t*19.+f*60.))+.03*vec3(sin(t*.8+f*40.),cos(t*.7+f*31.),sin(t*.6+f*23.));vec4 m=modelViewMatrix*vec4(p,1.);v=c*tinte*(.42+.3*sin(t*(1.3+w*11.)+f*50.))*g*bruma(-m.z);gl_PointSize=ch*min(px*26.,px*(1.+fract(f*7.)*2.2)*30./-m.z);gl_Position=projectionMatrix*m;}`;
const FP = `varying vec3 v;void main(){float r=length(gl_PointCoord-.5)*2.;gl_FragColor=vec4(v*pow(max(0.,1.-r),1.8),1.);}`;
const mezcla = (a: number[], b: number[], t: number) => a.map((x, i) => x + (b[i] - x) * t);

/** transformada rápida de Fourier en el lugar (largo = potencia de 2) */
function fft(re: Float64Array, im: Float64Array, inv: boolean) {
  const n = re.length; for (let i = 1, j = 0; i < n; i++) { let b = n >> 1; for (; j & b; b >>= 1) j ^= b; j ^= b; if (i < j) { let t = re[i]; re[i] = re[j]; re[j] = t; t = im[i]; im[i] = im[j]; im[j] = t; } }
  for (let l = 2; l <= n; l <<= 1) { const a = 2 * Math.PI / l * (inv ? 1 : -1), c = Math.cos(a), s = Math.sin(a), m = l >> 1;
    for (let i = 0; i < n; i += l) { let u = 1, v = 0; for (let j = 0; j < m; j++) { const p = i + j, q = p + m, x = re[q] * u - im[q] * v, y = re[q] * v + im[q] * u; re[q] = re[p] - x; im[q] = im[p] - y; re[p] += x; im[p] += y; const w = u * c - v * s; v = u * s + v * c; u = w; } } }
}
/** el recorrido con sólo los primeros `h` armónicos: [x, y] (y hacia arriba) */
function sumar(e: any, h: number): Float64Array[] {
  const A = new Float64Array(e.N), B = new Float64Array(e.N), M = e.N / 2 - 1; for (let f = 0; f <= Math.min(M, Math.ceil(h)); f++) { const g = (f <= h ? 1 : 1 - (f - h)) / e.N; for (const i of f ? [f, e.N - f] : [0]) { A[i] = e.A[i] * g; B[i] = e.B[i] * g; } }
  fft(A, B, true); return [A, B];
}
/** el DIBUJO de una pieza: su viñeta hecha un solo recorrido cerrado { w, h, p: [x,y…], s: "0/1" salto entre trazos, c: colores }. Se guarda su espectro: dibujarlo es sumar armónicos */
function espectro(D: any): any {
  const N = D.p.length / 2; if (!(N >= 64) || N & (N - 1)) return null; const A = new Float64Array(N), B = new Float64Array(N), C = new Float32Array(N * 3), S = new Float32Array(N), k = 1.5 / Math.max(D.w, D.h * 1.5), nc = D.c.length / 3;
  for (let i = 0; i < N; i++) { A[i] = (D.p[2 * i] - D.w / 2) * k; B[i] = (D.h / 2 - D.p[2 * i + 1]) * k; S[i] = D.s[i] == "1" ? 1 : 0; const j = Math.floor(i / N * nc) * 3, m = Math.max(D.c[j], D.c[j + 1], D.c[j + 2], 1), e = Math.min(3, 235 / m) / 255; for (let q = 0; q < 3; q++) C[i * 3 + q] = Math.min(1, D.c[j + q] * e); }
  fft(A, B, false); return { N, A, B, C, S, w: D.w * k, h: D.h * k };
}
/** pieza sin viñeta: un final en espiral (va hacia el centro y vuelve por el mismo camino) */
function espiral(): any { const N = 512, p: number[] = []; for (let i = 0; i < N; i++) { const u = 1 - Math.abs(2 * i / N - 1), a = u * 6.283 * 2.6, l = 46 * (1 - u * .94); p.push(150 + l * Math.cos(a), 100 + l * Math.sin(a)); } return espectro({ w: 300, h: 200, p, s: "", c: [150, 235, 210] }); }
const VD = `attribute vec3 c;attribute float salto;uniform float t,luz,ver;varying vec3 v;void main(){vec3 p=position;p.xy+=.006*vec2(sin(t*1.7+p.y*19.),cos(t*1.4+p.x*15.));vec4 m=modelViewMatrix*vec4(p,1.);v=mix(vec3(.47,.88,.6),c,ver)*luz*(1.-salto*.94*ver);gl_Position=projectionMatrix*m;}`;

const v2 = (n: number) => (n || 0).toFixed(1);
/** con el cielo real no se dibuja nada opaco: ni aire, ni nubes, ni los dibujos de la noche */
const SOLO_ASTROS: any = { planetas_tamano: 5, cielo: 1, realista: 0, nubes: 0, espiral: 0, hora: -1, tiempo: 0 };
const TALLO = .72;   // la flor de una pieza se levanta sobre ella, con su tallo: encimadas no se sabía cuál era cuál (FCA, 30-dic)
const ESPERA = (s: any) => s.atendida ? "Respondido" : "Espera respuesta";   // un ticket: de quién es la última palabra
export class moEffectBosque3d extends MO.moEffect {
  RM: MO.moRenderManager; GL: MO.moGLManager; Scene: any;
  public datos: any = null; public datosUrl: string = null; public error = ""; public construidos = 0;
  public yaw = 0; public pitch = 0.1; public pos = new THREE.Vector3(0, 1.6, 19); public E: any = Object.assign({}, ESPECIE);
  private cam: any; private bosque: any; private T: any[] = []; private carteles: any[] = [];
  private un: any = { t: { value: 0 }, px: { value: 1 }, fino: { value: 1 }, niebla: { value: 0.045 }, viento: { value: .35 }, ch: { value: 1 }, tinte: { value: new THREE.Vector3(1, 1, 1) } };
  public sigue = new Sigue(this); private sen: any[] = []; private huella: any = null; private flores: any[] = []; private mirada = 0; private miradaPar = 0; private mi = 0; private barra: HTMLElement = null; private lista: HTMLElement = null; private pisada: any = null;
  private clave = ""; private avisado = false; private armado = 0; private lastT = 0; private drawT = 0; private bound = false;
  private tecla: any = {}; private dedos: any = {}; private viaje: any = null; private toque: any = null; private panel: HTMLElement = null; private viva: any = null; private dib: any[] = []; private espectros: any = {}; private dibT = 0; private elegidaT = 0; private soySalida = /[?&]salida=bosque/.test(window.location.search); private tam = { w: 1, h: 1 };

  constructor() { super(); this.SetName("bosque3d"); }

  Init(callback?: any): boolean {
    this.RM = this.m_pResourceManager.GetRenderMan(); this.GL = this.m_pResourceManager.GetGLMan();
    return this.PreInit((res) => { if (callback) callback(res); }) != false;
  }
  private has(n: string): boolean { const P = this.m_Config && this.m_Config.m_ParamsByName; return !!(P && P[n]); }
  /** lo que la persona movió desde la muñeca (26.806): sólo en esta visita, no se guarda */
  /** desde dónde se mira el cielo: la casa donde está la persona (FCA 28-dic: «estoy en otra casa»). Se aprende al reconocer el cuarto y queda en este casco; sin eso, `latitud` y `longitud` del .cfg */
  public lugar: any = (() => { try { return this.lugarBueno(JSON.parse(localStorage.getItem("moBosqueLugar") || "null")); } catch (e) { return null; } })();
  private lugarBueno(l: any): any { return l && typeof l.lat == "number" && typeof l.lon == "number" && Math.abs(l.lat) <= 90 && Math.abs(l.lon) <= 180 ? { n: ("" + (l.n || "")).slice(0, 60), lat: l.lat, lon: l.lon } : null; }
  /** true = cambió */
  estarEn(l: any): boolean { const q = this.lugarBueno(l); if (!q || JSON.stringify(q) == JSON.stringify(this.lugar)) return false; this.lugar = q; try { localStorage.setItem("moBosqueLugar", JSON.stringify(q)); } catch (e) { /* sin memoria: vale hasta salir */ } return true; }
  public ajuste: any = {};
  /** lo que agrega el micrófono, si está prendido (bosque3d-oido) */
  public oye: any = { viento: 0, luz: 0 };
  private num(n: string, def: number): number {
    if (this.ajuste[n] !== undefined) return this.ajuste[n]; if (this.lugar && n == "latitud") return this.lugar.lat; if (this.lugar && n == "longitud") return this.lugar.lon;
    if (!this.has(n)) return def;
    try { const v = Number(this.m_Config.Eval(n)); return isNaN(v) ? def : v; } catch (e) { return def; }
  }
  private txt(n: string): string {
    if (!this.has(n)) return "";
    const P: any = this.m_Config.m_ParamsByName[n];
    let t = ""; try { t = ("" + P.m_Values[Math.max(0, P.GetIndexValue())].m_List[0].m_Text).trim(); } catch (e) {}
    return t == "default" ? "" : t;
  }
  /** el bosque al que se voló (bosque3d-aguila.ts, cruzar): reemplaza al de la dirección */ private otroBosque = "";
  traerBosque(url: string): Promise<any> { return this.bajar(this.completa(url)).then((j: any) => { if (!j || !Array.isArray(j.arboles) || !j.arboles.length) throw new Error("vacío"); return j; }); }
  cambiarBosque(url: string, j: any) {
    this.cerrar(); this.cerrar3D(); this.otroBosque = this.datosUrl = url; this.nuevas = null; this.pedido = performance.now(); this.T = this.todos = sembrar(j); this.plantado = null; this.lleva = null; this.viaje = this.vuelo = null; this.quiere = null; this.datos = j; this.clave = ""; this.armado = -1e9; this.huella = new Huella(j.huella); this.apuntado = [null, null]; this.piezaAp = [null, null];
  }
  private urlDatos(): string {
    if (this.otroBosque) return this.otroBosque;
    try { const q = new URLSearchParams(window.location.search).get("bosque"); if (q) return q; } catch (e) {}
    return this.txt("datos");
  }
  /** el aviso de index.html mientras baja el player (sólo con ?bosque=) */
  private entrada(q: string) { const f = (window as any).moEntrada, vr = (window as any).moSalidaVR; if (f) f(q); if (q == "listo" && vr && vr.casco && !this.soySalida && this.datos && this.datos.url_obra && this.T.some((o: any) => o.d.piezas.some((x: any) => x.mol))) this.espera.pedir(); }
  private completa(url: string): string { let base = ""; try { base = "" + this.m_pResourceManager.GetDataMan().GetDataPath(); } catch (e) {} return /^(https?:)?\/\//.test(url) || url[0] == "/" ? url : base + url; }
  /** pestaña vieja: el casco la reabre de memoria con el player anterior. Si el servidor ya tiene otra versión, se entra de nuevo por su dirección (una vez por versión, y nunca con la sesión del casco abierta) */
  private vieja(j: any): boolean {
    try {
      const v = new URLSearchParams(window.location.search).get("v"), k = "moldeo.version", vr = (window as any).moSalidaVR; if (!j || !j.version || !j.url || j.url[0] != "/" || j.url[1] == "/" || !v || v == j.version || vr && vr.presente()) return false;
      if (sessionStorage.getItem(k) == j.version) return false; sessionStorage.setItem(k, j.version); window.location.replace(j.url); return true;
    } catch (e) { return false; }
  }
  private bajar(full: string): Promise<any> { return fetch(moCacheBust(full), { cache: "no-cache", credentials: "same-origin" }).then((r) => { if (!r.ok) throw new Error("HTTP " + r.status); return r.json(); }); }
  /** volver a preguntar por comentarios y tareas (al mandar uno; al entrar a la abeja, si pasó medio minuto). El bosque no se rearma: cambian sólo las señales */
  private nuevas: any = null; private pedido = 0; private burbujas = new Burbujas(this); /** Ajustar → Órgano */ organo = new OrganoBosque(this);
  refrescar(ya = false) {
    const url = this.datosUrl, now = performance.now(); if (!url || !this.datos || !ya && now - this.pedido < 30000) return; this.pedido = now;
    this.bajar(this.completa(url)).then((j: any) => { if (this.datosUrl == url && j && Array.isArray(j.arboles) && this.pedido == now) this.nuevas = j; }).catch((e) => console.warn("bosque3d: no pude actualizar los comentarios: " + e));
  }
  private oyeVuelta = false;
  /** lo que llegó se pone cuando no hay nada abierto: a nadie se le cambia lo que está leyendo */
  private renovar() {
    if (!this.oyeVuelta) { this.oyeVuelta = true; document.addEventListener("visibilitychange", () => { if (!document.hidden) this.refrescar(); }); const BC = (window as any).BroadcastChannel; if (BC) new BC("mo-comentario").onmessage = () => this.refrescar(true); }   // lo comentado en otra pestaña llega al volver
    const j = this.nuevas; if (!j || !this.bosque || this.panel || this.ficha3d || this.adentro.ocupado()) return; this.nuevas = null;
    const D = this.datos, S: any = {}, firma = (d: any) => JSON.stringify([d.sueltas, d.arboles.map((a: any) => [a.proyecto, a.senales])]); if (firma(j) == firma(D)) return;
    const ids = (d: any) => [].concat(d.sueltas || [], ...d.arboles.map((a: any) => a.senales || [])).filter((s: any) => s.t == "comentario"), antes = new Set(ids(D).map((s: any) => s.id)); this.burbujas.soltarTodo();
    for (const a of j.arboles) S[a.proyecto] = a.senales; for (const a of D.arboles) if (a.proyecto in S) a.senales = S[a.proyecto]; D.sueltas = j.sueltas;
    for (const f of this.flores) for (const x of [f.F, f.N]) { this.bosque.remove(x); this.limpiar(x); }
    this.carteles = this.carteles.filter((c) => { if (!c.userData.abeja) return true; this.bosque.remove(c); c.material.map.dispose(); c.material.dispose(); return false; });
    this.apuntado = [null, null]; this.piezaAp = [null, null]; this.florecer(); this.botones();
    const nu = ids(D).filter((s: any) => !antes.has(s.id)).slice(0, 8).map((s: any) => this.flores.find((f: any) => f.L.indexOf(s) >= 0) || null); nu.forEach((f: any, i: number) => this.burbujas.soltar(f, i, nu.filter((x: any) => x == f).length));
  }
  private cargar(url: string) {
    this.datosUrl = url; this.datos = null; this.nuevas = null; this.clave = ""; this.error = ""; this.pedido = performance.now();
    if (!url) { this.error = "sin `datos`"; return; }
    const full = this.completa(url);
    this.bajar(full)
      .then((j: any) => { if (this.vieja(j)) return; if (this.datosUrl == url) { this.guia.nuevo = !!j && Array.isArray(j.arboles) && !j.arboles.length; this.guia.crea = !(j && j.crea === false); this.guia.brote = null; if (this.guia.nuevo) j.arboles = [PRIMERO()]; else if (j && Array.isArray(j.arboles) && j.arboles.length == 1 && j.arboles[0].proyecto > 0 && !(j.arboles[0].piezas || []).length) { this.guia.nuevo = true; this.guia.brote = j.arboles[0]; } this.T = this.todos = sembrar(j); this.plantado = null; this.datos = j; this.clave = ""; this.huella = new Huella(j.huella); if (!this.T.length) this.entrada("vacio"); } })
      .catch((e) => { this.error = "" + e; this.entrada("error"); console.warn("bosque3d: no pude leer `datos` " + full + ": " + e); });
  }

  // ---------------------------------------------------------------- construcción
  private geo(o: any): any { const g = new THREE.BufferGeometry(); for (const k of Object.keys(o)) g.setAttribute(k, new THREE.BufferAttribute(new Float32Array(o[k][0]), o[k][1])); return g; }
  private mat(vs: string, fs: string, g: number, w = 0): any {
    return new THREE.ShaderMaterial({ transparent: true, depthWrite: false, depthTest: false, blending: THREE.AdditiveBlending, uniforms: Object.assign({ g: { value: g }, w: { value: w } }, this.un), vertexShader: vs, fragmentShader: fs });
  }
  private malla(A: any, salto: number, paso: number, g: number): any {
    const E = this.E, P: number[] = [], K: number[] = [], U: number[] = [], F: number[] = [], Q: number[] = [], KQ: number[] = [], FQ: number[] = [];
    this.un.ch.value = this.kd; if (this.plantado) g *= .7;   // árbol chico = los mismos hilos y hojas más juntos
    const V: any = A.vida ? A.vida.P : {}; if (A.vida) g *= Math.min(1, .16 + A.radio * 3.2) * Math.min(1, Math.pow(500 / A.hilos.length, .8));   // tronco fino = los mismos hilos más juntos: menos brillo
    const hoja = (v: number) => mezcla(V.hoja || E.colorHoja, E.colorViva, v * (V.hoja ? .25 : 1)), tr = V.corteza || E.colorTronco;
    const col = (c: number, v: number) => c < 1 ? mezcla(E.colorRaiz, tr, c) : mezcla(tr, hoja(v), Math.pow(c - 1, 1.3));
    A.hilos.forEach((h: any, k: number) => {
      if (k % salto) return; const n = h.pts.length / 4;
      for (let i = 0; i < n - 1; i += paso) for (const j of [i, Math.min(n - 1, i + paso)]) {
        P.push(h.pts[j * 4], h.pts[j * 4 + 1], h.pts[j * 4 + 2]); K.push(...col(h.pts[j * 4 + 3], h.viva)); U.push(j / (n - 1)); F.push(h.fase);
      }
      for (const b of [1, 3, 6, 10, 15]) { const i = h.pts.length - 4 * b; Q.push(h.pts[i], h.pts[i + 1], h.pts[i + 2]); KQ.push(...hoja(h.viva)); FQ.push(h.fase + b * .13); }
    });
    const o = new THREE.Group();
    o.add(new THREE.LineSegments(this.geo({ position: [P, 3], c: [K, 3], u: [U, 1], f: [F, 1] }), this.mat(VH, FH, g)));
    o.add(new THREE.Points(this.geo({ position: [Q, 3], c: [KQ, 3], f: [FQ, 1] }), this.mat(VP, FP, Math.sqrt(g), V.tiembla || 0)));
    return o;
  }
  private cartel(texto: string, color: string, alto: number, x: number, y: number, z: number, max: number, accion: any = null) {
    if (!texto) return;
    const fs = 44, pad = 12, cv = document.createElement("canvas"), cx = cv.getContext("2d"), font = "600 " + fs + "px system-ui, 'DejaVu Sans', sans-serif";
    cx.font = font; const w = Math.ceil(cx.measureText(texto).width) + pad * 2, h = fs + pad * 2; cv.width = w; cv.height = h;
    cx.font = font; cx.textBaseline = "middle"; cx.lineWidth = 9; cx.strokeStyle = "rgba(4,7,11,.9)"; cx.strokeText(texto, pad, h / 2); cx.fillStyle = color; cx.fillText(texto, pad, h / 2);
    const tex = rotulo(cv);
    const sp: any = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true, depthWrite: false, depthTest: false }));
    if (this.plantado) alto *= .6; sp.scale.set(alto * w / h, alto, 1); sp.position.set(x, y, z); sp.renderOrder = 10; sp.userData = { max, alto, ar: w / h, accion, texto, caja: null }; this.bosque.add(sp); this.carteles.push(sp);
  }
  private limpiar(o: any) {
    o.traverse((c: any) => { if (c.geometry && !c.isSprite) c.geometry.dispose(); if (c.material) { if (c.material.map) c.material.map.dispose(); c.material.dispose(); } });
  }
  /** lo que falta plantar. Con el casco puesto el bosque se planta de a un árbol por cuadro, empezando por el más cercano: todo junto era un cuadro de casi medio segundo al entrar a la nave (#241) */
  private porPlantar: any[] = []; private entero(g: any) { while (!g.next().done); }
  /** un paso por cuadro. Si el paso es largo (senderos, curvas de nivel) viene partido: se avanza hasta 4 ms y sigue en el próximo (Quest 30-dic: medio segundo clavado al llegar a un valle) */
  private plantaUno() { const Q = this.porPlantar, f = Q[0]; if (!f) return; try { if (!f.g) { const g = f(); if (!g || !g.next) { if (this.porPlantar === Q) Q.shift(); return; } f.g = g; } const t = performance.now(); do { if (f.g.next().done) { if (this.porPlantar === Q) Q.shift(); return; } } while (performance.now() - t < 4); } catch (e) { this.porPlantar = []; this.error = "" + e; console.error("bosque3d:", e); } }
  /** ANTES de rehacer el bosque porque terminaron de crecer, con el casco puesto: cada árbol se arma y sus obras se ubican en las puntas de a poco, hasta 4 ms por cuadro, mientras lo que hay sigue a la vista. Devuelve si ya está todo */
  private pre: any = null; private armar(d: any): any { return arbol(d, this.fractal() ? Object.assign({}, this.E, { hilosPorPieza: 1 }) : this.E); }
  private preparado(clave: string, base: string): boolean {
    if (!this.fractal() || !this.porPartes() || this.clave.indexOf(base) != 0) return true; if (!this.pre || this.pre.clave != clave || this.pre.T !== this.T) { this.pre = { clave, T: this.T, A: [] }; return false; }   // desde el cuadro que viene: en éste ya se cambió de lugar
    const p = this.pre, t = performance.now(); while (p.A.length < this.T.length) { const d = this.T[p.A.length].d, o = { d, A: this.armar(d) }; this.viv.preparar(o); p.A.push(o.A); if (performance.now() - t > 4) break; } return p.A.length >= this.T.length;
  }
  private construir() {
    this.porPlantar = []; this.apagar(); this.cerrar3D();
    this.viv.limpiar();   // antes que el resto: las mallas de cada especie se guardan, y así no se sueltan de la placa. Volver a subirlas (32 MB) era un cuadro de 60-70 ms al entrar y salir de la nave
    this.burbujas.soltarTodo(); if (this.bosque) { this.Scene.remove(this.bosque); this.limpiar(this.bosque); }
    this.bosque = new THREE.Group(); this.Scene.add(this.bosque); this.carteles = []; this.dib = [];
    const tactil = window.matchMedia && window.matchMedia("(pointer:coarse)").matches;
    const pf = this.fractal(); const pre = this.pre && this.pre.clave == this.clave && this.pre.T === this.T ? this.pre.A : []; this.pre = null; this.T.forEach((o, i) => o.A = pre[i] || this.armar(o.d)); this.viv.dibujo = (o, r) => this.dibujoPara(o, r); if (pf) this.viv.sembrar(this.T, this.todos); for (const o of this.T) if (o.c) this.aMedida(o);
    this.levantar();
    const planta = (o: any) => {
      const n0 = this.carteles.length, A: any = o.A, G: any = new THREE.LOD(); if (pf) this.viv.plantar(o, this.bosque, this.E, this.un, o.x, o.y, o.z, A.alto); else { G.addLevel(this.malla(A, 1, 1, 1), 0); G.addLevel(this.malla(A, 3, 3, 2.4), tactil ? 7 : 13); }
      G.position.set(o.x, o.y, o.z); this.bosque.add(G);
      for (const q of colonia(o.d, this.E)) { if (pf) { this.viv.plantar(o, this.bosque, this.E, this.un, o.x + q.x, this.alto(o.x + q.x, o.z + q.z), o.z + q.z, q.A.alto * A.alto / Math.max(.1, A.vida.alto), q.x * 7, false); continue; } const H: any = new THREE.LOD(); H.addLevel(this.malla(q.A, 1, 2, 1.3), 0); H.addLevel(this.malla(q.A, 3, 4, 3), tactil ? 5 : 9); H.position.set(o.x + q.x, this.alto(o.x + q.x, o.z + q.z), o.z + q.z); this.bosque.add(H); }   // temblón: muchos troncos, una raíz
      for (const h of A.trepadoras) {
        const inv = h.estado == "invited", n = h.pts.length, l = new THREE.Line(this.geo({ position: [h.pts, 3] }), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { t: this.un.t, viento: this.un.viento, o: { value: inv ? .55 : .95 } }, vertexShader: VT, fragmentShader: "uniform float o;void main(){gl_FragColor=vec4(1.,.498,.706,o);}" }));
        l.position.copy(G.position); l.userData.sube = o; this.bosque.add(l); this.cartel(h.n, "#f3a6c8", .13, o.x + h.pts[n - 3], o.y + h.pts[n - 2], o.z + h.pts[n - 1], 5, { ir: o });
      }
      this.cartel(o.d.nombre, "#f1fbf8", .2, o.x, o.c ? Math.min(o.c.techo - .12, Math.max(A.alto, ...A.ramas.map((q: any) => q.punta[1])) + .3) : o.y + A.alto + (A.brote ? this.guia.nuevo ? .45 : .35 : pf ? .7 : 1.9), o.z, 60, { ir: o });
      /* con el casco puesto la invitación de la pantalla no se ve: la dice el brote, debajo de su nombre */ if (this.guia.nuevo) { this.cartel(!this.guia.crea ? this.guia.brote ? "Con cada pieza le crece una rama" : "Cuando te inviten a un proyecto, crece acá" : this.guia.brote ? "Creá su primera pieza en Moldeo Studio" : "Crealo en Moldeo Studio", "#a8d8cf", .19, o.x, o.y + A.alto + .2, o.z, 12); this.carteles[this.carteles.length - 1].userData.casco = true; }
      for (const x of A.ramas) this.cartel(x.n, "#d6efe9", .14, o.x + x.punta[0], o.y + x.punta[1] + .5 * this.kd, o.z + x.punta[2], 9, { ficha: Object.assign({}, x, this.piezaDe(o.d, x)), de: o.d, punta: new THREE.Vector3(o.x + x.punta[0], o.y + x.punta[1], o.z + x.punta[2]) });
      if (o.d.raices.length && !(o.d.senales || []).some((x: any) => x.ticket)) for (const x of A.raices) this.cartel(x.n.length > 38 ? x.n.slice(0, 36).trim() + "…" : x.n, "#e9b888", .12, o.x + x.punta[0], Math.max(this.alto(o.x + x.punta[0], o.z + x.punta[2]) + .12, o.y + x.punta[1]), o.z + x.punta[2], 5.5, { ficha: x, de: o.d, raiz: true });
      for (let i = n0; i < this.carteles.length; i++) { const s = this.carteles[i], u = s.userData; if (u.max == 60) continue; u.o = o; u.p0 = s.position.clone(); if (u.accion && u.accion.punta) u.punta0 = u.accion.punta.clone(); }
    };
    const c = this.cam.position, lejos = (o: any) => Math.hypot(o.x - c.x, o.z - c.z), fin = [() => this.sembrarSenderos(), () => { this.florecer(); this.botones(); this.construidos++; }];
    if (this.porPartes()) { this.sen = []; this.porPlantar = this.T.slice().sort((a, b) => lejos(a) - lejos(b)).map((o) => () => planta(o)).concat(fin, () => this.puntear()); return; }
    for (const o of this.T) planta(o); for (const f of fin) { const g: any = f(); if (g && g.next) this.entero(g); }
  }
  // ---------------------------------------------------------------- en el cuarto de verdad (realidad mixta)
  private todos: any[] = []; private plantado: any = null; private vez = 0; private corre = 0; private kd = 1;
  /** en realidad mixta: un árbol por cuarto (FCA 26-dic). Sin escaneo, uno solo a 1,6 m adelante. Devuelve si el bosque está plantado en los cuartos; al salir vuelve el bosque entero */
  private enCuarto(): boolean {
    const vr = (window as any).moSalidaVR, real = !!vr && vr.real && vr.presente(); if (!real) this.nave.va = this.eligio = false;
    if (real && !this.eligio && vr.cuartos && this.todos.length) { this.eligio = true; if (vr.cuartos.length && this.num("cuarto_nave", 1) > .5) { this.ponerNave(true); this.adentro.decir(this.dichoNave(), 6000, true); } }   // al cuarto se entra en la nave; los árboles adentro de la casa quedan a un botón (FCA 29-dic, #264)
    const nv = this.nave.va, C = real && !nv ? vr.cuartos : null; if (vr) vr.penumbra = nv ? 1 : this.astros && this.astros.va ? .1 : this.ajuste.penumbra === undefined && this.eligeHora() && this.cielo ? .7 - .6 * this.cielo.dia : this.num("penumbra", .35);   // en la nave lo de atrás es cielo: sólo el piso y los muebles lo abren
    if (!C) { if (this.plantado && (nv || !(vr && vr.real))) { this.plantado = null; this.T = this.todos; this.kd = 1; this.lleva = null; this.aviseMover = false; if (this.aroPiso) this.aroPiso.visible = false; } return !!this.plantado; }
    if (this.plantado && this.plantado.C == C && this.plantado.n == this.corre) { const a = this.num("cuarto_alto", 5.5); if (a != this.plantado.alto) { this.plantado.alto = a; this.kd = a > 0 ? .7 : .42; this.vez++; } return true; } if (!this.todos.length) return false;
    const e = new THREE.Vector3(0, 0, -1).applyQuaternion(this.cam.quaternion), l = Math.hypot(e.x, e.z) || 1, Q = C.length ? C : [{ x: this.cam.position.x + e.x / l * 1.6, z: this.cam.position.z + e.z / l * 1.6, techo: 2.4, libre: .9 }], N = this.todos.length, V = this.todos.slice().sort((a, b) => b.d.piezas.length - a.d.piezas.length), g = Vivero.gomero(this.todos.map((o) => o.d)); V.sort((a, b) => (b.d === g ? 1 : 0) - (a.d === g ? 1 : 0));   // el gomero, al cuarto más grande (FCA #219)
    const cambia = !!this.plantado && this.plantado.n != this.corre;
    this.plantado = { C, n: this.corre, alto: this.num("cuarto_alto", 5.5) }; this.vez++; this.kd = this.plantado.alto > 0 ? .7 : .42; this.vuelo = null; this.T = Q.slice(0, N).map((c: any, i: number) => { const l: any = lugarDe(c) || c; return { talla: l.t || 1, d: V[(i + this.corre) % N].d, x: l.x, z: l.z, c: this.bajoTecho(c, l.x, l.z), nace: c }; }); this.lleva = null;
    if (cambia) this.adentro.decir(this.T.length > 1 ? "Ahora: " + this.T.map((o) => o.d.nombre).join(" · ") : this.T[0].d.nombre + " · proyecto " + (this.corre % N + 1) + " de " + N, 5000, true);   // cada árbol es un proyecto: decir cuál (FCA #215)
    return true;
  }
  /** la medida sigue siendo la del cuarto donde nació; el techo, el del lugar donde quedó */
  private bajoTecho(c: any, x: number, z: number): any { const k = (this.plantado.C as any[]).filter((q) => q.P && enPiso(x, z, q.P))[0]; return k ? Object.assign({}, c, { techo: k.techo }) : c; }
  // --- mover un árbol por el cuarto (FCA 27-dic, #196: «alguna técnica […] para mover cada uno de los árboles a un lugar»): se lo apunta, se mantiene el botón del costado, va a donde el rayo toca el piso, se suelta
  private lleva: any = null; private agarraba = [false, false];
  private llevar(vr: any, dt: number, empuja: number) {
    for (const i of [0, 1]) { const a = !!vr.agarra[i], q = this.piezaAp[i], o = this.apuntado[i] || (q && this.T.filter((t) => t.d == q.de)[0]); if (a && !this.agarraba[i] && !this.lleva && o && o.A) { this.lleva = { i, o, x: o.x, z: o.z, x0: o.x, z0: o.z, t0: o.talla }; this.cerrar3D(); vr.pulso(i); } this.agarraba[i] = a; }
    if (!this.lleva && !this.aviseMover && (this.apuntado[0] || this.apuntado[1])) { this.aviseMover = true; this.adentro.decir("Para moverlo: mantené el botón del costado · con la palanca, más grande o más chico", 7000); }
    const l = this.lleva; if (!l) { if (this.aroPiso) this.aroPiso.visible = false; return; } const o = l.o, q = vr.rayos()[l.i];
    if (!vr.agarra[l.i]) {   // soltar: ahí queda, y se rehace una vez para que todo lo que cuelga de él vaya con él
      this.lleva = null; this.aroPiso.visible = false; vr.pulso(l.i); if (Math.hypot(o.x - l.x0, o.z - l.z0) > .1 || o.talla != l.t0) anotarLugar(o.nace, o.x, o.z, o.talla); o.c = this.bajoTecho(o.nace, o.x, o.z); this.vez++; return;
    }
    if (q) { const h = Math.hypot(q.hacia.x, q.hacia.z) || 1e-6, r = q.hacia.y < -.02 ? Math.min(8, Math.max(.4, q.de.y / -q.hacia.y * h)) : 8; l.x = q.de.x + q.hacia.x / h * r; l.z = q.de.z + q.hacia.z / h * r; vr.largo(l.i, Math.hypot(r, q.de.y), true); }
    if (empuja) { const t = Math.max(.3, Math.min(3, o.talla * Math.exp(Math.max(-1, Math.min(1, empuja)) * dt * .8))); this.viv.agrandar(o, t / o.talla); o.talla = t; }
    const k = 1 - Math.exp(-dt * 9), dx = (l.x - o.x) * k, dz = (l.z - o.z) * k; o.x += dx; o.z += dz; this.viv.mover(o, dx, dz);
    if (!this.aroPiso) { const P: number[] = []; for (let i = 0; i <= 64; i++) for (const e of [.3, .34]) P.push(Math.cos(i * Math.PI / 32) * e, 0, Math.sin(i * Math.PI / 32) * e); const X: number[] = []; for (let i = 0; i < 64; i++) X.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2); const g = this.geo({ position: [P, 3] }); g.setIndex(X); this.aroPiso = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ color: 0x8ff0d8, transparent: true, opacity: .9, side: THREE.DoubleSide, depthTest: false, depthWrite: false })); this.aroPiso.renderOrder = 12; this.aroPiso.name = "aro"; this.Scene.add(this.aroPiso); }
    this.aroPiso.visible = true; this.aroPiso.position.set(o.x, .02, o.z);
  }
  /** el cuarto como nave de vidrio (bosque3d-nave.ts) */
  gente = new Gente(); nave = new Nave(); private eligio = false;
  ponerNave(si: boolean) {
    const vr = (window as any).moSalidaVR; if (!vr || !vr.real || !vr.cuartos || !vr.cuartos.length || si == this.nave.va) return; this.cerrar3D(); this.nave.va = si; if (!si) { this.vuela.posar(); this.volver = { x: this.pos.x, z: this.pos.z, yaw: this.yaw }; return; }
    const v = this.volver || { x: this.pos.x, z: this.pos.z, yaw: this.yaw }, no = this.norte(vr.cuartos); if (no !== null && no !== this.norteNave) { this.norteNave = no; v.yaw = -no * Math.PI / 180; } const q = this.nave.posar(vr.cuartos, this.todos, v.x, v.z, v.yaw); this.volver = null; this.pos.x = q[0]; this.pos.z = q[1]; this.yaw = v.yaw; this.piso = null; this.vuelo = null;
  }
  /** cuánto está girado el cielo respecto de este piso, medido con «Orientar»; null = nunca se midió acá. La nave arranca con ese norte: el sol y los planetas quedan donde están de verdad (FCA #273) */
  private norteNave: number = null;
  preparaAstros() { if (!this.astros) this.astros = new CieloReal(this.Scene); }
  norte(cuartos: any[]): number { if (!this.astros) this.astros = new CieloReal(this.Scene); const R = this.astros; if (R.giro === null) R.recordar(cuartos); return R.giro; }
  dichoNave(): string { return "Tu casa, en medio del bosque · " + (this.astros && this.astros.giro !== null ? "el cielo, con tu norte" : "el cielo, sin orientar"); }
  private aroPiso: any = null; private aviseMover = false;
  private otroArbol() { this.corre = (this.corre + 1) % Math.max(1, this.todos.length); }
  /** «tráete el árbol acá» (FCA #219): el más grande viene a un paso de donde está la persona, para mirarlo desde abajo */
  traerAca() {
    const o = this.T.slice().sort((a, b) => (b.A ? b.A.alto : 0) - (a.A ? a.A.alto : 0))[0]; if (!o || !this.plantado) return; const e = new THREE.Vector3(0, 0, -1).applyQuaternion(this.cam.quaternion), l = Math.hypot(e.x, e.z) || 1, r = (o.A ? o.A.radio * 1.8 : .5) + .7;
    o.x = this.cam.position.x + e.x / l * r; o.z = this.cam.position.z + e.z / l * r; anotarLugar(o.nace, o.x, o.z, o.talla); o.c = this.bajoTecho(o.nace, o.x, o.z); this.vez++;
  }
  /** en el cuarto: `cuarto_alto` metros el mayor y algo menos los demás, aunque pasen el techo, para caminar por debajo y ver las ramas. Con 0, como antes: que entre bajo el techo y entre las paredes. Las raíces se acuestan sobre el piso */
  private aMedida(o: any) {
    const A = o.A, al = Math.max(A.alto, ...A.ramas.map((q: any) => q.punta[1] + .5)), an = Math.max(.3, A.vasto || 0, ...A.ramas.map((q: any) => Math.hypot(q.punta[0], q.punta[2]))); const alto = this.plantado ? this.plantado.alto : 0, mayor = o.d.pf ? o.d.pf.n == "gomero" : o === this.T[0]; escalar(A, (alto > 0 ? alto * (mayor ? 1 : A.brote ? .25 : .7) / Math.max(.1, A.alto) : Math.min(1, (o.c.techo - .35) / al, (o.c.libre + .35) / an)) * (o.talla || 1));
    const pi = (y: number) => y < 0 ? y * .04 + .02 : y; for (const h of A.hilos) for (let i = 1; i < h.pts.length; i += 4) h.pts[i] = pi(h.pts[i]); for (const q of A.raices) q.punta[1] = pi(q.punta[1]);
  }
  /** `malla` 1 = ver los triángulos de todo: suelo, árboles, nubes y planeta (FCA 29-dic-2026: «un modo wireframe para ver cómo están dibujados los triángulos»). El planeta se dibuja como red (bosque3d-aguila.ts); lo demás, con las aristas de su propia geometría */
  enMalla = false; private mv = 0;
  private triangulos() {
    const si = this.num("malla", 0) > .5; if (!si && !this.enMalla) return; if (si && this.enMalla && this.mv++ % 20) return; this.enMalla = si; const P = this.aguila.P && this.aguila.P.grupo;
    const va = (o: any) => { if (o === P) return; const g = o.geometry; if (o.isMesh && g && o.material && o.name != "cielo") { const n = g.index ? g.index.count : g.attributes && g.attributes.position ? g.attributes.position.count : 0; if (n > 12) for (const m of Array.isArray(o.material) ? o.material : [o.material]) if (m.wireframe != si) m.wireframe = si; } for (const h of o.children) va(h); }; va(this.Scene);
  }

  // ---------------------------------------------------------------- relieve
  /** el bosque está parado sobre un planeta de 110 m de radio: el suelo ya nace curvo (FCA 29-dic-2026: «que ese relieve sea el planeta… no otra capa») */
  get combado(): boolean { return !this.plantado && !!this.datos && this.num("un_planeta", 1) > .5 && this.aguila.puede && this.num("piso_fractal", 0) > .01; }
  private rio: Rio = null; private lomas: number[][] = []; private relieve = 0; private suelo: any = null;
  /** altura del terreno, en metros (FCA 26-dic: «un poquito de colinas», los árboles más altos en lo más elevado). `relieve` = desnivel máximo; 0 = plano */
  public alto(x: number, z: number): number {
    const cae = this.combado ? comba(Math.hypot(x, z)) : 0; if (!this.relieve) return -cae; let s = 0, w = .12; for (const l of this.lomas) { const dx = x - l[0], dz = z - l[1], g = Math.exp(-(dx * dx + dz * dz) / 26); s += g * l[2]; w += g; }
    return this.relieve * (s / w * .92 + .04 * (Math.sin(x * .31 + 1.3) * Math.cos(z * .27) + 1)) - cae;
  }
  /** ¿una loma tapa a este árbol, mirado de pie desde (x, z)? */
  private tapado(o: any, x: number, z: number): boolean {
    const y0 = this.alto(x, z) + 1.6, y1 = this.alto(o.x, o.z) + o.A.alto * .4; for (let k = .06; k < .97; k += .03) if (this.alto(x + (o.x - x) * k, z + (o.z - z) * k) > y0 + (y1 - y0) * k) return true; return false;
  }
  /** pone cada árbol a su altura, acuesta sus raíces sobre la ladera y dibuja el suelo con sus curvas de nivel */
  private levantar() {
    const hs = this.T.map((o) => o.A.alto), a = Math.min.apply(null, hs), b = Math.max.apply(null, hs); this.lomas = this.T.map((o, i) => [o.x, o.z, b - a > .01 ? Math.pow((hs[i] - a) / (b - a), .8) : .5]); if (!this.plantado) this.T.forEach((o, i) => { const l = o.d.loma; if (typeof l == "number" && isFinite(l)) this.lomas[i][2] = Math.max(0, Math.min(3, l)); else if (o.A.brote && this.T.length <= 12) this.lomas[i][2] = Math.max(this.lomas[i][2], 1); });   /* un proyecto recién nacido no queda en el pozo, detrás de los grandes: brota en su propia lomita, que sube lo justo para asomar desde la entrada */
    if (!this.plantado && this.relieve && this.T.length <= 12) this.T.forEach((o, i) => { if (o.A.brote && typeof o.d.loma != "number") for (let n = 0; n < 5 && this.tapado(o, 0, 19); n++) this.lomas[i][2] += .3; });
    for (const o of this.T) {
      o.y = this.alto(o.x, o.z); if (!this.relieve) continue; const A = o.A, baja = (x: number, y: number, z: number) => y > .9 ? 0 : (this.alto(o.x + x, o.z + z) - o.y) * Math.min(1, (.9 - y) / .9);
      for (const h of A.hilos) for (let i = 0; i < h.pts.length; i += 4) h.pts[i + 1] += baja(h.pts[i], h.pts[i + 1], h.pts[i + 2]);
      for (const h of A.trepadoras) for (let i = 0; i < h.pts.length; i += 3) h.pts[i + 1] += baja(h.pts[i], h.pts[i + 1], h.pts[i + 2]); for (const q of A.raices) q.punta[1] += baja(q.punta[0], q.punta[1], q.punta[2]);
    }
    if (this.suelo) { this.Scene.remove(this.suelo); this.limpiar(this.suelo); this.suelo = null; } if (this.plantado) { if (this.rio) this.rio.soltar(); return; } if (this.datos && this.datos.rio) (this.rio = this.rio || new Rio(this.un)).trazar(this.datos.rio, (x, z) => this.alto(x, z), this.Scene); else if (this.rio) this.rio.soltar(); if (!this.porPartes()) this.entero(this.puntear());
  }
  /** con el casco puesto el bosque se rehace de a partes, una por cuadro */ private porPartes(): boolean { const vr = (window as any).moSalidaVR; return this.fractal() && !!this.construidos && !!vr && !!vr.presente && !!vr.presente(); }
  /** los puntos y las curvas de nivel del suelo */
  private *puntear(): any {
    if (this.plantado || this.suelo) return; const s: number[] = [], G = new THREE.Group(), R = 42;
    for (let i = 0; i < 9000; i++) { const a = i * 2.39996, d = R * Math.sqrt(i / 9000), x = Math.cos(a) * d, z = Math.sin(a) * d; s.push(x, this.alto(x, z) + .05 * Math.sin(d * 2 + a), z); if (i % 500 == 499) yield; }
    G.add(new THREE.Points(this.geo({ position: [s, 3] }), new THREE.PointsMaterial({ color: 0x1d4650, size: .03, transparent: true, depthWrite: false, depthTest: false, blending: THREE.AdditiveBlending }))); G.name = "suelo"; if (this.suelo) return; this.suelo = G; this.Scene.add(G); if (!this.relieve) return;
    // cuadrados que marchan: cada celda cortada por un nivel da un tramo de su curva
    const p = .7, N = Math.floor(2 * R / p), paso = Math.max(.08, this.relieve / 16), L: number[] = [], H = new Float32Array((N + 1) * (N + 1)), X = (i: number) => i * p - R; for (let j = 0; j <= N; j++, yield) for (let i = 0; i <= N; i++) H[j * (N + 1) + i] = this.alto(X(i), X(j));
    for (let j = 0; j < N; j++, yield) for (let i = 0; i < N; i++) {
      if (Math.hypot(X(i), X(j)) > R - 1) continue; const q = j * (N + 1) + i, V = [[X(i), X(j), H[q]], [X(i + 1), X(j), H[q + 1]], [X(i + 1), X(j + 1), H[q + N + 2]], [X(i), X(j + 1), H[q + N + 1]]], lo = Math.min(V[0][2], V[1][2], V[2][2], V[3][2]), hi = Math.max(V[0][2], V[1][2], V[2][2], V[3][2]);
      for (let n = Math.ceil(lo / paso) * paso; n < hi; n += paso) { const C: number[][] = []; for (let k = 0; k < 4; k++) { const A = V[k], B = V[(k + 1) % 4]; if ((A[2] < n) != (B[2] < n)) { const t = (n - A[2]) / (B[2] - A[2]); C.push([A[0] + (B[0] - A[0]) * t, A[1] + (B[1] - A[1]) * t]); } } for (let k = 0; k + 1 < C.length; k += 2) L.push(C[k][0], n, C[k][1], C[k + 1][0], n, C[k + 1][1]); }
    }
    const mt = this.mat(VN, FH, 1.7); mt.uniforms.c = { value: new THREE.Vector3(.16, .46, .50) }; const m = new THREE.LineSegments(this.geo({ position: [L, 3] }), mt); m.frustumCulled = false; G.add(m);
  }
  /** el piso hecho con Partículas Fractales (FCA 26-dic, #173): el bosque hace de ESCENA (mo-escena.ts). Publica la textura «relieve», generada con los árboles, y pone en su mundo a los plugins anotados en ella */
  /** los cóndores, y aquel con el que se va o se iría */ condores = [new Condor(), new Condor(1), new Condor(2)]; condor = this.condores[0]; luciernagas = new Luciernagas(); /** cuánto es de noche, de 0 a 1 */ get noche(): number { const U = this.cielo && (this.cielo as any).U; return U && this.num("cielo", 1) > .01 ? Math.max(0, 1 - U.uDia.value - .7 * U.uOcaso.value) : 0; } bandada = new BandadaBosque(); enjambre = new EnjambreBosque(); private tunel: Tunel = null; private escena = moEscena.de("bosque"); private relieveTx: Relieve = null; private relieveK = ""; private piso3 = 0;
  private viv = new Vivero(this.escena);
  /** `arboles_fractales` 1 = los árboles los hacen las especies de Partículas Fractales (bosque3d-vivero.ts); 0 = los de siempre */
  private fractal(): boolean { return this.num("arboles_fractales", 0) > .5 && Object.keys(this.viv.especies()).length > 0; }
  cielo: Cielo = null; private estrellas: any = null;
  /** el cielo de verdad sobre lo que muestran las cámaras (bosque3d-real.ts). Sólo en el cuarto, sin la nave */
  astros: CieloReal = null;
  ponerAstros(si: boolean) {
    if (si && !this.plantado) return; if (!this.astros) { if (!si) return; this.astros = new CieloReal(this.Scene); } const R = this.astros; R.va = si; R.con = -1; this.adentro.transito.soltar(); if (!this.cielo) return;
    (this.cielo.malla.material as any).visible = !si; if (si) { delete this.ajuste.hora; delete this.ajuste.dias; delete this.ajuste.tiempo; if (R.giro === null) R.recordar(this.plantado.C); } else this.cielo.malla.quaternion.set(0, 0, 0, 1);
  }
  private dirigir(R: any) {
    const E = this.escena, v = this.piso3 = this.plantado || !this.datos ? 0 : Math.max(0, Math.min(2, this.num("piso_fractal", 0))), si = v > .01; E.entorno.niebla = this.un.niebla; E.entorno.t = this.un.t; E.entorno.fino = this.un.fino;
    if (!this.cielo) { this.cielo = new Cielo(this.un); this.Scene.add(this.cielo.malla); } { const R = this.astros; if (R && R.va && !this.plantado) this.ponerAstros(false); const va = !!R && R.va; if (va) R.girar(this.cielo.malla);
      this.cielo.cuadro(va ? (n, d) => n in SOLO_ASTROS ? SOLO_ASTROS[n] : this.num(n, d) : (n, d) => this.num(n, d), E.entorno, (!this.plantado || va) && !!this.datos, !!this.plantado && this.eligeHora()); if (R) R.cuadro(this.cielo, this.cam); { const vr = (window as any).moSalidaVR; if (!(this.adentro as any).cine) /* el video tiene su propia cámara */ this.cielo.saltear(this.cam, !!(vr && vr.presente && vr.presente()), performance.now()); } } E.sombra.luz(E.entorno); this.cielo.nublar(this.RM.m_Renderer, E.hijos.nube, this.num("nubes_modo", 1)); E.sombra.nubes(E.entorno, this.num("nubes_sombra", 1), this.cielo.cupula()); if (this.estrellas) { const C = this.cielo, e = this.estrellas; e.material.uniforms.uVer.value = C.estrellas(); e.material.uniforms.uCuad.value = this.num("estrellas_cuadradas", 0) > .5 ? 1 : 0; if (C.aca) { const v = (a: number, b: number) => new THREE.Vector3().fromArray(C.aca(a, b)); e.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(v(0, 0), v(90, 0), v(0, 90))).premultiply(C.malla.quaternion); } }   // fijas respecto de los planetas: giran con la hora y con la Tierra
    if (si || this.fractal() && this.datos) { const k = this.relieve + JSON.stringify(this.lomas); if (k != this.relieveK) { this.relieveK = k; if (!this.relieveTx) this.relieveTx = new Relieve(84); this.relieveTx.generar(R, this.lomas, this.relieve); E.texturas.relieve = { t: this.relieveTx.salida.texture, ancho: 84 }; } }
    for (const n of Object.keys(E.hijos)) { const h: any = E.hijos[n]; if (h.esEspecie && h.esEspecie()) { h.prendido = this.num("arboles_fractales", 0) > .5; h.realista = this.num("realista", 0); continue; } if (si && !h.prendido) h.reset(); h.prendido = si; h.realista = this.num("realista", 0); h.intensidad = v * Math.max(0, Math.min(2, this.num("relieve_luz", 1))); if (h.grupo) { if (h.grupo.parent != this.Scene) this.Scene.add(h.grupo); h.grupo.visible = si; } }
  }
  /** qué tan a la vista está el relieve (FCA 26-dic, #172): 0 = no se dibuja. No rehace nada */
  private verRelieve() {
    const G = this.suelo, v = Math.max(0, Math.min(2, this.num("relieve_luz", 1))) * (1 - Math.min(1, this.piso3)); if (!G) return; G.visible = v > .01;
    for (const o of G.children) if (o.material.uniforms) o.material.uniforms.g.value = 1.7 * v; else o.material.color.setHex(0x1d4650).multiplyScalar(v);
  }
  /** cuánto queda del dibujo de luz: en modo realista, nada */
  /** ¿la persona eligió la hora? En el cuarto, recién ahí la luz de los árboles y la penumbra la siguen */
  private eligeHora(): boolean { return this.num("hora", -1) >= 0; }
  private alambre(): number { return this.plantado ? 1 : 1 - Math.max(0, Math.min(1, this.num("realista", 0))); }
  /** los senderos ya trazados: al volver al bosque desde el cuarto o entrar a la nave son los mismos, y recalcularlos era la cuarta parte del tirón de entrada (#241) */
  private trazas: any = {}; private sueloDe = "";
  private *sembrarSenderos(): any {
    this.sen = []; const sen: any[] = this.plantado ? [] : red(this.T, this.datos.vinculos);
    const suelo = this.relieve + JSON.stringify(this.E) + this.T.map((o) => [o.x, o.z, o.y, o.d.semilla, o.A ? o.A.alto : 0].join()).join(";"); if (sen.length && suelo != this.sueloDe) { this.sueloDe = suelo; this.trazas = {}; }
    for (const e of sen) {
      const A = this.T[e.a], B = this.T[e.b], cl = e.a + "-" + e.b + (e.principal ? "p" : ""), ya = this.trazas[cl], z = ya || rizoma(A, B, A.d.semilla * 131 + B.d.semilla * 17 + 5, e.principal ? 44 : 16); e.eje = z.eje; e.largo = z.largo; e.caja = [Math.min(A.x, B.x) - 3, Math.max(A.x, B.x) + 3, Math.min(A.z, B.z) - 3, Math.max(A.z, B.z) + 3];
      if (!ya) { const pos = new Float32Array(z.pos.length); for (let i = 0; i < pos.length; i += 3) { pos[i] = z.pos[i]; pos[i + 1] = z.pos[i + 1] + this.alto(z.pos[i], z.pos[i + 2]); pos[i + 2] = z.pos[i + 2]; if (i % 1500 == 1497) yield; } z.pos = pos; z.u = new Float32Array(z.u); yield; z.f = new Float32Array(z.f); yield; }   /* como los quiere la placa: pasarlos cada vez que se rehace el bosque era un cuadro entero */ this.trazas[cl] = z;
      const mt = this.mat(VS, FH, 1); mt.uniforms.m = { value: 0 }; mt.uniforms.c = { value: new THREE.Vector3(COLOR_SENDERO[0], COLOR_SENDERO[1], COLOR_SENDERO[2]) };
      e.malla = new THREE.LineSegments(this.geo({ position: [z.pos, 3], u: [z.u, 1], f: [z.f, 1] }), mt); this.bosque.add(e.malla); this.sen.push(e); yield;
    }
    yield* this.apisonar();
  }
  /** el sendero en modo realista (FCA #190): tierra pisada. Un mapa de por dónde se anda, sobre el mismo terreno; de ahí lo leen el suelo y el pasto */
  private *apisonar(): any {
    const N = 512, L = 84, D = new Uint8Array(N * N * 4), S: any = this.escena.texturas; if (S.senda) S.senda.t.dispose(); S.senda = null; if (!this.sen.length) return;
    for (const e of this.sen) { const R = .34 + .42 * this.marca(e), fu = .55 + .45 * this.marca(e); for (let i = 1; i < e.eje.length; i++) for (let q = 0; q < 3; q++) { const x = e.eje[i - 1][0] + (e.eje[i][0] - e.eje[i - 1][0]) * q / 3, z = e.eje[i - 1][1] + (e.eje[i][1] - e.eje[i - 1][1]) * q / 3, a = (x / L + .5) * N - .5, b = (-z / L + .5) * N - .5, r = R * 1.6 / L * N;
      for (let j = Math.max(0, Math.ceil(b - r)); j <= Math.min(N - 1, b + r); j++) for (let k = Math.max(0, Math.ceil(a - r)); k <= Math.min(N - 1, a + r); k++) { const d = Math.hypot(k - a, j - b) / r, v = 255 * fu * Math.pow(Math.max(0, 1 - d * d), 1.2), o = (j * N + k) * 4; if (v > D[o]) D[o] = v; } } yield; }
    const T = new THREE.DataTexture(D, N, N, THREE.RGBAFormat); T.magFilter = T.minFilter = THREE.LinearFilter; T.needsUpdate = true; S.senda = { t: T };
  }
  /** qué tan marcado está un sendero, 0–1: lo que une + lo caminado */
  private marca(e: any): number { return 1 - Math.exp(-((e.principal ? .35 : .05) + e.base * .30 + (this.huella ? this.huella.de(e.clave) : 0) * .22)); }
  private andar(dt: number, now: number) {
    const p = this.pos, br = Math.max(0, this.num("senderos", 1)), q = this.pisada, d = q ? Math.hypot(p.x - q.x, p.z - q.z) : 0;
    if (!q || d > 3) this.pisada = { x: p.x, z: p.z };
    else if (d > .25) {
      this.pisada = { x: p.x, z: p.z }; let m: any = null, md = 1.1;
      for (const e of this.sen) { if (p.x < e.caja[0] || p.x > e.caja[1] || p.z < e.caja[2] || p.z > e.caja[3]) continue; for (const c of e.eje) { const l = Math.hypot(c[0] - p.x, c[1] - p.z); if (l < md) { md = l; m = e; } } }
      if (m) this.huella.pisar(m.clave, d / m.largo);
    }
    for (const e of this.sen) { const U = e.malla.material.uniforms, k = this.marca(e); U.m.value += (k - U.m.value) * (1 - Math.exp(-dt * 1.5)); U.g.value = br * (e.principal ? 1 : .8) * (1 - .35 * this.mi) * this.alambre(); e.malla.visible = U.g.value > .001; }
  }
  // ---------------------------------------------------------------- señales y miradas
  private florecer() {
    this.flores = []; const hoy = Date.now();
    for (const o of this.T) {
      const G: any = {};
      for (const s of o.d.senales || []) {
        const pz = s.pieza !== undefined && o.A.ramas.find((x: any) => x.id == s.pieza), rz = s.raiz !== undefined && o.A.raices.find((x: any) => x.id == s.raiz), e = pz || rz, k = pz ? "p" + s.pieza : rz ? "r" + s.raiz : "x";
        const y = e ? e.punta : [.5, o.A.brote ? .5 : 1.1, .5]; (G[k] = G[k] || { L: [], x: o.x + y[0], y: pz ? o.y + y[1] + .12 + TALLO : Math.max(this.alto(o.x + y[0], o.z + y[2]) + .22, o.y + y[1]), z: o.z + y[2], tarea: !!rz, k: pz ? pz.k : -1, id: s.pieza }).L.push(s);
      }
      const tk = Object.keys(G).filter((k) => G[k].tarea && G[k].L[0].ticket), ro = .95 + .11 * tk.length, rio = o.d.sitio && this.datos.rio && this.datos.rio.reduce((m: any, q: any) => Math.abs(q[1] - o.z) < Math.abs(m[1] - o.z) ? q : m), af = rio ? (o.x < rio[0] ? -1 : 1) : 0;
      // los tickets: al borde del río, en dos filas hacia afuera (que no se mezclen con los del vecino); si no hay río, en ronda
      tk.forEach((k, i) => { const q = G[k], a = (i + .5) / tk.length * Math.PI * 2; q.x = o.x + (af ? af * (.85 + .62 * Math.floor(i / 2)) : Math.sin(a) * ro); q.z = o.z + (af ? (i % 2 ? .33 : -.33) : Math.cos(a) * ro); q.y = this.alto(q.x, q.z) + .3; });
      Object.keys(G).forEach((k, i) => {
        const q = G[k], L: any[] = q.L, sin = L.filter((s) => !s.atendida && !s.resuelta).length, est = estadoDe(L), hu = Math.min(1, L.reduce((a, s) => a + perfume(s, hoy), 0) / 4), largo = L.reduce((a, s) => a + (s.largo || 60), 0);
        const tam = (q.tarea ? .13 : .20) + .16 * Math.min(1, Math.log(1 + largo / 60) / 3), c = q.tarea && !L[0].ticket ? [1, .66, .28] : COLOR[est], u = { c: { value: new THREE.Vector3(c[0], c[1], c[2]) }, f: { value: (o.d.semilla * .37 + i * .29) % 1 } };
        const mf = this.mat(VF, FH, 0), ma = this.mat(VA, FP, 0); Object.assign(mf.uniforms, u); Object.assign(ma.uniforms, u);
        const F: any = new THREE.LineSegments(this.geo({ position: [(q.tarea ? flor(o.d.semilla * 7 + i, 4) : [capullo, flor, fruto][est](o.d.semilla * 7 + i)).pos.concat(q.k < 0 ? [] : tallo(TALLO / (this.plantado ? tam * .7 : tam))), 3] }), mf), n = Math.round(6 + 34 * hu), r = azar(o.d.semilla + i * 91), P: number[] = [], K: number[] = [];
        for (let j = 0; j < n; j++) { P.push((r() - .5) * .5, (r() - .5) * .3, (r() - .5) * .5); K.push(r()); }
        const N: any = new THREE.Points(this.geo({ position: [P, 3], f: [K, 1] }), ma); F.position.set(q.x, q.y, q.z); N.position.copy(F.position); F.scale.setScalar(this.plantado ? tam * .7 : tam); F.renderOrder = N.renderOrder = 7; acota(F); acota(N, 1.35, .65); this.bosque.add(F); this.bosque.add(N);
        const nc = this.num("hojas_comentario", 1) > .5 && !q.tarea ? L.reduce((a, s) => a + (s.t == "comentario" ? 1 + (s.resp || []).length : 0), 0) : 0, H: any = nc ? gajo(nc, this.un.t) : null; if (H) F.add(H);   // cada comentario y cada respuesta, una hoja
        const fl: any = { o, L, sin, est, tam, k: q.k, id: q.id, tarea: q.tarea, ticket: q.tarea && !!L[0].ticket, F, N, H, hu, punta: F.position }; this.flores.push(fl);
        this.cartel(this.resumen(fl), TINTA[est], .13, q.x, q.k < 0 ? q.y - tam - .20 : q.y + tam + .16, q.z, 11, { flor: fl }); const cu = this.carteles[this.carteles.length - 1]; cu.userData.abeja = true; fl.accion = cu.userData.accion; if (!q.tarea) { cu.userData.o = o; cu.userData.p0 = cu.position.clone(); cu.userData.flor0 = F.position.clone(); }
      });
    }
  }
  private resumen(f: any): string { const n = f.L.length; const re = f.L.filter((s: any) => s.resuelta).length; if (!f.tarea && n == 1) return "Comentario · " + comoVa(f.L[0]).toLowerCase(); return f.tarea ? (f.L[0].ticket ? "ticket: " : "tarea: ") + (f.L[0].n.length > 30 ? f.L[0].n.slice(0, 28).trim() + "…" : f.L[0].n) : n + (n == 1 ? " comentario" : " comentarios") + (f.sin ? " · " + f.sin + " sin responder" : "") + (re == n ? " resueltos" : re ? " · " + re + (re == 1 ? " resuelto" : " resueltos") : ""); }
  /** los nombres, las flores y las puntas de las ramas van con el viento */
  private mecer() {
    const k = this.un.viento.value = Math.max(0, Math.min(2, this.num("viento", .35) + this.oye.viento)), t = this.un.t.value, sopla = this.fractal() ? brisa : soplo;
    for (const s of this.carteles) { const u = s.userData, o = u.o; if (!o || sopla === brisa && u.accion && u.accion.raiz) continue; const fi = u.accion && (u.punta0 ? u.accion.ficha : u.accion.flor), n = fi && this.viv && this.fractal() ? this.viv.obra(o, fi.k, fi.id) : null, x = n ? n.x : 0, y = n ? n.y : 0, z = n ? n.z : 0; if (u.accion) u.accion.nace = n ? n.t : 1;
      sopla(s.position, u.p0.x + x, u.p0.y + y, u.p0.z + z, o.x, o.y, o.z, t, k); if (u.punta0) sopla(u.accion.punta, u.punta0.x + x, u.punta0.y + y, u.punta0.z + z, o.x, o.y, o.z, t, k); if (u.flor0) { const f = u.accion.flor; f.F.visible = f.N.visible = !n || n.t > .5; sopla(f.F.position, u.flor0.x + x, u.flor0.y + y, u.flor0.z + z, o.x, o.y, o.z, t, k); f.N.position.copy(f.F.position); } }
  }
  private mirar(dt: number) {
    const q = Math.round(this.num("mirada", 0)); if (q !== this.miradaPar) { this.miradaPar = q; this.ponerMirada(q); }
    this.mi += (this.mirada - this.mi) * (1 - Math.exp(-dt * 3)); if (Math.abs(this.mirada - this.mi) < .002) this.mi = this.mirada;
    const a = Math.min(1, Math.max(0, this.num("alpha", 1)));
    for (const f of this.flores) { const so = this.sigue.modo, g = (so && so.solo && DE(f) != so.solo ? .25 : 1) * (.30 + .70 * this.mi) * a * (f.sin ? 1 + .18 * Math.sin(this.un.t.value * 2.4) : .85); f.F.material.uniforms.g.value = g; f.N.material.uniforms.g.value = g * (.15 + .85 * this.mi) * (.35 + .65 * f.hu); f.F.quaternion.copy(this.cam.quaternion); if (f.H) f.H.material.uniforms.g.value = (.55 + .45 * this.mi) * a; }
  }
  /** 0 todo · 1 abeja · 2 águila: volar sobre el bosque · 3 más arriba, hasta ver el planeta. 2 y 3 son la misma subida */
  public ponerMirada(m: number) {
    const iba = this.sigue.modo; if (iba) { this.sigue.soltar(); if (m == 0) { this.cerrar(); this.botones(); return; } }
    const cuarto = this.enVR && !this.nave.va && (this.plantado || (window as any).moSalidaVR.real), puede = this.num("aguila", 0) > .5 && !cuarto;
    if (m > 1) { if (puede) { this.viaje = this.vuelo = null; this.vuela.subir(m == 3); this.baja = !this.enVR; } } else if (m == 0) { if (this.vuela.va) this.baja = !this.enVR; this.vuela.bajar(); }
    this.mirada = m == 1 ? 1 : 0; this.cerrar(); this.botones(); if (this.mirada) this.refrescar();
  }
  /** «Ver todo el bosque»: en pantalla se vuelve a donde se entró, que es desde donde se ve entero. Al bajar del aire se quedaba en cualquier lado, a veces de espaldas a los árboles. Desde Abeja no: ahí sólo se cierra la lista, salvo que no haya quedado ningún árbol a la vista */
  private hayArbol(): boolean { return this.T.some((o) => { if (!o.A) return false; const v = new THREE.Vector3(o.x, this.alto(o.x, o.z) + o.A.alto * .5, o.z), l = v.distanceTo(this.pos); v.project(this.cam); return v.z < 1 && Math.abs(v.x) < .95 && Math.abs(v.y) < .95 && l < 45; }); }
  private verTodo() { if (!this.enVR && !this.plantado) { const e = this.entrada0(); this.viaje = { x: e.x, z: e.z, yaw: 0, pitch: .1 }; } }
  /** desde dónde se ve entero. En una pantalla más alta que ancha los árboles de los costados quedaban afuera: se elige el lugar más cercano desde el que entran, hasta 27 m: más lejos la bruma los apaga */
  /** el enlace de un comentario trae `ir=<proyecto>`: se entra de frente a ese árbol, del lado de la entrada, y se lo ve entero */
  private alArbol(e: any): any {
    let n = 0; try { n = +new URLSearchParams(window.location.search).get("ir") || 0; } catch (x) { /* a la entrada */ } const o = n && this.T.filter((t) => t.A && t.d.proyecto == n)[0]; if (!o || this.T.length < 2) return e;
    const a = Math.atan2(e.x - o.x, e.z - o.z), d = Math.max(2.6, o.A.alto * 1.9, (o.A.vasto || 0) * 2), x = o.x + Math.sin(a) * d, z = o.z + Math.cos(a) * d;
    return { x, z, yaw: a, pitch: Math.max(-.45, Math.min(.2, Math.atan2(this.alto(o.x, o.z) + o.A.alto * .45 - this.alto(x, z) - 1.6, d))) }; // uno chico queda abajo de la vista: se baja la mirada hasta él
  }
  private entrada0(): any { return this.encuadre(this.T.filter((o) => o.A)); }
  /** la misma entrada, para quien llega mirando hacia otro lado (`a` = rumbo; 0 = la de siempre): volando desde otro Forest se caía pegado a un árbol, con los demás cortados */
  entradaDesde(a: number): number[] {
    const s = Math.sin(a), c = Math.cos(a), e = this.encuadre(this.T.filter((o) => o.A).map((o) => ({ x: o.x * c - o.z * s, z: o.x * s + o.z * c, A: o.A, o })), (o, x, z) => this.tapado(o.o, x * c + z * s, z * c - x * s)); return [e.x * c + e.z * s, e.z * c - e.x * s];
  }
  private encuadre(T: any[], tapa = (o: any, x: number, z: number) => this.tapado(o, x, z)): any {
    const as = this.tam.w / Math.max(1, this.tam.h); if (this.guia.nuevo && T.length) return { x: T[0].x, z: T[0].z + 4.5 }; if (T.length == 1) return { x: T[0].x, z: Math.min(Math.max(19, T[0].z + 12), T[0].z + Math.max(5, T[0].A.alto * 2.4)) };   /* uno solo: de frente, y tan cerca como para verlo entero según lo que creció */ if (as >= 1 && T.length > 4 || !T.length) return { x: 0, z: 19 };
    if (T.length < 5) {   /* pocos: al medio de todos, y tan cerca como para que entren enteros con su nombre */
      const X = T.map((o) => o.x), m = (Math.min(...X) + Math.max(...X)) / 2, q = Math.tan((as < 1 ? 39 : 30) * Math.PI / 180) * as * .92, tope = as < 1 ? 32 : 27; let r = null, c0 = 1e9;
      /* y desde donde ninguna loma tape a ninguno: un proyecto recién nacido es bajito y se veía sólo su nombre */
      for (let dx = 0; dx <= 8; dx += 1) for (const x of dx ? [m - dx, m + dx] : [m]) { const z0 = Math.min(tope, Math.max(...T.map((o) => o.z + Math.max(5, o.A.alto * 2.4, (Math.abs(o.x - x) + Math.max(as < 1 ? 2.2 : 1.6, o.A.vasto || 0)) / q)))); for (let z = z0; z <= tope; z += 1.5) { const c = z + dx * .6 + T.filter((o) => tapa(o, x, z)).length * 100; if (c < c0) { c0 = c; r = { x, z }; } } }
      return r;
    }
    const k = Math.tan(39 * Math.PI / 180) * as * .96; let r = { x: 0, z: 1e9 };
    for (let x = -8; x <= 8; x += .5) { let z = 19; for (const o of T) z = Math.max(z, o.z + (Math.abs(o.x - x) + Math.max(.3, o.A.vasto || 0) * .7) / k); if (z + Math.abs(x) * .05 < r.z + Math.abs(r.x) * .05) r = { x, z }; }
    r.z = Math.min(r.z, 27); return r;
  }
  /** en pantalla, la vista acompaña a la altura (`inclina`), igual subiendo que bajando; se suelta apenas la persona mira por su cuenta */
  private baja = false; private vuela = new Vuelo(this);
  /** comentarios y tareas abiertas, lo sin responder primero: el mismo orden en la lista y en el casco. Se arma una vez por .json */
  private pend: any = null;
  pendientes(): any[] {
    if (this.pend && this.pend.D === this.datos && this.pend.F === this.flores && this.pend.n == this.flores.length) return this.pend.L; const D = this.datos || {};
    const L = this.flores.reduce((a: any[], f: any) => a.concat(f.L.map((s: any) => ({ s, f }))), []).concat((D.sueltas || []).map((s: any) => ({ s, f: null }))).filter((x: any) => !x.s.resuelta);
    L.sort((x: any, y: any) => (x.s.atendida ? 1 : 0) - (y.s.atendida ? 1 : 0) || (x.s.t == "tarea" ? 1 : 0) - (y.s.t == "tarea" ? 1 : 0) || (y.s.u || y.s.f || "").localeCompare(x.s.u || x.s.f || ""));
    this.pend = { D: this.datos, F: this.flores, n: this.flores.length, L }; return L;
  }
  private botones() {
    if (this.barra) { this.barra.remove(); this.barra = null; } if (this.lista) { this.lista.remove(); this.lista = null; }
    const D = this.datos; if (!D || this.soySalida || !(D.sueltas || D.arboles.some((a: any) => a.senales))) return; this.comentar.poner();
    const nuevo = (t: string, css: string, txt = "", de: HTMLElement = null) => { const e: any = document.createElement(t); e.style.cssText = css; if (txt) e.textContent = txt; if (de) de.appendChild(e); return e; };
    const todas = this.pendientes(), sin = todas.filter((x: any) => !x.s.atendida).length;
    const angosta = window.innerWidth < 560, b = this.barra = nuevo("div", "position:fixed;left:50%;bottom:18px;transform:translateX(-50%);display:flex;gap:6px;z-index:40;font:500 14px/1.2 system-ui,sans-serif"); b.id = "bosque3d-miradas"; b.setAttribute("role", "group"); b.setAttribute("aria-label", "Cómo mirar el bosque");
    const ico = ["M12 21v-7M12 14c-4 0-6-2.6-6-5.5S8.500 3 12 3s6 2.600 6 5.500S16 14 12 14z", "M9 8.500a3 3 0 0 1 6 0M8.500 9h7v6a3.500 3.500 0 0 1-7 0zM8.500 12h7M8.500 10C6 6.500 3 7.500 3.500 10s3 3 5 2M15.500 10c2.500-3.500 5.500-2.500 5 0s-3 3-5 2"];
    ico.push("M2.500 8c3.500-.5 6.500 1 8.500 4l1 2 1-2c2-3 5-4.500 8.500-4-1.500 4-4.500 6.500-8 7l-1.500 4-1.500-4c-3.500-.5-6.500-3-8-7z"); ico.push("M12 3.500a8.500 8.500 0 1 0 0 17 8.500 8.500 0 0 0 0-17zM3.800 10c3 1.500 5 .5 6.500 2s-.5 3.500 1 5 3 1 3 3M12 3.700c-.5 2 1 3 3 3s3 2 5 2.500"); const hoy = this.mirada || (this.vuela.va ? this.vuela.lejos ? 3 : 2 : 0), M: any[] = [["Todo", 0], ["Abeja", 1]]; if (this.num("aguila", 0) > .5) M.push(["Águila", 2], ["Planeta", 3]);
    M.forEach(([t, m]: any) => {
      const x = nuevo("button", "display:flex;align-items:center;border:0;min-height:44px;white-space:nowrap;font:inherit;cursor:pointer;" + (angosta ? "flex-direction:column;justify-content:center;gap:3px;border-radius:16px;padding:8px 6px;min-width:76px;font-size:13px;" : "gap:7px;border-radius:22px;padding:11px 16px;") + (hoy == m ? "background:#e8f7c8;color:#10200a" : "background:rgba(11,21,27,.86);color:#eef9f6"), "", b);
      x.innerHTML = '<span style="display:flex"><svg aria-hidden="true" style="position:static;display:block;width:20px;height:20px;flex:none;margin:0;transform:none" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="' + ico[m] + '"/></svg></span>'; nuevo("span", "", t + (m == 1 && sin ? " · " + sin : ""), x);
      x.setAttribute("aria-pressed", "" + (hoy == m)); x.title = m == 3 ? "Ver todos los proyectos como islas de un planeta" : m == 2 ? "Volar sobre el bosque. W y S avanzan, Q y E o la rueda cambian la altura" : m ? "Ver comentarios y tareas abiertas" : "Ver todo el bosque"; x.onclick = () => { const abeja = this.mirada; this.ponerMirada(m); if (!m && (!abeja || !this.hayArbol())) this.verTodo(); };
    });
    document.body.appendChild(b); if (!this.mirada) return;
    const chico = window.innerWidth < 640, p = this.lista = nuevo("div", "position:fixed;z-index:39;background:rgba(11,21,27,.92);color:#d6efe9;border-radius:12px;padding:14px 8px 8px;box-sizing:border-box;overflow:auto;font:400 14px/1.4 system-ui,sans-serif;" + (chico ? "left:10px;right:10px;bottom:76px;max-height:34vh" : "left:18px;top:18px;width:310px;max-height:calc(100vh - 110px)"));
    p.id = "bosque3d-lista"; p.setAttribute("role", "region"); p.setAttribute("aria-label", "Para atender");
    nuevo("h2", "margin:0 10px 8px;font-size:16px;font-weight:650;color:#f1fbf8", !todas.length ? "No hay nada pendiente" : sin ? "Para atender" : "Todo respondido", p);
    for (const { s, f } of todas.slice(0, 40)) {
      const x = nuevo("button", "display:block;width:100%;text-align:left;background:none;border:0;border-radius:8px;padding:8px 10px;min-height:44px;color:inherit;font:inherit;cursor:pointer", "", p); x.onmouseenter = () => x.style.background = "rgba(255,255,255,.07)"; x.onmouseleave = () => x.style.background = "none";
      const t = s.t == "tarea" ? s.n : this.dicho(s); nuevo("span", "display:block;color:#f1fbf8", t.length > 84 ? t.slice(0, 82).trim() + "…" : t, x);
      nuevo("span", "display:block;font-size:12.5px;color:" + (s.atendida ? "#a9c6c2" : "#ffb3a4"), (s.ticket ? "Ticket · " + ESPERA(s) : s.t == "tarea" ? "Tarea" + (s.atendida ? "" : " sin asignar") : s.atendida ? "Respondido" : "Sin responder") + " · " + (f ? (s.t == "tarea" ? f.o.d.nombre : s.n) : "Pantalla " + s.n), x);
      x.onclick = () => { if (f) this.volar(f); this.hilo(s, f); };
    }
    if (this.huella && this.huella.hay()) { const x = nuevo("button", "background:none;border:0;color:#a9c6c2;font:inherit;font-size:12.5px;padding:10px;min-height:44px;cursor:pointer;text-decoration:underline", "Borrar mis huellas", p); x.title = "Los senderos que marcaste al caminar se guardan sólo en este navegador"; x.onclick = () => { this.huella.borrar(); x.remove(); }; }
    document.body.appendChild(p);
  }
  /** ir hasta una flor y mirarla */
  private volar(f: any) {
    const o = f.o, q = f.punta, a = Math.atan2(q.x - o.x, q.z - o.z), l = Math.hypot(q.x - o.x, q.z - o.z) + (f.tarea ? 1.6 : 2.6); this.caminoA(o);
    this.viaje = { x: o.x + Math.sin(a) * l, z: o.z + Math.cos(a) * l, o, alto: q.y, lejos: f.tarea ? 1.6 : 2.6 };
  }
  /** pasar de un proyecto a otro marca el sendero que los une */
  private caminoA(o: any) { let m = -1, md = 7; this.T.forEach((k, i) => { const l = Math.hypot(this.pos.x - k.x, this.pos.z - k.z); if (l < md) { md = l; m = i; } }); const b = this.T.indexOf(o); if (m >= 0 && b >= 0 && m != b) { ruta(this.sen, m, b).forEach((e: any) => this.huella.pisar(e.clave, 1)); this.huella.guardar(); } this.pisada = null; }
  private hilo(s: any, f: any) {
    if (window.innerWidth < 640 && this.lista) this.lista.style.display = "none";
    const F = f ? { L: [s], o: f.o, tarea: f.tarea } : { L: [s], o: null, tarea: false }; this.abrirSenales(F);
  }
  /** lo adjunto de un comentario, sólo por la ruta del servidor que vuelve a mirar el permiso */
  private adjuntos(s: any): any[] { return (s.media || []).filter((m: any) => /^\/moldeo\/editable\/comment\/\d+\/media\/\d+$/.test(m.url || "")); }
  /** un comentario sin texto (los del casco) se nombra por lo dicho o por lo que trae */
  private dicho(s: any): string {
    if (s.texto) return s.texto; const M = this.adjuntos(s), x = M.filter((m) => m.x)[0]; if (x) return x.x; const n: any = { capture: "foto", audio: "audio", video: "video" }, L = M.map((m) => n[m.k]).filter((q, i, a) => q && a.indexOf(q) == i); return L.length ? "Comentario con " + L.join(" y ") : "Comentario sin texto";
  }
  private abrirSenales(f: any) {
    this.cerrar(); const p = document.createElement("div"), add = (t: string, txt: string, css = "") => { const e: any = document.createElement(t); e.textContent = txt; e.style.cssText = css; p.appendChild(e); return e; }, gris = "margin:4px 0;color:#a9c6c2";
    const fecha = (x: string) => { const d = new Date(x + "T12:00"); return isNaN(d.getTime()) ? "" : d.toLocaleDateString("es", { day: "numeric", month: "long" }); };
    p.setAttribute("role", "dialog"); p.id = "bosque3d-ficha"; p.style.cssText = "position:fixed;right:20px;top:20px;width:min(340px,calc(100vw - 40px));max-height:calc(100vh - 110px);overflow:auto;box-sizing:border-box;background:#0b151b;color:#d6efe9;border-radius:12px;padding:18px 20px 20px;font:400 14px/1.45 system-ui,sans-serif;z-index:50";
    const c = add("button", "×", "position:absolute;right:4px;top:4px;width:44px;height:44px;background:none;border:0;color:inherit;font-size:20px;cursor:pointer"); c.setAttribute("aria-label", "Cerrar"); c.onclick = () => { this.cerrar(); if (this.lista) this.lista.style.display = ""; };
    const s0 = f.L[0]; add("h2", s0.n, "margin:0 32px 6px 0;font-size:19px;line-height:1.25;font-weight:650;color:#f1fbf8;overflow-wrap:anywhere"); p.setAttribute("aria-label", s0.n);
    if (f.o) add("p", (f.tarea ? s0.ticket ? "Ticket de " : "Tarea de " : f.L[0].pieza ? "Pieza de " : "Proyecto ") + f.o.d.nombre, gris);
    for (const s of f.L) {
      if (s.t == "tarea") { add("p", (s.ticket ? ESPERA(s) : s.atendida ? "Asignada" : "Sin asignar") + (fecha(s.f) ? (s.ticket ? " · abierto el " : " · creada el ") + fecha(s.f) : ""), gris); continue; }
      const ver = (q: any, borde: string) => { for (const m of this.adjuntos(q)) {
        if (m.k == "capture") { const l = add("a", "", "display:block;margin:8px 0" + borde), i = document.createElement("img"); l.href = m.url; l.target = "_blank"; l.rel = "noopener"; i.src = m.url; i.alt = "Foto del comentario: abrir más grande"; i.style.cssText = "display:block;width:100%;border-radius:8px"; l.appendChild(i); continue; }
        const e = add(m.k == "video" ? "video" : "audio", "", "display:block;width:100%;margin:8px 0;border-radius:8px" + borde); e.controls = true; e.preload = m.k == "video" ? "metadata" : "none"; e.setAttribute("playsinline", ""); e.setAttribute("aria-label", (m.k == "video" ? "Video" : "Audio") + " del comentario"); e.src = m.url; if (m.x && q.texto) add("p", "«" + m.x + "»", "margin:4px 0;overflow-wrap:anywhere" + borde);
      } };
      add("p", this.dicho(s), "margin:14px 0 2px;color:#f1fbf8;font-size:15px;overflow-wrap:anywhere;white-space:pre-line"); add("p", [s.q, fecha(s.f), s.donde].filter((x) => x).join(" · "), gris); if (s.cita) add("p", s.cita, gris); ver(s, "");
      for (const r of s.resp || []) { add("p", r.q + ": " + this.dicho(r), "margin:6px 0 6px 14px;overflow-wrap:anywhere;white-space:pre-line"); ver(r, ";margin-left:14px;width:calc(100% - 14px)"); } add("p", comoVa(s), "margin:4px 0;color:" + TINTA[estadoDe([s])]); this.comentar.responder(p, s);
    }
    const pant = !f.o && /^\/[^\/<\\][^<\\]*$/.test(s0.n || ""), u = s0.pieza !== undefined ? this.urlPieza({ id: s0.pieza }) : pant ? s0.n : /^\/my\/tasks\/\d+$/.test(s0.url || "") ? s0.url : ""; if (u) { const l = add("a", pant ? "Abrir esa pantalla" : s0.url ? "Abrir la tarea" : "Abrir en el Studio", "display:inline-block;margin-top:12px;color:#8ff0d8"); l.href = u; l.target = "_blank"; l.rel = "noopener"; }
    if (f.o) this.comentar.enFicha(p, { arbol: f.o.d.proyecto, pieza: f.tarea ? 0 : s0.pieza || 0 });
    document.body.appendChild(p); this.panel = p;
  }
  private piezaDe(d: any, x: any): any { const p = d.piezas.find((q: any) => q.id == x.id && q.id !== undefined); return p ? { mol: p.mol, slug: p.slug, dibujo: p.dibujo, vineta: p.vineta, anios: p.anios } : {}; }
  private fondo() {
    const G = new THREE.Group(), e = estrellas(azar(7)); G.add(e); G.name = "fondo"; this.estrellas = e; this.Scene.add(G);
  }

  // ---------------------------------------------------------------- dibujo
  Draw(p_tempo: MO.moTempo, p_parentstate: MO.moEffectState = null): void {
    this.BeginDraw(p_tempo, p_parentstate); if (this.viv) this.viv.turno++;
    if (this.RM == undefined) { this.EndDraw(); return; }
    if (this.viva && this.viva.abierta) try { const o = this.viva.f.contentWindow.moSalidaBosque; if (o && o.ritmo != 60) o.ritmo = 60; } catch (e) {}   // si se abrió antes de cargar, recién ahora se le puede pedir el ritmo pleno
    if (this.viva && this.viva.abierta && performance.now() > this.viva.t) { this.lastT = 0; this.EndDraw(); return; }   // la obra ya tapa todo: el bosque descansa
    const R: any = this.RM.m_Renderer, now = performance.now(); this.retener(R); const dt = this.lastT ? Math.min(.05, (now - this.lastT) / 1000) : 0; this.lastT = now; this.drawT = now;
    if (!this.Scene) { this.Scene = new MO.moSceneNode(); this.fondo(); }
    this.aguila.cambiar(); const url = this.urlDatos(); if (url !== this.datosUrl) this.cargar(url);
    // los parámetros de FORMA rehacen el bosque (como mucho 4 veces por segundo, por si vienen animados)
    const lim = (n: string, d: number, a: number, b: number) => Math.round(Math.max(a, Math.min(b, this.num(n, d))) * 50) / 50;
    const f = { tronco: lim("tronco", .7, .2, 1.4), apertura: lim("apertura", 2.9, .5, 6), torsion: lim("torsion", 2.6, -8, 8), hilosPorPieza: Math.round(lim("hilos", 110, 10, 200)) }, re = lim("relieve", 2.4, 0, 12);
    const real = this.enCuarto(), base = JSON.stringify(f) + re + (real ? "cuarto" + this.vez : ""), fi = this.fractal() ? this.viv.firma() : "", clave = base + fi, igual = fi == "creciendo" && this.clave.indexOf(base) == 0;   /* mientras crecen no hay nada nuevo que plantar: se rehace recién cuando están (al llegar a un valle se construía tres veces) */
    this.plantaUno();
    if (this.datos && clave != this.clave && !igual && now - this.armado > 250 && this.preparado(clave, base)) { this.clave = clave; this.armado = now; Object.assign(this.E, f); this.relieve = real ? 0 : re; const fo = this.Scene.children.filter((x: any) => x.name == "fondo")[0]; if (fo) fo.visible = !real; try { this.construir(); if (this.T.length && !(this.num("arboles_fractales", 0) > .5)) this.entrada("listo"); } catch (e) { this.error = "" + e; this.entrada("error"); console.error("bosque3d:", e); } }
    if (this.num("arboles_fractales", 0) > .5 && this.datos && this.T.length && this.construidos && !this.avisado && (this.viv.quieto() && this.clave == clave || this.viv.tarde(now)) && this.aguila.preparado(this.RM.m_Renderer) && this.nubesListas() && this.chicosListos() && this.viv.vestido(now)) { this.avisado = true; if (!this.enVR && !this.plantado && this.pos.x == 0 && this.pos.z == 19) { const e = this.alArbol(this.entrada0()); this.pos.x = e.x; this.pos.z = e.z; if (e.yaw !== undefined) { this.yaw = e.yaw; this.pitch = e.pitch; } if (this.guia.nuevo) this.pitch = -.3; } this.viv.espera = false; this.entrada("listo"); }
    this.renovar(); this.burbujas.cuadro(dt); this.dirigir(R); if (this.rio) this.rio.cuadro(Math.max(0, Math.min(1, this.num("realista", 0))), this.escena.entorno, !this.plantado && this.aguila.tapa < 1); this.verRelieve(); this.un.t.value += dt * this.num("savia", 1); this.un.niebla.value = Math.max(0, this.num("bruma", .045)) / (1 + .12 * this.vuela.alza);   // más alto, menos bruma: siempre se ve el suelo que se deja
    const a = Math.max(0, this.num("alpha", 1)); let c: any = null; try { c = this.m_Config.EvalColor("color"); } catch (e) {}
    this.un.tinte.value.set(c && c.r >= 0 ? c.r * a : a, c && c.g >= 0 ? c.g * a : a, c && c.b >= 0 ? c.b * a : a);
    this.Scene.visible = a > .001;

    this.bind(R); const rs: any = new MO.moVector2(); R.getSize(rs); const w = rs.width || rs.x, h = Math.max(1, rs.height || rs.y);
    this.un.px.value = R.getPixelRatio() * h / 900; this.un.fino.value = 1;
    const vr = (window as any).moSalidaVR, enVR = this.enVR = !!vr && vr.presente(); if (vr) this.adentro.siempre(vr, enVR); if (enVR) { this.guia.cuadro(false, false); this.comentar.mostrar(false); } if (this.volver && !(vr && vr.real && enVR)) { this.pos.x = this.volver.x; this.pos.z = this.volver.z; this.yaw = this.volver.yaw; this.volver = null; this.piso = null; } this.aguila.devolver(); this.aguila.mudar(); if (enVR) this.caminarVR(vr, dt); else { this.vuelo = null; this.caminar(dt); }
    if (enVR && !vr.presente()) { this.EndDraw(); return; }   // «Salir» puede cerrar la sesión en este mismo cuadro
    this.camara(w / h); this.triangulos(); if (this.aguila.mira()) this.botones(); if (!enVR) this.aguila.cuadro(dt, 2 * Math.tan(this.cam.fov * Math.PI / 360) / (h * R.getPixelRatio()), null, w, h); if (this.cielo) { this.cielo.espacio = this.aguila.espacio; this.cielo.subir(this.aguila.puede ? this.vuela.alza : 0, this.aguila.nubesAlto, this.RM.m_Renderer, this.aguila.curvaNubes, this.aguila.cenit, this.cam, this.aguila.borde); }
    if (this.datos && this.huella) this.andar(dt, now); this.mecer(); this.mirar(dt); this.luciernagas.cuadro(this); for (const c of this.condores) c.cuadro(this, this.escena.entorno, dt);
    if (this.mi > 0) this.un.tinte.value.multiplyScalar(1 - .72 * this.mi); if (this.oye.luz) this.un.tinte.value.multiplyScalar(1 + this.oye.luz);
    // en el casco (?salida=vr): `pos` y `yaw` son dónde está parado; la cabeza la pone el casco. Mientras se arma el cuadro, `pos` y `cam` son los de la cabeza
    const pie = enVR ? this.pos.clone() : null;
    if (enVR) {
      this.cerrar(); this.cerrarObra();   // la ficha y la obra a pantalla completa son HTML: dentro del casco no se ven
      const q = vr.espacio(this.Scene, pie.x, pie.z, this.yaw, pie.y, (this.piso || 0) + this.vuela.alza); this.un.px.value = q.px / 900; this.un.fino.value = Math.max(.25, Math.min(1.5, q.px / 900));   // hilos de 1 pixel: con menos pixels por ojo se amontonan y se queman
     
      this.nave.cuadro(vr); q.matriz.decompose(this.cam.position, this.cam.quaternion, new THREE.Vector3()); this.cam.fov = 100; this.cam.aspect = 1; this.cam.updateProjectionMatrix(); this.cam.updateMatrixWorld(); this.pos.copy(this.cam.position); this.gente.cuadro(vr, this.cam, !!this.plantado && !this.nave.va);
      this.aguila.cuadro(dt, 2 * Math.tan(Math.PI / 6) / q.px, vr, w, h); if (this.aguila.tapa > .5) { this.apuntado = [null, null]; this.piezaAp = [null, null]; } else this.apuntar(vr);
      if (!this.tunel) this.Scene.add((this.tunel = new Tunel()).malla); this.tunel.cuadro(dt, this.vuela.alza, this.num("tunel", 1), !this.plantado);
    } else if (this.ficha3d || this.apuntado[0] || this.apuntado[1] || this.piezaAp[0] || this.piezaAp[1]) { this.apuntado = [null, null]; this.piezaAp = [null, null]; this.cerrar3D(); }
    const ver = this.num("etiquetas", 1) > .5;
    const ido = this.lleva && this.lleva.o; if (this.bosque && this.plantado) for (const l of this.bosque.children) if (l.userData.sube) l.visible = l.userData.sube != ido; for (const d of this.dib) if (d.l) d.l.visible = !(ido && d.a.de == ido.d);   // mientras se lo lleva se ve el árbol y el aro; sus nombres y obras vuelven al soltarlo
    for (const s of this.carteles) { const d = s.position.distanceTo(this.pos), u = s.userData; s.visible = ver && (!u.casco || this.enVR) && !(u.accion && u.accion.nace < .5) && !(ido && (u.o == ido || u.accion && (u.accion.ir == ido || u.accion.de == ido.d))) && d < u.max && (u.abeja ? this.mi > .5 || d < 2.2 && !u.accion.flor.tarea || this.piezaAp.indexOf(u.accion) >= 0 : !(this.mi > .5 && u.accion && u.accion.ficha)); if (s.visible) { const k = u.alto * Math.max(1, d / 6) * (this.sigue.va ? Math.min(1, .15 + d / 3.5) : 1);   /* yendo con un animal se pasa muy cerca de los nombres: no crecen al acercarse */ const ir = u.accion && u.accion.ir, ap = ir ? u.max == 60 && this.apuntado.indexOf(ir) >= 0 : !!u.accion && this.piezaAp.indexOf(u.accion) >= 0; s.scale.set(k * u.ar * (ap ? 1.6 : 1), k * (ap ? 1.6 : 1), 1); s.material.opacity = Math.min(1, (u.max - d) / (u.max * .25)) * Math.min(1, a); } }
    this.viv.follaje = this.num("follaje", 1); this.viv.porCiclos = Math.max(0, Math.min(1, this.num("crece_ciclos", 1))); Follaje.talla = Math.max(.3, Math.min(2.5, this.num("hojas_talla", 1))); (this.escena.entorno as any).rugosa = Math.max(0, Math.min(3, this.num("rugosidad", 1)));   /* multiplica la de cada especie */
    this.viv.todos = Math.max(0, Math.min(1, this.num("follaje_todos", 0))); this.viv.tope = this.num("hojas_total", 24000); this.viv.pideSombra = this.ajuste.sombras > 0 ? this.ajuste.sombras : 0; this.viv.lee = this.adentro.leyendo; this.viv.aliviar(dt, (window as any).moSalidaVR, this.aguila.llena); this.viv.cuadro(dt, this.aguila.mirador(this.cam)); this.ordenarCarteles(w, h); if (this.viva && !this.viva.abierta && this.viva.w != this.ancho()) this.apagar(); this.injertar(dt, now); this.dibujar(dt, now);
    this.organo.cuadro(R, dt); this.bandada.cuadro(R, this, this.escena.entorno, dt); this.enjambre.cuadro(R, this, this.escena.entorno, dt);
    this.escena.entorno.alto = this.vuela.alza;   // volando, la sombra se calcula en el suelo y no a la altura de quien mira
    if (!this.aguila.llena) { const k = this.plantado || !this.fractal() || this.num("realista", 0) < .5 || this.viv.justo > 1 ? 0 : this.num("sombras", 0), d = Math.max(512, Math.min(4096, Math.round(this.num("sombras_detalle", 0)))); this.escena.sombra.cuadro(R, this.viv.plantas(), this.cam, this.escena.entorno, k, this.num("sombras_detalle", 0) > 0 ? d : enVR ? 1536 : 3072, enVR ? Math.max(this.nave.va ? 6 : 1, this.viv.cadaSombra()) : 1, !enVR); }   // en la nave nadie camina: la sombra se rehace menos seguido (Quest, 29-dic: con sombra 44 a 57 cuadros de 72; sin ella 67 a 71)
       // una vez por cuadro, no por ojo
    if (enVR) { this.aguila.esconder([vr.rig, (this.adentro as any).G]); this.adentro.cuadro(vr, dt, now); this.pos.copy(pie); this.EndDraw(); return; }
    this.pie.cuadro(dt); this.adentro.enPantalla(dt, now); this.aguila.esconder([]); try { R.clearDepth(); } catch (e) {}
    this.RM.Render(this.Scene, this.cam);
    this.EndDraw();
  }
  /** caja en pantalla de cada nombre visible; si dos se pisan queda el más cercano. El nombre de un PROYECTO no se esconde: sube hasta cuatro renglones a buscar lugar, y se desliza de a poco */
  private ordenarCarteles(w: number, h: number) {
    this.tam = { w, h }; const v = new THREE.Vector3(), foco = h / 2 / Math.tan(this.cam.fov * Math.PI / 360), puestos: any[] = [], u0 = (s: any) => s.userData.abeja && this.piezaAp.indexOf(s.userData.accion) >= 0;   // lo señalado no lo tapa otro nombre
    const vis = this.carteles.filter((s) => { s.userData.caja = null; return s.visible; }).map((s) => ({ s, d: u0(s) ? 0 : s.position.distanceTo(this.pos) })).sort((a, b) => a.d - b.d);
    for (const { s } of vis) {
      const u = s.userData, pr = u.max == 60 && !!u.accion && !!u.accion.ir; if (pr) s.position.y -= u.sube || 0;
      v.copy(s.position).applyMatrix4(this.cam.matrixWorldInverse); const z = -v.z; if (z < .2) { s.visible = false; if (pr) s.position.y += u.sube || 0; continue; }
      const c = { x: w / 2 + v.x / z * foco, y: h / 2 - v.y / z * foco, a: s.scale.x / 2 * foco / z, b: s.scale.y / 2 * foco / z };
      const pisa = (y: number) => puestos.some((o) => Math.abs(o.x - c.x) < o.a + c.a && Math.abs(o.y - y) < (o.b + c.b) * .8), ren = c.b * .5; let n = 0; if (pr) while (n < 16 && pisa(c.y - n * ren)) n++;
      if (pr) { const va = n < 16 ? n * ren * z / foco : 0, y = u.sube || 0; u.sube = u.puesto ? y + (va - y) * .12 : va; u.puesto = true; s.position.y += u.sube; }
      if (pr ? n == 16 : pisa(c.y)) s.visible = false; else { c.y -= n * ren; puestos.push(c); u.caja = c; }
    }
  }
  /** el individuo de una bandada o de un enjambre que hay en esa dirección: primero las abejas, que están más cerca */
  deGrupo(de: any, hacia: any, tol: number): any { return this.enjambre.senalado(de, hacia, tol) || this.bandada.senalado(de, hacia, tol); }
  /** clic o toque sin arrastrar (coordenadas del lienzo) */
  private tocar(x: number, y: number) {
    if (this.aguila.tapa > .5) return;   // en el planeta se tocan los nombres de las islas
    const s = this.carteles.find((c) => { const k = c.visible && c.userData.caja; return k && Math.abs(k.x - x) < k.a + 6 && Math.abs(k.y - y) < Math.max(k.b, 14) + 4; });
    if (!s && this.viva && this.viva.malla) { const q = this.viva.a.punta.clone().project(this.cam), k = this.tam.h / 2 / Math.tan(this.cam.fov * Math.PI / 360) / this.viva.a.punta.distanceTo(this.pos); if (q.z < 1 && Math.abs((q.x + 1) / 2 * this.tam.w - x) < .7 * k && Math.abs((1 - q.y) / 2 * this.tam.h - y) < .45 * k) { this.verObra(this.viva.a); return; } }
    if (!s) { const v = new THREE.Vector3(), foco = this.tam.h / 2 / Math.tan(this.cam.fov * Math.PI / 360); let de = 1e9, fl: any = null;
      for (const f of this.flores) { if (!f.F.visible) continue; const l = f.F.position.distanceTo(this.pos); v.copy(f.F.position).project(this.cam); if (v.z < 1 && l < Math.min(de, 14) && Math.hypot((v.x + 1) / 2 * this.tam.w - x, (1 - v.y) / 2 * this.tam.h - y) < Math.max(14, f.F.scale.x * foco / l)) { de = l; fl = f; } }
      const an = this.sigue.en(x, y); if (an) { if (fl) { v.copy(fl.F.position).project(this.cam); if (Math.hypot((v.x + 1) / 2 * this.tam.w - x, (1 - v.y) / 2 * this.tam.h - y) < an.g) { this.abrirSenales(fl); return; } } if (this.sigue.tomar(an.q)) return; }   // lo que esté más cerca del dedo
      if (fl) { this.abrirSenales(fl); return; } }
    if (this.sigue.va && !(s && s.userData.accion && !s.userData.accion.ir)) { this.cerrar(); return; }   // yendo con un animal no se viaja a un árbol: primero se vuelve
    if (!s && !this.panel && !this.sigue.va) { const T = this.adentro.transito, f = this.pie.ficha(x, y); if (f !== null) { if (f && f != "fijar") T.hacer(f); return; } }   // la ficha abierta está delante de todo
    if (!s && !this.panel) { const o = this.arbolEn(x, y); if (o) { this.caminoA(o); this.ir(o); return; } }
    if (!s && !this.panel && !this.plantado) { const T = this.adentro.transito, n = this.pie.astro(x, y); if (n) { T.tocar(n); return; } if (T.fijo) { T.tocar(T.fijo); return; } if (!this.vuela.va) { const p = this.pie.punto(x, y); if (p) { this.pie.ir(p); return; } } }
    if (!s || !s.userData.accion) { this.cerrar(); return; }
    const a = s.userData.accion; if (a.flor) this.abrirSenales(a.flor); else if (a.ir) { this.caminoA(a.ir); this.ir(a.ir); } else if (!a.raiz && this.urlObra(a.ficha)) this.verObra(a); else this.abrir(a);
  }
  /** el árbol que se ve en ese punto de la pantalla, por su tronco o su copa; null si no hay, o si ya se está junto a él. Tocar un árbol es lo primero que se intenta: no alcanza con que responda su nombre */
  private arbolEn(x: number, y: number): any {
    const v = new THREE.Vector3(), foco = this.tam.h / 2 / Math.tan(this.cam.fov * Math.PI / 360); let de = 1e9, r: any = null;
    for (const o of this.T) {
      if (!o.A) continue; const l = Math.hypot(this.pos.x - o.x, this.pos.z - o.z); if (l >= de) continue; const A = o.A, al = A.alto, an = Math.max(.3, A.vasto || 0, ...A.ramas.map((q: any) => Math.hypot(q.punta[0], q.punta[2])));
      const en = (h: number) => { v.set(o.x, o.y + h, o.z).project(this.cam); return v.z < 1 ? { x: (v.x + 1) / 2 * this.tam.w, y: (1 - v.y) / 2 * this.tam.h } : null; }, c = en(al * .62), p = en(0), k = foco / Math.max(.5, l); if (!c || !p) continue;
      if (Math.hypot((x - c.x) / Math.max(22, an * .9 * k), (y - c.y) / Math.max(22, al * .42 * k)) < 1 || (Math.abs(x - p.x) < Math.max(16, A.radio * 2 * k) && y > c.y && y < p.y + 8)) { de = l; r = o; }
    }
    return r && de > (r.A.brote ? 1.7 : 5.2) + .8 ? r : null;
  }
  public ir(o: any) { const k = o.A.brote ? 1.7 : 5.2, dx = this.pos.x - o.x, dz = this.pos.z - o.z, l = Math.hypot(dx, dz) || 1; this.viaje = { x: o.x + dx / l * k, z: o.z + dz / l * k, o }; }
  private urlPieza(x: any): string { const u = "" + ((this.datos && this.datos.url_pieza) || ""); return /^(https:\/\/|\/[^\/])/.test(u) ? u.replace("{id}", encodeURIComponent(x.id)) : ""; }
  /** la obra de una pieza con .mol: `url_obra` del .json con {mol} y {slug}. Sólo del MISMO servidor: va en un iframe. */
  private urlObra(x: any): string {
    const u = "" + ((this.datos && this.datos.url_obra) || ""); if (!u || !x || !x.mol) return "";
    try { const f = new URL(u.replace(/\{mol\}/g, encodeURIComponent(x.mol)).replace(/\{slug\}/g, encodeURIComponent(x.slug || "")), window.location.href); return f.origin == window.location.origin && /^https?:$/.test(f.protocol) ? moCacheBust(f.href) : ""; } catch (e) { return ""; }
  }
  /** la obra VIVA de una pieza: un iframe con `&salida=bosque`. Cerrada = chiquita e invisible, su cuadro es la textura de la punta de la rama; abierta = pantalla completa. Es siempre la misma: no se reinicia */
  private prender(a: any) {
    this.apagar(); const u = this.urlObra(a.ficha); if (!u) return;
    const es = this.enVR ? this.espera.tomar() : null, d = es ? es.d : document.createElement("div"), f = es ? es.f : document.createElement("iframe"), url = u + (u.indexOf("?") < 0 ? "?" : "&") + "salida=bosque";
    d.id = "bosque3d-obra"; d.style.cssText = "position:fixed;inset:0;z-index:60;background:#04070b;opacity:0;visibility:visible;pointer-events:none";
    f.title = a.ficha.n; f.tabIndex = -1; f.setAttribute("aria-hidden", "true"); f.allow = "autoplay; fullscreen; xr-spatial-tracking"; f.style.cssText = "position:absolute;left:0;top:0;border:0"; if (!es) f.src = url;
    const v: any = this.viva = { a, d, f, w: this.ancho(), h: this.ancho() / 2, cuadro: -1, luz: 0, malla: null, abierta: false }; this.chica(v); if (!es) { d.appendChild(f); document.body.appendChild(d); } else arrancar(f, url, () => this.viva == v);
    const tecla = () => { try { f.contentWindow.addEventListener("keydown", (e: KeyboardEvent) => { if (e.key == "Escape") this.cerrarObra(); }); } catch (e) {} }; f.onload = tecla; if (es) tecla();
  }
  private espera = new Espera(); private aguila = new Aguila(this); private enVR = false; private adentro = new BosqueVR(this);
  /** pixels de la obra viva. En el casco nace ya grande: allí el navegador puede no avisarle a la obra que cambió de tamaño */
  private ancho(): number { return this.enVR ? 1024 : 512; }
  private chica(v: any) { v.f.style.width = v.w + "px"; v.f.style.height = v.h + "px"; }
  private apagar() { const v = this.viva; if (!v) return; this.viva = null; if (v.malla) { v.malla.parent && v.malla.parent.remove(v.malla); v.memo && v.memo.dispose(); if (v.nitida) { v.nitida.parent && v.nitida.parent.remove(v.nitida); v.nitida.geometry.dispose(); v.nitida.material.dispose(); } v.malla.geometry.dispose(); v.malla.material.uniforms.map.value.dispose(); v.malla.material.dispose(); } v.f.src = "about:blank"; v.d.remove(); if (this.enVR) this.espera.pedir(1); }
  /** qué obra vive: la de la pieza más cercana que se está mirando (una sola a la vez, para no fundir la máquina). Con el casco, sólo la de la ficha abierta: encenderla es cargar un Moldeo entero, y hacerlo por mirar dejaba la imagen clavada al girar (#264) */
  private injertar(dt: number, now: number) {
    if (now - this.elegidaT > 400 && !(this.viva && this.viva.abierta)) {
      this.elegidaT = now; let m: any = null, md = 30; const di = new THREE.Vector3(), v = new THREE.Vector3(); this.cam.getWorldDirection(di);
      if (this.num("obras_vivas", 1) > .5 && (!this.enVR || this.num("obras_vivas_casco", 0) > .5) && !this.soySalida) for (const s of this.carteles) { const a = s.userData.accion; if (!a || !a.punta || !a.ficha.mol) continue; v.copy(a.punta).sub(this.pos); const l = v.length(), q = this.viva && this.viva.a == a; if (v.dot(di) / l < (q ? .3 : .6)) continue; const p = l * (1 + 14 * (1 - v.dot(di) / l)) * (q ? .8 : 1); if (p < md && l < 9) { md = p; m = a; } }
      if (this.ficha3d && this.ficha3d.obra) m = this.ficha3d.a;   // la de la ficha abierta en el casco
      if (this.viva && this.viva.a != m) this.apagar(); if (m && !this.viva && !this.viaje) this.prender(m);
    }
    const v = this.viva; if (!v) return; let o: any = null; try { o = v.f.contentWindow.moSalidaBosque; if (o) { o.guiado = this.enVR; if (this.enVR && o.pedir) o.pedir(); } } catch (e) {}
    if (!o || !o.lienzo || o.cuadro < 3) return;
    if (!v.malla) {
      const x = new THREE.CanvasTexture(o.lienzo); x.magFilter = THREE.LinearFilter;
      // la obra se ve A TRAVÉS de la genealogía de Partículas Fractales: cada célula es una partícula que sale de su madre y lleva la imagen a la escala de su generación, leída de la MEMORIA ESCALAR por su linaje (sin memoria en vivo en la placa: promediada con mipmaps)
      const N = 128, G = pfGenealogia(N), P: number[] = [], M: number[] = [], B: number[] = []; v.K = G.K; v.memo = MemoriaViva.crear(this.RM.m_Renderer, N); x.generateMipmaps = !v.memo; x.minFilter = v.memo ? THREE.LinearFilter : THREE.LinearMipmapLinearFilter;
      for (let k = 0; k < N * N; k++) { P.push((k % N + .5) / N, (Math.floor(k / N) + .5) / N, 0); M.push((G.fi[k] + .5) / N, (G.fj[k] + .5) / N); B.push(Math.max(0, G.gb[k])); }
      v.malla = new THREE.Points(this.geo({ position: [P, 3], madre: [M, 2], nace: [B, 1] }), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { map: { value: x }, luz: { value: 0 }, gen: { value: 0 }, foco: { value: 1 }, t: this.un.t, tMemo: { value: null }, uMemG: { value: 0 }, uMemN: { value: N } }, defines: v.memo ? { MEMORIA: 1 } : {},
        vertexShader: "#ifdef MEMORIA\n" + MEMO + "\n#endif\nuniform sampler2D map;uniform float luz,gen,foco,t;attribute vec2 madre;attribute float nace;varying vec4 c;void main(){float viva=clamp(gen-nace+1.,0.,1.);vec2 q=mix(madre,position.xy,viva*viva*(3.-2.*viva));float lado=pow(2.,gen*.5);q=min(vec2(1.),q+.5/lado-.0039);\n#ifdef MEMORIA\nvec3 k=clamp(memo(position.xy),0.,1.),fo=texture2D(tMemo,vec2(.5/uMemN)).rgb;\n#else\nvec3 k=texture2DLod(map,q,max(0.,9.-gen*.5)).rgb,fo=texture2DLod(map,vec2(.5),9.).rgb;\n#endif\nfloat cl=smoothstep(.5,.72,dot(fo,vec3(.3,.59,.11)));vec3 ti=k/max(.05,max(k.r,max(k.g,k.b)));ti=mix(vec3(dot(ti,vec3(.333))),ti,2.2);k=mix(k,clamp(ti,0.,1.5)*smoothstep(.03,.28,distance(k,mix(fo,vec3(1.),.35))),cl);float l=dot(k,vec3(.3,.59,.11));vec2 e=(q-.5)*2.;float r=length(e),b=1.-smoothstep(.62,1.,r);vec3 p=vec3((q-.5)*vec2(1.5,.86),(l-.3)*.28*b);p.xy+=.012*vec2(sin(t+q.y*21.),cos(t*.8+q.x*17.));vec4 m=modelViewMatrix*vec4(p,1.);gl_Position=projectionMatrix*m;gl_PointSize=clamp(foco*1.12/lado/-m.z,1.,90.);c=vec4(k*b*luz*(viva>0.?1.:0.)*.8,1.);if(viva<=0.||b<=0.)gl_Position=vec4(2.,2.,2.,1.);}",
        fragmentShader: "varying vec4 c;void main(){float r=length(gl_PointCoord-.5)*2.;gl_FragColor=vec4(c.rgb*(1.-smoothstep(.35,1.,r)),1.);}" }));
      v.malla.frustumCulled = false; v.gen = 0;
      v.malla.position.copy(v.a.punta); v.malla.renderOrder = 5; this.bosque.add(v.malla);
    }
    v.luz = Math.min(1, v.luz + dt * .8); v.malla.scale.setScalar(Math.max(.001, this.kd * (v.a.nace === undefined ? 1 : v.a.nace))); v.malla.position.copy(v.a.punta); v.malla.quaternion.copy(this.cam.quaternion);
    // cercanía ⇒ generaciones vivas: lejos la recuerda en grueso, cerca se subdivide
    const l = v.a.punta.distanceTo(this.pos), g = Math.max(5, Math.min(v.K, v.K - (l - 2.6) * 1.35)), flash = this.ciclar(v, g, l, dt); const U = v.malla.material.uniforms; U.gen.value = v.gen; U.luz.value = v.luz * (1 - .9 * flash); U.foco.value = this.kd * this.tam.h * this.un.px.value * 900 / Math.max(1, this.tam.h) / 2 / Math.tan((this.enVR ? 60 : this.cam.fov) * Math.PI / 360);
    if (this.ficha3d && this.ficha3d.a == v.a && this.ficha3d.obra) this.pantalla(o);
    if (o.cuadro != v.cuadro && o.lienzo.width == v.w && o.lienzo.height == v.h) { v.cuadro = o.cuadro; v.malla.material.uniforms.map.value.needsUpdate = true; this.medirBrillo(v, o.lienzo, now); v.escribir = true; }
    if (v.memo) {
      const gr = this.num("recuerdo_grueso", 0), fi = this.num("recuerdo_fino", 0);
      if (v.escribir || gr > 0 || fi > 0) { v.memo.escribir(this.RM.m_Renderer, U.map.value, dt, gr, fi); v.escribir = false; }
      U.tMemo.value = v.memo.tex; U.uMemG.value = v.gen;
    }
  }
  /** FCA 26-dic: de cerca la obra se construye (cada célula se parte en dos), un momento se la ve COMPLETA y nítida, y vuelve a empezar. `ciclo_obra` = segundos de cada vuelta (0 = sin ciclo). Devuelve cuánto se ve la imagen entera, 0–1 */
  private ciclar(v: any, g: number, l: number, dt: number): number {
    const T = Math.max(0, this.num("ciclo_obra", 11)), su = (a: number, b: number, x: number) => { const k = Math.max(0, Math.min(1, (x - a) / (b - a))); return k * k * (3 - 2 * k); }; let k = 0;
    if (!T || l > 6.5) { v.ciclo = 0; v.gen += (g - v.gen) * (1 - Math.exp(-dt * 1.4)); }
    else { v.ciclo = ((v.ciclo || 0) + dt / T) % 1; const c = v.ciclo, m = 3 + (g - 3) * su(0, .55, c); v.gen += ((c > .93 ? 3 : m) - v.gen) * (1 - Math.exp(-dt * 4)); k = su(.56, .62, c) * (1 - su(.84, .95, c)); }
    let n = v.nitida; if (k > 0 && !n) {
      n = v.nitida = new THREE.Mesh(new THREE.PlaneBufferGeometry(1.5, .86), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, depthTest: false, uniforms: { map: v.malla.material.uniforms.map, k: { value: 0 } }, vertexShader: "varying vec2 q;void main(){q=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}",
        fragmentShader: "uniform sampler2D map;uniform float k;varying vec2 q;void main(){vec2 e=abs(q-.5)*2.;float b=(1.-smoothstep(.9,1.,e.x))*(1.-smoothstep(.86,1.,e.y));vec3 c=texture2D(map,q).rgb;float d=max(0.,k-.75)*.5;gl_FragColor=vec4(c+c*d,b*k);}" })); n.frustumCulled = false; n.renderOrder = 6.5; this.bosque.add(n);
    }
    if (n) { n.visible = k > 0; n.material.uniforms.k.value = k * v.luz; n.scale.setScalar(this.kd); n.position.copy(v.a.punta); n.quaternion.copy(this.cam.quaternion); } return k;
  }
  /** espectro del dibujo de una pieza: de su `vineta` (url de la imagen; la dibuja este navegador) o ya hecho (`dibujo: true` + `url_dibujo` con {id}). Sólo del mismo servidor. Sin imagen o si falla = espiral; null = todavía no está */
  /** lo mismo, como puntos y colores: por ahí se acomodan las hojas y las flores de esa rama. El que no tiene imagen es una espiral y sus flores son claras */
  private dibujoPara(o: any, r: any): any {
    const e = this.espectroDe(Object.assign({}, r, this.piezaDe(o.d, r))); if (!e) return null; if (e.hojas) return e.hojas; const [A, B] = sumar(e, 60), p: number[] = [], c: number[] = [], q = Math.max(1, Math.floor(e.N / 1024)); for (let i = 0; i < e.N; i += q) if (!e.S[i]) { p.push(A[i], B[i]); c.push(e.C[i * 3], e.C[i * 3 + 1], e.C[i * 3 + 2]); } return e.hojas = { p, c, gen: e == this.espectros[""] };
  }
  private espectroDe(x: any): any {
    const E = this.espectros, gen = E[""] || (E[""] = espiral()), hecho = x.dibujo && this.datos && this.datos.url_dibujo ? ("" + this.datos.url_dibujo).replace(/\{id\}/g, encodeURIComponent("" + x.id)) : "", u = x.vineta || hecho; if (!u) return gen;
    const id = "" + x.id; if (E[id] !== undefined) return E[id]; E[id] = null; let f: URL; try { f = new URL(u, window.location.href); } catch (e) { return E[id] = gen; }
    if (f.origin != window.location.origin) return E[id] = gen;
    const pide = x.vineta ? this.dibujarVineta(f.href) : fetch(moCacheBust(f.href), { credentials: "same-origin" }).then((r) => { if (!r.ok) throw new Error("HTTP " + r.status); return r.json(); });
    pide.then((j: any) => { E[id] = (j && espectro(j)) || gen; }).catch((e: any) => { E[id] = gen; console.warn("bosque3d: sin dibujo de la pieza " + id + ": " + e); });
    return null;
  }
  private taller: any = null; private encargos: any = {}; private nEncargo = 0; public dibujadas: number[] = [];
  /** imagen → dibujo, en un worker para que el bosque no se trabe (si no se puede, acá mismo) */
  private dibujarVineta(url: string): Promise<any> {
    return new Promise<any>((si, no) => { const im = new Image(); im.onload = () => si(im); im.onerror = () => no(new Error("no se pudo leer la viñeta")); im.src = url; }).then((im: any) => {
      const k = 480 / Math.max(im.naturalWidth, im.naturalHeight), w = Math.max(16, Math.round(im.naturalWidth * k)), h = Math.max(16, Math.round(im.naturalHeight * k)), c = document.createElement("canvas"); c.width = w; c.height = h; const x = c.getContext("2d"); x.imageSmoothingQuality = "high"; x.drawImage(im, 0, 0, w, h); const d = x.getImageData(0, 0, w, h).data;
      if (this.taller === null) { try { const b = URL.createObjectURL(new Blob(["var f=" + dibujoDe.toString() + ";onmessage=function(e){var m=e.data,t=performance.now(),r=null,x='';try{r=f(m.d,m.w,m.h)}catch(z){x=''+z}postMessage({n:m.n,r:r,x:x,ms:performance.now()-t})}"], { type: "text/javascript" })), t = this.taller = new Worker(b); t.onmessage = (e: any) => { const q = this.encargos[e.data.n]; delete this.encargos[e.data.n]; if (!q) return; this.dibujadas.push(Math.round(e.data.ms)); if (e.data.x) { console.warn("bosque3d: el worker no pudo dibujar (" + e.data.x + "); sigo en la página"); q.aca(); } else q.si(e.data.r); }; t.onerror = () => { this.taller = false; const Q = this.encargos; this.encargos = {}; for (const n of Object.keys(Q)) Q[n].aca(); }; } catch (e) { this.taller = false; } }
      if (!this.taller) return dibujoDe(d, w, h);
      return new Promise<any>((si, no) => { const n = ++this.nEncargo; this.encargos[n] = { si, no, aca: () => { try { si(dibujoDe(d, w, h)); } catch (e) { no(e); } } }; this.taller.postMessage({ n, d, w, h }); });
    });
  }
  /** la viñeta de cada pieza cercana, dibujada en la punta de su rama: lejos pocos armónicos (un gesto), cerca todos. Con la obra viva encendida se apaga según la LUZ de la obra: si es oscura o casi vacía, el dibujo queda */
  /** los sombreadores no se sueltan: three borra el que se queda sin uso y, al girar y volver a ver los dibujos, se compilaba otra vez; en el casco eso deja la imagen clavada (#264) */
  private retener(R: any) { const P: any[] = R.info.programs || []; for (const p of P) if (!p.queda) { p.queda = true; p.usedTimes++; } }
  private deDibujo() { return new THREE.ShaderMaterial({ transparent: true, depthWrite: false, depthTest: false, blending: THREE.AdditiveBlending, uniforms: { t: this.un.t, luz: { value: 0 }, ver: { value: 0 } }, vertexShader: VD, fragmentShader: FH }); }
  private tibio: any = null; private haciaDib = new THREE.Vector3(); private miraDib = new THREE.Vector3();
  private dibujar(dt: number, now: number) {
    if (!this.tibio) { const g = this.geo({ position: [new Float32Array(6), 3], c: [new Float32Array(6), 3], salto: [new Float32Array(2), 1] }); this.tibio = new THREE.LineLoop(g, this.deDibujo()); this.tibio.frustumCulled = false; this.tibio.onAfterRender = (R: any) => { if (R.vr.enabled) this.tibio.visible = false; }; this.Scene.add(this.tibio); }   // se compila al entrar, no la primera vez que se mira una obra
    if (now - this.dibT > 400) {
      this.dibT = now; const di = new THREE.Vector3(), v = new THREE.Vector3(), L: any[] = []; this.cam.getWorldDirection(di);
      if (this.num("dibujos", 1) > .5) for (const s of this.carteles) { const a = s.userData.accion; if (!a || !a.punta) continue; v.copy(a.punta).sub(this.pos); const l = v.length(); if (l < 14 && v.dot(di) > -.5) L.push({ a, l }); }
      L.sort((a, b) => a.l - b.l); const Q = L.slice(0, 8).map((x) => x.a);
      for (const o of this.dib) o.va = Q.indexOf(o.a) >= 0; for (const a of Q) if (!this.dib.some((o) => o.a == a)) this.dib.push({ a, va: true, luz: 0, h: 0, l: null });
    }
    let fft2 = 2; const w = this.viva, tint = this.un.tinte.value;
    for (const o of this.dib.slice()) {
      const e = o.e || (o.e = this.espectroDe(o.a.ficha)); if (!e) { if (!o.va) this.dib.splice(this.dib.indexOf(o), 1); continue; }
      const d = o.a.punta.distanceTo(this.pos), m = Math.max(.12, Math.min(1, 1 - (d - 2.8) / 11)), h = Math.pow(e.N / 2 - 1, m);
      if (!o.l) { const g = this.geo({ position: [new Float32Array(e.N * 3), 3], c: [e.C, 3], salto: [e.S, 1] }); o.l = new THREE.LineLoop(g, this.deDibujo()); o.l.frustumCulled = false; o.l.renderOrder = 6; o.l.position.copy(o.a.punta); this.bosque.add(o.l); }
      if (fft2 > 0 && Math.abs(Math.log(h / (o.h || 1e-6))) > .03) {
        fft2--; o.h = h; const [A, B] = sumar(e, h), P = o.l.geometry.attributes.position; for (let i = 0; i < e.N; i++) { P.array[i * 3] = A[i]; P.array[i * 3 + 1] = B[i]; } P.needsUpdate = true;
      }
      const obra = w && w.a == o.a && w.malla ? w.luz * Math.max(0, Math.min(1, ((w.brillo || 0) - 5) / 25)) : 0, meta = o.va ? (1 - .92 * Math.max(obra, w && w.a == o.a && w.nitida && w.nitida.visible ? w.nitida.material.uniforms.k.value : 0)) * Math.min(1, (14 - d) / 4) : 0;
      o.luz += (Math.max(0, meta) - o.luz) * (1 - Math.exp(-dt * 2.2)); const U = o.l.material.uniforms; const na = o.a.nace === undefined ? 1 : o.a.nace; U.luz.value = o.luz * .8 * tint.x * na; U.ver.value = Math.max(0, Math.min(1, (m - .35) * 2.2)); o.l.scale.setScalar(Math.max(.001, this.kd * na)); o.l.position.copy(o.a.punta); o.l.quaternion.copy(this.cam.quaternion); { const v = this.haciaDib.copy(o.a.punta).sub(this.pos), l = v.length(); o.l.visible = U.luz.value > .003 && !(l > 1.2 && v.dot(this.miraDib.set(0, 0, -1).applyQuaternion(this.cam.quaternion)) / l < (l > 3 ? .2 : -.1)); }   // muy tenue o a la espalda: no se dibuja
      if (!o.va && o.luz < .01) { this.bosque.remove(o.l); o.l.geometry.dispose(); o.l.material.dispose(); this.dib.splice(this.dib.indexOf(o), 1); }
    }
  }
  /** brillo medio (0–255) de la obra viva, una vez por segundo */
  private medirBrillo(v: any, c: any, now: number) {
    if (now - (v.brilloT || 0) < 1000) return; v.brilloT = now; const k = this.medidor || (this.medidor = document.createElement("canvas")); k.width = 16; k.height = 8; const x = k.getContext("2d", { willReadFrequently: true } as any) as any; x.fillStyle = "#000"; x.fillRect(0, 0, 16, 8);
    try { x.drawImage(c, 0, 0, 16, 8); const d = x.getImageData(0, 0, 16, 8).data; let s = 0; for (let i = 0; i < d.length; i += 4) s += (d[i] + d[i + 1] + d[i + 2]) / 3; v.brillo = s / 128; } catch (e) { v.brillo = 255; }
  }
  private medidor: any = null;
  /** clic: la MISMA obra crece desde su rama hasta ocupar la pantalla; el bosque descansa y se vuelve al mismo lugar */
  private verObra(a: any) {
    this.cerrar(); this.viaje = null; this.tecla = {}; if (!this.viva || this.viva.a != a) this.prender(a); const v = this.viva; if (!v || v.abierta) return;
    const q = a.punta.clone().project(this.cam), px = (q.x + 1) * 50, py = (1 - q.y) * 50, quieto = window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches, d = v.d, b = document.createElement("div");
    clearTimeout(v.fin); if (v.barra) v.barra.remove(); v.abierta = true; v.px = px; v.py = py; v.ms = quieto ? 0 : 900; v.foco = document.activeElement; v.t = performance.now() + v.ms;
    v.f.style.width = v.f.style.height = "100%"; v.f.removeAttribute("aria-hidden"); v.f.tabIndex = 0; try { v.f.contentWindow.moSalidaBosque.ritmo = 60; } catch (e) {}
    b.style.cssText = "position:absolute;left:16px;top:16px;display:flex;flex-wrap:wrap;gap:8px;font:500 14px/1.2 system-ui,sans-serif"; const est = "background:rgba(11,21,27,.86);color:#eef9f6;border:0;border-radius:22px;padding:0 16px;min-height:44px;display:inline-flex;align-items:center;font:inherit;text-decoration:none;cursor:pointer";
    const w = document.createElement("button"); w.textContent = "← Volver al bosque"; w.style.cssText = est; w.onclick = () => this.cerrarObra(); b.appendChild(w);
    const u = this.urlPieza(a.ficha); if (u) { const l = document.createElement("a"); l.textContent = "Abrir en el Studio"; l.href = u; l.target = "_blank"; l.rel = "noopener"; l.style.cssText = est; b.appendChild(l); }
    v.barra = b; d.insertBefore(b, null); d.setAttribute("role", "dialog"); d.setAttribute("aria-label", a.ficha.n);
    d.style.transition = "none"; d.style.clipPath = "circle(0% at " + px + "% " + py + "%)"; v.f.style.opacity = "1"; d.style.opacity = "1"; d.style.pointerEvents = "auto"; d.getBoundingClientRect();
    d.style.transition = "clip-path " + v.ms + "ms cubic-bezier(.3,0,.2,1)"; d.style.clipPath = "circle(150% at " + px + "% " + py + "%)"; w.focus({ preventScroll: true });
    const e = this.espectroDe(a.ficha); if (v.ms && e && e != this.espectros[""]) this.madurar(v, e, q);
  }
  /** al abrir: el dibujo crece desde su rama, va sumando armónicos hasta estar entero y se funde en la obra. Si la obra todavía carga, la espera (hasta 6 s) */
  private madurar(v: any, e: any, q: any) {
    const c = document.createElement("canvas"), x = c.getContext("2d"), r = Math.min(2, window.devicePixelRatio || 1), W = window.innerWidth, H = window.innerHeight, M = e.N / 2 - 1, C = 16;
    c.width = W * r; c.height = H * r; c.style.cssText = "position:absolute;inset:0;width:100%;height:100%;pointer-events:none"; v.d.insertBefore(c, v.barra); v.d.style.transition = "none"; v.d.style.clipPath = "none"; v.d.style.background = "transparent"; v.f.style.opacity = "0"; v.t = Infinity;
    const o = this.dib.find((k) => k.a == v.a), h0 = Math.max(2, (o && o.h) || 2), s0 = H / 2 / Math.tan(this.cam.fov * Math.PI / 360) / v.a.punta.distanceTo(this.pos), s1 = Math.min(W / e.w, H / e.h), cx = (q.x + 1) / 2 * W, cy = (1 - q.y) / 2 * H;
    const su = (a: number, b: number, n: number) => { const k = Math.max(0, Math.min(1, (n - a) / (b - a))); return k * k * (3 - 2 * k); }; let u = 0, t = performance.now(), espera = 0;
    v.madura = () => { v.madura = null; c.remove(); v.f.style.opacity = "1"; v.d.style.background = "#04070b"; v.d.style.clipPath = "circle(150% at " + v.px + "% " + v.py + "%)"; v.d.getBoundingClientRect(); v.d.style.transition = "clip-path " + v.ms + "ms cubic-bezier(.3,0,.2,1)"; v.t = performance.now(); };
    const paso = () => {
      if (!v.madura || this.viva != v) return; const n = performance.now(), dt = Math.min(60, n - t); t = n; let lista = false; try { lista = v.f.contentWindow.moSalidaBosque.cuadro >= 3; } catch (z) {}
      if (u >= .56 && !lista && espera < 6000) espera += dt; else u += dt / 2000; if (u >= 1) { v.madura(); return; }
      const g = su(0, .5, u), k = s0 * Math.pow(s1 / s0, g), X = cx + (W / 2 - cx) * g, Y = cy + (H / 2 - cy) * g, [A, B] = sumar(e, h0 * Math.pow(M / h0, su(0, .55, u))), ap = 1 - su(.68, 1, u);
      v.d.style.background = "rgba(4,7,11," + su(0, .45, u) + ")"; v.f.style.opacity = "" + su(.56, .86, u); x.setTransform(r, 0, 0, r, 0, 0); x.clearRect(0, 0, W, H); x.lineWidth = 1 + .8 * g; x.lineJoin = "round";
      for (let i = 0; i < e.N; i += C) { let salto = 0; for (let j = 0; j < C; j += 4) salto += e.S[i + j]; x.globalAlpha = ap * (1 - salto / 4 * .94); if (x.globalAlpha < .02) continue; x.strokeStyle = "rgb(" + [0, 1, 2].map((z) => Math.round(e.C[i * 3 + z] * 255)).join(",") + ")"; x.beginPath(); for (let j = 0; j <= C; j++) { const m = (i + j) % e.N; x.lineTo(X + A[m] * k, Y - B[m] * k); } x.stroke(); }
      requestAnimationFrame(paso);
    }; paso();
  }
  private cerrarObra() {
    const v = this.viva; if (!v || !v.abierta) return; if (v.madura) v.madura(); v.abierta = false; v.d.style.pointerEvents = "none"; v.d.style.clipPath = "circle(0% at " + v.px + "% " + v.py + "%)"; v.d.removeAttribute("role");
    v.fin = setTimeout(() => { if (v.abierta) return; if (v.barra) v.barra.remove(); v.d.style.transition = "none"; v.d.style.opacity = "0"; v.d.style.clipPath = "none"; v.f.setAttribute("aria-hidden", "true"); v.f.tabIndex = -1; this.chica(v); try { v.f.contentWindow.moSalidaBosque.ritmo = 24; } catch (e) {} }, v.ms);
    try { window.focus(); if (v.foco) v.foco.focus({ preventScroll: true }); } catch (e) {}
  }
  private cerrar() { if (this.panel) { this.panel.remove(); this.panel = null; } }
  private fecha(f: string): string { const d = new Date(f + "T12:00"); return isNaN(d.getTime()) ? "" : d.toLocaleDateString("es", { day: "numeric", month: "long", year: "numeric" }); }
  private abrir(a: any) {
    this.cerrar(); const x = a.ficha, p = document.createElement("div"), add = (t: string, txt: string, css = "") => { const e = document.createElement(t); e.textContent = txt; e.style.cssText = css; p.appendChild(e); return e as any; };
    const fecha = this.fecha;
    p.setAttribute("role", "dialog"); p.id = "bosque3d-ficha"; p.style.cssText = "position:fixed;right:20px;top:20px;width:min(330px,calc(100vw - 40px));box-sizing:border-box;background:#0b151b;color:#d6efe9;border-radius:12px;padding:18px 20px 20px;font:400 14px/1.45 system-ui,sans-serif;z-index:50";
    const c = add("button", "×", "position:absolute;right:4px;top:4px;width:44px;height:44px;background:none;border:0;color:inherit;font-size:20px;cursor:pointer"); c.setAttribute("aria-label", "Cerrar"); c.onclick = () => this.cerrar();
    add("h2", x.n, "margin:0 28px 6px 0;font-size:21px;line-height:1.2;font-weight:650;color:#f1fbf8"); add("p", (a.raiz ? "Raíz" : "Pieza") + " de " + a.de.nombre, "margin:4px 0;color:#a9c6c2");
    if (!a.raiz) {
      if (fecha(x.c)) add("p", "Creada el " + fecha(x.c), "margin:4px 0;color:#a9c6c2"); if (x.w != x.c && fecha(x.w)) add("p", "Último cambio: " + fecha(x.w), "margin:4px 0;color:#a9c6c2");
      if (x.anios && x.anios.length) { const k = corte(x.anios); k.style.cssText = "display:block;width:100%;margin:12px 0 4px"; k.setAttribute("role", "img"); k.setAttribute("aria-label", "Un anillo por año. " + decir(x.anios)); p.appendChild(k); add("p", decir(x.anios), "margin:4px 0;color:#a9c6c2"); }
      const u = this.urlPieza(x); if (u) { const l = add("a", "Abrir en el Studio", "display:inline-block;margin-top:12px;color:#8ff0d8"); l.href = u; l.target = "_blank"; l.rel = "noopener"; }
    }
    this.comentar.enFicha(p, { arbol: a.de.proyecto, pieza: a.raiz ? 0 : x.id || 0 });
    document.body.appendChild(p); this.panel = p;
  }
  private camara(aspect: number) {
    if (!this.cam) this.cam = new THREE.PerspectiveCamera(60, aspect, .05, 160);
    this.cam.aspect = aspect; this.cam.fov = aspect < 1 ? 78 : 60; this.cam.updateProjectionMatrix();
    this.cam.position.copy(this.pos); this.cam.rotation.set(this.pitch, this.yaw, 0, "YXZ"); this.cam.updateMatrixWorld();
  }
  private caminar(dt: number) {
    const k = this.tecla, nd = Object.keys(this.dedos).length, av = (k.KeyW || k.ArrowUp || nd > 1 ? 1 : 0) - (k.KeyS || k.ArrowDown ? 1 : 0), la = (k.KeyD ? 1 : 0) - (k.KeyA ? 1 : 0);
    this.yaw += (((k.ArrowLeft ? 1 : 0) - (k.ArrowRight ? 1 : 0)) * 1.5 + this.num("giro", 0)) * dt;
    if (this.sigue.va) { this.comentar.mostrar(false); this.guia.cuadro(false, false); this.rueda = 0; this.sigue.cuadro(dt, av, la, (k.KeyE ? 1 : 0) - (k.KeyQ ? 1 : 0), 0, this.pitch); return; }
    const v = this.num("velocidad", 3.2) * dt, p = this.pos; this.vuela.altura(dt, (k.KeyE ? 1 : 0) - (k.KeyQ ? 1 : 0) + this.rueda); this.rueda *= Math.exp(-dt * 4); this.pisar(dt);
    if (this.baja) { this.pitch += (this.vuela.inclina - this.pitch) * (1 - Math.exp(-dt * 3)); if (!this.vuela.va && !this.vuela.alza && Math.abs(this.vuela.inclina - this.pitch) < .02) this.baja = false; }
    if (this.vuela.va) { const d = this.vuela.paso(dt, av, la, this.yaw); p.x += d[0]; p.z += d[1]; } else { p.x += (-Math.sin(this.yaw) * av + Math.cos(this.yaw) * la) * v; p.z += (-Math.cos(this.yaw) * av - Math.sin(this.yaw) * la) * v; }
    this.comentar.mostrar(!this.panel && !(this.viva && this.viva.abierta)); this.guia.mirar(this.datos); if (this.vuela.lejos) this.guia.vio(); if (!this.guia.volar) this.guia.volar = () => this.ponerMirada(3); this.guia.alto = this.barra ? 82 : 24; this.guia.cuadro(this.avisado && (!!this.barra || this.guia.nuevo) && !this.enVR && !this.lista && !this.vuela.va, !this.enVR && !!(av || la || this.viaje));
    if (av || la) this.viaje = null; if (this.viaje && this.vuela.va) { this.vuela.bajar(); this.botones(); }   // se elige un árbol desde el aire: se baja junto a él
    if (this.viaje) {
      const t = this.viaje, q = 1 - Math.exp(-dt * 1.8), o = t.o, g = (o ? Math.atan2(p.x - o.x, p.z - o.z) : t.yaw) - this.yaw; p.x += (t.x - p.x) * q; p.z += (t.z - p.z) * q;
      this.yaw += Math.atan2(Math.sin(g), Math.cos(g)) * Math.min(1, q * 1.6); if (!o) this.pitch += (t.pitch - this.pitch) * q; else this.pitch += ((t.alto !== undefined ? Math.atan2(t.alto - p.y, t.lejos) : o.A.brote ? -.5 : .22) - this.pitch) * q; if (Math.hypot(t.x - p.x, t.z - p.z) < .03 && Math.abs(Math.atan2(Math.sin(g), Math.cos(g))) < .02 && (o || Math.abs(t.pitch - this.pitch) < .02)) this.viaje = null;   // también falta girar: desde el mismo lugar y de espaldas, «Todo» no hacía nada
    }
    if (!this.vuela.va) for (const o of this.T) { if (!o.A) continue; const dx = p.x - o.x, dz = p.z - o.z, l = Math.hypot(dx, dz), m = o.A.radio * 1.8 + .3; if (l < m && l > 0) { p.x = o.x + dx / l * m; p.z = o.z + dz / l * m; } }
    this.borde(p);
  }
  private pie = new Suelo(this); private comentar = new Comentar(this); private guia = new Guia(); private avisoB = 0;
  /** a 34 m termina el bosque. Volando se sigue sobre el planeta; a pie se avisa, una vez */
  private borde(p: any) {
    const r = Math.hypot(p.x, p.z); if (r <= 34) return; if (this.vuela.va && this.aguila.salir() && r < 60) return; p.x *= 34 / r; p.z *= 34 / r;
    if (!this.vuela.va && this.aguila.puede && performance.now() - this.avisoB > 25000) { this.avisoB = performance.now(); if (this.enVR) this.adentro.decir("Acá termina el bosque. En Águila podés seguir por todo el planeta.", 4500); }
  }
  private apuntado: any[] = [null, null]; private piezaAp: any[] = [null, null]; private ficha3d: any = null;
  /** en el casco: palanca = caminar hacia donde se mira, palanca derecha a los lados = girar 30° alrededor de la cabeza, gatillo = viajar al árbol apuntado
   *  (`viaje` = velocidad máxima en m/s; 0 = salto, que marea menos). `pos` es el centro del cuarto; todo se calcula sobre la CABEZA, que puede estar corrida */
  private girando = 0; private rueda = 0;
  /** palancas (FCA #192 y #193): la izquierda es para ajustes finos, a la mitad; la derecha gira de corrido y arranca suave. `giro_vr` = grados por segundo a fondo; 0 = de a pasos */
  private caminarVR(vr: any, dt: number) {
    if (!this.nave.va && (this.plantado || vr.real)) return this.quedarse(vr, dt);
    const m = vr.mando(.5); if (this.adentro.acercar(m.avanza * dt)) m.avanza = m.sube = 0; const p = this.pos, gv = Math.max(0, Math.min(180, this.num("giro_vr", 40)));
    if (gv > 0) { const x = Math.min(1, Math.max(0, Math.abs(m.gira) - .15) / .8); this.girando += (-Math.sign(m.gira) * x * x * gv * Math.PI / 180 - this.girando) * (1 - Math.exp(-dt * (x ? 6 : 14))); if (!x && Math.abs(this.girando) < .01) this.girando = 0; m.giro = this.girando * dt; }
    const r = (a: number) => [m.x * Math.cos(a) + m.z * Math.sin(a), m.z * Math.cos(a) - m.x * Math.sin(a)];
    if (this.sigue.va) {   // va con un animal: la palanca lo maneja a él, el gatillo abre lo que se señala o suelta
      if (this.adentro.vistas.pide) this.sigue.soltar(); else { if (this.organo.gasta(m.gatillo) || m.gatillo >= 0 && this.adentro.tocar(m.gatillo)) m.gatillo = -1; if (m.gatillo >= 0) { const f = this.piezaAp[m.gatillo], ab = this.ficha3d; if (f && !(ab && ab.a == f)) this.abrirEn(f); else if (ab) this.cerrar3D(); } if (this.ficha3d && this.ficha3d.o.position.distanceTo(this.cam.position) > 3) this.cerrar3D();
        if (this.sigue.va) { this.yaw += m.giro || 0; const d = new THREE.Vector3(0, 0, -1).applyQuaternion(this.cam.quaternion); this.sigue.cuadro(dt, m.avanza, m.lado, 0, m.mira, Math.asin(Math.max(-1, Math.min(1, d.y)))); } return; }
    }
    this.viaje = null; this.vuela.altura(dt, m.sube); this.pisar(dt); const alto = this.vuela.va; if (alto) m.avanza -= m.sube; if (this.aguila.llena) { this.aguila.girar(-this.girando * dt); if (this.cielo) this.cielo.volumen.virar(-this.girando * dt); m.giro = 0; }   // volando, la palanca derecha sube y baja
    const vi = this.adentro.vistas.pide; if (vi) { this.adentro.vistas.pide = null; this.ponerMirada(0); this.vuela.poner(vi.va, vi.alza); this.yaw = vi.a - m.mira; const o = r(this.yaw); p.x = vi.x - o[0]; p.z = vi.z - o[1]; this.piso = null; this.pisar(0); this.aguila.soltar(); this.aguila.trae = vi.pl; if (this.tunel) this.tunel.corte(); return; }
    let h = r(this.yaw); if (m.giro) { const n = r(this.yaw + m.giro); p.x += h[0] - n[0]; p.z += h[1] - n[1]; this.yaw += m.giro; h = n; }
    const a = this.yaw + m.mira, v = (this.nave.va ? 1.2 : Math.min(2, this.num("velocidad", 3.2))) * dt; let x = p.x + h[0], z = p.z + h[1];
    if (alto) { const d = this.vuela.paso(dt, m.avanza, m.lado, a); x += d[0]; z += d[1]; } else x += (-Math.sin(a) * m.avanza + Math.cos(a) * m.lado) * v; if (!alto) z += (-Math.cos(a) * m.avanza - Math.sin(a) * m.lado) * v;
    if (this.organo.gasta(m.gatillo) || m.gatillo >= 0 && this.adentro.tocar(m.gatillo)) m.gatillo = -1;
    if (m.gatillo >= 0 && this.aguila.tapa > .5) { if (this.aguila.elegir(m.gatillo)) vr.pulso(m.gatillo); m.gatillo = -1; } if (this.quiere && this.aguila.llena) { this.aguila.irA(this.quiere); this.quiere = null; }
    let o = m.gatillo >= 0 ? this.apuntado[m.gatillo] : null;
    if (m.gatillo >= 0) { const f = this.piezaAp[m.gatillo], abierta = !!this.ficha3d; if (f || abierta) o = null; if (f && !(abierta && this.ficha3d.a == f)) this.abrirEn(f); else if (abierta) this.cerrar3D(); }
    if (m.gatillo >= 0) { if (o && o.A) this.adentro.brota.tocar(o); else if (!this.piezaAp[m.gatillo]) this.adentro.brota.soltar(); }
    if (this.ficha3d && this.ficha3d.o.position.distanceTo(this.cam.position) > 3) this.cerrar3D();   // se fue: la ficha no queda colgada en el bosque
    if (this.quiere) { o = this.quiere; this.quiere = null; this.cerrar3D(); }   // se lo pidieron hablando
    if (o && o.A && this.huella) this.caminoA(o);
    if (o && o.A && this.vuela.va) { this.vuela.bajar(); this.botones(); }   // se elige un árbol desde el aire: se baja junto a él
    if (m.avanza || m.lado) this.vuelo = null;   // la palanca corta el viaje
    if (o && o.A) {
      const k = o.A.brote ? 1.7 : 3.2, dx = x - o.x, dz = z - o.z, l = Math.hypot(dx, dz) || 1, vm = Math.max(0, Math.min(40, this.num("viaje", 9)));
      if (l > k) { const X = o.x + dx / l * k, Z = o.z + dz / l * k; if (vm > 0) { this.vuelo = this.trazar(x, z, X, Z, vm); o = null; } else { x = X; z = Z; } }
    }
    const V = this.vuelo; if (V) { const a0 = V.en(V.t); V.t = Math.min(V.T, V.t + dt); const b0 = V.en(V.t); x += b0[0] - a0[0]; z += b0[1] - a0[1]; if (V.t >= V.T) this.vuelo = null; }   // se suma lo avanzado: los pasos de verdad en el cuarto siguen valiendo
    if (alto) { const q = { x, z }; this.borde(q); x = q.x; z = q.z; } else if (m.avanza || m.lado || o) {   // sólo al moverse con el control: el paso de verdad, en el cuarto, no se corrige (marea)
      for (const t of this.T) { if (!t.A) continue; const dx = x - t.x, dz = z - t.z, l = Math.hypot(dx, dz), q = t.A.radio * 1.8 + .3; if (l < q && l > 0) { x = t.x + dx / l * q; z = t.z + dz / l * q; } }
      const q = { x, z }; this.borde(q); x = q.x; z = q.z;
    }
    p.x = x - h[0]; p.z = z - h[1];
  }
  private vuelo: any = null; private piso: number = null; private volver: any = null;
  /** en el cuarto se camina con los pies: la escena no se mueve nunca (si no, los árboles se correrían de su lugar). El gatillo sigue abriendo fichas y usando el menú */
  private quedarse(vr: any, dt: number) {
    const p = this.pos, m = vr.mando(); if (!this.volver) this.volver = { x: p.x, z: p.z, yaw: this.yaw }; p.x = p.z = 0; this.yaw = 0; this.piso = 0; this.vuela.posar(); this.aguila.soltar(); p.y = this.num("altura_ojos", 1.6); this.viaje = this.vuelo = null; this.llevar(vr, dt, m.avanza); if (this.organo.gasta(m.gatillo) || this.lleva || m.gatillo < 0 || this.adentro.tocar(m.gatillo)) return;
    const f = this.piezaAp[m.gatillo], ab = this.ficha3d; if (f && !(ab && ab.a == f)) this.abrirEn(f); else if (ab) this.cerrar3D();
  }
  /** los pies siguen el terreno, sin escalones. En el casco cuenta el centro del cuarto: los pasos de verdad no suben ni bajan (marea menos) */
  quiere: any = null;
  /** la nave flota apenas sobre lo más alto que tiene debajo: el terreno no entra al cuarto */
  private sobreElSuelo(): number { let m = -1e9; for (const P of this.nave.planta((window as any).moSalidaVR.cuartos || [], this.pos.x, this.pos.z, this.yaw)) { const c = P[P.length - 1]; for (const q of P) for (const t of [0, .5, 1]) m = Math.max(m, this.alto(c[0] + (q[0] - c[0]) * t, c[1] + (q[1] - c[1]) * t)); } return m < -1e8 ? this.alto(this.pos.x, this.pos.z) : m + .12; }
  private pisar(dt: number) { const p = this.pos, s = this.nave.va ? this.sobreElSuelo() : this.alto(p.x, p.z), y = this.vuela.va ? Math.max(this.piso || 0, s) : s; this.piso = this.piso === null || !dt ? y : this.piso + (y - this.piso) * (1 - Math.exp(-dt * (this.nave.va ? 1.6 : 6))); p.y = this.piso + this.num("altura_ojos", 1.6) + this.vuela.alza; }
  /** viaje animado a un árbol (FCA 26-dic): acelera en 0,7 s, va a `vm` m/s como mucho y frena en otros 0,7; cuanto más lejos, más tarda. Bordea los troncos que quedan en el camino */
  private trazar(x0: number, z0: number, x1: number, z1: number, vm: number): any {
    const D = Math.hypot(x1 - x0, z1 - z0) || 1e-6, ta = .7, v = Math.min(vm, D / ta), T = D / v + ta, ux = (x1 - x0) / D, uz = (z1 - z0) / D, Q: number[][] = [];
    for (const t of this.T) { if (!t.A) continue; const s = (t.x - x0) * ux + (t.z - z0) * uz, l = (t.x - x0) * -uz + (t.z - z0) * ux, q = t.A.radio * 1.8 + .9; if (s > 0 && s < D && Math.abs(l) < q) Q.push([s, l > 0 ? l - q : l + q, q]); }
    return { t: 0, T, en: (t: number) => { const s = t < ta ? v * t * t / 2 / ta : t > T - ta ? D - v * (T - t) * (T - t) / 2 / ta : v * (t - ta / 2), b = Math.min(1, s / 1.5) * Math.min(1, (D - s) / 1.5); let l = 0; for (const q of Q) l += q[1] * Math.exp(-Math.pow((s - q[0]) / (q[2] * 1.6), 2)); l *= b * b * (3 - 2 * b); return [x0 + ux * s - uz * l, z0 + uz * s + ux * l]; } };
  }
  /** qué árbol señala cada mano: el tronco más cercano al rayo, con un margen de unos 5° */
  private nubePrep = 0;
  /** los materiales simples del casco (rayos, discos, letreros, aviso de comentar): y los de la nave, las abejas y el cielo real: pasan una vez, vacíos, mientras se espera, para que no se compilen en plena sesión */
  private chicos: any = null; private nChicos = 0;
  /** materiales que se guardan sólo para que su programa siga compilado */ private previos: any[] = [];
  private chicosListos(): boolean {
    if (this.nChicos > 2) return true; if (this.nChicos++ == 0) {
      const M = THREE, D = M.DoubleSide, map = new M.DataTexture(new Uint8Array(4), 1, 1, M.RGBAFormat), t = { transparent: true, opacity: 0, depthWrite: false }, g = this.chicos = new M.Group(), G = new M.PlaneBufferGeometry(1, 1), l = new M.BufferGeometry(); map.needsUpdate = true;
      l.setAttribute("position", new M.BufferAttribute(new Float32Array(6), 3)); l.setAttribute("color", new M.BufferAttribute(new Float32Array(6), 3));
      for (const m of [new M.MeshBasicMaterial(t), new M.MeshBasicMaterial(Object.assign({ side: D }, t)), new M.MeshBasicMaterial(Object.assign({ side: D, map }, t)), deRotulo(new M.MeshBasicMaterial(Object.assign({ side: D, map }, t))), deRotulo(new M.MeshBasicMaterial(Object.assign({ map }, t)))]) g.add(new M.Mesh(G, m)); for (const m of [new M.LineBasicMaterial(t), new M.LineBasicMaterial(Object.assign({ vertexColors: M.VertexColors as any }, t))]) g.add(new M.Line(l, m));
      const cielo = { uEsp: ESPACIO, uVer: { value: 0 } }, [hilo, punta] = materialesAbeja(this.un.px); for (const m of materialesNave().concat(deMarca(cielo))) g.add(new M.Mesh(G, m)); g.add(new M.LineSegments(l, hilo)); for (const m of [punta, deEstrella(cielo)]) g.add(new M.Points(l, m)); const O = Organo.previos(), P = Aguila.previos().concat(new Tunel().malla.material); for (const m of O) g.add(new M.Points(l, m)); for (const m of P) g.add(new M.Mesh(G, m)); this.previos = O.concat(P); G.setDrawRange(0, 0); l.setDrawRange(0, 0);   // se preparan y no se dibuja nada
      for (const x of g.children) x.frustumCulled = false; g.scale.setScalar(1e-4); g.position.set(0, -50, 0); this.Scene.add(g); return false;
    }
    if (this.nChicos > 2 && this.chicos) { this.Scene.remove(this.chicos); this.chicos.children.forEach((x: any) => { x.geometry.dispose(); if (this.previos.indexOf(x.material) >= 0) return; if (x.material.map) x.material.map.dispose(); x.material.dispose(); }); this.chicos = null; } return this.nChicos > 2;
  }
  private nubesListas(): boolean { if (this.nubePrep > 3 || !this.cielo) return true; try { this.cielo.volumen.preparar(this.RM.m_Renderer, this.nubePrep++); } catch (e) { this.nubePrep = 9; } return this.nubePrep > 3; }
  /** la flor que toca este rayo: { f, l = a cuánto, g = a qué ángulo del centro } */
  public florEn(q: any): any {
    const v = new THREE.Vector3(); let r: any = null; for (const f of this.flores) {
      if (!f.F.visible || !f.accion) continue; const l = f.F.position.distanceTo(q.de); if (l > 14 || r && l > r.l) continue;
      const d = v.copy(q.hacia).multiplyScalar(l).add(q.de).sub(f.F.position).length(); if (d < f.F.scale.x * .9 + l * .015) r = { f, l, g: d / l };
    } return r;
  }
  /** ¿la mano señala el cartel de una flor? (son sprites: se mide contra su tamaño, como en `apuntar`) */
  public florDicha(q: any): boolean {
    const v = new THREE.Vector3(); return this.carteles.some((s) => { const a = s.userData.accion; if (!s.visible || !a || !a.flor) return false; const l = s.position.distanceTo(q.de); v.copy(q.hacia).multiplyScalar(l).add(q.de).sub(s.position); return Math.abs(v.y) < s.scale.y / 2 + l * .01 && Math.hypot(v.x, v.z) < s.scale.x / 2; });
  }
  private apuntar(vr: any) {
    const v = new THREE.Vector3(); this.apuntado = [null, null]; this.piezaAp = [null, null]; const mias = this.organo.manos(vr);
    vr.rayos().forEach((q: any, i: number) => {
      if (this.lleva) return; if (!q || this.adentro.rayo(vr, i, q) || mias[i]) return; let m = .09, lejos = 3, dp = 1e9;
      for (const s of this.carteles) {   // primero los nombres de piezas y raíces: son más chicos que un tronco
        const a = s.userData.accion; if (!s.visible || !a || !(a.ficha || a.flor)) continue; const l = s.position.distanceTo(q.de); if (l > dp) continue;
        v.copy(q.hacia).multiplyScalar(l).add(q.de).sub(s.position); if (Math.abs(v.y) < s.scale.y / 2 + l * .025 && Math.hypot(v.x, v.z) < s.scale.x / 2 + l * .015) { dp = l; this.piezaAp[i] = a; }
      }
      const fl = this.florEn(q); if (fl) { dp = fl.l; this.piezaAp[i] = fl.f.accion; }   // y la flor misma, en cualquier mirada: es más chica que un nombre, así que le gana
      if (this.piezaAp[i]) { vr.largo(i, dp, true); return; }
      for (const o of this.T) { if (!o.A) continue; for (let k = 0; k <= 24; k++) { v.set(o.x, o.y + o.A.alto * k / 24, o.z).sub(q.de); const l = v.length(), g = v.angleTo(q.hacia); if (g < m) { m = g; this.apuntado[i] = o; lejos = l; } } }
      vr.largo(i, lejos, !!this.apuntado[i]);
    });
  }
  /** la obra de la ficha abierta, corriendo en una pantalla de 1,3 m encima del texto */
  private pantalla(o: any) {
    const f = this.ficha3d; if (!f.p) {
      const t = new THREE.CanvasTexture(o.lienzo); t.minFilter = THREE.LinearFilter; t.generateMipmaps = false; f.pintar(null, "");
      f.p = new THREE.Mesh(new THREE.PlaneBufferGeometry(1.3, .65), new THREE.MeshBasicMaterial({ map: t, transparent: true, blending: THREE.NoBlending, depthTest: false, depthWrite: false, side: THREE.DoubleSide }));   // transparent sólo para el orden: va después del bosque
      f.p.renderOrder = 20; f.p.frustumCulled = false; f.p.position.copy(f.o.position); f.p.position.y += f.o.scale.y / 2 + .345; f.p.rotation.copy(f.o.rotation); this.Scene.add(f.p); f.cuadro = -1;
    }
    if (f.cuadro != o.cuadro) { f.cuadro = o.cuadro; f.p.material.map.needsUpdate = true; }
  }
  /** gatillo en el bosque: una flor con voz o video va al lector (ahí se escucha); lo demás, a su ficha */
  private abrirEn(f: any) { const v = f.flor && f.flor.L.filter((s: any) => this.adjuntos(s).some((m) => m.k != "capture"))[0]; if (!(v && this.adentro.leer(v))) this.abrir3D(f); }
  private cerrar3D() { const f = this.ficha3d; if (!f) return; this.ficha3d = null; if (f.p) { this.Scene.remove(f.p); f.p.geometry.dispose(); f.p.material.map.dispose(); f.p.material.dispose(); } this.Scene.remove(f.o); f.o.geometry.dispose(); f.o.material.map.dispose(); f.o.material.dispose(); }
  /** la ficha dentro del casco: un panel de 90 cm a 1,4 m, de frente a quien mira y quieto en el mundo. Mismos datos que `abrir`; si la pieza tiene obra .mol se la ve corriendo, y si no la viñeta (del mismo servidor) */
  private abrir3D(a: any) {
    this.cerrar3D(); const S = a.flor, fo = S ? S.L.slice(-3).map((s: any) => this.adjuntos(s).filter((m) => m.k == "capture")[0]).filter((m: any) => m).pop() : null, x = S ? { n: S.L[0].n, vineta: fo && fo.url } as any : a.ficha, W = 900, m = 48, cv = document.createElement("canvas"), c = cv.getContext("2d"), F = "px system-ui, 'DejaVu Sans', sans-serif";
    const partir = (t: string, f: string, max: number) => { c.font = f; const R: string[] = []; let l = ""; for (const q of ("" + t).split(/\s+/)) { if (l && c.measureText(l + " " + q).width > W - 2 * m) { R.push(l); l = q; } else l = l ? l + " " + q : q; } R.push(l); if (R.length > max) { R.length = max; R[max - 1] += "…"; } return R; };
    const T: any[] = [], poner = (t: string, f: string, color: string, alto: number, max = 2) => { if (t) for (const l of partir(t, f, max)) T.push({ l, f, color, alto }); };
    poner(x.n, "650 54" + F, "#f1fbf8", 66, 3);
    if (S) {   // mirada abeja: lo comentado, con sus respuestas (las 3 últimas conversaciones)
      poner((S.tarea ? S.L[0].ticket ? "Ticket de " : "Tarea de " : S.L[0].pieza ? "Pieza de " : "Proyecto ") + S.o.d.nombre, "400 34" + F, "#a9c6c2", 52);
      for (const s of S.L.slice(-3)) { if (s.t == "tarea") { poner(s.ticket ? ESPERA(s) : s.atendida ? "Asignada" : "Sin asignar", "400 34" + F, s.atendida ? "#e8f7c8" : "#ffb3a4", 52); continue; }
        poner(this.dicho(s), "400 38" + F, "#f1fbf8", 50, 6); poner([s.q, this.fecha(s.f)].filter((q: any) => q).join(" · "), "400 30" + F, "#a9c6c2", 44); for (const q of contestado(s, (r: any) => this.dicho(r))) poner(q.t, "400 34" + F, q.eq ? TINTA[2] : "#d6efe9", 46, q.eq ? 6 : 4); poner(comoVa(s), "600 32" + F, TINTA[estadoDe([s])], 60); }
    } else poner((a.raiz ? "Raíz" : "Pieza") + " de " + a.de.nombre, "400 34" + F, "#a9c6c2", 52);
    if (!a.raiz && !S) { poner(this.fecha(x.c) && "Creada el " + this.fecha(x.c), "400 34" + F, "#a9c6c2", 48); poner(x.w != x.c && this.fecha(x.w) && "Último cambio: " + this.fecha(x.w), "400 34" + F, "#a9c6c2", 48); if (x.anios && x.anios.length) poner(decir(x.anios), "400 34" + F, "#a9c6c2", 48); }
    const tex = rotulo(cv);
    const o: any = new THREE.Mesh(new THREE.PlaneBufferGeometry(1, 1), new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthTest: false, depthWrite: false, side: THREE.DoubleSide })); o.renderOrder = 20; o.frustumCulled = false;
    const obra = !a.raiz && !!this.urlObra(x) && this.num("obras_vivas", 1) > .5, pintar = (im: any, aviso: string) => {
      const iw = im && (im.naturalWidth || im.width), ih = im && (im.naturalHeight || im.height), hi = im ? Math.min(560, (W - 2 * m) * ih / iw) : 0, wi = im ? hi * iw / ih : 0; let y = m; cv.width = W; cv.height = Math.ceil(m + (im ? hi + 30 : 0) + T.reduce((s, l) => s + l.alto, 0) + 58 + m * .6);   // el aviso va en el renglón del pie: el panel no cambia de alto
      c.fillStyle = "#0b151b"; c.fillRect(0, 0, W, cv.height); c.strokeStyle = "#2f5a58"; c.lineWidth = 4; c.strokeRect(2, 2, W - 4, cv.height - 4); c.textBaseline = "top";
      if (im) { c.drawImage(im, (W - wi) / 2, y, wi, hi); y += hi + 30; } for (const l of T) { c.font = l.f; c.fillStyle = l.color; c.fillText(l.l, m, y); y += l.alto; }
      c.font = "400 28" + F; c.fillStyle = "#8ff0d8"; c.fillText(aviso + (obra ? "Gatillo sostenido: mover la obra · afuera: cerrar" : "Gatillo: cerrar"), m, y + 18); o.scale.set(.9, .9 * cv.height / W, 1); tex.needsUpdate = true;
    };
    pintar(!a.raiz && !S && !obra && x.anios && x.anios.length ? corte(x.anios, 560) : null, obra ? "Cargando la obra… · " : "");
    const de = this.cam.position, q = a.punta || S && S.punta || new THREE.Vector3(0, 0, -1).applyQuaternion(this.cam.quaternion).add(de), dx = q.x - de.x, dz = q.z - de.z, l = Math.hypot(dx, dz) || 1;
    o.position.set(de.x + dx / l * 1.4, Math.max(this.alto(de.x, de.z) + .7, de.y - (obra ? .4 : .05)), de.z + dz / l * 1.4); o.rotation.y = Math.atan2(-dx, -dz);
    if (S && S.F) {   // el comentario se lee hacia donde está su flor: si está arriba, no hay que bajar la cabeza
      const q = S.F.position, e = Math.max(-.2, Math.min(.75, Math.atan2(q.y - de.y, Math.hypot(q.x - de.x, q.z - de.z)) - .12)); if (e > .1) { o.position.set(de.x + dx / l * 1.4 * Math.cos(e), de.y + 1.4 * Math.sin(e), de.z + dz / l * 1.4 * Math.cos(e)); o.rotation.order = "YXZ"; o.rotation.x = e; }
    }
    this.Scene.add(o); const f: any = this.ficha3d = { a, o, obra, p: null, pintar, vineta: false }; if (obra) this.elegidaT = 0;
    if (x.vineta && !obra) { let u: URL; try { u = new URL(x.vineta, window.location.href); } catch (e) { return; } if (u.origin != window.location.origin) return; const im = new Image(); im.onload = () => { if (this.ficha3d == f && im.naturalWidth) { pintar(im, ""); f.vineta = true; } }; im.src = u.href; }
  }
  /** fuera del modo Edit, sobre el lienzo y sólo si se está dibujando */
  private activo(e: any): boolean {
    if (performance.now() - this.drawT > 500) return false;
    const te = (window as any).moTouchEdit; if (te && te.enabled) return false;
    const t = e.target as HTMLElement; return !!t && (t.tagName == "CANVAS" || t.id == "moCanvas" || t.id == "moConnect");
  }
  private bind(R: any) {
    if (this.bound) return; this.bound = true;
    try { (R.domElement as HTMLElement).style.touchAction = "none"; } catch (x) {}
    const escribe = (e: any) => { const t = e.target; return !!t && (/^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName) || t.isContentEditable); };
    window.addEventListener("keydown", (e: KeyboardEvent) => { if (performance.now() - this.drawT > 500 || escribe(e) || e.ctrlKey || e.metaKey || e.altKey) return; if (e.key == "Escape") { this.cerrar(); if (this.vuela.va || this.sigue.va) this.ponerMirada(0); } const te = (window as any).moTouchEdit; if (te && te.enabled) return; if (/^(Key[WASDQE]|Arrow)/.test(e.code)) { this.tecla[e.code] = 1; e.preventDefault(); } });
    window.addEventListener("wheel", (e: WheelEvent) => { if (this.vuela.va && performance.now() - this.drawT < 500 && e.target instanceof HTMLCanvasElement) this.rueda = Math.max(-2, Math.min(2, this.rueda + (e.deltaY > 0 ? .7 : -.7))); }, { passive: true });
    window.addEventListener("keydown", (e: KeyboardEvent) => { if (e.key == "Escape") this.cerrarObra(); });
    window.addEventListener("keyup", (e: KeyboardEvent) => { this.tecla[e.code] = 0; });
    window.addEventListener("blur", () => { this.tecla = {}; this.dedos = {}; });
    window.addEventListener("pointerdown", (e: PointerEvent) => { if (!this.activo(e) || e.button > 0) return; this.dedos[e.pointerId] = { x: e.clientX, y: e.clientY }; this.toque = Object.keys(this.dedos).length == 1 ? { id: e.pointerId, x: e.clientX, y: e.clientY, t: performance.now() } : null; });
    window.addEventListener("pointermove", (e: PointerEvent) => { const d = this.dedos[e.pointerId]; if (!d) return; if (!this.toque) this.baja = false; if (this.toque && Math.hypot(e.clientX - this.toque.x, e.clientY - this.toque.y) > 7) { this.toque = null; this.viaje = null; } if (this.toque) return; this.yaw += (e.clientX - d.x) * .004; this.pitch = Math.max(-1.3, Math.min(1.35, this.pitch + (e.clientY - d.y) * .004)); d.x = e.clientX; d.y = e.clientY; });
    const up = (e: PointerEvent) => { const q = this.toque; if (q && q.id == e.pointerId && e.type == "pointerup" && performance.now() - q.t < 600) { const b = (R.domElement as HTMLElement).getBoundingClientRect(); this.tocar((e.clientX - b.left) / b.width * this.tam.w, (e.clientY - b.top) / b.height * this.tam.h); } this.toque = null; delete this.dedos[e.pointerId]; }; window.addEventListener("pointerup", up); window.addEventListener("pointercancel", up);
  }
  /** para el test headless */
  public estado(): any { return { url: this.datosUrl, error: this.error, arboles: this.T.length, hilos: this.T.reduce((s, o) => s + (o.A ? o.A.hilos.length : 0), 0), carteles: this.carteles.length, senderos: this.sen.length, principales: this.sen.filter((e) => e.principal).length, marcas: this.sen.map((e) => [e.clave, e.principal ? 1 : 0, Number(this.marca(e).toFixed(2))]), flores: this.flores.length, mirada: this.mirada, construidos: this.construidos, viva: this.viva ? this.viva.a.ficha.n + (this.viva.malla ? " (en la rama, generación " + v2(this.viva.gen) + ")" : " (cargando)") : "", tronco: this.E.tronco, x: this.pos.x, z: this.pos.z }; }

  Update(p_Event: MO.moEventList): void { super.Update(p_Event); }
  GetDefinition(p_configdefinition?: MO.moConfigDefinition): MO.moConfigDefinition {
    p_configdefinition = super.GetDefinition(p_configdefinition);
    let idx = moBosque3dParamIndex.B3_FIRST_CUSTOM;
    p_configdefinition.Add("blending", MO.moParamType.MO_PARAM_BLENDING, moBosque3dParamIndex.B3_BLENDING, new MO.moValue("0", "NUM"));
    const defs: [string, string][] = [["aguila", "0"], ["via_lactea", "1"], ["luz_noche", "3"], ["burbuja", "1"], ["abejas_visitan", "1"], ["organo", "0"], ["organo_corte", "1"], ["organo_aviso", "8"], ["organo_latido", "20"], ["organo_texto", "1"], ["organo_tamano", "1.1"], ["hojas_comentario", "1"], ["tunel", "1"], ["crece_ciclos", "1"], ["aguila_dibujo", "0"], ["vuelo_veloz", "1"], ["malla", "0"], ["un_planeta", "1"], ["tierra", "0"], ["arboles_fractales", "0"], ["realista", "0"], ["cielo", "0"], ["hora", "-1"], ["dias", "0"], ["estrellas_cuadradas", "0"], ["latitud", "-34.6"], ["longitud", "-58.4"], ["huso", "-3"], ["luna_tamano", "3"], ["espiral", "1"], ["signos", "1"], ["casas", "1"], ["campo", "0.8"], ["cuarto_nave", "1"], ["obras_vivas_casco", "0"], ["cuarto_alto", "5.5"], ["condor", "0"], ["condor_alto", "60"], ["condor_ancho", "110"], ["condor_ocho", "0"], ["condores", "3"], ["luciernagas", "140"], ["sonido_grillos", "1"], ["enjambre", "0"], ["enjambre_talla", "0.13"], ["enjambre_para", "14"], ["estorninos", "0"], ["estorninos_alto", "13"], ["estorninos_talla", "0.62"], ["giro_vr", "40"], ["nubes", "0.45"], ["nubes_modo", "1"], ["nubes_sombra", "1"], ["nubes_alto", "46"], ["follaje", "1"], ["follaje_todos", "0"], ["hojas_total", "24000"], ["sombras", "0"], ["sombras_detalle", "0"], ["planetas", "1"], ["planetas_tamano", "20"], ["tronco", "0.7"], ["apertura", "2.9"], ["torsion", "2.6"], ["hilos", "110"], ["savia", "1"], ["bruma", "0.045"], ["etiquetas", "1"], ["velocidad", "3.2"], ["altura_ojos", "1.6"], ["giro", "0"], ["obras_vivas", "1"], ["dibujos", "1"], ["recuerdo_grueso", "0"], ["recuerdo_fino", "0"], ["senderos", "1"], ["mirada", "0"], ["viento", "0.35"], ["ciclo_obra", "11"], ["viaje", "9"], ["relieve", "2.4"], ["abejas", "1"], ["mariposas", "1"], ["colibries", "1"], ["sonido", "1"], ["sonido_tono", "0"], ["sonido_pajaros", "1"], ["sonido_eco", "1"], ["sonido_armonia", "0.4"], ["sonido_cuerda", "0.5"], ["relieve_luz", "1"], ["piso_fractal", "0"], ["oido_viento", "1"], ["oido_luz", "0.8"], ["oido_animales", "1"], ["abeja_forma", "0.9"], ["abeja_apertura", "28"], ["abeja_generaciones", "6"], ["abeja_aleteo", "1"], ["abeja_tamano", "0.28"], ["penumbra", "0.35"]];
    for (const [n, v] of defs) p_configdefinition.Add(n, MO.moParamType.MO_PARAM_FUNCTION, idx++, new MO.moValue(v, "FUNCTION"));
    p_configdefinition.Add("datos", MO.moParamType.MO_PARAM_TEXT, idx++, new MO.moValue("", "TXT"));
    return this.m_Config.GetConfigDefinition();
  }
}
