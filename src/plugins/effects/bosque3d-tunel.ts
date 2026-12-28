import * as THREE from "three";
/**
 * CONTRA EL MAREO (FCA 28-dic-2026, #223: «me da un delirio esta caída»). Lo que marea al subir o bajar es el mundo corriendo por los costados del ojo.
 * Mientras se viaja solo, los bordes de la vista se oscurecen y queda claro el centro; al llegar se abren. `tunel` 0 = nunca · 1 = lo normal.
 * El círculo se mide en grados desde adonde mira cada ojo, así los dos ven el mismo. Quieto no se dibuja.
 */
const VS = "varying vec2 v;void main(){v=vec2((position.x+projectionMatrix[2][0])/projectionMatrix[0][0],(position.y+projectionMatrix[2][1])/projectionMatrix[1][1]);gl_Position=vec4(position.xy,0.,1.);}";
const FS = "precision highp float;uniform float k,n;varying vec2 v;void main(){float a=degrees(atan(length(v))),d=mix(62.,25.,k);gl_FragColor=vec4(.004,.008,.014,max(n,smoothstep(d,d+13.,a)*min(1.,k*3.)));}";
export class Tunel {
  malla: any; /** cuánto se cierra, de 0 a 1 */ k = 0; private antes = -1; private U = { k: { value: 0 }, n: { value: 0 } }; private cierra = 0;
  /** la imagen se cierra y se abre de a poco: se apareció en otro lado */
  corte() { this.cierra = 1.5; this.antes = -1; }
  constructor() { this.malla = new THREE.Mesh(new THREE.PlaneBufferGeometry(2, 2), new THREE.ShaderMaterial({ vertexShader: VS, fragmentShader: FS, uniforms: this.U, transparent: true, depthTest: false, depthWrite: false, side: THREE.DoubleSide })); this.malla.frustumCulled = false; this.malla.renderOrder = 30; this.malla.visible = false; this.malla.name = "tunel"; }
  /** cada cuadro. `alza` = altura; cuenta la proporción por segundo, que es lo que se ve pasar */
  cuadro(dt: number, alza: number, cuanto: number, enVR: boolean) {
    const l = Math.log(alza + 5), v = this.antes < -.5 || dt <= 0 ? 0 : Math.abs(l - this.antes) / dt; this.antes = l; const m = enVR ? Math.max(0, Math.min(1, cuanto)) * Math.max(0, Math.min(1, (v - .06) / .34)) : 0;
    this.k += (m - this.k) * (1 - Math.exp(-dt * (m > this.k ? 6 : 2.5))); if (m == 0 && this.k < .01) this.k = 0; this.U.k.value = this.k; this.cierra = Math.max(0, this.cierra - dt * 1.7); this.U.n.value = Math.min(1, this.cierra); this.malla.visible = this.k > .01 || this.cierra > 0;
  }
}
