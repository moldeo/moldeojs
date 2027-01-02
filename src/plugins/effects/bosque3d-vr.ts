import { RUTA, SECCION, crear, llamar, pagina, vencio } from "./bosque3d-comentar";
import { DE } from "./bosque3d-sigue";
import * as THREE from "three";
import { deRotulo, rotulo } from "./bosque3d-rotulo";
import { Vistas } from "./bosque3d-vistas";
import { Transito } from "./bosque3d-transito";
import { Brota } from "./bosque3d-brota";
import { Mando } from "./bosque3d-mando";
import { azar } from "./bosque3d-arbol";
import { Codigo } from "./bosque3d-codigo";
import { entender, Habla } from "./bosque3d-habla";
import { OidoBosque } from "./bosque3d-oido";
import { Sonido } from "./bosque3d-sonido";
import { ORGANOS } from "./bosque3d-organo";
import { acota, animal, Especie, HECHO, NOMBRE, VUELO } from "./bosque3d-animales";
import { Lector } from "./bosque3d-lector";
import { Texto } from "./bosque3d-texto";
import { Fondo } from "./bosque3d-fondo";
import { EditaCuarto } from "./bosque3d-cuarto";
import { puedeDosOjos, puedePersonas } from "../../app/mo-gl2";
import { Cine, Nivel, enTexto, VMAX } from "./bosque3d-video";

/**
 * Lo que se maneja DENTRO del casco en «Entrar al Forest» (FCA 26-dic-2026):
 *  MESA: Todo / Abeja / Comentar, siempre a mano (a la altura de la cintura; gira con quien mira). Se apunta y se aprieta el gatillo.
 *  COMENTAR: foto de lo que se tiene enfrente + voz + dibujo con el gatillo sobre la foto. Se guarda como un comentario más del Studio
 *    (rutas de odoo_moldeo_editable). «Comentar» sale sólo si el servidor deja comentar a esa persona.
 *  GRABAR: A o X del control, o el menú: video de lo que se ve, con la voz (bosque3d-video.ts). Se mira ahí mismo y sale recién con «Enviar».
 *  SOBRE QUÉ: el botón de arriba de la foto lo cuelga del árbol que se miraba, o de la pieza de la ficha abierta (viaja en la dirección: ?arbol=&pieza=).
 *  LEER: en la mirada abeja, los comentarios de a uno, con su foto, su video y su audio (bosque3d-lector.ts).
 *  ABEJAS: vuelan a distintas alturas; si se las mira van más lento, y con el gatillo sobre una se entra a la mirada abeja (y se vuelve).
 *  CÓDIGO: bosque3d-codigo.ts (qué plugin, .cfg, función y parámetros hacen lo que se señala).
 * El micrófono se pide al comentar y se suelta siempre: al enviar, al cancelar, a los 3 minutos o al salir del casco.
 */
/** AJUSTAR desde la muñeca (FCA 26-dic, #160): por grupo, [parámetro, nombre, de fábrica, mínimo, máximo, paso]. Los topes son los que ya tiene bosque3d */
const PERILLAS: any = {
  vuelo: { t: "Vuelo", P: [["vuelo_veloz", "Velocidad", 1, .4, 3, .2], ["hora", "Hora (-1: ahora)", -1, -1, 24, 1], ["realista", "Realista", 0, 0, 1, .25], ["nubes", "Nubes", .45, 0, 1, .15], ["nubes_alto", "Altura de las nubes", 46, 42, 60, 2], ["tunel", "Bordes al volar", 1, 0, 1, .25], ["follaje", "Follaje", 1, 0, 1, .25]] },   // FCA #270: volando salía el menú de las abejas («qué raro este menú… nube o cuerpo»)
  animal: { t: "Abejas", P: [["abeja_tamano", "Tamaño", .28, .08, 1.2, .07], ["abeja_forma", "Puntos o cuerpo", .9, 0, 1, .15], ["abeja_aleteo", "Aleteo", 1, 0, 3, .3], ["abejas_visitan", "Visitan comentarios y tareas", 1, 0, 1, 1], ["enjambre", "Enjambre", 0, 0, 600, 100], ["estorninos", "Bandada", 0, 0, 3000, 500], ["luciernagas", "Luciérnagas", 140, 0, 600, 70]] },
  bosque: { t: "Bosque", P: [["viento", "Viento", .35, 0, 2, .2], ["condor", "Cóndor", 1, 0, 1, 1], ["tunel", "Bordes al volar", 1, 0, 1, .25], ["crece_ciclos", "Crecer por años", 1, 0, 1, 1], ["savia", "Savia", 1, 0, 4, .4], ["bruma", "Bruma", .045, 0, .2, .015], ["relieve_luz", "Relieve", 1, 0, 2, .2], ["piso_fractal", "Relieve fractal", 0, 0, 2, .25], ["realista", "Realista", 0, 0, 1, .25], ["follaje", "Follaje", 1, 0, 1, .25], ["hojas_talla", "Tamaño de hojas", 1, .4, 2, .2], ["rugosidad", "Corteza rugosa", 1, 0, 2, .25], ["follaje_todos", "Follaje en todos", 0, 0, 1, 1], ["sombras", "Sombras", 0, 0, 1, .25], ["malla", "Ver triángulos", 0, 0, 1, 1, "sino"]] },
  cielo: { t: "Cielo", P: [["cielo", "Cielo", 0, 0, 1, 1], ["hora", "Hora (-1: ahora)", -1, -1, 24, 1], ["dias", "Días desde hoy", 0, -30, 30, 1], ["tiempo", "Tiempo rápido: horas por segundo", 0, 0, 6, .5], ["via_lactea", "Vía Láctea", 1, 0, 2, 1], ["estrellas_cuadradas", "Estrellas cuadradas", 0, 0, 1, 1, "sino"], ["casas", "Casas", 1, 0, 1, 1, "sino"], ["campo", "Campo magnético de la Tierra", .8, 0, 1.5, .1], ["nubes", "Nubes", .45, 0, 1, .15], ["nubes_modo", "Nubes: 1 vóxel", 1, 0, 1, 1], ["nubes_sombra", "Sombra de nubes", 1, 0, 1, .1], ["nubes_alto", "Altura de las nubes", 46, 42, 60, 2], ["luna_tamano", "Tamaño", 3, 1, 12, 1], ["planetas", "Planetas", 1, 0, 2, .25], ["espiral", "Espiral del Sol", 1, 0, 2, .5], ["realista", "Realista", 0, 0, 1, .25]] },
  cuarto: { t: "Bosque", P: [["hora", "Día o noche", -1, -1, 24, 1, "dia"], ["realista", "Realista", 0, 0, 1, .25], ["cuarto_alto", "Alto en mi cuarto (m)", 5.5, 0, 9, .5], ["follaje", "Cantidad de hojas", 1, 0, 1, .25], ["hojas_talla", "Tamaño de hojas", 1, .4, 2, .2], ["rugosidad", "Corteza rugosa", 1, 0, 2, .25], ["viento", "Viento", .35, 0, 2, .2], ["penumbra", "Oscurecer cuarto", .35, 0, 1, .1], ["bruma", "Bruma", .045, 0, .2, .015], ["malla", "Ver triángulos", 0, 0, 1, 1, "sino"]] },
  oido: { t: "Micrófono", P: [["oido_viento", "Mueve el viento", 1, 0, 2, .2], ["oido_luz", "Mueve la luz", .8, 0, 2, .2], ["oido_animales", "Mueve animales", 1, 0, 2, .2]] },
  sonido: { t: "Sonido", P: [["sonido", "Volumen", 1, 0, 2, .2], ["sonido_tono", "Tono del viento", 0, -2, 2, .5], ["sonido_pajaros", "Pájaros", 1, 0, 4, .5], ["sonido_grillos", "Grillos", 1, 0, 3, .5], ["sonido_eco", "Eco", 1, 0, 3, .5], ["sonido_armonia", "Armonía", .4, 0, 1, .1], ["sonido_cuerda", "Cuerda", .5, 0, 1, .1]] },
  organo: { t: "Órgano", P: [["organo", "Cuál", 0, 0, 6, 1, "lista", ORGANOS], ["organo_corte", "Abierto", 1, 0, 1, .1], ["organo_aviso", "Se mueve cada (segundos)", 8, 0, 20, 2], ["organo_latido", "Latidos", 20, 0, 60, 5], ["organo_tamano", "Largo en metros", 1.1, .3, 3.1, .2], ["organo_texto", "Explicación", 1, 0, 1, 1]] },
  video: { t: "Video", P: [["video_interfaz", "Mostrar controles", 1, 0, 1, 1, "sino"]] },   // FCA 27-dic: «que siempre muestre todo, y si uno quiere desactivar en el video las interfaces, que se pueda hacer aparte, dentro de los ajustes»
};
const MAXSEG = 600, FW = 1200, FH = 900, FUENTE = "px system-ui, 'DejaVu Sans', sans-serif";
const mmss = (s: number) => Math.floor(s / 60) + ":" + ("0" + Math.floor(s % 60)).slice(-2);

/** grabadora: igual que mo_voice.js del módulo (webm, mp4 u ogg, 48 kb/s) */
class Voz {
  private rec: any = null; private corriente: any = null; private trozos: any[] = []; private t0 = 0; private fin: Promise<number> = null; private anulada = false; estado = "pidiendo"; largo = 0;
  constructor() {
    const md = (navigator as any).mediaDevices, MR = (window as any).MediaRecorder; if (!md || !md.getUserMedia || !MR) { this.estado = "sin"; return; }
    md.getUserMedia({ audio: true }).then((s: any) => {
      this.corriente = s; if (this.anulada) { this.soltar(); return; }
      const tipo = ["audio/webm;codecs=opus", "audio/mp4", "audio/ogg;codecs=opus"].filter((t) => MR.isTypeSupported(t))[0];
      this.rec = new MR(s, Object.assign({ audioBitsPerSecond: 48000 }, tipo ? { mimeType: tipo } : {})); this.rec.ondataavailable = (e: any) => { if (e.data.size) this.trozos.push(e.data); };
      this.fin = new Promise((listo) => { this.rec.onstop = () => { this.largo = this.segundos(); this.soltar(); this.estado = "lista"; listo(Math.max(1, Math.round(this.largo))); }; });
      this.t0 = performance.now(); this.rec.start(1000); this.nivel = new Nivel(s); this.estado = "graba";
    }).catch((e: any) => { this.soltar(); this.estado = e && e.name == "NotAllowedError" ? "negado" : "sin"; });
  }
  nivel: Nivel = null;
  private soltar() { if (this.nivel) this.nivel.cerrar(); this.nivel = null; if (this.corriente) this.corriente.getTracks().forEach((t: any) => t.stop()); this.corriente = null; }
  segundos(): number { return this.estado == "graba" ? (performance.now() - this.t0) / 1000 : this.largo; }
  parar() { if (this.rec && this.rec.state != "inactive") this.rec.stop(); }
  cancelar() { this.anulada = true; this.parar(); this.soltar(); }
  datos(): Promise<any> {
    if (!this.fin) { this.cancelar(); return Promise.resolve(null); } this.parar();
    return this.fin.then((secs) => new Promise((si, no) => { const b = new Blob(this.trozos, { type: this.rec.mimeType }); if (!b.size) { si(null); return; } const r = new FileReader(); r.onload = () => si({ kind: "audio", data: r.result, secs }); r.onerror = () => no(r.error); r.readAsDataURL(b); }));
  }
}

