import * as THREE from "three";
import { adentro } from "../../app/mo-cuarto";
import { EN_METROS } from "../../app/mo-profundidad";
/**
 * LA GENTE DELANTE DE LOS ÁRBOLES, en «Mi cuarto» sin nave (FCA #262). Antes que la escena se anota en la placa a qué distancia está lo de verdad, sin pintar nada: lo que queda detrás
 * de una persona o de un mueble no se dibuja, y ahí se ve el cuarto.
 * Las paredes, el techo y el piso NO cuentan: el árbol crece a través del techo a propósito. Por eso se dibuja la forma del cuarto donde está parada la persona (su piso levantado hasta el techo) y vale
 * sólo lo que el casco mide bastante antes que esa forma. Sin cuarto escaneado no se usa. Lo real se cuenta un poco más lejos de lo medido, para que el ruido no muerda lo que lo toca.
 * Los menús y los carteles no miran la profundidad: se ven siempre. En la nave lo hace `bosque3d-nave.ts`, que además tiene que abrir el bosque.
 */
const LADOS = 24;   // paredes del cuarto donde está parada la persona
const VS = `varying vec4 d; varying vec3 l; uniform mat4 uD; void main() { l = position; d = uD * vec4(position, 1.0); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`;
const FS = `precision highp float; precision highp sampler2DArray; varying vec4 d; varying vec3 l; uniform vec3 uO; uniform vec4 uE[${LADOS}]; uniform float uN; uniform mat4 uP; uniform sampler2DArray uT; uniform float uCapa; uniform vec3 uK; ${EN_METROS}
void main() { vec2 u = d.xy / d.w * 0.5 + 0.5; if (d.w <= 0.0 || any(lessThan(u, vec2(0.0))) || any(greaterThan(u, vec2(1.0)))) discard;
  float z = metros(texture(uT, vec3(u, uCapa)).r, uK); float m = max(0.22, 0.08 * z); if (z < 0.0 || z > d.w - max(0.22, 0.08 * d.w)) discard;
  // en un cuarto con entrantes, una pared que sobresale también queda antes que la forma: el punto medido no puede estar sobre ninguna pared
  vec2 q = mix(uO, l, z / d.w).xz; for (int i = 0; i < ${LADOS}; i++) { if (float(i) >= uN) break; vec2 a = uE[i].xy, e = uE[i].zw - a, p = q - a; p -= e * clamp(dot(p, e) / max(dot(e, e), 1e-6), 0.0, 1.0); if (dot(p, p) < m * m) discard; }
  z = z * 1.06 + 0.08; gl_FragDepth = clamp((uP[3][2] / z - uP[2][2]) * 0.5 + 0.5, 0.0, 1.0); gl_FragColor = vec4(0.0); }`;
export class Gente {
  malla: any = null; private clave = ""; private cab = new THREE.Vector3();
  /** el cuarto como caja cerrada: paredes, piso y techo */
  private caja(P: number[][], y0: number, y1: number): any {
    const A: number[] = [], T = THREE.ShapeUtils.triangulateShape(P.map((q) => new THREE.Vector2(q[0], q[1])), []); for (const y of [y0, y1]) for (const t of T) for (const i of t) A.push(P[i][0], y, P[i][1]);
    P.forEach((a, i) => { const b = P[(i + 1) % P.length]; A.push(a[0], y0, a[1], b[0], y0, b[1], a[0], y1, a[1], b[0], y0, b[1], b[0], y1, b[1], a[0], y1, a[1]); }); const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.BufferAttribute(new Float32Array(A), 3)); return g;
  }
  cuadro(vr: any, cam: any, va: boolean) {
    va = va && !!vr && vr.real && vr.personas && !!vr.vivo; if (va) vr.usaVivo = true; let c: any = null;
    if (va && vr.vivo.hay && vr.cuartos) { const p = vr.rig.worldToLocal(this.cab.copy(cam.position)); c = vr.cuartos.filter((q: any) => q.P && q.P.length > 2 && adentro(p.x, p.z, q.P))[0]; } if (!c) { if (this.malla) this.malla.visible = false; return; }
    if (!this.malla) {
      const U = { uD: { value: new THREE.Matrix4() }, uP: { value: new THREE.Matrix4() }, uT: { value: null as any }, uCapa: { value: 0 }, uK: { value: new THREE.Vector3() }, uO: { value: new THREE.Vector3() }, uE: { value: Array.from({ length: LADOS }, () => new THREE.Vector4()) }, uN: { value: 0 } }, m: any = new THREE.ShaderMaterial({ vertexShader: VS, fragmentShader: FS, uniforms: U, side: THREE.DoubleSide, colorWrite: false, depthTest: true, depthWrite: true });
      const o: any = this.malla = new THREE.Mesh(new THREE.BufferGeometry(), m); o.name = "gente"; o.frustumCulled = false; o.renderOrder = -4999;
      o.onBeforeRender = (_R: any, _s: any, q: any) => { const V = (window as any).moSalidaVR.vivo; if (!V) return; const i = q.viewport && q.viewport.x > 0 ? 1 : 0; U.uD.value = V.mira[i]; U.uP.value.copy(q.projectionMatrix); (window as any).moSalidaVR.rig.worldToLocal(U.uO.value.setFromMatrixPosition(q.matrixWorld)); U.uCapa.value = V.capa[i]; U.uK.value = V.clave; U.uT.value = V.textura; m.uniformsNeedUpdate = true; };
    }
    const t = c.techo > 1.5 ? c.techo : 2.6, k = JSON.stringify([c.P, t]); if (k != this.clave) { this.clave = k; this.malla.geometry.dispose(); this.malla.geometry = this.caja(c.P, 0, t);
      const U = this.malla.material.uniforms, P = c.P, n = P.length > 4 && P.length <= LADOS ? P.length : 0; U.uN.value = n; for (let i = 0; i < n; i++) { const a = P[i], b = P[(i + 1) % n]; U.uE.value[i].set(a[0], a[1], b[0], b[1]); } }   // con cuatro paredes no hay entrantes: no hace falta mirarlo
    if (this.malla.parent != vr.rig) vr.rig.add(this.malla); this.malla.visible = true;
  }
}
