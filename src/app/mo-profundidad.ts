import * as THREE from "three";
/**
 * LA PROFUNDIDAD EN VIVO DEL CASCO (FCA #262: que un mueble no corte a la persona que está en el cuarto). El Quest 3 la da como una textura de la placa con una capa por ojo, y sólo vale
 * durante el cuadro: por eso se lee primero, antes de que three dibuje. Hace falta `gl2=1` (mo-gl2.ts). La página no puede guardar esa textura ni manda nada de ella: al server va sólo el
 * tipo de dato y el tamaño.
 *  · `mira[ojo]` = de un punto del cuarto (metros, el mismo espacio que los planos del casco) al lugar de la textura; la w de ese resultado es la distancia hacia adelante.
 *  · `clave` = cómo se pasa a metros: (cerca, lejos, 0) si viene como una profundidad de placa (lejos 0 = infinito), o (0, 0, escala) si es una distancia.
 */
/** de lo que dice la textura a metros hacia adelante, con `clave`; -1 = ahí el casco no midió */
export const EN_METROS = `float metros(float r, vec3 k) { if (r <= 0.0 || r >= 1.0 && k.x > 0.0) return -1.0; return k.x > 0.0 ? (k.y > 0.0 ? k.x * k.y / (k.y - r * (k.y - k.x)) : k.x / (1.0 - r)) : r * k.z; }`;
export const PIDE: any = { depthSensing: { usagePreference: ["gpu-optimized"], dataFormatPreference: ["unsigned-short", "float32"], formatPreference: ["unsigned-short", "float32"], matchDepthView: true } };
export class Profundidad {
  /** false = este casco no la da */ get sirve(): boolean { return this.fallas <= 20; }
  hay = false; textura: any = null; capa = [0, 1]; mira = [new THREE.Matrix4(), new THREE.Matrix4()]; clave = new THREE.Vector3(); lado = new THREE.Vector2(1, 1);
  private lazo: any = null; private dicho = false; private anda = true; private fallas = 0; private inv = new THREE.Matrix4();
  constructor(private R: any, private s: any, private avisar: (t: string) => void) {
    const X = (window as any).XRWebGLBinding, uso = this.lee("depthUsage"); if (!X || !R.capabilities.isWebGL2 || (uso && uso != "gpu-optimized")) { this.fallas = 99; avisar("vivo=no " + (X ? "" : "sin enlace ") + (R.capabilities.isWebGL2 ? "" : "sin gl2 ") + uso); return; }
    try { this.lazo = new X(s, R.getContext()); } catch (e) { this.fallas = 99; avisar("vivo=no " + String(e && (e as any).name || e)); }
  }
  private lee(n: string): string { try { return String(this.s[n] || ""); } catch (e) { return ""; } }   // sin permiso, leerlo da error
  /** cada cuadro, antes que nada. `usa` = si algo la está mirando: apagada no le cuesta al casco */
  cuadro(f: any, ref: any, usa: boolean) {
    this.hay = false; if (this.fallas > 20 || !ref) return;
    if (usa != this.anda) { this.anda = usa; try { const k = usa ? this.s.resumeDepthSensing : this.s.pauseDepthSensing; if (k) k.call(this.s); } catch (e) { /* queda como estaba */ } } if (!usa) return;
    try {
      const p = f.getViewerPose(ref); if (!p) return; let n = 0;
      p.views.slice(0, 2).forEach((v: any, i: number) => {
        const d = this.lazo.getDepthInformation(v); if (!d || !d.texture || d.textureType === "texture-2d") return; n++;
        this.capa[i] = d.imageIndex === undefined || d.imageIndex === null ? i : d.imageIndex; this.mira[i].fromArray(d.projectionMatrix || v.projectionMatrix).multiply(this.inv.fromArray((d.transform || v.transform).inverse.matrix));
        const c = d.depthNear, l = d.depthFar; if (c > 0) this.clave.set(c, isFinite(l) ? l : 0, 0); else this.clave.set(0, 0, (d.rawValueToMeters || 1) * (this.lee("depthDataFormat") == "float32" ? 1 : 65535)); this.lado.set(d.width || 256, d.height || 256);
        if (!this.textura) { this.textura = new (THREE as any).DataTexture2DArray(null, 1, 1, 1); this.textura.version = 0; } this.R.properties.get(this.textura).__webglTexture = d.texture;   // la textura es del casco: three sólo la enlaza
        if (!this.dicho) { this.dicho = true; this.avisar("vivo=" + (this.lee("depthDataFormat") || "?") + " " + d.width + "x" + d.height + " capa " + d.imageIndex + " " + d.textureType + " cerca " + c + " lejos " + l + " escala " + d.rawValueToMeters + " propia " + !!d.projectionMatrix); }
      }); this.hay = n == p.views.length;
    } catch (e) { if (++this.fallas > 20) this.avisar("vivo=error " + String(e && (e as any).name || e)); }
  }
}
