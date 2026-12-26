import * as MO from "moldeojs";
import * as THREE from "three";
import { moEscena, moHijo } from "../../app/mo-escena";
/**
 * escena — VARIOS .cfg EN UNA MISMA VISTA (FCA 26-dic-2026: «utilizar un CFG escena donde van a estar los otros CFGs… que tenga una definición de cámara… meter jerárquicamente varios CFGs de partículas…
 * que cuando renderiza los diferentes plugins internos pueda determinar la mejor manera, la más óptima»). Pariente del Scene3D de Moldeo (2006), que tenía cámara y un modelo.
 *
 * `nombre` (TEXT): los .cfg que quieran entrar ponen `escena` = ese nombre. En el .mol, la escena va DESPUÉS de sus hijos: dibuja lo que ellos calcularon en el mismo cuadro.
 * CÁMARA: `ojo_x|y|z`, `mira_x|y|z` en metros, `campo` en grados, `giro` radianes por segundo alrededor de lo que mira. Son funciones: se pueden mover con el tiempo. En el casco la cámara es la persona, parada en `ojo_x`, `ojo_z`.
 * HIJOS (en el .cfg de cada uno): `lugar_x|y|z`, `gira`, `inclina`, `ladea` (grados), `tamano_3d`, `madre` = otro hijo: su lugar pasa a ser relativo a ella.
 * UN ANIMAL es una jerarquía: cuerpo (`perfil`), y alas que cuelgan de él con `madre`. Aletear y volar son funciones de `t` en su .cfg.
 * RELIEVE: `alturas` (TEXTURE; rojo = byte alto, verde = byte bajo) se vuelve la textura con nombre «relieve»: `alturas_alto` metros en el blanco, `alturas_ancho` metros de lado. Los hijos la leen con `altura_de`.
 * ÓPTIMO: el hijo que queda fuera de cámara no calcula ni dibuja; al volver sigue desde donde estaba.
 */
const NUM: [string, string][] = [["ojo_x", "0"], ["ojo_y", "1.6"], ["ojo_z", "12"], ["mira_x", "0"], ["mira_y", "1.6"], ["mira_z", "0"], ["campo", "60"], ["giro", "0"], ["bruma", "0.03"], ["alturas_alto", "2"], ["alturas_ancho", "84"]];
export class moEffectEscena extends MO.moEffect {
  RM: MO.moRenderManager; Scene: any = null; cam: any = null; dibujados = 0; private lista = false; private esc: moEscena = null; private vuelta = 0; private antes = 0; private rt: any = null; private pase: any = null; private relK = "";
  constructor() { super(); this.SetName("escena"); }
  Init(callback?: any): boolean { this.RM = this.m_pResourceManager.GetRenderMan(); return this.PreInit((res) => { if (callback) callback(res); }) != false; }
  private has(n: string): boolean { const P = this.m_Config && this.m_Config.m_ParamsByName; return !!(P && P[n]); }
  private num(n: string): number { const d = Number(NUM.find((q) => q[0] == n)[1]); if (!this.has(n)) return d; try { const v = Number(this.m_Config.Eval(n)); return isNaN(v) ? d : v; } catch (e) { return d; } }
  private nombre(): string { try { return ("" + this.m_Config.Text("nombre")).trim() || "escena"; } catch (e) { return "escena"; } }

