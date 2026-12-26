import * as THREE from "three";

/**
 * TEXTO de una pieza adentro del casco: páginas para leer y, si el casco trae voz, para escuchar (FCA 26-dic: «mirar el texto y reproducirlo con un play»).
 * Se dice oración por oración: la que suena va resaltada y la página la sigue. La voz es la del navegador; el texto no sale a ningún otro servicio.
 */
const W = 992, H = 744, M = 48, Z = 34, ALTO = 48, F = "px system-ui, 'DejaVu Sans', sans-serif", RENGLONES = 12;
const PALABRAS: any = { es: "el la los las de que y en un una con por se del al", en: "the of and to in a is that with for it on as", fr: "le la les des et en un une du que est dans pour il", pt: "o a os as de que e em um uma com do da não" };
/** idioma por sus palabras más comunes: una misma cuenta tiene textos en varios */
export function idioma(t: string): string { const P = t.toLowerCase().split(/[^a-zà-ÿ]+/); let m = 0, r = "es"; for (const k of Object.keys(PALABRAS)) { const S = PALABRAS[k].split(" "), n = P.filter((p) => S.indexOf(p) >= 0).length; if (n > m) { m = n; r = k; } } return r; }
const NOMBRE: any = { es: "español", en: "inglés", fr: "francés", pt: "portugués" };

export class Texto {
  tex: any; i = 0; private cv = document.createElement("canvas"); private O: string[] = []; private R: any[] = []; private lengua: string; private dice = -1; private toma = 0; private frase: any = null; private falla = "";

  constructor(private titulo: string, parrafos: string[], private avisar: (t: string) => void) {
    this.cv.width = W; this.cv.height = H; this.tex = new THREE.CanvasTexture(this.cv); this.tex.minFilter = THREE.LinearFilter; this.tex.generateMipmaps = false; this.lengua = idioma(parrafos.join(" "));
    const c = this.cv.getContext("2d"); c.font = Z + F; const esp = c.measureText(" ").width;
    for (const p of parrafos) { let x = 0, L: any[] = []; for (const o of p.match(/[^.!?…]+[.!?…]*["»”)\]]*\s*/g) || [p]) { const k = this.O.push(o.trim()) - 1; for (const w of o.trim().split(/\s+/)) { const a = c.measureText(w).width; if (x && x + a > W - 2 * M) { this.R.push(L); L = []; x = 0; } L.push({ w, x, k }); x += a + esp; } } this.R.push(L); this.R.push([]); }
    while (this.R.length && !this.R[this.R.length - 1].length) this.R.pop(); this.pintar();
  }
  private paginas(): number { return Math.max(1, Math.ceil(this.R.length / RENGLONES)); }
  private pagina(k: number): number { return Math.floor(this.R.findIndex((l) => l.some((q: any) => q.k == k)) / RENGLONES); }
  suena(): boolean { return this.dice >= 0; }
  ir(i: number) { const s = this.suena(); this.i = Math.max(0, Math.min(this.paginas() - 1, i)); if (s) { this.callar(); this.sonar(); } else this.pintar(); }
  /** desde la primera oración que empieza en esta página */
  sonar() {
    if (this.suena()) { this.callar(); this.pintar(); return; } this.falla = ""; const S = (window as any).speechSynthesis, V: any[] = S ? S.getVoices() : [], v = V.filter((x) => x.lang.slice(0, 2).toLowerCase() == this.lengua), voz = v.filter((x) => x.localService)[0] || v[0]; this.avisar("voces=" + (S ? V.length : "no") + " " + this.lengua + "=" + v.length);
    if (!voz) { this.falla = "Este casco no trae voz en " + NOMBRE[this.lengua]; this.pintar(); return; }
    for (let k = 0; k < this.O.length; k++) if (this.pagina(k) >= this.i) { this.decir(k, voz); return; }
    this.decir(this.O.length - 1, voz);
  }
  private decir(k: number, voz: any) {
    const S = (window as any).speechSynthesis, t = ++this.toma; if (k >= this.O.length) { this.callar(); this.pintar(); return; } this.dice = k; const p = this.pagina(k); if (p >= 0) this.i = p; this.pintar();
    const u = this.frase = new (window as any).SpeechSynthesisUtterance(this.O[k]); u.voice = voz; u.lang = voz.lang; let empezo = false; const mal = (e: any) => { if (this.toma != t) return; console.error("bosque texto:", e); this.callar(); this.falla = "No se pudo reproducir"; this.pintar(); };
    u.onstart = () => { empezo = true; }; u.onend = () => { if (this.toma == t) this.decir(k + 1, voz); }; u.onerror = (e: any) => mal(e && e.error || "voz"); setTimeout(() => { if (!empezo) mal("la voz no arrancó"); }, 6000); S.speak(u);
  }
  private callar() { this.toma++; const habla = this.dice >= 0; this.dice = -1; this.frase = null; if (habla) (window as any).speechSynthesis.cancel(); }
  cortar() { this.callar(); }
  cuadro(_now: number) { /* se pinta sólo cuando cambia algo */ }
  botones(): any[] {
    const n = this.paginas(), L: any[] = [{ id: "", t: this.falla || (this.i + 1) + " de " + n, rojo: !!this.falla }]; if (n > 1) L.push({ id: "antes", t: "Anterior" }); if (!this.falla) L.push({ id: "sonar", ic: this.suena() ? "pausa" : "sonar", t: this.suena() ? "Pausa" : "Escuchar", on: true });
    if (n > 1) L.push({ id: "despues", t: "Siguiente" });   // siempre los mismos: si no, al pasar la página sola se corren bajo el dedo
    L.push({ id: "cancelar", t: "Cerrar" }); return L;
  }
  private pintar() {
    const c = this.cv.getContext("2d"); c.fillStyle = "#0b151b"; c.fillRect(0, 0, W, H); c.textBaseline = "top"; c.font = "650 40" + F; c.fillStyle = "#e8f7c8"; let t = this.titulo; while (t.length > 4 && c.measureText(t).width > W - 2 * M) t = t.slice(0, -2).trim() + "…"; c.fillText(t, M, 38);
    c.font = Z + F; this.R.slice(this.i * RENGLONES, (this.i + 1) * RENGLONES).forEach((l, n) => l.forEach((q: any) => { c.fillStyle = q.k == this.dice ? "#8ff0d8" : this.dice >= 0 ? "#b9cfca" : "#f1fbf8"; c.fillText(q.w, M + q.x, 112 + n * ALTO); })); this.tex.needsUpdate = true;
  }
}
