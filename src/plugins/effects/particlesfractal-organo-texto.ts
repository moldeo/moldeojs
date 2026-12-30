import * as THREE from "three";
import { rotulo, deRotulo } from "./bosque3d-rotulo";
/**
 * LO QUE SE ESTÁ VIENDO, ESCRITO DENTRO DE LA PIEZA (FCA #279: «como una descripción dentro de la misma pieza… cuál es la proporción de elementos acá»; #277: «¿qué son las sondas que viajan?»).
 * Las proporciones no están escritas en ningún lado: se cuentan de las células vivas (particlesfractal-organo.ts, contar) y cambian mientras crece o cuando se le saca un pedazo.
 * Se dibuja en la escena y no en la página, así se lee igual en la pantalla, en el teléfono y con el casco.
 */
const EL = [["Tierra", "#eedebd", "el borde, lo que sostiene"], ["Agua", "#4f9fdc", "la humedad"], ["Aire", "#ffd138", "el nervio y lo que lo rodea"], ["Fuego", "#e0402f", "el calor, lo que tira"]];
const QUE: { [k: string]: string[] } = {
  hueso: ["Hueso", "Domina la tierra: se endurece desde el borde hacia adentro. En el medio queda el fuego de la médula."],
  piel: ["Piel", "Domina el agua. Arriba, donde se termina el cuerpo, se seca; abajo queda el calor."],
  nervio: ["Nervio", "Domina el aire: muchos hilos cruzan de una punta a la otra y todo lo que tienen cerca se vuelve aire."],
  musculo: ["Músculo", "Domina el fuego. Cuando le llega el aviso, el fuego tira y el músculo se acorta."],
  miembro: ["Miembro", "Hueso, cinco músculos, un nervio y piel, abiertos en capas. Adentro de cada uno están los cuatro elementos."],
  articulacion: ["Articulación", "Dos huesos y un disco de agua entre ellos. Los músculos de cada lado tiran a contratiempo y la doblan."],
};
/** de qué órgano se habla */
export const cualEs = (elemento: number, lamina: number): string => ["hueso", "piel", "nervio", "musculo", lamina > .5 ? "miembro" : "articulacion"][Math.max(0, Math.min(4, Math.round(elemento)))];
/** enteros que suman 100: lo que sobra al redondear va a los que más perdieron */
export function enCien(p: number[]): number[] { const s = p.reduce((a, x) => a + x, 0) || 1, q = p.map((x) => x / s * 100), r = q.map(Math.floor), f = q.map((x, i) => [x - r[i], i]).sort((a, b) => b[0] - a[0]); for (let k = 0, n = 100 - r.reduce((a, x) => a + x, 0); k < n; k++) r[f[k][1]]++; return r; }
const W = 1024, M = 44;
export class TextoOrgano {
  private cv = document.createElement("canvas"); private tex: any; private clave = ""; private E: any = null; private C: any = null; malla: any; /** ancho sobre alto */ ar = 1; /** lo último que se escribió: tierra, agua, aire y fuego, de 100 */ dice: number[] = [];
  constructor() { this.cv.width = W; this.cv.height = 8; this.tex = rotulo(this.cv); this.malla = new THREE.Mesh(new THREE.PlaneBufferGeometry(1, 1), deRotulo(new THREE.MeshBasicMaterial({ map: this.tex, transparent: true, depthTest: false, depthWrite: false }))); this.malla.renderOrder = 20; this.malla.visible = false; this.malla.frustumCulled = false; }
  /** `p` = cuánto suma cada elemento · `n` = cuántas células vivas. Sólo vuelve a dibujar si cambió algo que se lee */
  poner(cual: string, p: number[], n: number, aviso: boolean, late: boolean) {
    if (!(n > 0)) { this.malla.visible = false; this.clave = ""; return; }
    const r = enCien(p), m = n < 1000 ? n : Math.round(n / 100) * 100, k = [cual, r, m, aviso, late].join(); if (k == this.clave) return; this.clave = k; this.dice = r; this.malla.visible = true;
    const g = this.cv.getContext("2d"), F = (t: number, w = 400) => g.font = w + " " + t + "px system-ui,'DejaVu Sans',sans-serif", Q = QUE[cual], L: any[] = []; let y = M;
    const parrafo = (t: string, s: number, color: string, w = 400) => { F(s, w); let l = ""; for (const x of t.split(" ")) { if (l && g.measureText(l + " " + x).width > W - M * 2) { L.push([l, s, color, w, y += s]); y += s * .3; l = x; } else l = l ? l + " " + x : x; } L.push([l, s, color, w, y += s]); y += s * .3; };
    parrafo(Q[0], 64, "#ffffff", 600); y += 8; parrafo(Q[1], 40, "#dfe9ee"); y += 22; const filas = y, orden = [0, 1, 2, 3].sort((a, b) => r[b] - r[a] || a - b); y += 4 * 82 + 10;
    parrafo(`Contado en ${("" + m).replace(/\B(?=(\d{3})+$)/g, ".")} células`, 32, "#a9bcc6"); if (aviso) { y += 14; parrafo("La luz que corre es el aviso: cada célula del nervio se lo pasa a la que sigue." + (cual == "musculo" || cual == "miembro" || cual == "articulacion" ? " Donde lo oye el fuego, el músculo tira." : ""), 36, "#fff3c4"); } if (late) { y += 8; parrafo("La onda que hincha es el latido: se nota donde hay agua.", 36, "#bfe2f7"); }
    this.cv.height = Math.ceil(y + M * .7); this.ar = W / this.cv.height; const H = this.cv.height, R = 34; g.clearRect(0, 0, W, H); g.fillStyle = "rgba(6,11,17,.80)"; g.beginPath(); g.moveTo(R, 0); g.arcTo(W, 0, W, H, R); g.arcTo(W, H, 0, H, R); g.arcTo(0, H, 0, 0, R); g.arcTo(0, 0, W, 0, R); g.fill(); g.textBaseline = "alphabetic";
    for (const [t, s, c, w, b] of L) { F(s, w); g.fillStyle = c; g.fillText(t, M, b); }
    orden.forEach((e, i) => { const a = filas + i * 82, ancho = W - M * 2; F(40, 600); g.fillStyle = "#fff"; g.fillText(`${EL[e][0]} ${r[e]} %`, M, a + 40); F(34); g.fillStyle = "#c4d2d9"; g.textAlign = "right"; g.fillText(EL[e][2], W - M, a + 40); g.textAlign = "left"; g.fillStyle = "rgba(255,255,255,.14)"; g.fillRect(M, a + 54, ancho, 14); g.fillStyle = EL[e][1]; g.fillRect(M, a + 54, Math.max(r[e] ? 4 : 0, ancho * r[e] / 100), 14); });
    this.tex.needsUpdate = true;
  }
  /** en la pantalla: parada, abajo; apaisada, a la izquierda. Devuelve cuánto correr y achicar el órgano para que no se tapen */
  enPantalla(w: number, h: number): { x: number, y: number, k: number } {
    if (!this.E) { this.E = new THREE.Scene(); this.C = new THREE.OrthographicCamera(0, 1, 1, 0, -1, 1); this.E.add(this.malla); } const c = this.C, m = Math.min(w, h) * .035; c.right = w; c.top = h; c.updateProjectionMatrix(); let a: number, al: number;
    if (h > w) { a = Math.min(w - m * 2, h * .40 * this.ar); al = a / this.ar; this.malla.position.set(w / 2, m + al / 2, 0); this.malla.scale.set(a, al, 1); return this.malla.visible ? { x: 0, y: (al + m) / h / 2, k: Math.min(1, (1 - (al + m) / h) * 1.35) } : { x: 0, y: 0, k: 1 }; }
    a = Math.min(w * .32, (h - m * 2) * this.ar); al = a / this.ar; this.malla.position.set(m + a / 2, h / 2, 0); this.malla.scale.set(a, al, 1); return this.malla.visible ? { x: (a + m) / h / 2, y: 0, k: 1 - (a + m) / w } : { x: 0, y: 0, k: 1 };
  }
  dibujar(render: (E: any, C: any) => void) { if (this.malla.visible) render(this.E, this.C); }
  soltar() { if (this.malla.parent) this.malla.parent.remove(this.malla); this.tex.dispose(); this.malla.geometry.dispose(); this.malla.material.dispose(); }
}
