import * as MO from "moldeojs";
import { moCacheBust } from "../../app/mo-cache-bust";

/**
 * Espejo · Miruar 2 (#1243, 20-dic-2026) — recurso `mediapipe`: recorte de persona con MediaPipe Tasks Vision
 * (ImageSegmenter + modelo `selfie_segmenter`), todo servido localmente:
 *   - librería: assets/vendor/mediapipe/vision_bundle.mjs + wasm/ (tasks-vision 1.5.0, Apache-2.0, ver VERSION.md)
 *   - modelo: archivo del proyecto (param `modelo`, default selfie_segmenter.tflite junto al .mol)
 * Publica la textura `textura_salida` (default MPPERSONA0) = la PERSONA en color con el fondo transparente, igual que
 * BODYPIX0 del recurso ml5 ⇒ una capa `image` con esa textura muestra el recorte.
 * Params (todos opcionales):
 *   modelo (TXT) · textura_salida (TXT) · umbral (FUNCTION 0..1, default 0.5) · borde (FUNCTION 0..0.5, default 0.15:
 *   ancho de la rampa de alfa alrededor del umbral; 0 = recorte duro) · delegado (TXT GPU|CPU, default GPU)
 * La librería se carga con import dinámico y sin tipos: no entra al bundle de Angular ni a node_modules.
 */
export class moResourceMediaPipe extends MO.moResource {

  RM: MO.moRenderManager;
  TM: MO.moTextureManager;
  VM: MO.moVideoManager;

  segmenter: any = null;
  cargando: boolean = false;
  error: string = "";
  video: any = null;
  ultimoTiempo: number = -1;

  canvas: any;            // salida: persona recortada (RGBA)
  ctx: any;
  canvasVideo: any;       // cuadro de video al tamaño de la máscara, para leer sus píxeles
  ctxVideo: any;
  textura: any = null;    // moTexture

  /** medición: máscaras producidas y ms de la última */
  stats: any = { mascaras: 0, ms: 0, w: 0, h: 0, delegado: "", error: "" };

  constructor() {
    super();
    this.SetName("mediapipe");
    this.canvas = document.createElement("CANVAS");
    this.canvas.setAttribute("id", "moCanvasMediaPipe_0_");
    this.canvas.setAttribute("style", "display:none;");
    document.body.appendChild(this.canvas);
    this.canvasVideo = document.createElement("CANVAS");
  }

  Init(callback?: any): boolean {
    this.RM = this.m_pResourceManager.GetRenderMan();
    this.TM = this.m_pResourceManager.GetTextureMan();
    this.VM = this.m_pResourceManager.GetVideoMan();
    console.log(`moResource${this.GetName()}.Init ${this.GetName()}`);
    if (super.Init((res) => {
      this.ctx = this.canvas.getContext("2d");
      this.ctxVideo = this.canvasVideo.getContext("2d", { willReadFrequently: true });
      const nombre = this.Param("textura_salida", "MPPERSONA0");
      const tid: any = this.TM.AddTexture(nombre, this.canvas.width, this.canvas.height);
      this.textura = this.TM.GetTexture(tid);
      this.textura._texture = new this.THREE.CanvasTexture(this.canvas);
      this.textura._texture.minFilter = this.THREE.LinearFilter;
      this.textura._texture.generateMipmaps = false;
      window["moMediaPipe"] = this.stats;
      this.CreateConnectors();
      if (callback) callback(res);
    }) == false) {
      return false;
    }
    return true;
  }

  private Param(nombre: string, def: string): string {
    const byName = this.m_Config && this.m_Config.m_ParamsByName;
    if (!byName || !byName[nombre]) return def;
    const v = ("" + this.m_Config.Text(nombre)).trim();
    return v || def;
  }

  private Num(nombre: string, def: number): number {
    const byName = this.m_Config && this.m_Config.m_ParamsByName;
    if (!byName || !byName[nombre]) return def;
    const v = Number(this.m_Config.Eval(nombre));
    return isFinite(v) ? v : def;
  }

