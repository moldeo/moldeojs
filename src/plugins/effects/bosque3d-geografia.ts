import * as THREE from "three";
import { rotulo } from "./bosque3d-rotulo";
import { lugarDe } from "./planeta-costas";
/**
 * EL PLANETA DICE QUÉ ES CADA COSA (FCA #274, 30-dic-2026: «me cuesta entender el mapa»). Desde arriba se veían costas, muchas de noche, y los nombres de los proyectos, pero nada que dijera qué continente es ni dónde está uno.
 * Acá van los nombres de continentes y océanos: sin recuadro, más apagados que los proyectos, y ceden el lugar. Si un proyecto ocupa ese pedazo, el nombre del continente no se escribe.
 */
const N: [string, number, number, number][] = [["América del Sur", -13, -57, 0], ["América del Norte", 46, -101, 0], ["África", 6, 20, 0], ["Europa", 51, 17, 0], ["Asia", 47, 92, 0], ["Oceanía", -25, 134, 0], ["Antártida", -82, 30, 0], ["Océano Atlántico", 27, -45, 1], ["Océano Atlántico Sur", -28, -15, 1], ["Océano Pacífico", 8, -140, 1], ["Océano Pacífico Sur", -32, -115, 1], ["Océano Índico", -22, 78, 1], ["Océano Ártico", 84, -20, 1]];
export class Geografia {
  S: any[] = []; private p: any[] = []; private o: number[] = [];
  /** escribe el que sigue. Uno por cuadro: los trece juntos eran un cuadro de 24 ms, justo mientras se sube */
  private armar() {
    { const [t, la, lo, mar] = N[this.S.length];
      const c = document.createElement("canvas"), g = c.getContext("2d"), F = (mar ? "italic 400 " : "600 ") + "44px system-ui,sans-serif", x = mar ? t : t.toUpperCase(); g.font = F; c.width = Math.ceil(g.measureText(x).width) + 28; c.height = 64; g.font = F; g.textAlign = "center"; g.textBaseline = "middle";
      g.lineJoin = "round"; g.lineWidth = 9; g.strokeStyle = "rgba(3,8,14,.75)"; g.strokeText(x, c.width / 2, 33); g.fillStyle = mar ? "#a9cdea" : "#e9e2cc"; g.fillText(x, c.width / 2, 33);
      const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: rotulo(c), transparent: true, depthTest: false, depthWrite: false })); s.userData.ar = c.width / c.height; s.renderOrder = 19.7; s.visible = false; s.name = "geografia"; this.S.push(s); this.p.push(lugarDe(la, lo)); this.o.push(0);
    }
  }
  /** `T` = lo que ya está escrito (centro y mitad de ancho y de alto, en `u` por metro a un metro de distancia); lo que se escribe acá se agrega */
  cuadro(Sc: any, cam: any, dt: number, O: any, c: any, R: number, ver: number, alto: number, u: number, T: number[][]) {
    if (this.S.length < N.length) { if (ver >= .02) this.armar(); if (!this.S.length) return; } const v = new THREE.Vector3(), w = new THREE.Vector3(), e = cam.position.clone().sub(c).normalize(), qi = cam.quaternion.clone().inverse();
    this.S.forEach((s, i) => {
      v.copy(this.p[i]).applyQuaternion(O); const de = e.dot(v), l = v.multiplyScalar(R * 1.03).add(c).distanceTo(cam.position); w.copy(v).sub(cam.position).applyQuaternion(qi); let si = ver > .02 && de > .52 && w.z < 0;
      if (si) { const z = Math.max(.01, -w.z), x = w.x / z * u, y = w.y / z * u, a = alto * s.userData.ar / 2 * u, b = alto / 2 * u, f = this.o[i] > .05 ? .92 : 1.12; if (T.some((t) => Math.abs(t[0] - x) < t[2] + a * f && Math.abs(t[1] - y) < t[3] + b * f)) si = false; else T.push([x, y, a, b]); }
      const q = this.o[i] += ((si ? 1 : 0) - this.o[i]) * (1 - Math.exp(-dt * 7)); s.visible = q * ver > .02 && de > .4; if (!s.visible) return; if (s.parent != Sc) Sc.add(s); s.position.copy(v); s.scale.set(alto * l * s.userData.ar, alto * l, 1); s.material.opacity = q * ver * .85 * Math.min(1, Math.max(0, (de - .4) / .2));
    });
  }
  sacar() { this.S.forEach((s, i) => { this.o[i] = 0; s.visible = false; if (s.parent) s.parent.remove(s); }); }
}