/** íconos de línea, en una grilla de 24. Van siempre con su palabra debajo (FCA 26-dic: «que no sean solo texto, que sean iconos») */
const IC: any = {
  traer: "M12 3v11M7.5 9.500l4.500 4.500 4.500-4.500M5 19.500h14", sonar: "M7 4.5l12 7.5-12 7.5z", pausa: "M8 5v14M16 5v14", antes: "M15 5l-7 7 7 7", despues: "M9 5l7 7-7 7", 
  juntos: "M2 12a5 5 0 1 0 10 0a5 5 0 1 0-10 0zM12 12a5 5 0 1 0 10 0a5 5 0 1 0-10 0zM7 11v2M17 11v2",
  nave: "M3 17V9l5-4h8l5 4v8zM3 9h18M8 5v12M16 5v12M7 20h10", personas: "M9 4a3 3 0 1 0 0 6 3 3 0 0 0 0-6zM3 20v-2a6 6 0 0 1 12 0v2M16 5a3 3 0 0 1 0 5.500M18 14a5 5 0 0 1 3 4.500V20",
  planeta: "M12 3.500a8.500 8.500 0 1 0 0 17 8.500 8.500 0 0 0 0-17zM3.800 10c3 1.500 5 .5 6.500 2s-.5 3.500 1 5 3 1 3 3M12 3.700c-.5 2 1 3 3 3s3 2 5 2.500",
  aguila: "M2.5 8c3.5-.5 6.5 1 8.5 4l1 2 1-2c2-3 5-4.5 8.5-4-1.500 4-4.500 6.500-8 7l-1.500 4-1.500-4c-3.500-.5-6.500-3-8-7z",
  todo: "M12 21v-7M12 14c-5 0-8-2-8-5.5 0-3 2.5-4.5 4-4.5 1-1.5 2.5-2 4-2s3 .5 4 2c1.5 0 4 1.5 4 4.5 0 3.5-3 5.5-8 5.5M8 21h8", abeja: "M12 9c2.5 0 3.5 2.5 3.5 5.5S14 21 12 21s-3.5-3.5-3.5-6.5S9.5 9 12 9zM8.7 13h6.6M8.7 17h6.6M12 9c-2-4-8-6-9-3s4 5 8 5M12 9c2-4 8-6 9-3s-4 5-8 5",
  comentar: "M4 4h16v12h-9l-5 4v-4H4zM8 8.5h8M8 12h5", grabar: "M3 7h11v10H3zM14 11l7-4v10l-7-4z", "mi-cuarto": "M4 11l8-7 8 7v9H4zM10 20v-5h4v5", "al-bosque": "M12 3a5.5 5.5 0 0 0-2 10.6h4A5.5 5.5 0 0 0 12 3zM12 9v12", hablar: "M4 5h16v11h-8l-5 4v-4H4zM8 10.5h.01M12 10.5h.01M16 10.5h.01", oir: "M12 3a3 3 0 0 0-3 3v5a3 3 0 0 0 6 0V6a3 3 0 0 0-3-3zM6 11a6 6 0 0 0 12 0M12 17v4", sonido: "M4 9.5v5h3.5L12 18.5v-13L7.5 9.5zM15.5 9a4 4 0 0 1 0 6M18 6.5a8 8 0 0 1 0 11", fondo: "M12 3a9 9 0 1 0 0 18zM12 3a9 9 0 0 1 0 18", ajustar: "M12 4a8 8 0 1 0 .01 0M12 12V6.5", "p-mas": "M12 5v14M5 12h14", "p-menos": "M5 12h14", codigo: "M8 7l-5 5 5 5M16 7l5 5-5 5M13.5 5l-3 14", salir: "M14 4H5v16h9M10 12h11M17 8l4 4-4 4", otro: "M4 11a8 8 0 0 1 14-4l2 2M20 4v5h-5M20 13a8 8 0 0 1-14 4l-2-2M4 20v-5h5",
  astros: "M12 3l1.800 5.200L19 10l-5.200 1.800L12 17l-1.800-5.200L5 10l5.200-1.800zM19 16v4M17 18h4M5 3v3M3.500 4.500h3", editar: "M4 20l1-5L16 4l4 4L9 19zM14 6l4 4", mover: "M12 3v18M3 12h18M9 6l3-3 3 3M9 18l3 3 3-3M6 9l-3 3 3 3M18 9l3 3-3 3", deshacer: "M9 5L4 10l5 5M4 10h10a6 6 0 0 1 0 12h-3", escanear: "M4 8V4h4M16 4h4v4M20 16v4h-4M8 20H4v-4M4 12h16", guardar: "M12 3v11M7.5 10l4.5 4.5 4.5-4.5M4 16v4h16v-4", vistas: "M2 12c3-5 6.500-7 10-7s7 2 10 7c-3 5-6.500 7-10 7s-7-2-10-7M12 9a3 3 0 1 1 0 6a3 3 0 1 1 0-6", leer: "M12 6c-2-1.5-5-2-9-2v14c4 0 7 .5 9 2 2-1.5 5-2 9-2V4c-4 0-7 .5-9 2zM12 6v14", enviar: "M3 11l18-8-7 18-3.5-7.5zM10.5 13.5L21 3", borrar: "M5 7h14M9 7V4h6v3M7 7l1 13h8l1-13", cancelar: "M6 6l12 12M18 6L6 18", terminar: "M6 6h12v12H6z", tirar: "M6 6l12 12M18 6L6 18", "g-no": "M6 6l12 12M18 6L6 18", "g:0": "M12 5v14M5 12h14", quedarme: "M4 12.5l5 5L20 6.5", "si-salir": "M14 4H5v16h9M10 12h11M17 8l4 4-4 4",
};
/** cada botón con su color (FCA #212). «Terminar» brilla; «Descartar» es rojo y va lejos de él */
const TONO: any = { juntos: "#9dffb0", personas: "#ffd9b0", traer: "#8dff6a", todo: "#8ff0d8", abeja: "#ffc93c", aguila: "#6fc3ff", planeta: "#5b8cff", vista: "#9ad0ff", vistas: "#9ad0ff", comentar: "#ff9d5c", grabar: "#ff5a7a", terminar: "#5dff9b", tirar: "#ff2a2a", enviar: "#5dff9b", cancelar: "#ff2a2a", borrar: "#ffb03a", codigo: "#b98cff", ajustar: "#c9d3dc", hablar: "#ff8ad8", oir: "#4fe0e8", sonido: "#a5e65a", nave: "#7df0ff", "mi-cuarto": "#e0b088", salir: "#ff7a6b", leer: "#fff0a8" };
function icono(c: any, id: string, x: number, y: number, lado: number, color: string): boolean { const t = IC[id]; if (!t) return false; c.save(); c.translate(x - lado / 2, y - lado / 2); c.scale(lado / 24, lado / 24); c.lineWidth = 1.9; c.lineCap = c.lineJoin = "round"; c.strokeStyle = color; c.stroke(new Path2D(t)); c.restore(); return true; }

/** una fila de botones (o un texto) en un plano del mundo */
class Fila {
  malla: any; cajas: any[] = []; private cv = document.createElement("canvas"); private tex: any; private clave = "";
  constructor(private metros: number, private iconos = false) {
    this.tex = rotulo(this.cv);
    this.malla = new THREE.Mesh(new THREE.PlaneBufferGeometry(1, 1), deRotulo(new THREE.MeshBasicMaterial({ map: this.tex, transparent: true, depthTest: false, depthWrite: false, side: THREE.DoubleSide }))); this.malla.renderOrder = 22; this.malla.frustumCulled = false;
  }
  /** B: [{ id, t, on, rojo }]; `sobre` = id apuntado */
  pintar(B: any[], sobre: any[]) {
    const k = JSON.stringify([B, sobre]); if (k == this.clave) return; this.clave = k;
    const c = this.cv.getContext("2d"), alta = this.iconos && B.some((b) => IC[b.ic || b.id]), H = alta ? 184 : 132, f = "600 " + (alta ? 42 : 46) + FUENTE; c.font = f; let x = 10; this.cajas = B.map((b) => { const w = Math.ceil(c.measureText(b.t).width) + (!b.id ? 40 : alta ? 52 : 76), q = { id: b.id, x, w }; x += w + 14; return q; });
    this.cv.width = x - 4; this.cv.height = H; const W = this.cv.width; c.textBaseline = "middle";
    B.forEach((b, i) => {
      const q = this.cajas[i], y = 10, h = H - 20, r = b.id ? Math.min(h / 2, 62) : 18, ap = b.id && sobre.indexOf(b.id) >= 0; c.beginPath(); c.moveTo(q.x + r, y); c.arcTo(q.x + q.w, y, q.x + q.w, y + h, r); c.arcTo(q.x + q.w, y + h, q.x, y + h, r); c.arcTo(q.x, y + h, q.x, y, r); c.arcTo(q.x, y, q.x + q.w, y, r); c.closePath();
      c.fillStyle = b.on ? "#e8f7c8" : ap ? "#1f4a47" : "#0b151b"; c.fill(); if (b.id) { c.lineWidth = ap ? 8 : 5; c.strokeStyle = TONO[b.id] || (ap ? "#8ff0d8" : "#2f5a58"); c.stroke(); }
      c.font = f; c.fillStyle = b.on ? "#10200a" : b.rojo ? "#ffb3a4" : "#eef9f6"; const ic = alta && icono(c, b.ic || b.id, q.x + q.w / 2, H * .37, 76, c.fillStyle); c.fillText(b.t, q.x + (q.w - c.measureText(b.t).width) / 2, ic ? H * .74 : H / 2 + 2);
    });
    this.medir(); this.tex.needsUpdate = true;
  }
  medir() { this.malla.scale.set(this.metros * this.cv.width / 1000, this.metros * this.cv.height / 1000, 1); }
  en(uv: any): string { const x = uv.x * this.cv.width, q = this.cajas.filter((c) => c.id && x >= c.x && x <= c.x + c.w)[0]; return q ? q.id : ""; }
}

/** los mismos botones en círculo, alrededor de la muñeca (FCA 26-dic: «en círculo», «no ser tan cuadrados»). Lo que no es botón (id "") va escrito en el centro */
class Aro {
  malla: any; cajas: any[] = []; private cv = document.createElement("canvas"); private tex: any; private clave = "";
  constructor(private metros: number) {
    this.cv.width = this.cv.height = 1000; this.tex = rotulo(this.cv);
    this.malla = new THREE.Mesh(new THREE.PlaneBufferGeometry(1, 1), deRotulo(new THREE.MeshBasicMaterial({ map: this.tex, transparent: true, depthTest: false, depthWrite: false, side: THREE.DoubleSide }))); this.malla.renderOrder = 23; this.malla.frustumCulled = false; this.malla.visible = false;
  }
  tam(k: number) { this.malla.scale.set(this.metros * k, this.metros * k, 1); }
  pintar(L: any[], sobre: any[]) {
    const k = JSON.stringify([L, sobre]); if (k == this.clave) return; this.clave = k; const c = this.cv.getContext("2d"), B = L.filter((b) => b.id), n = Math.max(B.length, 5), R = 365, r = Math.min(128, R * Math.sin(Math.PI / n) * .94);
    c.clearRect(0, 0, 1000, 1000); c.textAlign = "center"; c.textBaseline = "middle"; c.lineWidth = 2; c.strokeStyle = "rgba(143,240,216,.35)"; c.beginPath(); c.arc(500, 500, R, 0, 7); c.stroke();
    const texto = (t: string, x: number, y: number, ancho: number, px: number) => { const P: string[] = []; for (const w of t.split(" ")) if (P.length && (P[P.length - 1] + " " + w).length <= 9) P[P.length - 1] += " " + w; else P.push(w); do c.font = "600 " + px + FUENTE; while (P.some((q) => c.measureText(q).width > ancho) && --px > 18); P.forEach((q, i) => c.fillText(q, x, y + (i - (P.length - 1) / 2) * px * 1.12)); };
    this.cajas = B.map((b, i) => { const a = -Math.PI / 2 + i * 2 * Math.PI / B.length; return { id: b.id, x: 500 + R * Math.cos(a), y: 500 + R * Math.sin(a), r }; });
    B.forEach((b, i) => { const q = this.cajas[i], ap = sobre.indexOf(b.id) >= 0; c.beginPath(); c.arc(q.x, q.y, r - 4, 0, 7); c.fillStyle = b.on ? "#e8f7c8" : ap ? "#1f4a47" : "rgba(11,21,27,.92)"; c.fill(); const to = TONO[b.id] || "#2f5a58"; c.save(); if (b.brilla) { c.shadowColor = to; c.shadowBlur = 34; } c.lineWidth = ap ? 14 : b.brilla ? 12 : 8; c.strokeStyle = to; c.stroke(); if (b.brilla) c.stroke(); c.restore(); c.fillStyle = b.on ? "#10200a" : "#eef9f6"; const ic = icono(c, b.ic || b.id, q.x, q.y - r * .30, r * .78, b.on ? "#10200a" : TONO[b.id] || "#eef9f6"); c.fillStyle = b.on ? "#10200a" : b.rojo ? "#ffb3a4" : "#eef9f6"; texto(b.t, q.x, q.y + (ic ? r * .42 : 0), r * (ic ? 1.6 : 1.66), ic ? 44 : 50); });
    const m = L.filter((b) => !b.id)[0]; if (m) { c.beginPath(); c.arc(500, 500, B.length ? R - r - 12 : 330, 0, 7); c.fillStyle = "rgba(11,21,27,.92)"; c.fill(); c.fillStyle = m.rojo ? "#ffb3a4" : "#eef9f6"; texto(m.t, 500, 500, B.length ? (R - r) * 1.5 : 520, B.length ? 46 : 60); }
    this.tex.needsUpdate = true;
  }
  en(uv: any): string { const x = uv.x * 1000, y = (1 - uv.y) * 1000, q = this.cajas.filter((c) => Math.hypot(c.x - x, c.y - y) <= c.r)[0]; return q ? q.id : ""; }
}

/** los animales: la geometría está en bosque3d-animales.ts; acá, cómo se dibujan (nube ↔ cuerpo, aleteo con la punta que se demora) */
const AV = `attribute vec3 nube,c;attribute float ala,ge,f;uniform float t,forma,bate,tarde,luz,px;varying vec3 v;void main(){float a=t*.7+f*6.28;vec3 n=nube+.07*vec3(sin(a*2.+f*9.),cos(a*1.7+f*23.),sin(a*1.3+f*41.));vec3 q=position;float w=sign(ala)*(bate+tarde*abs(q.x)),s=sin(w),k=cos(w);if(ala!=0.)q=vec3(q.x*k-(q.y-.03)*s,.03+q.x*s+(q.y-.03)*k,q.z);float m=clamp(forma*1.5-ge*.5,0.,1.);vec4 e=modelViewMatrix*vec4(mix(n,q,m*m*(3.-2.*m)),1.);v=c*luz*(.55+.45*sin(t*3.+f*30.))*(ES)*clamp(1.7/-e.z,.07,1.);gl_PointSize=clamp(px*9./-e.z,1.5,7.);gl_Position=projectionMatrix*e;}`;
const AF = `varying vec3 v;void main(){gl_FragColor=vec4(v,1.);}`;
const AP = `varying vec3 v;void main(){float r=length(gl_PointCoord-.5)*2.;gl_FragColor=vec4(v*(1.-smoothstep(.3,1.,r)),1.);}`;
const deAbeja = (U: any, fs: string, es: string) => new THREE.ShaderMaterial({ transparent: true, depthTest: false, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: U, vertexShader: AV.replace("ES", es), fragmentShader: fs });
/** uno de cada, para compilarlos antes de entrar */
export const materialesAbeja = (px: any) => [AF, AP].map((fs, i) => deAbeja({ t: { value: 0 }, forma: { value: 0 }, bate: { value: 0 }, tarde: { value: 0 }, luz: { value: 0 }, px }, fs, i ? "1.1-.45*forma" : ".30+.45*forma"));
export class BosqueVR {
  private G: any = new THREE.Group(); private mesa = new Fila(.30, true); private pie = new Fila(.80, true); private bajo = new Fila(.55, true); private enj: any = new THREE.Group(); private arriba = new Fila(.80); private foto: any = null; private marco: any = null; private abejas: any[] = []; private rot: any = null;
  private rumbo: number = null; private sobre: any[] = [null, null]; private pagina: any = null; private consulta = 0;
  private com: any = null; private pedirFoto = false; private aviso: any = null; private camFoto = new THREE.PerspectiveCamera(70, FW / FH, .05, 1000); private rayo3 = new THREE.Raycaster(); private codigo: Codigo = null; private cine: Cine = null; private luz = new Fila(.80); private hubo = false; private saliendo = 0; private elige: any = null; private usado = false;