  /** la imagen de alturas pasa a ser una textura en metros, con nombre. Se rehace sólo si cambia */
  private relieve(R: any) {
    let tx: any = null; try { const t: any = this.has("alturas") && this.m_Config.Texture("alturas"); tx = t && t._texture; } catch (e) {} if (!tx || !tx.image || !(tx.image.width > 1)) return;
    const alto = this.num("alturas_alto"), ancho = Math.max(.01, this.num("alturas_ancho")), k = [tx.uuid, tx.version, alto, ancho].join(); if (k == this.relK) return; this.relK = k;
    if (!this.rt) {
      this.rt = new THREE.WebGLRenderTarget(256, 256, { minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter, format: THREE.RGBAFormat, type: THREE.FloatType, depthBuffer: false, stencilBuffer: false });
      this.pase = new THREE.Mesh(new THREE.PlaneBufferGeometry(2, 2), new THREE.ShaderMaterial({ depthTest: false, depthWrite: false, blending: THREE.NoBlending, uniforms: { t: { value: null }, a: { value: 0 } }, vertexShader: "varying vec2 u;void main(){u=uv;gl_Position=vec4(position.xy,0.,1.);}", fragmentShader: "precision highp float;uniform sampler2D t;uniform float a;varying vec2 u;void main(){vec4 c=texture2D(t,u);gl_FragColor=vec4(a*(c.r*65280.+c.g*255.)/65535.,0.,0.,1.);}" })); this.pase.frustumCulled = false;
    }
    this.pase.material.uniforms.t.value = tx; this.pase.material.uniforms.a.value = alto; const s = new THREE.Scene(); s.add(this.pase); const v = R.getRenderTarget(); R.setRenderTarget(this.rt); R.render(s, new THREE.Camera()); R.setRenderTarget(v); this.esc.texturas.relieve = { t: this.rt.texture, ancho };
  }
  /** pone a cada hijo en su lugar, colgado de su madre si la tiene (un ciclo de madres se corta: queda suelto) */
  private colocar() {
    const H = this.esc.hijos, T = this.Scene;
    for (const n of Object.keys(H)) {
      const h: moHijo = H[n], q = h.sitio ? h.sitio() : null; if (!h.grupo) { h.prendido = true; h.intensidad = 1; continue; }
      let m: any = q && q.madre && H[q.madre]; for (let x: any = m, i = 0; x; i++) { if (x === h || i > 32) { m = null; break; } const s = x.sitio && x.sitio(); x = s && s.madre && H[s.madre]; }
      const p = m && m.grupo ? m.grupo : T; if (h.grupo.parent !== p) p.add(h.grupo); if (q) { h.grupo.position.set(q.x, q.y, q.z); const g = Math.PI / 180; h.grupo.rotation.set((q.inclina || 0) * g, q.gira * g, (q.ladea || 0) * g, "YXZ"); h.grupo.scale.setScalar(Math.max(.001, q.tamano)); }
    }
    T.updateMatrixWorld(true);
  }
  /** fuera de cámara ⇒ apagado. En el casco se mira a todos lados: no se apaga nada */
  private elegir(todo: boolean) {
    const f = new THREE.Frustum().setFromMatrix(new THREE.Matrix4().multiplyMatrices(this.cam.projectionMatrix, this.cam.matrixWorldInverse)), H = this.esc.hijos, c = new THREE.Vector3(), e = new THREE.Vector3(); this.dibujados = 0;
    for (const n of Object.keys(H)) { const h: any = H[n]; if (!h.grupo) continue; h.grupo.getWorldPosition(c); h.grupo.getWorldScale(e); const si = todo || f.intersectsSphere(new THREE.Sphere(c, (h.radio ? h.radio() : 1) * e.x)); h.prendido = si; for (const o of h.grupo.children) if (o.type != "Group") o.visible = si; if (si) this.dibujados++; }   // sólo sus dibujos: sus hijos se deciden solos
    if (this.dibujados && !this.lista) { this.lista = true; const q = (window as any).moEntrada; if (q) q("listo"); }   // ya hay algo para ver: se va la pantalla de carga
  }
  Draw(p_tempo: MO.moTempo, p_parentstate: MO.moEffectState = null): void {
    this.BeginDraw(p_tempo, p_parentstate); if (!this.RM) { this.EndDraw(); return; }
    const R: any = this.RM.m_Renderer, now = performance.now(), dt = this.antes ? Math.min(.05, (now - this.antes) / 1000) : 0; this.antes = now; this.esc = moEscena.de(this.nombre());
    if (!this.Scene) { this.Scene = new MO.moSceneNode(); this.cam = new THREE.PerspectiveCamera(60, 1, .05, 400); }
    this.esc.entorno.niebla.value = Math.max(0, this.num("bruma")); if (((window as any).moTransport || "play") == "play") { this.esc.entorno.t.value += dt; this.vuelta += dt * this.num("giro"); }
    const ojo = new THREE.Vector3(this.num("ojo_x"), this.num("ojo_y"), this.num("ojo_z")), mira = new THREE.Vector3(this.num("mira_x"), this.num("mira_y"), this.num("mira_z")); ojo.sub(mira).applyAxisAngle(new THREE.Vector3(0, 1, 0), this.vuelta).add(mira);
    this.relieve(R); this.colocar();
    const vr = (window as any).moSalidaVR; if (vr && vr.presente()) { vr.espacio(this.Scene, ojo.x, ojo.z, Math.atan2(ojo.x - mira.x, ojo.z - mira.z), ojo.y, 0); this.elegir(true); this.EndDraw(); return; }
    const s: any = new MO.moVector2(); R.getSize(s); this.cam.fov = Math.max(5, Math.min(150, this.num("campo"))); this.cam.aspect = (s.width || s.x) / Math.max(1, s.height || s.y); this.cam.updateProjectionMatrix(); this.cam.position.copy(ojo); this.cam.lookAt(mira); this.cam.updateMatrixWorld(true);
    this.elegir(false); try { R.clearDepth(); } catch (e) {} this.RM.Render(this.Scene, this.cam); this.EndDraw();
  }
  Update(p_Event: MO.moEventList): void { super.Update(p_Event); }
  GetDefinition(d?: MO.moConfigDefinition): MO.moConfigDefinition {
    d = super.GetDefinition(d); let i = 7; d.Add("blending", MO.moParamType.MO_PARAM_BLENDING, i++, new MO.moValue("0", "NUM"));
    for (const q of NUM) d.Add(q[0], MO.moParamType.MO_PARAM_FUNCTION, i++, new MO.moValue(q[1], "FUNCTION"));
    d.Add("nombre", MO.moParamType.MO_PARAM_TEXT, i++, new MO.moValue("escena", "TXT")); d.Add("alturas", MO.moParamType.MO_PARAM_TEXTURE, i++, new MO.moValue("default", "TXT")); return this.m_Config.GetConfigDefinition();
  }
}
