/**
 * ESCENA: varios .cfg en un mismo mundo (FCA 26-dic-2026: «que todos queden conectados a la misma cámara… un CFG escena donde van a estar los otros CFGs»).
 * Contrato mínimo: una escena tiene nombre, hijos y texturas con nombre.
 *  · Un efecto se anota con `escena` = nombre en su .cfg. Desde ahí simula como siempre, pero no dibuja con su cámara: ofrece su `grupo` (THREE.Group) y la escena lo pone en su mundo, con su cámara y su z-buffer.
 *  · Una textura se publica con un nombre y la lee quien la pida (p. ej. `altura_de` = relieve). No importa de dónde salga: un shader, una imagen, una medición u otra obra.
 * Hacen de escena el plugin `escena` y bosque3d. El que dirige decide qué hijo está prendido: apagado no calcula ni dibuja.
 */
export interface moHijo { grupo: any; prendido: boolean; intensidad: number; reset(): void; sitio?(): { x: number, y: number, z: number, gira: number, inclina?: number, ladea?: number, tamano: number, madre: string }; radio?(): number; }
export class moEscena {
  hijos: { [nombre: string]: moHijo } = {};
  texturas: { [nombre: string]: { t: any, ancho: number } } = {};   // ancho = metros de mundo que cubre la textura
  entorno: any = { niebla: { value: 0 }, t: { value: 0 }, fino: { value: 1 } };
  private static todas: { [nombre: string]: moEscena } = {};
  static de(nombre: string): moEscena { return this.todas[nombre] || (this.todas[nombre] = new moEscena()); }
}