  /** el aro de la muñeca, siempre en la izquierda (FCA 26-dic: «si miro mi mano izquierda, automáticamente aparece el disco»); `abre` 0..1 */
  private aro = new Aro(.25); private mano = 1; private abre = 0; private mirando = 0; private alza = 0; private dedo: any[] = [null, null];
  /** tocar un botón con la mano (o la punta del control): acciona al llegar, una sola vez; para repetir hay que sacar la mano */
  private dedos(vr: any) {
    vr.rayos().forEach((q: any, i: number) => {
      let id = "", cerca = false; if (q) for (const f of [this.aro, this.bajo, this.mesa] as any[]) { const m = f.malla; if (!m.visible || (f == this.aro && this.tiene(i))) continue; m.updateMatrixWorld(true); const z0 = vr.mano(i), l = m.worldToLocal(z0 ? z0.punta : q.de.clone()), z = Math.abs(l.z), x = f.en({ x: l.x + .5, y: l.y + .5 }); if (Math.abs(l.x) > .5 || Math.abs(l.y) > .5) continue; if (z < .06) cerca = true; if (z < .025 && x) { id = x; break; } }
      if (!cerca) this.dedo[i] = null; else if (id && !this.dedo[i]) { this.dedo[i] = id; vr.pulso(i); this.hacer(id); }
    });
  }
  private sola = false; private guia: any = null;
  /** ¿la mano `i` es la que sostiene el disco? (si es la única, el disco queda quieto y ella misma elige) */
  private tiene(i: number): boolean { return i == this.mano && !this.sola; }
  /** el disco sale en la mano que se levante y se mire (FCA 26-dic, #164 y #175) */
  private muneca(vr: any, L: any[], ids: any[], p: any, d: any, dt: number) {
    const Q = vr.rayos(), m = this.aro.malla, h = new THREE.Vector3(), donde = (i: number) => { const z = vr.mano(i); return z ? z.muneca.lerp(z.punta, .35) : Q[i].de.clone().addScaledVector(Q[i].hacia, -.06); };
    if (!this.abre && L.length) for (const i of [1, 0]) { if (!Q[i]) continue; const otra = !!Q[1 - i], z = vr.mano(i), v = donde(i).sub(p); if (v.length() > .7 || v.angleTo(d) > .5) continue; if (z ? z.palma.dot(v.clone().normalize()) > -.5 : (i == 0 || !otra) && Q[i].hacia.angleTo(d) < .6) continue; this.mano = i; this.sola = !otra; break; }   // apuntar no abre (ahí se ve el dorso): hay que girar la palma, o el control, hacia uno
    const q = Q[this.mano]; let ve = false; if (this.sola && this.abre >= 1 && L.length) { const v = m.position.clone().sub(p); ve = v.length() < 1.1 && v.angleTo(d) < .8; h.copy(m.position); }
    else if (q && L.length) { h.copy(donde(this.mano)); const v = h.clone().sub(p), l = v.length(), a = v.angleTo(d), otra = this.sobre[1 - this.mano]; ve = l < (this.abre ? .85 : .7) && (a < (this.abre ? .72 : .50) || !!(otra && otra.aro)); if (!this.abre && ve) { const z = vr.mano(this.mano); ve = z ? z.palma.dot(v.normalize()) <= -.5 : (this.mano == 1 && !this.sola) || q.hacia.angleTo(d) >= .6; } }
    if (ve && this.guia) { if (this.aviso == this.guia) this.aviso = null; this.guia = null; } this.mirando = ve ? this.mirando + dt : 0; const meta = ve && (this.abre > 0 || this.mirando > .06) ? 1 : 0; this.abre = meta ? Math.min(1, this.abre + dt * 6) : ve ? this.abre : Math.max(0, this.abre - dt * 8); m.visible = this.abre > 0 && (!!q || this.sola); if (!m.visible) { this.abre = 0; return; }
    if (L.length) this.aro.pintar(L, ids); this.aro.tam(.4 + .6 * this.abre); if (ve && !(this.sola && this.abre >= 1)) { const n = p.clone().sub(h).normalize(); h.addScaledVector(n, .03); if (this.abre < .3) m.position.copy(h); else m.position.lerp(h, 1 - Math.exp(-dt * 14)); } m.lookAt(p);
  }
  /** hay letras delante: la imagen no se empobrece mientras tanto */
  get leyendo(): boolean { return !!this.com || this.abre > 0 || this.codigo.malla.visible || this.bajo.malla.visible; }
  private alto: any = null;
  /** B = el efecto bosque3d */
  private son = new Sonido(); private oido = new OidoBosque((t) => this.decir(t)); private perilla: any = null; private senalado = "sonido"; private oidoT = 0;
  private hablaOk = 0; private habla = new Habla((f) => this.orden(f), (t) => this.decir(t), (t) => (window as any).moSalidaVR.avisar(t));
  /** hace lo que se entendió. Nada de acá publica ni envía */
  private orden(frase: string) {
    const B = this.B, corta = frase.length > 40 ? frase.slice(0, 38) + "…" : frase, o = entender(frase, B.T.filter((t: any) => t.A && t.d).map((t: any) => ({ n: t.d.nombre, o: t }))), ya = (t: string) => this.decir("«" + corta + "» · " + t, 4500);
    if (!o) { ya("no sé hacer eso"); return; }
    if (o.q == "ir") { if (B.plantado) { ya("en tu cuarto no se viaja"); return; } B.quiere = o.o; ya("vamos"); }
    else if (o.q == "pon") {
      let x: any[] = null; for (const g of [B.plantado ? "cuarto" : "bosque", "sonido"]) x = x || PERILLAS[g].P.filter((q: any[]) => q[0] == o.de)[0]; if (!x) { ya("acá no se puede"); return; }
      const v = Math.round(Math.max(x[3], Math.min(x[4], this.valor(x) + o.v * x[5])) * 1000) / 1000; B.ajuste[x[0]] = v; if (/^sonido/.test(o.de) && v > x[3] && !this.son.prendido) this.son.cambiar(); ya(x[1] + " " + ("" + Math.round(v * 100) / 100).replace(".", ","));
    }
    else if (o.q == "nada") { B.ajuste = {}; ya("como estaba"); }
    else if (o.q == "callar" || o.q == "sonar") { if (this.son.prendido != (o.q == "sonar")) this.son.cambiar(); ya(o.q == "sonar" ? "con sonido" : "sin sonido"); }
    else if (o.q == "mi-cuarto") { const v = (window as any).moSalidaVR; if (v.real) ya("ya estás ahí"); else if (!v.hayCuarto) ya("este casco no lo permite"); else ya("tocá «Mi cuarto» en el disco"); }
    else if (o.q == "ayuda") this.decir("Decí: más viento · sin bruma · ir a un árbol · abeja · comentar", 8000);
    else if ((o.q == "comentar" || o.q == "grabar" || o.q == "codigo") && !this.pagina) ya("hay que iniciar sesión");
    else if (o.q == "grabar" && !Cine.puede()) ya("este casco no graba");
    else if (o.q == "salir" || o.q == "comentar" || o.q == "grabar") { this.aviso = null; this.hacer(o.q); }
    else { this.hacer(o.q); ya("listo"); }
  }
  private grupo(): any { const g = this.perilla.g; return PERILLAS[g == "bosque" && this.B.plantado ? "cuarto" : g]; }
  private valor(x: any[]): number { return Math.max(x[3], Math.min(x[4], this.B.num(x[0], x[2]))); }
  /** los botones del disco mientras se ajusta */
  private perillas(): any[] {
    const q = this.perilla, G = this.grupo(), di = (x: any[]) => x[6] == "lista" ? x[7][Math.round(this.valor(x))] : x[6] == "dia" ? (this.valor(x) < 0 ? "como está" : this.valor(x) > 6 && this.valor(x) < 20 ? "día" : "noche") : x[6] ? (this.valor(x) > .5 ? "sí" : "no") : ("" + Math.round(this.valor(x) * 100) / 100).replace(".", ",");
    if (q.p >= 0) { const x = G.P[q.p], v = this.valor(x); if (x[6] == "dia") return [{ id: "", t: x[1] + ": " + di(x) }, { id: "p-mas", t: "Día", on: di(x) == "día" }, { id: "p-menos", t: "Noche", on: di(x) == "noche" }, { id: "p-atras", ic: "antes", t: "Volver" }]; if (x[6] && x[6] != "lista") return [{ id: "", t: x[1] + ": " + di(x) }, { id: "p-mas", t: "Sí", on: v > .5 }, { id: "p-menos", t: "No", on: v <= .5 }, { id: "p-atras", ic: "antes", t: "Volver" }]; return [{ id: "", t: x[1] + " " + di(x) }, { id: "p-mas", t: v >= x[4] - 1e-6 ? "Tope" : "Más", on: true }, { id: "p-menos", t: v <= x[3] + 1e-6 ? "Tope" : "Menos", on: true }, { id: "p-atras", ic: "antes", t: "Volver" }]; }
    return [{ id: "", t: G.t } as any].concat(G.P.map((x: any[], i: number) => ({ id: "p:" + i, ic: "ajustar", t: x[1] })), [{ id: "p-otro", ic: "otro", t: "Otro grupo" }], Object.keys(this.B.ajuste).length ? [{ id: "p-nada", ic: "borrar", t: "Como estaba" }] : [], [{ id: "p-cerrar", ic: "cancelar", t: "Cerrar" }]);
  }
  private girar(id: string) {
    const q = this.perilla, B = this.B, vr = (window as any).moSalidaVR; if (!q) return;
    if (id == "p-cerrar") this.perilla = null; else if (id == "p-nada") { B.ajuste = {}; vr.avisar("ajuste ninguno"); }
    else if (id == "p-otro") { const K = B.plantado ? ["sonido", "bosque", "organo", "animal", "oido", "video"] : ["sonido", "bosque", "cielo", "animal", "organo", "oido", "video"].concat(B.vuela.va ? ["vuelo"] : []); q.g = K[(K.indexOf(q.g) + 1) % K.length]; q.p = -1; } else if (id == "p-atras") { q.p = -1; if (q.movio) vr.avisar("ajuste " + Object.keys(B.ajuste).map((k) => k + "=" + B.ajuste[k]).join(" ")); q.movio = false; }
    else if (id == "p-mas" || id == "p-menos") { const x = this.grupo().P[q.p]; if (!x) return; const v = x[6] == "dia" ? (id == "p-mas" ? 14 : 23) : this.valor(x) + (id == "p-mas" ? 1 : -1) * x[5]; B.ajuste[x[0]] = Math.round(Math.max(x[3], Math.min(x[4], v)) * 1000) / 1000; q.movio = true; } else q.p = +id.slice(2);
  }
  brota: Brota; transito: Transito; vistas: Vistas;
  constructor(private B: any) { this.vistas = new Vistas(B); this.transito = new Transito(B); this.G.add(this.transito.ficha); this.brota = new Brota(B, new Fila(.62)); this.mando = new Mando(B); this.G.add(this.mesa.malla); this.G.add(this.aro.malla); this.G.add(this.bajo.malla); this.bajo.malla.visible = false; this.G.add(this.pie.malla); this.pie.malla.visible = false; this.G.add(this.arriba.malla); this.arriba.malla.visible = false; this.codigo = new Codigo(B); this.G.add(this.codigo.malla); this.luz.malla.visible = false; this.G.add(this.luz.malla); this.G.add(this.oido.marca); }

  /** ¿el servidor deja comentar a esta persona? Se pregunta una vez, sólo donde hay casco */
  private preguntar(vr: any) {
    if (this.consulta) return; this.consulta = 1; if (window.location.search.indexOf("vr_boton=auto") < 0) return;
    pagina().then((p) => { if (p) { this.pagina = p; if (vr.pedirMicrofono) vr.pedirMicrofono(); } });   // null = no puede comentar: no se ofrece
  }
  /** hay algo abierto que la persona está leyendo o por mandar */
  ocupado(): boolean { return !!this.com; }
  /** cada cuadro, también fuera del casco (barato): deja lista la pregunta y suelta todo al salir */
  siempre(vr: any, dentro: boolean) {
    if (vr && vr.casco) { this.preguntar(vr); if (!dentro) this.adelanta(); }
    if (!dentro && this.hubo) { this.hubo = false; this.dejarEditar(); this.brota.soltar(); this.transito.soltar(); this.son.callar(); this.habla.salir(); this.hablaOk = 0; this.B.quiere = null; this.oido.apagar(); this.B.oye.viento = this.B.oye.luz = 0; this.perilla = null; this.B.ajuste = {}; this.senalado = "sonido"; this.bajo.malla.visible = false; this.saliendo = 0; this.elige = null; this.abre = 0; this.mano = 1; this.sola = false; this.dedo = [null, null]; this.aro.malla.visible = false; this.codigo.prendido = false; this.salvar(); this.luz.malla.visible = false; this.cerrarComentario(); this.aviso = null; if (this.G.parent) { this.G.parent.remove(this.enj); this.G.parent.remove(this.G); } this.rumbo = null; this.sobre = [null, null]; }
  }

