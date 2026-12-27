import * as THREE from "three";
import { Sombra } from "../plugins/effects/bosque3d-sombra";
/**
 * ESCENA: varios .cfg en un mismo mundo (FCA 26-dic-2026: «que todos queden conectados a la misma cámara… un CFG escena donde van a estar los otros CFGs»).
 * Contrato mínimo: una escena tiene nombre, hijos y texturas con nombre.
 *  · Un efecto se anota con `escena` = nombre en su .cfg. Desde ahí simula como siempre, pero no dibuja con su cámara: ofrece su `grupo` (THREE.Group) y la escena lo pone en su mundo, con su cámara y su z-buffer.
 *  · Una textura se publica con un nombre y la lee quien la pida (p. ej. `altura_de` = relieve). No importa de dónde salga: un shader, una imagen, una medición u otra obra.
 * Hacen de escena el plugin `escena` y bosque3d. El que dirige decide qué hijo está prendido: apagado no calcula ni dibuja.
 */
export interface moHijo { grupo: any; prendido: boolean; intensidad: number; reset(): void; sitio?(): { x: number, y: number, z: number, gira: number, inclina?: number, ladea?: number, tamano: number, madre: string }; radio?(): number; }
const color = (r: number, g: number, b: number): any => ({ value: new THREE.Color(r, g, b), base: [r, g, b] });
export class moEscena {
  hijos: { [nombre: string]: moHijo } = {};
  texturas: { [nombre: string]: { t: any, ancho: number } } = {};   // ancho = metros de mundo que cubre la textura
  entorno: any = { niebla: { value: 0 }, funde: { value: 0 }, piso: null, t: { value: 0 }, fino: { value: 1 }, luna: { dir: { value: new THREE.Vector3(-.46, .66, .59) }, col: color(1.35, 1.42, 1.5) }, sol: { dir: { value: new THREE.Vector3(0, -1, 0) }, col: color(0, 0, 0) }, ambiente: color(.34, .42, .6), horizonte: color(0, 0, 0) };   // la luz: sin cielo, una luna fija
  /** quién hace las sombras y sus uniformes, si la escena las tiene (bosque3d-sombra.ts) */
  sombra: any = new Sombra();
  private static todas: { [nombre: string]: moEscena } = {};
  static de(nombre: string): moEscena { return this.todas[nombre] || (this.todas[nombre] = new moEscena()); }
}
/** VIENTO de la escena: lo comparten los hilos de bosque3d y los de Partículas Fractales. `p` = punto en metros desde el pie de la planta */
export const SOPLO = `uniform float viento;vec3 soplo(vec3 p,float t){vec2 b=vec2(modelMatrix[3].x,modelMatrix[3].z);float h=max(0.,p.y),f=dot(b,vec2(.8,.6))*.22,s=.55+.45*sin(t*.55-f)+.25*sin(t*1.9-f*2.),k=.5*s*pow(h*.25,1.6);return viento*vec3(.8*k,.13*length(p.xz)*min(1.,h*.4)*sin(t*1.4+p.x*.9-p.z*.7-f),.6*k);}`;
