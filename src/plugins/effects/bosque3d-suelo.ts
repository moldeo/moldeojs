import * as THREE from "three";
/**
 * TOCAR EL PAISAJE sin casco (FCA 2-ene-2027: «en el teléfono el toque no funciona con todo el paisaje»). Antes sólo respondían los árboles, las hojas y los animales.
 * Un toque en el SUELO camina hasta ahí: en un teléfono no hay teclas. Un toque en un ASTRO abre su ficha, y sus botones responden. Un anillo dice dónde se tocó.
 */
export class Suelo {
  private R = new THREE.Raycaster(); private an: any = null; private t = -1;
  constructor(private B: any) {}
  private rayo(x: number, y: number) { const B = this.B; this.R.setFromCamera(new THREE.Vector2(x / B.tam.w * 2 - 1, 1 - y / B.tam.h * 2), B.cam); return this.R.ray; }
  /** dónde pisa el rayo; null si se va al cielo o más allá de `HASTA` metros */
  punto(x: number, y: number): any {
    const r = this.rayo(x, y), HASTA = 40, h = (t: number) => r.origin.y + r.direction.y * t - this.B.alto(r.origin.x + r.direction.x * t, r.origin.z + r.direction.z * t); let a = .2; if (h(a) < 0) return null;
    for (let t = .5; t < HASTA; t += .2 + t * .04) { if (h(t) > 0) { a = t; continue; } let b = t; for (let i = 0; i < 12; i++) { const m = (a + b) / 2; if (h(m) > 0) a = m; else b = m; } return r.at(b, new THREE.Vector3()); } return null;
  }
  /** la ficha abierta: qué botón se tocó, o null si el toque no fue en ella */
  ficha(x: number, y: number): string { const T = this.B.adentro.transito; if (!T.fijo || !T.ficha.visible) return null; this.rayo(x, y); T.ficha.updateMatrixWorld(true); const u = this.R.intersectObject(T.ficha)[0]; return u ? T.en(u.uv) || "" : null; }
  astro(x: number, y: number): string { const C = this.B.cielo, T = this.B.adentro.transito; if (!C || !C.aca || C.ver < .05) return ""; return T.apuntar(this.rayo(x, y).direction.clone()); }
  /** camina hasta `p`, sin meterse adentro de un tronco ni pasar del borde */
  ir(p: any) {
    const B = this.B, q = { x: p.x, z: p.z }; for (const o of B.T) { if (!o.A) continue; const dx = q.x - o.x, dz = q.z - o.z, l = Math.hypot(dx, dz) || 1e-3, m = o.A.radio * 1.8 + .6; if (l < m) { q.x = o.x + dx / l * m; q.z = o.z + dz / l * m; } } const r = Math.hypot(q.x, q.z); if (r > 33.8) { q.x *= 33.8 / r; q.z *= 33.8 / r; }
    B.viaje = { x: q.x, z: q.z, yaw: B.yaw, pitch: B.pitch, pie: true }; this.marcar(p);
  }
  private marcar(p: any) {
    if (!this.an) { this.an = new THREE.Mesh(new THREE.RingBufferGeometry(.82, 1, 40), new THREE.MeshBasicMaterial({ color: 0xdff5b0, transparent: true, depthWrite: false, side: THREE.DoubleSide })); this.an.rotation.x = -Math.PI / 2; this.an.renderOrder = 40; this.an.name = "pisada"; this.B.Scene.add(this.an); }
    this.an.position.set(p.x, p.y + .05, p.z); this.t = 0;
  }
  cuadro(dt: number) { if (!this.an) return; if (this.t >= 0) this.t += dt / .7; const v = this.t >= 0 && this.t < 1; this.an.visible = v; if (v) { const k = .18 + .42 * (1 - Math.pow(1 - this.t, 3)); this.an.scale.set(k, k, 1); this.an.material.opacity = .85 * (1 - this.t); } }
}