  // ------------------------------------------------------------ gatillo y rayos
  /** ¿el rayo de la mano `i` toca algo de esta interfaz? */
  /** los controles de la obra que corre en la ficha abierta */ mando: Mando;
  /** el animal que se señalaba al apretar el gatillo */ private marcado: any[] = [null, null]; private apreto = [false, false];
  private marcar(vr: any) { for (const i of [0, 1]) { const a = !!vr.apretado[i], s = this.sobre[i]; if (a && !this.apreto[i]) this.marcado[i] = s && (s.abeja || s.condor) ? s : null; this.apreto[i] = a; } }
  rayo(vr: any, i: number, q: any): boolean {
    if (this.edita) this.edita.soltarRayo(i);
    this.tiro[i] = { de: q.de.clone(), hacia: q.hacia.clone() }; this.sobre[i] = null; if (!this.G.parent) return false; this.conmigo(vr); this.rayo3.set(q.de, q.hacia);
    const toca = (m: any) => m && m.visible ? this.rayo3.intersectObject(m)[0] : null;
    if (this.aro.malla.visible && !this.com) { if (this.tiene(i)) { vr.largo(i, .02, false); return true; } const u = toca(this.aro.malla); if (u && Math.hypot(u.uv.x - .5, u.uv.y - .5) < .5) { this.sobre[i] = { id: this.aro.en(u.uv), aro: true }; vr.largo(i, u.distance, !!this.sobre[i].id); return true; } }
    const fila = this.com ? this.pie : toca(this.bajo.malla) ? this.bajo : this.mesa, a = toca(fila.malla), e = this.com && toca(this.arriba.malla);
    // la fila va delante de la vista: no tapa lo que se está mirando y señalando a la vez, y entre botones el rayo sigue de largo
    const c = this.B.cam, frente = new THREE.Vector3(0, 0, -1).applyQuaternion(c.quaternion), fijo = !this.com && this.abejas.some((b) => { const v = b.o.position.clone().sub(c.position); return v.length() < LEJOS && v.angleTo(frente) < .15 && b.o.position.clone().sub(q.de).angleTo(q.hacia) < .10; });
    if (a && (this.com || (!fijo && fila.en(a.uv)))) { this.sobre[i] = { id: fila.en(a.uv) }; vr.largo(i, a.distance, !!this.sobre[i].id); return true; }
    if (e) { this.sobre[i] = { id: this.arriba.en(e.uv) }; vr.largo(i, e.distance, !!this.sobre[i].id); return true; }
    if (this.edita && !this.com) { vr.largo(i, this.edita.apuntar(i, q), true); return true; }
    if (this.orienta()) { this.hacia[i] = q.hacia.clone(); vr.largo(i, 12, true); return true; }
    const f = this.com && toca(this.foto); if (f) { this.sobre[i] = { uv: f.uv }; vr.largo(i, f.distance, true); return true; }
    if (this.com) { vr.largo(i, 3, false); return true; }
    const ob = this.codigo.prendido ? null : this.mando.rayo(this.rayo3); if (ob) { this.sobre[i] = ob; vr.largo(i, ob.l, ob.k !== ""); return true; }
    const co = toca(this.codigo.malla), ci = co && this.codigo.en(co.uv); if (co && this.codigo.cajas.length) { this.sobre[i] = { panel: true, parte: ci }; vr.largo(i, co.distance, !!ci); return true; }
    const bf = toca(this.brota.fila.malla), bi = bf && this.brota.fila.en(bf.uv), bd = bi ? null : this.brota.rayo(this.rayo3); if (bi || bd) { this.sobre[i] = bi ? { id: bi } : { brota: true, u: bd.u }; vr.largo(i, bi ? bf.distance : bd.l, true); return true; }
    { const v = !this.codigo.prendido && this.transito.ventanas.rayo(this.rayo3, i); if (v) { this.sobre[i] = v; vr.largo(i, v.l, !!v.parte); return true; } }
    { const T = this.transito, f = T.fijo && !this.codigo.prendido && toca(T.ficha); if (f) { this.sobre[i] = { astro: T.fijo, parte: T.en(f.uv) }; vr.largo(i, f.distance, true); return true; } }   // los botones de la ficha: un día más, un día menos
    if (this.transito.fijo && !this.codigo.prendido && this.transito.apuntar(q.hacia) == this.transito.fijo) { this.sobre[i] = { astro: this.transito.fijo }; vr.largo(i, 12, true); return true; }   // con un planeta fijo, un animal que cruza no se lo roba
    const re = this.B.astros && this.B.astros.va; let m = .10, k: any = null; if (!re) for (const b of this.abejas) { const v = b.o.position.clone().sub(q.de), g = v.length() > LEJOS ? 9 : v.angleTo(q.hacia); if (g < Math.max(m, .16 / v.length())) { m = Math.min(m, g); k = b; } }
    const fl = this.B.flores.length ? this.B.florEn(q) : null; if (k && fl && fl.g < k.o.position.clone().sub(q.de).angleTo(q.hacia)) k = null;   // el que ronda una flor no le tapa el comentario
    if (k && !this.codigo.prendido && this.B.florDicha(q)) { const v = k.o.position.clone().sub(q.de); if (v.angleTo(q.hacia) > .07 / v.length()) return false; }   // señalar el nombre de la flor es señalar la flor: la abeja posada ahí no se lo lleva, salvo que se la señale justo a ella
    for (const x of this.B.condores) { const c = x.malla; if (k && c && c.visible && !this.codigo.prendido && this.B.num("aguila", 0) > .5) { const g = c.position.clone().sub(q.de).angleTo(q.hacia); if (g < .05 && g < k.o.position.clone().sub(q.de).angleTo(q.hacia)) k = null; } }   // se apunta al cóndor: el animal que le pasa por delante no se lo lleva
    if (k) { this.sobre[i] = { abeja: k }; vr.largo(i, k.o.position.distanceTo(q.de), true); return true; }
    if (fl && !this.codigo.prendido) return false;   // ni el cóndor ni un planeta que están detrás: la flor se elige en `apuntar` del bosque
    const as = this.codigo.prendido ? "" : this.transito.apuntar(q.hacia), ga = as ? this.transito.mundo(this.transito.lista().find((o: any) => o.n == as).dir).angleTo(q.hacia) : 9;
    let cm: any = null, gm = .07; if (!this.codigo.prendido && this.B.num("aguila", 0) > .5) for (const x of this.B.condores) if (x.malla && x.malla.visible) { const g = x.malla.position.clone().sub(q.de).angleTo(q.hacia); if (g < gm) { gm = g; cm = x; } }
    if (cm) { const v = cm.malla.position.clone().sub(q.de); if (gm < ga) { this.sobre[i] = { condor: cm }; vr.largo(i, v.length(), true); return true; } }   // el cóndor que pasa cerca no le roba el lugar al planeta que se está señalando
    if (as) { this.sobre[i] = { astro: as }; vr.largo(i, 12, true); return true; } return false;
  }
  /** la palanca acerca el planeta fijo mientras se lo señala; si no, se camina como siempre */
  acercar(v: number): boolean { return this.transito.ventanas.acercar(v) || !this.com && !this.edita && this.sobre.some((s: any) => s && s.mando && this.mando.acercar(v, s)) || !this.com && !this.edita && this.sobre.some((s: any) => s && s.astro && this.transito.acercar(s.astro, v)); }
  /** gatillo de la mano `i`; true = era para esta interfaz (no se salta ni se abre nada más) */
  tocar(i: number): boolean {
    const vu = this.marcado[i]; this.marcado[i] = null; if (this.dedo[i]) return true;   // esa mano ya está tocando un botón
    let s = this.sobre[i]; if (vu && !this.com && !this.edita && !(s && (s.id || s.aro || s.parte || s.ventana)) && !(this.aro.malla.visible && this.tiene(i))) s = vu;   // el gatillo actúa al soltarlo, y lo que vuela ya se corrió: vale lo que se señalaba al apretar
    if (this.com) { if (s && s.id) this.hacer(s.id); return true; }
    if (this.aro.malla.visible && (this.tiene(i) || (s && s.aro))) { if (!this.tiene(i) && s && s.id) this.hacer(s.id); return true; }
    if (this.edita) { if (s && s.id) this.hacer(s.id); else this.edita.gatillo(i); return true; }
    if (this.orienta() && !(s && s.id)) { const R = this.B.astros, q = R.senales(this.transito.lista())[R.con], v = (window as any).moSalidaVR; if (!q || !this.hacia[i]) return true; const e = R.orientar(q, this.hacia[i], v.cuartos); if (e) { this.decir(e, 8000); return true; } R.con = -1; this.decir(R.informe, 12000); return true; }
    if (this.codigo.prendido && s && s.panel) { this.codigo.elegir(s.parte); return true; } if (this.codigo.prendido && s && s.abeja) { this.codigo.fijar(s.abeja); return true; }
    if (this.codigo.prendido && !(s && s.id)) { if (this.codigo.fijarLoSenalado()) return true; if (!this.codigo.fu) this.codigo.completo = !this.codigo.completo; return true; }
    if (!s) { const r = this.B.piezaAp[i] || this.B.apuntado[i] ? null : this.tiro[i], e = r && this.B.deGrupo(r.de, r.hacia, .02); if (!e) return false; if (e == this.B.sigue.de) this.B.sigue.soltar(); else return this.B.sigue.tomar(e); return true; } if (s.ventana) { if (s.parte == "cerrar") this.transito.ventanas.cerrar(s.ventana); return true; } if (s.astro && s.parte == "fijar") { const e = this.transito.ventanas.fijar(); if (e) this.decir(e); return true; } if (s.mando) { this.mando.tocar(i, s); return true; } if (s.brota) { this.brota.llevar(s.u); return true; } if (s.abeja && this.B.sigue.va && s.abeja == this.B.sigue.de) this.B.sigue.soltar(); else if (s.condor && this.B.sigue.condor && s.condor == this.B.condor) this.B.sigue.soltar(); else if ((s.abeja || s.condor) && this.B.sigue.tomar(s.abeja || s.condor)) return true; else if (s.abeja && s.abeja.en) this.B.abrirEn({ flor: s.abeja.en }); else if (s.abeja) this.B.ponerMirada(this.B.mirada ? 0 : 1); else if (s.condor) this.hacer("aguila"); else if (s.astro) { if (s.parte) this.transito.hacer(s.parte); else if (s.parte === undefined) this.transito.tocar(s.astro); } else if (s.id) this.hacer(s.id); return true;
  }
  private comprueba = false; /** el rayo de cada mano, para buscar en la bandada recién al apretar */ private tiro: any[] = [null, null];
  private pedirSenal() { const R = this.B.astros, s = R.senales(this.transito.lista())[R.con]; this.decir(s.n == "norte" ? "Apuntá hacia el norte que marca una brújula y apretá el gatillo" : "Buscá " + (s.n == "luna" ? "la Luna" : "a " + s.t) + " en el cielo de verdad, apuntale y apretá el gatillo", 60000); }
  private hacia: any[] = [null, null];
  /** ¿se está orientando el cielo? (#242) */
  private orienta(): boolean { const R = this.B.astros; return !!R && R.va && R.con >= 0 && !this.com && !this.edita; }
  decir(t: string, ms = 3500, deja = true) { this.aviso = { t, hasta: performance.now() + ms, deja }; }   // `deja` = va en el centro del disco y el menú sigue a mano. Es lo normal: un cartel no saca los ajustes de la mano (FCA #225, 28-dic: «no puedo cambiar el ajuste, no me deja»). Sin menú, sólo mientras se espera al servidor
  /** «Guardar cuarto»: si ya hay cuartos propios pregunta si es uno nuevo o si actualiza uno (queda como otra versión, no pisa) */
  private guardarCuarto(id: string) {
    const fallo = (e: any) => { console.error("bosque VR:", e); this.elige = null; const t = "" + (e && e.message || e); this.decir(/session|sesi|login/i.test(t) ? "No se guardó: volvé a iniciar sesión en el navegador" : /escaneo|cuarto/i.test(t) ? "No se guardó: " + t : "No se guardó: falló la conexión", 6000); };
    if (id == "g-no") { this.elige = null; return; }
    if (id == "guardar") { this.decir("Buscando tus cuartos…", 20000, false); llamar(RUTA + "/rooms", {}).then((r) => { this.aviso = null; if (r.rooms.length) this.elige = r.rooms.slice(0, 3); else this.guardarCuarto("g:0"); }, fallo); return; }
    const v = (window as any).moSalidaVR, scan = this.edita ? this.edita.salida() : v && v.escaneo(), cual = +id.slice(2); this.elige = null; if (!scan) { this.decir("No se guardó: el casco todavía no leyó el cuarto"); return; }
    this.decir("Guardando el cuarto…", 60000, false);
    llamar(RUTA + "/rooms/save", cual ? { scan, room_id: cual } : { scan }).then((r) => { if (this.edita && scan.edited) { this.edita.guardados = this.edita.cambios; v.usarCuarto(scan.planes); } const n = r.room.versions.length; this.B.estarEn(r.room.lugar); this.decir("Guardado: " + r.room.name + (n > 1 ? " · versión " + n : ""), 5000); }, fallo);
  }
  /** un video no se pierde con un toque: el primero pregunta, el segundo lo tira */
  private duda = ""; private dudaT = 0;
  private dudando(id: string): boolean { return this.duda == id && performance.now() - this.dudaT < 4000; }
  private hacer(id: string) {
    if (/^(todo|abeja|aguila|planeta|nave|comentar|leer|codigo|otro|traer|astros)$/.test(id)) { const v = (window as any).moSalidaVR; if (v && v.sesion && v.medir) v.medir(id); }   // cuánto se nota cada cambio, medido en el casco
    this.usado = true; const c = this.com;
    if ((id == "tirar" && this.cine || id == "cancelar" && c && c.video) && !this.dudando(id)) { this.duda = id; this.dudaT = performance.now(); return; } this.duda = "";
    if (/^b-/.test(id)) { this.brota.hacer(id); return; }
    if (id == "codigo") { this.codigo.prendido = !this.codigo.prendido; this.codigo.completo = false; this.B.cerrar3D(); return; }
    if (id == "grabar" || id == "terminar") { this.grabar(); return; } if (id == "tirar") { if (this.cine) { this.cine.tirado = true; this.cine.cancelar(); } this.cine = null; return; }
    if (id == "ajustar") { this.perilla = { g: this.B.vuela.va ? "vuelo" : this.senalado, p: -1, movio: false }; return; } if (/^p[-:]/.test(id)) { this.girar(id); return; }
    if (id == "mi-cuarto" || id == "al-bosque") { const v = (window as any).moSalidaVR; if (this.com && this.com.envia) return; v.mudar(id == "mi-cuarto"); return; }
    if (id == "hablar") { if (this.habla.permiso) this.habla.empezar(); else this.hablaOk = performance.now() + 15000; return; } if (id == "h-si") { this.hablaOk = 0; this.habla.permiso = true; this.habla.empezar(); return; } if (id == "h-no") { this.hablaOk = 0; this.habla.cortar(); return; }
    if (id == "oir") { this.oido.cambiar(); this.decir(this.oido.prendido ? "El bosque te oye. No graba nada" : "Micrófono apagado"); return; }
    if (id == "vista") { this.vistas.nueva(); this.decir(this.vistas.guardar(), 4000, true); return; } if (id == "vistas") { this.decir(this.vistas.volver(), 4000, true); return; }
    if (id == "sonido") { this.son.cambiar(); return; }
    if (id == "fondo") { this.codigo.cambiarFondo(); return; }
    if (id == "otro") { this.B.otroArbol(); return; } if (id == "traer") { this.B.traerAca(); return; }
    if (id == "escanear") {
      const v = (window as any).moSalidaVR, e = this.edita; if (e && e.sinGuardar() && !this.avisoSale) { this.avisoSale = true; this.decir("Guardá primero los cambios del cuarto, o tocá otra vez para seguir sin ellos", 7000); return; } this.dejarEditar(); const antes = v.cuartos ? v.cuartos.length : 0;
      v.escanear().then(() => { v.usarCuarto(null); this.decir("Leyendo lo nuevo…", 4000); setTimeout(() => { if (!v.sesion || !v.real || this.edita) return; const n = v.cuartos ? v.cuartos.length : 0; this.decir(n > antes ? "Ahora hay " + n + " cuartos. «Guardar cuarto» para conservarlos" : "Leído. «Guardar cuarto» para conservarlo", 8000); }, 3500); }, (x: any) => { console.warn("bosque VR:", x); this.decir("El casco deja escanear una vez por entrada: andá «Al bosque», volvé a «Mi cuarto» y seguí", 10000); }); return;
    }
    if (id == "astros") {
      const B = this.B, si = !(B.astros && B.astros.va); B.ponerAstros(si); this.perilla = null; if (!si) { this.decir("Cielo real apagado"); return; } const R = B.astros;
      if (!B.lugar) this.decir("No sé dónde estás: guardá el cuarto y ponele el lugar en «Tus cuartos»", 10000); else if (R.giro === null) this.hacer("orientar"); else this.decir("Cielo de " + B.lugar.n + ", ahora", 5000); return;
    }
    if (id == "juntos") { const v = (window as any).moSalidaVR; this.decir(v.verJuntos(!v.juntos), 9000, true); return; }
    if (id == "personas") { const v = (window as any).moSalidaVR; this.decir(v.verPersonas(!v.personas), 7000, true); return; }
    if (id == "comprobar") { this.comprueba = true; if (this.B.nave.va) this.hacer("nave"); return; }   // el cielo de verdad se ve sin la nave: se sale, y se pide apuntar a algo que esté ahí afuera
    if (id == "orientar") { const R = this.B.astros; if (!R) return; R.con = R.con < 0 ? 0 : (R.con + 1) % R.senales(this.transito.lista()).length; this.pedirSenal(); return; }
    if (id == "or-listo") { this.B.astros.con = -1; return; }
    if (id == "guardar" || id == "g-no" || id.slice(0, 2) == "g:") { this.guardarCuarto(id); return; }
    if (id == "editar") { const v = (window as any).moSalidaVR, e = v.escaneo(); if (e) e.edited = v.repuesto; if (!e || !e.planes.length) { this.decir("El casco todavía no leyó el cuarto"); return; } this.dejarEditar(); this.edita = new EditaCuarto(e, v.rig); this.G.add(this.edita.G); this.B.cerrar3D(); this.decir("Señalá una pared o un mueble y apretá el gatillo", 5000); return; }
    if (this.edita && id.slice(0, 2) == "e-") {
      const e = this.edita; if (id == "e-listo") { if (e.sinGuardar() && !this.avisoSale) { this.avisoSale = true; this.decir("Hay cambios sin guardar. Listo otra vez para salir igual", 6000); return; } this.dejarEditar(); return; } this.avisoSale = false; if (id == "e-casco") { const v = (window as any).moSalidaVR; v.usarCuarto(null); this.dejarEditar(); this.decir("Vuelve a lo que lee el casco. Lo guardado no se borra", 5000); return; } if (id == "e-guardar") { this.guardarCuarto("guardar"); return; } if (id == "e-deshacer") { e.deshacer(); return; } if (id == "e-soltar") { e.gatillo(0); return; } if (e.elegida < 0) return;
      if (id == "e-borrar") e.borrar(); else if (id == "e-girar") e.girar(); else if (id == "e-nombre") e.nombrando = true; else if (id.slice(0, 5) == "e-es:") { e.llamar(id.slice(5)); if (id == "e-es:door") this.decir("Puerta. Para sumar lo que hay del otro lado: «Seguir escaneando»", 7000); } else if (id == "e-mover") { const m = [0, 1].filter((i) => this.dedo[i] == id || (this.sobre[i] && this.sobre[i].id == id))[0]; e.mover(m === undefined ? 0 : m); } return;
    }
    if (id == "salir") { this.saliendo = performance.now() + 15000; return; } if (id == "quedarme") { this.saliendo = 0; return; }
    if (id == "si-salir") { this.saliendo = 0; const v = (window as any).moSalidaVR; if (v && v.sesion) v.sesion.end().catch((e: any) => console.error("bosque VR:", e)); return; }
    if (id == "nave") { this.B.ponerNave(!this.B.nave.va); this.perilla = null; this.decir(this.B.nave.va ? this.B.dichoNave() : "De vuelta en tu cuarto", 5000, true); } else if (id == "todo") this.B.ponerMirada(0); else if (id == "aguila") this.B.ponerMirada(this.B.vuela.va && !this.B.vuela.lejos ? 0 : 2); else if (id == "planeta") this.B.ponerMirada(this.B.vuela.lejos ? 0 : 3); else if (id == "abeja") this.B.ponerMirada(1);
    else if (id == "leer") this.leer(null); else if (id == "texto" || id == "escuchar") this.leerTexto(id == "escuchar"); else if (id == "cerrar-ficha") this.B.cerrar3D();
    else if (id == "sin-enviar") this.retomar();
    else if (id == "comentar") { if (!this.aviso || this.aviso.fin) this.pedirFoto = true; }
    else if (!c || c.envia) return;
    else if (id == "cancelar") this.descartar(this.com);
    else if (id == "luego") { this.cerrarComentario(); this.decir("Queda guardado en este casco", 4000); this.contar(); }
    else if (c.lee) { if (id == "sonar") c.lee.sonar(); else if (id == "antes" || id == "despues") c.lee.ir(c.lee.i + (id == "antes" ? -1 : 1)); }
    else if (id == "ancla") c.anclado = !c.anclado;
    else if (id == "borrar") { c.trazos = []; c.sucio = !c.video; }
    else if (id == "enviar") this.enviar(c);
  }

