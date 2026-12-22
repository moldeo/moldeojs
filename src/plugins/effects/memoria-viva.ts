import * as THREE from "three";

/**
 * MEMORIA ESCALAR EN VIVO (FCA, 22-dic-2026): lo mismo que `pfMemoria()` pero escrito por la GPU en cada cuadro, para imágenes que se mueven
 * (un video, la obra viva de una pieza en `bosque3d`). Mismo formato: la semilla guarda el promedio de todo y cada célula, en la celda donde
 * nace, la diferencia con su madre ⇒ se lee con el mismo `memo()`.
 *
 * Al escribirse en el tiempo, cada escala puede retener distinto: `grueso` y `fino` = segundos que tarda en olvidar la primera y la última
 * generación (las del medio, en proporción). 0 = sólo el presente. Escala y tiempo son perillas independientes; ninguna combinación es «la» correcta.
 */
// `precision highp sampler2D`: por defecto un sampler se LEE en baja precisión aunque la textura sea float (medido: el olvido se clavaba en 0,986)
const VS = "varying vec2 v;void main(){v=uv;gl_Position=vec4(position.xy,0.,1.);}";
/** N×N: promedio de los texeles de cada celda (hasta 8×8 muestras, exacto si la imagen es múltiplo de N) */
const CHICA = `precision highp float;precision highp sampler2D;varying vec2 v;uniform sampler2D tIm;uniform vec2 taps,marco;uniform float N;
void main(){vec2 c=floor(v*N);vec3 s=vec3(0.);
for(int j=0;j<8;j++){if(float(j)>=taps.y)break;for(int i=0;i<8;i++){if(float(i)>=taps.x)break;s+=texture2D(tIm,.5+((c+(vec2(float(i),float(j))+.5)/taps)/N-.5)*marco).rgb;}}
gl_FragColor=vec4(s/(taps.x*taps.y),1.);}`;
const ESCRIBE = `precision highp float;precision highp sampler2D;varying vec2 v;uniform sampler2D tBase,tPrev;uniform float N,K,dt,grueso,fino,nueva,paso;
vec3 P(vec2 c,float h,float l){return texture2DLodEXT(tBase,(c+h*.5)/N,l).rgb;}
void main(){vec2 c=floor(v*N);float g=0.,h=1.;vec3 m=vec3(0.);
if(c.x+c.y<.5)m=texture2DLodEXT(tBase,vec2(.5),K*.5).rgb;
else for(int k=0;k<8;k++){float l=float(k);bool bi=mod(c.x,2.*h)>=h,bj=mod(c.y,2.*h)>=h;
if(bj){g=K-2.*l;m=(P(c-vec2(0.,h),h,l)-P(c,h,l))*.5;break;}
if(bi){g=K-2.*l-1.;m=(P(c-vec2(h,0.),h,l)+P(c+vec2(-h,h),h,l)-P(c,h,l)-P(c+vec2(0.,h),h,l))*.25;break;}
h*=2.;}
float tau=mix(grueso,fino,g/K),a=nueva>.5||tau<.001?1.:1.-exp(-dt/tau);
// paso minimo: sin el, lo que falta por a cae debajo de la precision y queda un fantasma de la imagen vieja
vec3 p=texture2D(tPrev,v).rgb,d=m-p;gl_FragColor=vec4(p+sign(d)*max(abs(d)*a,min(abs(d),vec3(paso))),1.);}`;

/** fracción [x, y] de una imagen w×h que entra en el cuadrado de la memoria, desde el centro: `cubrir` recorta en vez de estirar; `espejo` da vuelta la x */
export function marcoDe(w: number, h: number, cubrir: boolean, espejo: boolean): number[] {
  const x = cubrir && w > h ? h / w : 1, y = cubrir && h > w ? w / h : 1; return [espejo ? -x : x, y];
}

