import * as THREE from "three";
/**
 * TEXTO QUE SE LEE DE CERCA Y DE LEJOS (FCA #222, 28-dic-2026: «lo alejo y no lo leo; ¿por qué se pixela tanto cuando me alejo?»).
 * Con una sola medida, al alejar el cartel la placa saltea puntos del dibujo y las letras se rompen. Acá el dibujo se guarda también a la mitad, al cuarto…, y se usa la que corresponde a la distancia.
 * La placa sólo hace esas copias si los lados son potencias de dos: el dibujo se pasa estirado a un lienzo así, y el plano que lo muestra le devuelve su proporción.
 * Quien dibuja no cambia nada: pinta en su lienzo y pone `needsUpdate`, como siempre.
 */
export function rotulo(cv: HTMLCanvasElement): any {
  const P = document.createElement("canvas"), c = P.getContext("2d"), t: any = new THREE.CanvasTexture(P), dos = (n: number) => Math.min(2048, Math.pow(2, Math.ceil(Math.log(Math.max(1, n)) / Math.LN2)));
  const pasar = () => { if (!cv.width || !cv.height) return; const w = dos(cv.width), h = dos(cv.height); if (P.width != w || P.height != h) { P.width = w; P.height = h; } else c.clearRect(0, 0, w, h); c.drawImage(cv, 0, 0, w, h); };
  t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 4; Object.defineProperty(t, "needsUpdate", { set: (si: boolean) => { if (si) { pasar(); t.version++; } } }); t.needsUpdate = true; return t;
}
/** el material de un cartel: elige una copia un poco más fina de la que tocaría, que es lo que las letras necesitan */
export function deRotulo(m: any): any { m.onBeforeCompile = (s: any) => { s.fragmentShader = s.fragmentShader.replace("#include <map_fragment>", "vec4 tr=texture2D(map,vUv,-.8);tr=mapTexelToLinear(tr);diffuseColor*=tr;"); }; return m; }