  // ------------------------------------------------------------ grabar video
  /** A/X o el menú: empieza, o termina y muestra lo grabado */
  private grabar() {
    const k = this.cine; if (k) { if (k.estado == "graba") k.parar(); return; } if (this.com || !this.pagina || !Cine.puede()) return;
    const q = this.cine = new Cine(this.B.cam, this.paraFondo()); this.usado = true; const pend = this.B.comentar.pend, donde = { guarda: pend.nuevo(), ...this.ancla(this.B.cam.position, new THREE.Vector3(0, 0, -1).applyQuaternion(this.B.cam.quaternion)) }; this.B.cerrar3D(); pend.abrir(donde.guarda, this.carta(donde, [])); q.alGuardar = (b, n) => pend.trozo(donde.guarda, n, b);
    q.resultado.then((b) => { if (!b) pend.cerrar(donde.guarda).then(() => pend.borrar(donde.guarda)); if (q.salvar) { if (b && q.largo > 1) this.resguardar({ video: true, audio: this.enMedio(q, b), ...donde }).then(() => this.B.comentar.pend.mostrar()); return; } if (this.cine != q) { if (q.tirado) pend.cerrar(donde.guarda).then(() => pend.borrar(donde.guarda)); return; } this.cine = null; if (!b) { this.decir("No se pudo grabar", 3500); return; } this.mostrarVideo(q, b, donde); });
  }
  private enMedio(q: Cine, b: Blob): Promise<any> { return enTexto(b).then((data) => ({ kind: "video", data, secs: Math.max(1, Math.round(q.largo)) })); }
  private mostrarVideo(q: Cine, b: Blob, donde: any) {
    const el: any = document.createElement("video"); el.src = URL.createObjectURL(b); el.loop = true; el.playsInline = true; el.play().catch(() => { el.muted = true; return el.play(); }).catch((e: any) => console.warn("bosque video:", e));
    const tex = new THREE.VideoTexture(el); tex.minFilter = THREE.LinearFilter; tex.generateMipmaps = false; const d = new THREE.Vector3(0, 0, -1).applyQuaternion(this.B.cam.quaternion);
    this.poner(tex, .70, this.B.cam.position, d); this.com = { video: el, tex, trazos: [], mano: [null, null], sucio: false, audio: this.enMedio(q, b), voz: { estado: q.conVoz && !q.callado ? "lista" : "muda", cancelar: () => 0, segundos: () => q.largo, parar: () => 0 }, envia: false, error: "", ...donde }; this.resguardar(this.com); this.B.cerrar3D();
  }

  // ------------------------------------------------------------ leer
  /** los comentarios, de a uno. `s` = por cuál empezar (la flor que se tocó) */
  leer(s: any): boolean {
    const B = this.B, S = B.pendientes().filter((x: any) => x.s.t != "tarea"); if (this.com || this.cine || !S.length) return false; const l = new Lector(S, Math.max(0, S.findIndex((x: any) => x.s === s)), B);
    this.poner(l.tex, .93, B.cam.position, new THREE.Vector3(0, 0, -1).applyQuaternion(B.cam.quaternion)); this.com = { lee: l, tex: l.tex, trazos: [], mano: [null, null], voz: { cancelar: () => l.cortar() } }; B.cerrar3D(); return true;
  }

  /** la pieza de la ficha abierta, si tiene texto para leer */
  private conTexto(): any { const f = this.B.ficha3d, x = f && !f.a.raiz && f.a.ficha; return x && x.txt ? x : null; }
  private leerTexto(suena: boolean) {
    const x = this.conTexto(), B = this.B; if (!x || this.com || this.cine) return; this.decir("Abriendo el texto…", 20000, false);
    const cuenta = B.datos && B.datos.cuenta; llamar(RUTA + "/text", { work_id: x.id, cuenta }).then((r) => {
      this.aviso = null; if (this.com || this.cine || !this.hubo) return; if (!r.parrafos.length) { this.decir("Esta pieza no tiene texto"); return; } const v = (window as any).moSalidaVR, l = new Texto(r.n, r.parrafos, (t) => v.avisar(t), (de, lengua) => llamar(RUTA + "/voice", { work_id: x.id, de, lengua, cuenta }));
      this.poner(l.tex, .93, B.cam.position, new THREE.Vector3(0, 0, -1).applyQuaternion(B.cam.quaternion)); this.com = { lee: l, tex: l.tex, trazos: [], mano: [null, null], voz: { cancelar: () => l.cortar() } }; B.cerrar3D(); if (suena) l.sonar();
    }, (e: any) => { console.error("bosque VR:", e); this.decir(/session|sesi|login/i.test("" + (e && e.message)) ? "Volvé a iniciar sesión en el navegador" : "No se pudo abrir el texto"); });
  }

