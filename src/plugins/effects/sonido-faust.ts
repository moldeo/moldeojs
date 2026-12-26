import { moCacheBust } from "../../app/mo-cache-bust";

/**
 * Un sonido hecho en FAUST, ya compilado, como un nodo más de Web Audio. Un solo reproductor para todos: un sonido nuevo es un .dsp en `tools/faust`.
 * De cada sonido se publica `<nombre>.wasm` + `<nombre>.json` (tamaño, salidas y dónde está cada control). El compilador no se publica.
 * CONVENCIÓN de los .dsp: `freq0..N` + `gate0..N` = cuerdas o teclas, las reparte este reproductor (las notas se superponen); los otros controles, en orden, son `faust_1`, `faust_2`, `faust_3`.
 */
const DE = "assets/data/effects/faust/moldeo/";
const PROC = `class MoFaust extends AudioWorkletProcessor{
constructor(o){super();const q=o.processorOptions,m=this.m=q.meta,W=new WebAssembly.Instance(new WebAssembly.Module(q.wasm),{env:new Proxy({},{get:(t,n)=>{const k=String(n).replace(/^_/,"").replace(/f$/,"").replace(/_$/,"");return k=="fmod"?(x,y)=>x%y:k=="remainder"?(x,y)=>x-Math.round(x/y)*y:Math[k]||Math[String(n).slice(1)]},has:()=>true})});
const e=this.e=W.exports;this.b=(m.size+7)&~7;const n=m.sale;while(e.memory.buffer.byteLength<this.b+4*n+8+n*512)e.memory.grow(1);e.init(0,sampleRate);const h=(this.b+4*n+7)&~7,p=new Int32Array(e.memory.buffer,this.b,n);this.o=[];for(let i=0;i<n;i++){p[i]=h+i*512;this.o.push(new Float32Array(e.memory.buffer,h+i*512,128))}
this.N=[];this.baja=[];this.v=0;this.vivo=true;this.port.onmessage=(q)=>{const d=q.data;if(d.fin)this.vivo=false;else if(d.nota)this.N.push(d.nota);else if(d.pon)for(const [i,x] of d.pon)e.setParamValue(0,i,x)}}
process(E,S){if(!this.vivo)return false;const e=this.e,t=currentTime+128/sampleRate;for(const i of this.baja)e.setParamValue(0,i,0);this.baja=[];
const N=this.N;for(let i=0;i<N.length;i++)if(N[i].t<=t){const n=N.splice(i--,1)[0];e.setParamValue(0,n.f,n.hz);e.setParamValue(0,n.g,1);this.baja.push(n.g)}
e.compute(0,128,0,this.b);const s=S[0];for(let i=0;i<s.length;i++)s[i].set(this.o[Math.min(i,this.o.length-1)]);return true}}
registerProcessor("mo-faust",MoFaust);`;
const listo = new WeakMap<any, Promise<any>>();   // el procesador se registra una vez por contexto

export class Faust {
  nodo: any = null; cuerdas: { f: number; g: number }[] = []; private libres: any[] = []; private v = 0; private antes: number[] = [];
  /** carga el sonido; falla con un error que dice por qué. `sueltas` = todas sus salidas, no sólo dos */
  static async cargar(ctx: any, nombre: string, sueltas = false): Promise<Faust> {
    if (!/^[a-z0-9_]+$/.test(nombre)) throw new Error("nombre de sonido de Faust inválido: " + nombre); if (!ctx.audioWorklet) throw new Error("este navegador no tiene AudioWorklet (hace falta https)");
    const trae = async (x: string) => { const r = await fetch(moCacheBust(DE + nombre + x)); if (!r.ok) throw new Error("no hay un sonido de Faust llamado " + nombre); return r; }, meta = await (await trae(".json")).json(), wasm = await (await trae(".wasm")).arrayBuffer();
    if (!listo.has(ctx)) { const u = URL.createObjectURL(new Blob([PROC], { type: "text/javascript" })); listo.set(ctx, ctx.audioWorklet.addModule(u).then(() => URL.revokeObjectURL(u))); } await listo.get(ctx);
    const F = new Faust(), W: any = window; F.nodo = new W.AudioWorkletNode(ctx, "mo-faust", { numberOfInputs: 0, numberOfOutputs: 1, outputChannelCount: [sueltas ? meta.sale : Math.min(2, meta.sale)], processorOptions: { wasm, meta } }); F.nodo.onprocessorerror = (e: any) => console.error("sonido: se cortó " + nombre, e);
    const de = (n: string) => meta.p.filter((q: any) => q.n == n)[0]; for (let i = 0; de("freq" + i) && de("gate" + i); i++) F.cuerdas.push({ f: de("freq" + i).i, g: de("gate" + i).i }); F.libres = meta.p.filter((q: any) => !/^(freq|gate)\d+$/.test(q.n)).slice(0, 3); return F;
  }
  /** los tres controles propios, 0..1 */
  poner(k: number[]) { const L: any[] = []; this.libres.forEach((q, i) => { if (this.antes[i] === k[i]) return; this.antes[i] = k[i]; L.push([q.i, q.a + (q.b - q.a) * Math.max(0, Math.min(1, k[i]))]); }); if (L.length) this.nodo.port.postMessage({ pon: L }); }
  nota(hz: number, t: number, cual = -1) { if (!this.cuerdas.length) return; const c = this.cuerdas[(cual < 0 ? this.v++ : cual) % this.cuerdas.length]; this.nodo.port.postMessage({ nota: { t, hz, f: c.f, g: c.g } }); }
  fin() { this.nodo.port.postMessage({ fin: 1 }); this.nodo.disconnect(); }
}
