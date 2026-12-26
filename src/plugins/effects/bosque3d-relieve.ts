import * as THREE from "three";
/**
 * EL RELIEVE COMO TEXTURA (FCA 26-dic-2026: «un shader generativo… conectado vía JavaScript con parámetros que tienen que ver con esto de los árboles»).
 * Entran los árboles (dónde está cada uno y qué tan alto es) y sale una textura con la altura del suelo, en metros. Es la misma cuenta que `alto()` de bosque3d.ts, hecha en la placa.
 * Se rehace sólo cuando cambia el bosque. Filas: v crece hacia -z.
 */
const N = 256, MAX = 256;
const FR = `precision highp float;uniform sampler2D lomas;uniform float n,relieve,ancho;varying vec2 u;
void main(){
  vec2 p=vec2(u.x-.5,.5-u.y)*ancho;float s=0.,w=.12;
  for(int i=0;i<${MAX};i++){if(float(i)>=n)break;vec4 l=texture2D(lomas,vec2((float(i)+.5)/${MAX}.,.5));vec2 d=p-l.xy;float g=exp(-dot(d,d)/26.);s+=g*l.z;w+=g;}
  float h=relieve*(s/w*.92+.04*(sin(p.x*.31+1.3)*cos(p.y*.27)+1.));gl_FragColor=vec4(h,0.,0.,1.);
}`;
export class Relieve {
  salida: any; private dato = new Float32Array(MAX * 4); private lomas: any; private malla: any; private escena = new THREE.Scene(); private camara = new THREE.Camera();
  constructor(public ancho: number) {
    this.salida = new THREE.WebGLRenderTarget(N, N, { minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter, format: THREE.RGBAFormat, type: THREE.FloatType, depthBuffer: false, stencilBuffer: false });
    this.lomas = new THREE.DataTexture(this.dato, MAX, 1, THREE.RGBAFormat, THREE.FloatType); this.lomas.minFilter = this.lomas.magFilter = THREE.NearestFilter;
    this.malla = new THREE.Mesh(new THREE.PlaneBufferGeometry(2, 2), new THREE.ShaderMaterial({ depthTest: false, depthWrite: false, blending: THREE.NoBlending, uniforms: { lomas: { value: this.lomas }, n: { value: 0 }, relieve: { value: 0 }, ancho: { value: ancho } }, vertexShader: "varying vec2 u;void main(){u=uv;gl_Position=vec4(position.xy,0.,1.);}", fragmentShader: FR }));
    this.malla.frustumCulled = false; this.escena.add(this.malla);
  }
  /** lomas = [x, z, fuerza 0..1] por árbol */
  generar(R: any, lomas: number[][], relieve: number) {
    lomas.slice(0, MAX).forEach((l, i) => this.dato.set([l[0], l[1], l[2], 0], i * 4)); this.lomas.needsUpdate = true; const U = this.malla.material.uniforms; U.n.value = Math.min(MAX, lomas.length); U.relieve.value = relieve;
    const antes = R.getRenderTarget(); R.setRenderTarget(this.salida); R.render(this.escena, this.camara); R.setRenderTarget(antes);
  }
}