  // ------------------------------------------------------------ comentar
  private edita: EditaCuarto = null; private avisoSale = false; private busco: any = null;
  /** al entrar al cuarto propio: si uno guardado es de esta casa, el cielo pasa a ser el de su dirección; y si está editado, se usa. Sin conexión o sin guardados, queda lo que lee el casco */
  private buscarCuarto(v: any) {
    const s = v.sesion; if (this.busco == s || !this.pagina || !v.hayEscaneo()) return; this.busco = s;
    llamar(RUTA + "/rooms", {}).then(async (r) => {
      for (const c of r.rooms.slice().sort((a: any, b: any) => a.date < b.date ? 1 : -1).slice(0, 5)) {
        const q = (await llamar(RUTA + "/rooms/open", { room_id: c.id, meshes: false })).room.scan; if (v.sesion != s || this.edita) return; if (!v.esEste(q.planes)) continue; const pisos = (P: any[]) => P.filter((x) => x.semanticLabel == "floor").length, mas = pisos(v.escaneo().planes) > pisos(q.planes); const cielo = this.B.estarEn(c.lugar) ? "Cielo de " + this.B.lugar.n : "";
        if (q.edited && mas) { this.decir("El casco ya leyó más que lo guardado. «Guardar cuarto» para sumarlo", 8000); return; }
        if (q.edited) { v.usarCuarto(q.planes); this.decir("Tu cuarto, como lo editaste" + (cielo ? " · " + cielo : ""), 8000); } else if (cielo) this.decir(cielo, 5000); return;
      }
    }).catch((e: any) => console.warn("bosque cuarto:", e));
  }
  private dejarEditar() { this.avisoSale = false; if (this.edita) this.edita.cerrar(); this.edita = null; }
  private camara: Fondo = null; private abriendo = false; private sinCamara = false;
  /** en el cuarto propio: con qué avisar, y qué decir si el video va a salir sin el cuarto */
  private paraFondo(): any { const v = (window as any).moSalidaVR; return v && v.real ? { avisar: (t: string) => v.avisar(t), fondo: (si: boolean) => { if (!si) this.decir("Va sin tu cuarto: falta permitir la cámara antes de entrar", 5000); } } : null; }
  private tomar() {
    const Q = this.paraFondo(); if (Q && !this.camara) {   // la foto espera a la cámara; si no hay, sale como siempre
      if (!this.abriendo) { this.abriendo = true; Fondo.abrir(Q.avisar).then((f) => { this.abriendo = false; if (!f) { Q.fondo(false); this.sinCamara = true; } else if (!this.hubo) f.cerrar(); else this.camara = f; }); }
      if (!this.sinCamara) return;
    }
    const F = this.camara; this.camara = null; this.sinCamara = false; const campo = this.camFoto.fov; if (F) { this.camFoto.fov = F.campo(FW / FH, campo); this.camFoto.updateProjectionMatrix(); }
    this.pedirFoto = false; const B = this.B, R: any = B.RM.m_Renderer, cam = this.camFoto, K = 1.5, w = FW * K, h = FH * K;
    const rt = new THREE.WebGLRenderTarget(w, h, { minFilter: THREE.LinearFilter }), antes = R.getRenderTarget(), px = B.un.px.value, fino = B.un.fino.value, buf = new Uint8Array(w * h * 4);
    cam.position.copy(B.cam.position); cam.quaternion.copy(B.cam.quaternion); if (F) F.acomodar(cam); cam.updateMatrixWorld(true); this.luz.malla.visible = false; B.un.px.value = h / 900; B.un.fino.value = 1;
    try { R.setRenderTarget(rt); R.setClearColor(0x000000, F ? (window as any).moSalidaVR.penumbra : 1); R.clear(); R.render(B.Scene, cam); R.readRenderTargetPixels(rt, 0, 0, w, h, buf); }
    finally { R.setRenderTarget(antes); R.setClearColor(0x000000, 0); B.un.px.value = px; B.un.fino.value = fino; rt.dispose(); }
    const cv = document.createElement("canvas"), t = document.createElement("canvas"); cv.width = w; cv.height = h; t.width = FW; t.height = FH; const x = cv.getContext("2d"), im = x.createImageData(w, h);
    for (let y = 0; y < h; y++) im.data.set(buf.subarray((h - 1 - y) * w * 4, (h - y) * w * 4), y * w * 4); if (F) {
      F.pintar(x, w, h, cam.fov); F.cerrar(); const a = im.data, b = x.getImageData(0, 0, w, h).data; for (let i = 0; i < a.length; i += 4) { const k = 1 - a[i + 3] / 255; a[i] += b[i] * k; a[i + 1] += b[i + 1] * k; a[i + 2] += b[i + 2] * k; }
      cam.fov = campo; cam.updateProjectionMatrix();
    }
    for (let i = 3; i < im.data.length; i += 4) im.data[i] = 255; x.putImageData(im, 0, 0);
    const tex = new THREE.CanvasTexture(t); tex.minFilter = THREE.LinearFilter; tex.generateMipmaps = false;
    const d = new THREE.Vector3(0, 0, -1).applyQuaternion(B.cam.quaternion), p = B.cam.position.clone(); this.poner(tex, .93, p, d);
    this.com = { fondo: cv, t, tex, trazos: [], mano: [null, null], sucio: true, voz: new Voz(), envia: false, error: "", ...this.ancla(p, d) }; B.cerrar3D();
  }
  /** la foto o el video, colgado adelante con su marco y sus botones */
  private poner(tex: any, alto: number, p: any, d: any) {
    const m: any = this.foto = new THREE.Mesh(new THREE.PlaneBufferGeometry(1.24, alto), new THREE.MeshBasicMaterial({ map: tex, transparent: true, blending: THREE.NoBlending, depthTest: false, depthWrite: false, side: THREE.DoubleSide })); m.renderOrder = 21; m.frustumCulled = false;
    this.G.add(m); this.altoPanel = alto; this.perdido = 0; this.vuelve = false;
    // marco: separa la foto del bosque que sigue atrás
    const k: any = this.marco = new THREE.Mesh(new THREE.PlaneBufferGeometry(1.28, alto + .04), new THREE.MeshBasicMaterial({ color: 0x8ff0d8, transparent: true, blending: THREE.NoBlending, depthTest: false, depthWrite: false, side: THREE.DoubleSide })); k.renderOrder = 20.5; k.frustumCulled = false; this.G.add(k); this.ubicar(p, Math.atan2(-d.x, -d.z));
  }
  private altoPanel = .7; private perdido = 0; private vuelve = false;
  private ubicar(p: any, a: number) {
    const m = this.foto, alto = this.altoPanel; m.position.set(p.x - Math.sin(a) * 1.35, p.y - .02, p.z - Math.cos(a) * 1.35); m.rotation.y = a; this.marco.position.copy(m.position); this.marco.rotation.copy(m.rotation);
    const e = this.arriba.malla; e.position.set(m.position.x, p.y + alto / 2 + .07, m.position.z); e.rotation.set(0, a, 0);
    const q = this.pie.malla; q.position.set(p.x - Math.sin(a) * 1.30, p.y - .60 + (.93 - alto) / 2, p.z - Math.cos(a) * 1.30); q.rotation.set(-.35, a, 0, "YXZ");
  }
  /** MIENTRAS HAY UN PANEL ABIERTO NO HAY MENÚ NI GATILLO: si queda a la espalda o lejos (se viajó, se bajó del planeta), a la persona no le responde nada. Al segundo, vuelve adelante (#422) */
  private traer(dt: number, p: any, d: any) {
    if (!this.com || !this.foto) return; const m = this.foto.position, x = m.x - p.x, z = m.z - p.z, l = Math.hypot(x, z), a = Math.atan2(-x, -z), h = Math.hypot(d.x, d.z) > .2 ? Math.atan2(-d.x, -d.z) : a, e = Math.atan2(Math.sin(h - a), Math.cos(h - a)), lejos = l > 2.3 || Math.abs(m.y - p.y) > 1.2;
    this.perdido = lejos || Math.abs(e) > 1 ? this.perdido + dt : 0; if (this.perdido > (lejos ? .4 : 1.2)) this.vuelve = true; if (!this.vuelve) return;
    if (lejos) { this.ubicar(p, h); this.vuelve = false; this.perdido = 0; return; } this.ubicar(p, a + e * (1 - Math.exp(-dt * 7))); if (Math.abs(e) < .12) { this.vuelve = false; this.perdido = 0; }
  }
  /** de qué se puede colgar el comentario: la ficha abierta (y ahí arranca colgado) o el árbol que se mira. `cual` = nombre, `en` = { arbol, pieza } */
  private ancla(p: any, d: any): any {
    let m: any = null, mg = .5, c: any = null, mc = 1e9; const v = new THREE.Vector3(), B = this.B, a = B.ficha3d && B.ficha3d.a;
    for (const o of B.T) { if (!o.A) continue; const l = Math.hypot(o.x - p.x, o.z - p.z); if (l < mc) { mc = l; c = o; } v.set(o.x - p.x, 0, o.z - p.z); const g = v.angleTo(new THREE.Vector3(d.x, 0, d.z)) * (1 + l * .02); if (g < mg) { mg = g; m = o; } }
    const o = m || c, F = a && a.flor, de = F ? F.o.d : a && a.de, k = F ? (F.tarea ? null : F.L[0].pieza) : a && !a.raiz && a.ficha ? a.ficha.id : null, z = de && k && (de.piezas || []).filter((x: any) => x.id == k)[0], t = de || (m && m.d);
    return { lugar: (B.plantado ? "En mi cuarto, con el casco" : "Adentro del Forest, con el casco") + (o ? (m ? " · mirando a «" : " · cerca de «") + o.d.nombre + "»" : "") + (B.mirada ? " · modo abeja" : ""),
      en: t && t.proyecto ? { arbol: t.proyecto, pieza: z ? z.id : 0 } : null, cual: t ? (z ? z.n : t.nombre) : "", anclado: !!de };
  }
  private pintarFoto(c: any) {
    const x = c.t.getContext("2d"); x.drawImage(c.fondo, 0, 0, FW, FH); x.lineJoin = x.lineCap = "round";
    for (const [col, an] of [["rgba(4,7,11,.75)", 17], ["#ff6a4d", 9]] as any[]) { x.strokeStyle = col; x.lineWidth = an; for (const L of c.trazos) { x.beginPath(); L.forEach((p: number[], i: number) => i ? x.lineTo(p[0], p[1]) : x.moveTo(p[0], p[1])); if (L.length == 1) x.lineTo(L[0][0] + .1, L[0][1]); x.stroke(); } }
    c.tex.needsUpdate = true; c.sucio = false;
  }
  private dibujarSobre(vr: any, c: any) {
    for (let i = 0; i < 2; i++) {
      const s = this.sobre[i], uv = vr.apretado[i] && s && s.uv && !c.envia ? s.uv : null; if (!uv) { c.mano[i] = null; continue; }
      const p = [uv.x * FW, (1 - uv.y) * FH]; let L = c.mano[i]; if (!L) { L = c.mano[i] = []; c.trazos.push(L); } const u = L[L.length - 1]; if (!u || Math.hypot(u[0] - p[0], u[1] - p[1]) > 4) { L.push(p); c.sucio = true; }
    }
  }
  /** lo que quedó sin enviar, sin sacarse el casco (#422) */
  private quedan: any[] = [];
  private contar() { this.B.comentar.pend.lista().then((L: any[]) => { this.quedan = L.filter((c) => (c.params.media || []).some((m: any) => m.kind == "video")); if (this.quedan.length && this.hubo && !this.com && !this.cine) this.decir((this.quedan.length > 1 ? "Quedaron " + this.quedan.length + " videos" : "Quedó un video") + " sin enviar: en el menú, «Sin enviar»", 8000); }, (e: any) => console.warn("bosque VR:", e)); }
  private retomar() {
    const q = this.quedan[0]; if (!q || this.com || this.cine) return; const m = q.params.media.filter((x: any) => x.kind == "video")[0], el: any = document.createElement("video"); el.loop = true; el.playsInline = true; el.src = m.data; el.play().catch(() => { el.muted = true; return el.play(); }).catch((e: any) => console.warn("bosque video:", e));
    const tex = new THREE.VideoTexture(el); tex.minFilter = THREE.LinearFilter; tex.generateMipmaps = false; this.B.cerrar3D(); this.poner(tex, .70, this.B.cam.position, new THREE.Vector3(0, 0, -1).applyQuaternion(this.B.cam.quaternion));
    this.com = { video: el, tex, trazos: [], mano: [null, null], sucio: false, guarda: q.id, carta: Object.assign({ client_key: q.id }, q.params), fecha: q.fecha, voz: { estado: "lista", cancelar: () => 0, segundos: () => m.secs || 0, parar: () => 0 }, envia: false, error: "" };
  }
  /** lo que viaja al servidor */
  private carta(c: any, media: any[]): any { return { model: this.pagina.model, res_id: this.pagina.id, param: SECCION, body: "", quote: c.anclado ? "Sobre «" + c.cual + "» · " + c.lugar : c.lugar, url: RUTA + (c.anclado ? "?arbol=" + c.en.arbol + (c.en.pieza ? "&pieza=" + c.en.pieza : "") : ""), client_info: FW + "\u00d7" + FH, client_key: c.guarda + "-" + (c.trazos || []).reduce((n: number, L: any[]) => n + L.length, 0), media: media.filter((x) => x) }; }
  /** queda guardado en el casco hasta que se envía o se descarta (bosque3d-pendiente.ts) */
  private resguardar(c: any): Promise<any> {
    if (c.carta) return Promise.resolve(c.carta);   // ya estaba guardado: se manda tal cual
    c.guarda = c.guarda || this.B.comentar.pend.nuevo(); const foto = c.video ? null : { kind: "capture", data: c.t.toDataURL("image/jpeg", .88) }; c.audio = c.audio || c.voz.datos();
    return c.audio.catch((): any => null).then((voz: any) => { const q = this.carta(c, [foto, voz]); return (c.tirado ? Promise.resolve() : this.B.comentar.pend.guardar(c.guarda, q).then(() => c.video && this.B.comentar.pend.cerrar(c.guarda))).then(() => q); });
  }
  private enviar(c: any) {
    c.envia = true; c.error = ""; if (!c.video) this.pintarFoto(c); const pend = this.B.comentar.pend;
    this.resguardar(c).then((q) => crear(q)).then(() => { pend.borrar(c.guarda).then(() => this.contar()); if (this.com == c) this.cerrarComentario(); this.decir("Comentario enviado", 3500); this.B.refrescar(true); },
      (e: any) => { console.error("bosque VR:", e); c.envia = false; c.error = /pesado/.test("" + e) ? "Es muy pesado: grabá uno más corto" : vencio(e) ? "Sesión vencida: queda guardado" : "No se pudo enviar"; if (this.com != c) pend.mostrar(); });
  }
  /** se sale del modo VR con algo sin enviar: no se pierde, la página lo ofrece */
  private salvar() {
    const c = this.com, k = this.cine; if (k) { if (k.estado == "graba") { k.salvar = true; k.parar(); } else if (k.estado != "cierra") k.cancelar(); else k.salvar = true; this.cine = null; }
    if (!c || c.lee || c.envia) return; if (!c.video) this.pintarFoto(c); this.resguardar(c).then(() => this.B.comentar.pend.mostrar()); c.voz = { cancelar: () => 0 };
  }
  private descartar(c: any) { if (c && !c.lee) { c.tirado = true; const P = this.B.comentar.pend; if (c.guarda) P.cerrar(c.guarda).then(() => P.borrar(c.guarda)).then(() => this.contar()); } this.cerrarComentario(); }
  private cerrarComentario() {
    const c = this.com; this.pedirFoto = false; if (!c) return; this.com = null; c.voz.cancelar(); if (c.video) { c.video.pause(); URL.revokeObjectURL(c.video.src); c.video.removeAttribute("src"); } this.pie.malla.visible = this.arriba.malla.visible = false;
    this.G.remove(this.marco); this.marco.geometry.dispose(); this.marco.material.dispose(); this.marco = null; this.G.remove(this.foto); this.foto.geometry.dispose(); this.foto.material.dispose(); c.tex.dispose(); this.foto = null; this.sobre = [null, null];
  }

