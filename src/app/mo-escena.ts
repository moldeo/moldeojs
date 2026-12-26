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
/** VIENTO de la escena: lo comparten los hilos de bosque3d y los de Partículas Fractales. `p` = punto en metros desde el pie de la planta */
export const SOPLO = `uniform float viento;vec3 soplo(vec3 p,float t){vec2 b=vec2(modelMatrix[3].x,modelMatrix[3].z);float h=max(0.,p.y),f=dot(b,vec2(.8,.6))*.22,s=.55+.45*sin(t*.55-f)+.25*sin(t*1.9-f*2.),k=.5*s*pow(h*.25,1.6);return viento*vec3(.8*k,.13*length(p.xz)*min(1.,h*.4)*sin(t*1.4+p.x*.9-p.z*.7-f),.6*k);}`;
/** BRISA: la de los árboles de Partículas Fractales (FCA #180: «la animación está rara»). El árbol entero se inclina apenas y respira; ninguna onda recorre las ramas. Las raíces no se mueven */
export const BRISA = `vec3 brisa(vec3 p,float t){vec2 b=vec2(modelMatrix[3].x,modelMatrix[3].z);float h=max(0.,p.y),f=dot(b,vec2(.8,.6))*.22,k=.10*(.55+.45*sin(t*.4-f))*pow(h*.25,1.6);return viento*vec3(.8*k,.022*length(p.xz)*min(1.,h*.3)*sin(t*.7-f+p.x*.12-p.z*.09),.6*k);}`;
