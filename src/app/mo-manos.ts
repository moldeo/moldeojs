import * as THREE from "three";
/**
 * LAS MANOS dentro del casco (FCA 26-dic-2026, #160 y #175: «tampoco lo estoy viendo mi mano»).
 * El casco da 25 articulaciones por mano; cada hueso se dibuja como un haz de hilos, igual que los árboles. También en el cuarto propio (#179): el bosque tapa las de verdad y no se ven.
 */
const DEDOS = [["thumb-metacarpal", "thumb-phalanx-proximal", "thumb-phalanx-distal", "thumb-tip"]].concat(["index", "middle", "ring", "pinky"].map((d) => ["metacarpal", "phalanx-proximal", "phalanx-intermediate", "phalanx-distal", "tip"].map((p) => d + "-finger-" + p)));
const HUESOS: string[][] = []; for (const d of DEDOS) { HUESOS.push(["wrist", d[0]]); for (let i = 1; i < d.length; i++) HUESOS.push([d[i - 1], d[i]]); }
const HILOS = 7;
export class moMano {
  malla: any; visible = false; punta: any = null; muneca: any = null; palma: any = null; private p: Float32Array;
  constructor() {
    const n = HUESOS.length * HILOS * 2, c = new Float32Array(n * 3), g = new THREE.BufferGeometry(); this.p = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) { const punta = i % 2 && HUESOS[Math.floor(i / 2 / HILOS)][1].slice(-3) == "tip"; c.set(punta ? [.75, .95, .62] : [.22, .55, .56], i * 3); }
    g.setAttribute("position", new THREE.BufferAttribute(this.p, 3)); g.setAttribute("color", new THREE.BufferAttribute(c, 3));
    this.malla = new THREE.LineSegments(g, new THREE.LineBasicMaterial({ vertexColors: THREE.VertexColors as any, transparent: true, opacity: .8, blending: THREE.AdditiveBlending, depthTest: false, depthWrite: false })); this.malla.frustumCulled = false; this.malla.renderOrder = 20; this.malla.visible = false;
  }
  apagar() { this.visible = false; this.malla.visible = false; this.punta = this.muneca = this.palma = null; }
  /** lee la mano en este cuadro; las posiciones quedan en el espacio del cuarto */
  leer(f: any, mano: any, ref: any, dibuja: boolean) {
    const M: any = {}; let faltan = 0; for (const b of HUESOS) for (const n of b) if (!(n in M)) { const s = mano.get(n), o = s && f.getJointPose(s, ref); M[n] = o ? { m: o.transform.matrix, r: o.radius || .008 } : null; if (!o) faltan++; }
    if (faltan) { this.apagar(); return; }
    let i = 0; for (const [a, b] of HUESOS) for (let k = 0; k < HILOS; k++) { const w = k / HILOS * 6.2832; for (const [q, t] of [[M[a], 0], [M[b], .5]] as any[]) { const m = q.m, r = q.r * .85, x = Math.cos(w + t) * r, y = Math.sin(w + t) * r; this.p[i++] = m[12] + m[0] * x + m[4] * y; this.p[i++] = m[13] + m[1] * x + m[5] * y; this.p[i++] = m[14] + m[2] * x + m[6] * y; } }
    this.malla.geometry.attributes.position.needsUpdate = true; this.malla.visible = dibuja; this.visible = true; const v = (n: string) => new THREE.Vector3(M[n].m[12], M[n].m[13], M[n].m[14]);
    this.punta = v("index-finger-tip"); this.muneca = v("wrist"); const w = M.wrist.m; this.palma = new THREE.Vector3(-w[4], -w[5], -w[6]);   // hacia dónde mira la palma
  }
}