  private Cargar(): void {
    if (this.cargando || this.segmenter || this.error) return;
    this.cargando = true;
    const base = new URL("assets/vendor/mediapipe/", document.baseURI).href;
    // mismo camino que las texturas del proyecto (moDataManager.NameToPath = carpeta del .mol)
    const DMan: any = (this.m_pResourceManager as any).MODataMan;
    const archivo = this.Param("modelo", "selfie_segmenter.tflite");
    const modelo = new URL(moCacheBust("" + (DMan ? DMan.NameToPath(archivo) : archivo)), document.baseURI).href;
    const delegado = this.Param("delegado", "GPU").toUpperCase() == "CPU" ? "CPU" : "GPU";
    // import() fuera del alcance de webpack: la librería queda como archivo estático
    const importar: any = new Function("u", "return import(u)");
    importar(base + "vision_bundle.mjs").then(async (vision: any) => {
      const fileset = await vision.FilesetResolver.forVisionTasks(base + "wasm");
      this.segmenter = await vision.ImageSegmenter.createFromOptions(fileset, {
        baseOptions: { modelAssetPath: modelo, delegate: delegado },
        runningMode: "VIDEO",
        outputCategoryMask: false,
        outputConfidenceMasks: true,
      });
      this.stats.delegado = delegado;
      this.cargando = false;
      console.log("moResourcemediapipe: segmentador listo", delegado, modelo);
    }).catch((e: any) => {
      this.cargando = false;
      this.error = this.stats.error = "" + (e && e.message ? e.message : e);
      console.error("moResourcemediapipe: no cargó", e);
    });
  }

  private Segmentar(): void {
    const v = this.video;
    if (!v || !(v.videoWidth > 0) || v.readyState < 2) return;
    if (v.currentTime === this.ultimoTiempo) return;   // un cuadro nuevo de video = una máscara
    this.ultimoTiempo = v.currentTime;
    const t0 = performance.now();
    const umbral = this.Num("umbral", 0.5), borde = Math.max(0, this.Num("borde", 0.15));
    this.segmenter.segmentForVideo(v, t0, (res: any) => {
      const m = res && res.confidenceMasks && res.confidenceMasks[0];
      if (!m) return;
      const w = m.width, h = m.height;
      const conf: Float32Array = m.getAsFloat32Array();
      if (this.canvas.width != w || this.canvas.height != h) {
        this.canvas.width = this.canvasVideo.width = w;
        this.canvas.height = this.canvasVideo.height = h;
        if (this.textura) { this.textura.SetWidth(w); this.textura.SetHeight(h); if (this.textura._texture) this.textura._texture.dispose(); }
      }
      this.ctxVideo.drawImage(v, 0, 0, w, h);
      const img = this.ctxVideo.getImageData(0, 0, w, h);
      const d = img.data;
      const a0 = umbral - borde / 2, inv = borde > 0 ? 1 / borde : 0;
      for (let i = 0, j = 3; i < conf.length; i++, j += 4) {
        const c = conf[i];
        d[j] = borde > 0 ? (c <= a0 ? 0 : (c >= a0 + borde ? 255 : ((c - a0) * inv * 255) | 0)) : (c >= umbral ? 255 : 0);
      }
      this.ctx.putImageData(img, 0, 0);
      if (this.textura && this.textura._texture) this.textura._texture.needsUpdate = true;
      this.stats.mascaras++; this.stats.ms = Math.round((performance.now() - t0) * 10) / 10; this.stats.w = w; this.stats.h = h;
    });
  }

  Update(p_Event: MO.moEventList): void {
    super.Update(p_Event);
    if (this.VM && this.VM.m_LiveSystems.m_LiveSystemsPtr.length > 0) {
      const live: any = this.VM.m_LiveSystems.m_LiveSystemsPtr[0];
      this.video = live.video_ready ? live.video : null;
    }
    if (!this.video) return;
    if (!this.segmenter) { this.Cargar(); return; }
    try { this.Segmentar(); } catch (e) { this.error = this.stats.error = "" + e; console.error("moResourcemediapipe", e); this.segmenter = null; }
  }

  GetDefinition(): MO.moConfigDefinition {
    super.GetDefinition();
    return this.m_Config.GetConfigDefinition();
  }
}