  // ------------------------------------------------------------ cada cuadro en el casco (la cámara del efecto ya es la cabeza)
  /** los paneles viajan con la persona, antes de medir los rayos: si no, al subir rápido quedan atrás de la mano y no se los puede tocar */
  private iba: any = null;
  /** cuándo se puso el casco, hasta decir que hay otro Forest */ private desde = 0;
  private conmigo(vr: any) {
    const y = vr.rig.position; if (this.iba && !this.iba.equals(y)) { const d = y.clone().sub(this.iba); if (d.length() < 3) for (const m of [this.aro.malla, this.mesa.malla].concat(this.com ? [this.foto, this.marco, this.arriba.malla, this.pie.malla] : [])) if (m) { m.position.add(d); m.updateMatrixWorld(true); } }
    this.iba = (this.iba || new THREE.Vector3()).copy(y);
  }
  cuadro(vr: any, dt: number, now: number) {
    this.conmigo(vr); this.brota.cuadro(this.G, dt, this.sobre); this.mando.cuadro(vr, this.G, this.sobre, performance.now());
    const B = this.B, p = B.cam.position, d = new THREE.Vector3(0, 0, -1).applyQuaternion(B.cam.quaternion), hay = !!(B.datos && (B.datos.sueltas || B.datos.arboles.some((a: any) => a.senales)));
    if (!this.hubo) { this.decir("Girá una mano hacia vos y mirala: ahí está el menú", 8000); this.guia = this.aviso; this.desde = now; }
    else if (this.desde && now - this.desde > 9500 && !this.com && !this.cine) { this.desde = 0; B.guia.mirar(B.datos); const v = B.guia.vecinos; if (v && B.num("aguila", 0) > .5 && !B.plantado && (!vr.real || B.nave.va)) this.decir(v + ": en el menú, Planeta", 8000); }
    if (!this.hubo) { this.hubo = true; this.contar(); } if (this.G.parent != B.Scene) { B.Scene.add(this.G); B.Scene.add(this.enj); } if (this.transito.ficha.parent != this.G) this.G.add(this.transito.ficha);
    if (this.pedirFoto) try { this.tomar(); } catch (e) { console.error("bosque VR:", e); this.decir("No se pudo tomar la foto", 3500); }
    vr.que = (B.nave.va ? " nave" : B.plantado ? " cuarto" : " bosque") + (this.com ? " comentario" : "") + (this.cine ? " video" : "") + (B.astros && B.astros.va ? " cielo-real" : "") + (this.transito.fijo ? " astro" : "");   // para saber qué se veía cuando bajó el ritmo (#241)
    if (vr.teclaB) { if (this.com && this.com.lee) this.cerrarComentario(); else if (this.com) { if (!this.com.envia) this.hacer("cancelar"); } else if (this.cine && this.cine.estado == "graba") this.hacer("tirar"); }   // B descarta: con un video, dos veces
    if (vr.tecla) { if (this.com && !this.com.lee) { if (!this.com.envia) this.hacer("enviar"); } else { if (this.com && this.com.lee) this.cerrarComentario(); this.grabar(); } } if (this.cine) this.cine.cuadro(B, vr, B.num("video_interfaz", 1) > .5, [this.luz.malla], [this.G, vr.rig], dt, now);
    this.traer(dt, p, d);
    const c = this.com, ids = this.sobre.map((s) => s && s.id).filter((s) => s);
    // la fila acompaña a la cabeza, también al mirar arriba (FCA 26-dic, desde el Quest: «solidaria con la cabeza»). Tolera un giro chico, para poder mirarla y tocarla
    const mira = Math.abs(d.y) < .97 || this.rumbo === null ? Math.atan2(-d.x, -d.z) : this.rumbo, alza = Math.asin(Math.max(-1, Math.min(1, d.y))), sigue = (v: number, meta: number, tol: number) => { const e = Math.atan2(Math.sin(meta - v), Math.cos(meta - v)); return Math.abs(e) > tol ? v + (e - Math.sign(e) * tol) * (1 - Math.exp(-dt * 9)) : v; };
    if (this.rumbo === null) { this.rumbo = mira; this.alza = alza; } this.rumbo = sigue(this.rumbo, mira, .16); this.alza = sigue(this.alza, Math.max(-1.2, Math.min(1.45, alza)), .10);
    const m = this.mesa.malla, r = this.rumbo || 0; m.visible = !c; if (this.aviso && now > this.aviso.hasta) this.aviso = null; if (this.saliendo && now > this.saliendo) this.saliendo = 0; if (this.hablaOk && now > this.hablaOk) this.hablaOk = 0; if (this.habla.estado == "oye" && (c || this.cine || this.pedirFoto)) this.habla.cortar(); const escucha = this.habla.estado == "oye";
    const le = this.aviso ? .90 : .75, el = Math.max(-.72, this.alza - (this.aviso ? .25 : .36)), ce = Math.cos(el); m.position.set(p.x - Math.sin(r) * ce * le, p.y + Math.sin(el) * le, p.z - Math.cos(r) * ce * le); m.rotation.set(el, r, 0, "YXZ"); if (!c) this.dedos(vr);
    const sin = B.flores.reduce((t: number, f: any) => t + f.sin, 0), L: any[] = escucha ? [{ id: "", t: "● Te escucho…", rojo: true }, { id: "h-no", t: "Cancelar" }] : this.hablaOk ? [{ id: "", t: "Tu voz puede ir al servicio del navegador" }, { id: "h-si", ic: "hablar", t: "Hablar", on: true }, { id: "h-no", ic: "cancelar", t: "No" }] : this.aviso ? [{ id: "", t: this.aviso.t }] : this.saliendo ? [{ id: "", t: "¿Salir del Forest?" }, { id: "si-salir", t: "Sí, salir" }, { id: "quedarme", t: "Quedarme", on: true }] : this.elige ? [{ id: "g:0", t: "Cuarto nuevo", on: true }].concat(this.elige.map((q: any) => ({ id: "g:" + q.id, t: "Actualizar " + (q.name.length > 18 ? q.name.slice(0, 17) + "…" : q.name) } as any)), [{ id: "g-no", t: "Cancelar" } as any]) : [], menu = !escucha && !this.hablaOk && (!this.aviso || this.aviso.deja) && !this.saliendo && !this.elige;
    if (hay && menu) L.push({ id: "todo", t: "Todo", on: !B.mirada && !B.vuela.va }, { id: "abeja", t: "Abeja" + (sin ? " · " + sin : ""), on: !!B.mirada }); if (menu && B.num("aguila", 0) > .5 && !B.plantado && (!vr.real || B.nave.va)) L.push({ id: "aguila", t: "Águila", on: B.vuela.va && !B.vuela.lejos }, { id: "planeta", t: "Planeta", on: B.vuela.lejos }, ...(B.vuela.va ? [{ id: "vista", ic: "guardar", t: "Guardar vista" }] : []), ...(this.vistas.L.length ? [{ id: "vistas", t: "Mis vistas" }] : [])); if (hay && menu && B.mirada && B.pendientes().some((x: any) => x.s.t != "tarea")) L.push({ id: "leer", t: "Leer" }); if (this.pagina && menu && this.quedan.length && !this.cine) L.push({ id: "sin-enviar", ic: "guardar", t: "Sin enviar · " + this.quedan.length, on: true }); if (this.pagina && menu) L.push({ id: "comentar", t: "Comentar" }); if (this.pagina && menu && Cine.puede()) L.push({ id: "grabar", t: "Grabar" }); if (this.pagina && menu) L.push({ id: "codigo", t: "Código", on: this.codigo.prendido }); if (menu) L.push({ id: "ajustar", t: "Ajustar" }); if (menu && Habla.puede()) L.push({ id: "hablar", t: "Hablarle" }); if (menu) L.push({ id: "oir", t: "Micrófono", on: this.oido.prendido }, { id: "sonido", t: this.son.prendido ? "Sonido" : "Sin sonido" }); if (menu && vr.hayCuarto) L.push(vr.real ? { id: "al-bosque", t: "Al bosque" } : { id: "mi-cuarto", t: "Mi cuarto" }); if (menu && vr.real && vr.cuartos && vr.cuartos.length) L.push({ id: "nave", t: B.nave.va ? "Sin nave" : "Nave", on: B.nave.va }, ...(B.nave.va ? [{ id: "comprobar", ic: "mover", t: "Comprobar cielo" }] : []), ...(puedePersonas() ? [{ id: "personas", t: "Personas", on: vr.personas }] : [])); if (menu && vr.real && B.plantado) { if (B.todos.length > B.T.length) L.push({ id: "traer", t: "Traer acá" }, { id: "otro", t: "Otro proyecto" }); else L.push({ id: "traer", t: "Traer acá" }); L.push({ id: "astros", t: "Cielo real", on: !!B.astros && B.astros.va }); if (B.astros && B.astros.va) L.push({ id: "orientar", ic: "mover", t: B.astros.giro === null ? "Orientar" : "Comprobar cielo" }); if (vr.puedeEscanear()) L.push({ id: "escanear", t: B.plantado.C.length ? "Seguir escaneando" : "Escanear" }); if (this.pagina && vr.hayEscaneo()) L.push({ id: "guardar", t: "Guardar cuarto" }, { id: "editar", t: "Editar cuarto" }); } if (menu && this.pagina && !vr.personas && puedeDosOjos()) L.push({ id: "juntos", t: "Ojos juntos", on: vr.juntos }); if (menu) L.push({ id: "salir", t: "Salir" });
    // de qué se van a mostrar las perillas: lo último que señaló cualquiera de las manos
    for (const i of [0, 1]) if (this.sobre[i] && this.sobre[i].abeja) this.senalado = "animal"; else if (B.apuntado[i] || B.piezaAp[i]) this.senalado = "bosque";
    if (menu && this.codigo.prendido) L.splice(L.length - 1, 0, { id: "fondo", t: "Fondo " + Math.round(this.codigo.fondo * 100) + "%" });
    if (this.comprueba && B.plantado && !B.nave.va) { this.comprueba = false; if (!(B.astros && B.astros.va)) this.hacer("astros"); if (B.astros && B.astros.va && B.astros.con < 0 && B.lugar) this.hacer("orientar"); }
    if (vr.real) this.buscarCuarto(vr); if (this.edita) this.edita.cuadro(B.cam); if (menu && this.edita) { L.length = 0; for (const x of this.edita.botones(vr.puedeEscanear())) L.push(x); } if (menu && this.orienta()) { const R = B.astros, S = R.senales(this.transito.lista()); L.length = 0; L.push({ id: "orientar", ic: "otro", t: "Con otra: " + S[(R.con + 1) % S.length].t.replace(/^el norte de una /, "") }, { id: "or-listo", ic: "quedarme", t: "Dejar así" }); }
    if (menu && this.perilla) { L.length = 0; for (const x of this.perillas()) L.push(x); }
    const ft = !c && !this.cine && this.conTexto(), u = this.bajo.malla; u.visible = !!ft; if (ft) {   // debajo de la ficha, y quieta con ella
      const o = B.ficha3d.o; u.position.copy(o.position); u.position.y -= o.scale.y / 2 + .09; u.rotation.copy(o.rotation); this.bajo.pintar([{ id: "texto", ic: "leer", t: "Leer", on: true }, { id: "escuchar", ic: "sonar", t: "Escuchar" }].concat(this.pagina ? [{ id: "comentar", t: "Comentar" } as any] : [], [{ id: "cerrar-ficha", ic: "cancelar", t: "Cerrar" } as any]) as any[], ids);
    }
    const k = this.cine, l = this.luz.malla; l.visible = !!k && !c; if (k) {
      const t = k.estado == "graba" ? "● " + mmss(k.segundos()) + (k.segundos() > VMAX - 10 ? " de " + mmss(VMAX) : "") + (!k.conVoz ? " sin sonido" : k.nivel && k.nivel.mudo() ? " · no te escucho" : "") : k.estado == "pidiendo" ? "Pidiendo el micrófono…" : "Preparando…"; const sigue = menu && k.estado == "graba" ? L.filter((x) => this.perilla ? true : !/^(comentar|leer|grabar|hablar|oir|mi-cuarto|al-bosque|escanear|guardar|editar|salir)$/.test(x.id)) : [];   // mientras graba, el menú y las perillas siguen a mano: es lo que se quiere mostrar (FCA 27-dic, #203)
      L.length = 0; if (sigue.length && this.perilla) { for (const x of sigue) L.push(x); L.push({ id: "terminar", t: "Terminar" }); }
      else { L.push({ id: "", t, rojo: k.estado == "graba" }); if (k.estado == "graba") L.push({ id: "terminar", t: "Terminar", on: true, brilla: true }); for (const x of sigue) L.push(x); if (k.estado == "graba") L.splice(2 + Math.floor((L.length - 1) / 2), 0, { id: "tirar", t: this.dudando("tirar") ? "¿Seguro?" : "Descartar" }); }   // «Descartar», del otro lado del disco
      const mi = this.rumbo === null ? 0 : mira; this.luz.pintar([{ id: "", t: k.estado == "graba" ? t + (this.aviso ? "  " + this.aviso.t : "  A = terminar") : t, rojo: k.estado == "graba" }], []); l.position.set(p.x - Math.sin(mi) * 1.1, p.y + d.y * .9 - .42, p.z - Math.cos(mi) * 1.1); l.rotation.set(-.2, mi, 0, "YXZ");
    }
    if (!L.length) m.visible = false; else if (!c) this.mesa.pintar(this.aviso && this.aviso.deja && !k ? [{ id: "", t: this.aviso.t }] : L, ids); this.muneca(vr, c ? [] : L, ids, p, d, dt); if (c) { this.abre = 0; this.aro.malla.visible = false; } if (this.abre > 0 || !(this.aviso || escucha || this.hablaOk || this.saliendo || this.elige)) m.visible = false;   // abajo quedan sólo los avisos y las preguntas: el menú está en la mano (FCA 26-dic, #175: «la botonera fija ya no quiero que esté»)
    if (c && c.lee) { c.lee.cuadro(now); this.pie.malla.visible = true; this.pie.pintar(c.lee.botones(), ids); if (this.foto.position.distanceTo(p) > 4) this.cerrarComentario(); }
    else if (c) {
      if (!c.video) this.dibujarSobre(vr, c); if (c.sucio) this.pintarFoto(c); const v = c.voz, s = v.segundos(); if (v.estado == "graba" && s >= MAXSEG) v.parar();
      const t = c.envia ? "Enviando…" : c.error ? c.error : c.video ? "Video " + mmss(v.segundos()) + (v.estado == "muda" ? " sin sonido" : "") : v.estado == "graba" ? "● " + mmss(s) + (v.nivel && v.nivel.mudo() ? "  No te escucho" : s > MAXSEG - 60 ? "  Se corta en " + mmss(MAXSEG - s) : c.trazos.length ? "" : "  Hablá y dibujá con el gatillo") : v.estado == "lista" ? "Audio " + mmss(s) : v.estado == "pidiendo" ? "Pidiendo el micrófono…" : "Sin micrófono: va la foto";
      const F: any[] = [{ id: "", t, rojo: v.estado == "graba" || !!c.error }]; if (!c.envia) { F.push({ id: "enviar", t: (c.error ? "Reintentar" : "Enviar") + " · A", on: true }); if (c.trazos.length) F.push({ id: "borrar", t: "Borrar dibujo" }); if (c.video) F.push({ id: "luego", ic: "guardar", t: "Después" }); F.push({ id: "", t: " " }, { id: "cancelar", t: c.video ? this.dudando("cancelar") ? "¿Seguro? · B" : "Descartar · B" : "Cancelar · B" }); }
      this.pie.malla.visible = true; this.pie.pintar(F, ids); this.arriba.malla.visible = !!c.en && !c.envia;
      if (c.en) this.arriba.pintar([{ id: "ancla", t: "Sobre: " + (!c.anclado ? "todo el Forest" : c.cual.length > 34 ? c.cual.slice(0, 32).trim() + "…" : c.cual), on: c.anclado }], ids);
    }
    this.oido.cuadro(!!(c || this.cine || escucha), B.cam, Math.min(.05, (now - this.oidoT) / 1000)); if (escucha) this.oido.mostrar(true, B.cam); this.oidoT = now; B.oye.viento = 1.3 * this.oido.voz * Math.max(0, Math.min(2, B.num("oido_viento", 1))); B.oye.luz = .7 * this.oido.voz * Math.max(0, Math.min(2, B.num("oido_luz", .8)));
    const oye = c && c.voz && (c.voz.estado == "graba" || c.voz.estado == "pidiendo"); this.son.cuadro(B, hay && !c ? this.abejas : [], this.cine || oye || escucha || (c && c.video) ? "graba" : c && c.lee && c.lee.suena() ? "lee" : "");
    this.volar(hay && !c, p, d, dt, now); this.codigo.cuadro(vr, this.sobre.map((s) => s && s.abeja), r, p, now, this.sobre.map((s) => s && s.panel ? s.parte || "-" : "")); if (c) this.codigo.malla.visible = false;
  }
  /** el cartel se lee igual de cerca que de lejos */
  /** LOS CUERPOS SE FABRICAN UNA VEZ, de a uno por cuadro: siempre salen iguales, y rehacerlos con cada cambio del bosque era el tirón al entrar al cuarto y a la nave. Devuelve si falta alguno */
  private moldear(): boolean {
    const n = (k: string, d: number, a: number, b: number) => Math.max(a, Math.min(b, this.B.num(k, d))), ap = n("abeja_apertura", 28, 2, 90), ge = Math.round(n("abeja_generaciones", 6, 2, 8)), km = ap.toFixed(1) + "," + ge;
    if (this.moldes && this.moldes.k != km && (this.nuevos || {}).k != km) this.nuevos = { k: km }; const T = this.nuevos || (this.moldes = this.moldes || { k: km });
    for (const [e, k] of [["abeja", "abejas"], ["mariposa", "mariposas"], ["colibri", "colibries"]] as [Especie, string][]) if (n(k, 1, 0, 4) > 0 && !T[e]) { T[e] = animal(e, ap, ge); return true; } return false;
  }
  /** con la página a la vista y el casco todavía sin poner: lo que no depende de dónde esté la persona queda hecho, de a una cosa por cuadro */
  private adelanta() { if (this.B.avisado && !this.moldear()) this.B.preparaAstros(); }
  private escalaRot(l: number): number { return Math.max(1, l * .9); }
  private moldes: any = null; private nuevos: any = null; private bosqueAb: any = null;
  /** arma o rehace el enjambre: dos acompañan a quien camina; las demás rondan los árboles con comentarios o tareas, más cuanta más actividad reciente */
  private enjambre(p: any) {
    const B = this.B, n = (k: string, d: number, a: number, b: number) => Math.max(a, Math.min(b, B.num(k, d))), ap = n("abeja_apertura", 28, 2, 90), ge = Math.round(n("abeja_generaciones", 6, 2, 8)), cu = n("abejas", 1, 0, 4), cm = n("mariposas", 1, 0, 4), cc = n("colibries", 1, 0, 4), k = [ap.toFixed(1), ge, cu.toFixed(2), cm.toFixed(2), cc.toFixed(2), B.construidos].join();
    if (this.bosqueAb === k || B.porPlantar.length) return;   // primero el bosque, después sus abejas
    if (this.moldear()) return;
    this.bosqueAb = k; for (const b of this.abejas) { this.enj.remove(b.o); b.o.children.forEach((c: any) => c.material.dispose()); } this.abejas = []; this.sobre = [null, null]; if (this.nuevos) { for (const e of Object.keys(this.moldes)) if (e != "k") { this.moldes[e].hilos.dispose(); this.moldes[e].puntas.dispose(); } this.moldes = this.nuevos; this.nuevos = null; } if (cu + cm + cc <= 0) return;
    const r = azar(37), Q: any[] = []; for (const [e, c] of [["abeja", cu], ["mariposa", cm], ["colibri", cc]] as [Especie, number][]) for (let i = 0; i < Math.round(c); i++) Q.push({ e, de: null, rad: 1.9 + r() * 1.4, y: (e == "colibri" ? 3.2 : e == "mariposa" ? 3.5 : 4.1) + i * .6 });
    // alrededor de los árboles: los comentarios traen abejas y las tareas mariposas y los tickets colibríes, hasta que cada persona les ponga su palabra
    for (const o of B.T) for (const [e, c] of [["abeja", cu], ["mariposa", cm], ["colibri", cc]] as [Especie, number][]) { const a = B.flores.filter((f: any) => f.o == o && DE(f) == e).reduce((s: number, f: any) => s + .4 + 2.2 * f.hu, 0); for (let i = 0; i < Math.min(e == "abeja" ? 4 : 2, Math.ceil(a * c)); i++) Q.push({ e, de: o, rad: .9 + r() * 1.3, y: Math.max(3, o.A.alto * (.7 + .35 * r())) }); }
    if (B.plantado) for (const q of Q) { q.y = Math.min(q.y, (B.T[0] ? B.T[0].c.techo : 2.4) - .5) - .5 * r(); q.rad *= .5; }   // en el cuarto vuelan debajo del techo
    for (const q of Q.slice(0, 24)) {
      const U: any = { t: { value: 0 }, forma: { value: .4 }, bate: { value: 0 }, tarde: { value: 0 }, luz: { value: 1 }, px: B.un.px };
      const M = this.moldes[q.e], o: any = new THREE.Group(), h = new THREE.LineSegments(M.hilos, deAbeja(U, AF, ".30+.45*forma")), u = new THREE.Points(M.puntas, deAbeja(U, AP, "1.1-.45*forma")); acota(h); acota(u); h.renderOrder = u.renderOrder = 16; o.add(h); o.add(u); this.enj.add(o);
      const i = this.abejas.length; this.abejas.push({ o, U, e: q.e, M, de: q.de, a: i * 2.4 + r() * .5, rad: q.rad, y: q.y, w: (.16 + r() * .14) * (i % 2 ? -1 : 1), f: r() * 6, ve: 1, fo: .4, x: q.de ? q.de.x : p.x, z: q.de ? q.de.z : p.z, t: 0 });
    }
  }
  /** a qué comentario (abejas), tarea (mariposas) o ticket (colibríes) va cada una: primero los de su árbol, después los cercanos; los sin responder tiran más. Se queda más cuanto más reciente es la actividad */
  private visita(b: any, dt: number): any {
    if (!b.de || this.B.num("abejas_visitan", 1) < .5) { b.en = null; return null; }
    const vale = (f: any) => f.F.visible && DE(f) == b.e;
    if (b.en && (b.t > b.hasta || !vale(b.en))) { b.vio.push(b.en); b.en = null; }
    if (!b.en) {
      b.vio = b.vio || []; let F = this.B.flores.filter((f: any) => vale(f) && b.vio.indexOf(f) < 0); if (!F.length) { const u = b.vio[b.vio.length - 1]; b.vio = []; F = this.B.flores.filter(vale); if (F.length > 1) F = F.filter((f: any) => f != u); } if (!F.length) return null;
      const lejos = (f: any) => (Math.hypot(f.F.position.x - b.x, f.F.position.z - b.z) + (f.o == b.de ? 0 : 6) + (this.abejas.some((q: any) => q != b && q.en == f) ? 5 : 0)) * (f.sin ? .6 : 1);
      b.en = F.reduce((m: any, f: any) => lejos(f) < lejos(m) ? f : m); b.hasta = Infinity; b.llego = false; if (b.h === undefined) b.h = this.B.alto(b.x, b.z) + b.y;
    }
    const q = b.en.F.position, su = this.B.alto(q.x, q.z), alto = this.B.plantado ? Math.max(su + Math.min(b.y, 1.6), Math.min(q.y + .16, su + (b.de.c && b.de.c.techo || 2.4) - .4)) : Math.max(q.y + .16, su + 3.2), x = q.x - b.x, y = alto - b.h, z = q.z - b.z, l = Math.hypot(x, y, z), paso = Math.min(l, dt * b.ve * Math.min(1.5, .25 + l * .9)); if (l > .001) { b.x += x / l * paso; b.h += y / l * paso; b.z += z / l * paso; }
    if (!b.llego && l < .12) { b.llego = true; b.hasta = b.t + 5 + 8 * b.en.hu; } return b.en;
  }
  /** un hilo fino de cada una a lo que está visitando */
  private hilar(hay: boolean) {
    if (!this.hilos) { const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.BufferAttribute(new Float32Array(24 * 6), 3)); g.setAttribute("color", new THREE.BufferAttribute(new Float32Array(24 * 6), 3)); this.hilos = new THREE.LineSegments(g, new THREE.LineBasicMaterial({ vertexColors: THREE.VertexColors as any, transparent: true, depthTest: false, depthWrite: false, blending: THREE.AdditiveBlending })); this.hilos.frustumCulled = false; this.hilos.renderOrder = 16; this.enj.add(this.hilos); }
    const g = this.hilos.geometry, P = g.attributes.position, C = g.attributes.color; let n = 0; if (hay) for (const b of this.abejas) { if (!b.en || !b.o.visible || !(b.luzHilo > .02) || n > 46) continue; const a = b.o.position, q = b.en.F.position, k = .5 * b.luzHilo; P.setXYZ(n, a.x, a.y, a.z); C.setXYZ(n++, .1 * k, .08 * k, .03 * k); P.setXYZ(n, q.x, q.y, q.z); C.setXYZ(n++, k, .8 * k, .3 * k); }
    g.setDrawRange(0, n); this.hilos.visible = n > 0; if (n) P.needsUpdate = C.needsUpdate = true;
  }
  private hilos: any = null;
  /** los mismos animales, en la pantalla: se los ve volar y con un clic se va con uno */
  enPantalla(dt: number, now: number) {
    const B = this.B; if (!B.avisado || B.plantado) { this.enj.visible = false; return; } if (this.enj.parent != B.Scene) B.Scene.add(this.enj); { const f = this.transito.ficha; if (this.transito.fijo && f.parent != B.Scene) B.Scene.add(f); }
    const hay = !B.vuela.lejos && !!(B.datos && (B.datos.sueltas || B.datos.arboles.some((a: any) => a.senales))); this.enj.visible = hay; this.volar(hay, B.pos, new THREE.Vector3(0, 0, -1).applyQuaternion(B.cam.quaternion), dt, now);
  }
  private volar(hay: boolean, p: any, d: any, dt: number, now: number) {
    const agita = this.oido.agudo * Math.max(0, Math.min(2, this.B.num("oido_animales", 1)));
    if (hay) this.enjambre(p); const forma = Math.max(0, Math.min(1, this.B.num("abeja_forma", .9))), aleteo = Math.max(0, this.B.num("abeja_aleteo", 1)), tam = Math.max(.02, this.B.num("abeja_tamano", .28)) * (this.B.plantado ? .5 : 1);
    if (!this.rot && this.abejas.length) { this.rot = new Fila(.45); this.G.add(this.rot.malla); }
    let vista: any = null, mejor = 1; const v = new THREE.Vector3();
    for (const b of this.abejas) {
      b.o.visible = hay && !(this.B.astros && this.B.astros.va); if (!b.o.visible) continue; const l = v.copy(b.o.position).sub(p).length(), g = v.angleTo(d), ap = this.sobre.some((s) => s && s.abeja == b), mirada = b != this.B.sigue.de && b.t > 0 && l < LEJOS && (ap || g < (b.ve < .6 ? .20 : .13)); if (mirada && g < mejor) { mejor = ap ? 0 : g; vista = b; }
      b.ve += ((mirada ? .07 : 1) - b.ve) * (1 - Math.exp(-dt * (mirada ? 5 : 1.2))); b.t += dt * b.ve * (1 + 1.6 * agita); const k = 1 - Math.exp(-dt * .5); if (!b.de) { b.x += (p.x - b.x) * k * b.ve; b.z += (p.z - b.z) * k * b.ve; }
      const V = VUELO[b.e], tr = b.t / 3, fr = tr - Math.floor(tr), li = b.e == "colibri" ? 3 * (Math.floor(tr) + (fr > .45 ? 1 : (fr / .45) * (fr / .45) * (3 - 2 * fr / .45))) : b.t, q = b.a + li * b.w, en = this.visita(b, dt), rr = en ? .22 + .06 * Math.sin(b.t * .43 + b.f) : b.rad + .5 * Math.sin(b.t * .43 + b.f), x = b.x + Math.cos(q) * rr, z = b.z + Math.sin(q) * rr, y = (en ? this.B.plantado ? b.h : Math.max(b.h, this.B.alto(x, z) + 3.25) : this.B.alto(x, z) + b.y) + (en ? .05 : .22) * Math.sin(b.t * .9 + b.f) + .05 * Math.sin(b.t * 3.1); v.set(x, y, z);
      const s = Math.sign(b.w); let gi = Math.atan2(-Math.sin(q) * s, Math.cos(q) * s); if (en) { const c = en.F.position, g0 = b.gi === undefined ? gi : b.gi, da = Math.atan2(c.x - x, c.z - z) - g0; gi = b.gi = g0 + Math.atan2(Math.sin(da), Math.cos(da)) * (1 - Math.exp(-dt * 3)); } gi = this.B.sigue.empuje(b, v, gi, dt); b.luzHilo = (b.luzHilo || 0) + ((en && b.llego ? 1 : 0) - (b.luzHilo || 0)) * (1 - Math.exp(-dt * 2)); b.o.position.copy(v); b.o.rotation.set(-V.alza * (b.e == "colibri" ? .45 + .55 * Math.min(1, Math.max(0, fr - .3) * 3) : 1), gi, b.e == "abeja" ? 0 : .10 * Math.sin(b.t * .7 + b.f), "YXZ"); b.o.scale.setScalar(tam * V.tam * (ap ? 1.25 : 1)); b.fo += ((mirada ? 1 : forma) - b.fo) * (1 - Math.exp(-dt * (mirada ? 2.2 : .8))); b.fase = (b.fase || 0) + dt * V.bate * (.25 + .75 * b.ve) * aleteo * (1 + 1.2 * agita);   // mirarla la frena y le da forma
      b.U.t.value += dt * (.3 + b.ve); b.U.forma.value = b.fo; const fa = b.fase + b.f; b.U.bate.value = aleteo ? V.base + V.amp * Math.sin(fa) : V.base; b.U.tarde.value = aleteo ? -V.flex * V.amp * Math.cos(fa) : 0; b.o.position.y -= tam * V.sube * Math.sin(fa) * 2; b.U.luz.value = ap ? 1.5 : 1;
    }
    this.hilar(hay);
    const sal = (window as any).moSalidaVR; if (sal) this.marcar(sal);
    { const s = this.sobre.filter((x) => x && x.astro)[0], z = this.sobre.filter((x) => x && x.parte && x.astro)[0]; this.transito.boton = z ? z.parte : ""; this.transito.cuadro(s && !this.com ? s.astro : "", p, dt); if (sal) this.transito.ventanas.cuadro(sal, this.G, this.sobre, dt); }
    const cs = this.sobre.filter((s) => s && s.condor)[0], cd = !!cs; if (cd && !this.alto) { this.alto = new Fila(.45); this.G.add(this.alto.malla); } if (this.alto) { const m = this.alto.malla; m.visible = cd; if (cd) { const q = cs.condor.malla.position, l = q.distanceTo(p); this.alto.pintar([{ id: "", t: "Cóndor · gatillo: " + (this.B.sigue.condor && cs.condor == this.B.condor ? "volver" : this.B.sigue.puede ? "ir con él" : this.B.vuela.va ? "bajar" : "modo águila") }], []); this.alto.medir(); m.position.copy(q); m.position.y -= .05 * l + 1.5; m.lookAt(p); m.scale.multiplyScalar(this.escalaRot(l)); } }
    if (this.rot) { if (vista && this.B.ficha3d && !this.sobre.some((x) => x && x.abeja == vista)) vista = null; /* con una ficha abierta, el cartel de una abeja que pasa no la tapa: sólo si se la señala */ const m = this.rot.malla; m.visible = !!vista; if (vista) { this.rot.pintar([{ id: "", t: NOMBRE[vista.e] + " · " + (this.codigo.prendido ? "gatillo: cómo está " + HECHO[vista.e] : vista == this.B.sigue.de ? "gatillo: volver" : this.B.sigue.puede ? (vista.en ? this.B.resumen(vista.en) + " · " : "") + "gatillo: ir con " + (vista.e == "colibri" ? "él" : "ella") : vista.en ? this.B.resumen(vista.en) + " · gatillo: abrir" : B_T(this.B.mirada)) }], []); this.rot.medir(); m.position.copy(vista.o.position); m.position.y -= .26 * Math.min(1, m.position.distanceTo(p)); m.rotation.set(0, Math.atan2(p.x - m.position.x, p.z - m.position.z), 0); m.scale.multiplyScalar(Math.max(.15, m.position.distanceTo(p)) * .9);   /* siempre el mismo tamaño a la vista: si pasa junto a la cara no la llena */ } }
  }
}
const LEJOS = 8;   // más lejos una abeja se ve, pero no tapa lo que se quiere señalar
const B_T = (mirada: number) => mirada ? "gatillo: volver a todo" : "gatillo: modo abeja";