export class MemoriaViva {
  private chica: any; private a: any; private b: any; private esc = new THREE.Scene(); private cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  private q: any; private mC: any; private mE: any; private nueva = true;
  /** null si la placa no puede (sin LOD en el fragment o sin blancos de float ni medio float): quien llama sigue con su camino de siempre */
  static crear(R: any, N: number): MemoriaViva | null {
    if (N < 2 || N > 256 || (N & (N - 1))) return null;
    const x = R.extensions, w2 = R.capabilities.isWebGL2, gl = R.getContext(); if (!w2 && !x.get("EXT_shader_texture_lod")) return null;
    // float entero si se puede; si no, medio float (muchos teléfonos)
    for (const [tipo, puede] of [[THREE.FloatType, w2 ? x.get("EXT_color_buffer_float") : x.get("OES_texture_float") && (x.get("WEBGL_color_buffer_float") || true)], [THREE.HalfFloatType, w2 || (x.get("OES_texture_half_float") && (x.get("EXT_color_buffer_half_float") || true))]] as any[]) {
      if (!puede) continue; const m = new MemoriaViva(N, tipo), prev = R.getRenderTarget(); R.setRenderTarget(m.a); const ok = gl.checkFramebufferStatus(gl.FRAMEBUFFER) == gl.FRAMEBUFFER_COMPLETE; R.setRenderTarget(prev);
      if (ok) return m; m.dispose();
    }
    return null;
  }
  private constructor(public N: number, public tipo: any) {
    const rt = (type: any, o: any) => new THREE.WebGLRenderTarget(N, N, Object.assign({ type, format: THREE.RGBAFormat, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter, depthBuffer: false, stencilBuffer: false, generateMipmaps: false }, o));
    this.chica = rt(THREE.UnsignedByteType, { minFilter: THREE.NearestMipmapNearestFilter, generateMipmaps: true }); this.a = rt(tipo, {}); this.b = rt(tipo, {});
    const mat = (fragmentShader: string, uniforms: any) => { const m: any = new THREE.ShaderMaterial({ vertexShader: VS, fragmentShader, uniforms, depthTest: false, depthWrite: false, blending: THREE.NoBlending }); m.extensions.shaderTextureLOD = true; return m; };
    this.mC = mat(CHICA, { tIm: { value: null }, taps: { value: new THREE.Vector2(1, 1) }, marco: { value: new THREE.Vector2(1, 1) }, N: { value: N } });
    this.mE = mat(ESCRIBE, { tBase: { value: this.chica.texture }, tPrev: { value: null }, N: { value: N }, K: { value: 2 * Math.round(Math.log(N) / Math.LN2) }, dt: { value: 0 }, grueso: { value: 0 }, fino: { value: 0 }, nueva: { value: 1 }, paso: { value: tipo == THREE.FloatType ? 1e-5 : 1e-3 } });
    this.q = new THREE.Mesh(new THREE.PlaneBufferGeometry(2, 2), this.mC); this.q.frustumCulled = false; this.esc.add(this.q);
  }
  get tex(): any { return this.a.texture; }
  get blanco(): any { return this.a; }
  /** `marco` = qué parte de la imagen entra (ver `marcoDe`) */
  escribir(R: any, tx: any, dt: number, grueso = 0, fino = 0, marco = [1, 1]) {
    const im = tx.image || {}, w = im.videoWidth || im.width || this.N, h = im.videoHeight || im.height || this.N, t = (x: number) => Math.max(1, Math.min(8, Math.round(x / this.N)));
    const prev = R.getRenderTarget(), auto = R.autoClear, E = this.mE.uniforms; R.autoClear = false;
    this.mC.uniforms.tIm.value = tx; this.mC.uniforms.taps.value.set(t(w * Math.abs(marco[0])), t(h * marco[1])); this.mC.uniforms.marco.value.set(marco[0], marco[1]); this.q.material = this.mC; R.setRenderTarget(this.chica); R.render(this.esc, this.cam);
    E.tPrev.value = this.a.texture; E.dt.value = dt; E.grueso.value = Math.max(0, grueso); E.fino.value = Math.max(0, fino); E.nueva.value = this.nueva ? 1 : 0; this.nueva = false;
    this.q.material = this.mE; R.setRenderTarget(this.b); R.render(this.esc, this.cam); const x = this.a; this.a = this.b; this.b = x;
    R.setRenderTarget(prev); R.autoClear = auto;
  }
  dispose() { for (const x of [this.chica, this.a, this.b, this.mC, this.mE, this.q.geometry]) x.dispose(); }
}
