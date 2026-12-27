/**
 * HABLARLE AL BOSQUE (FCA 26-dic-2026: «Forest, tal cosa»). Primer paso: una frase por vez, con un botón.
 * Usa el reconocedor del navegador, que puede mandar la voz al servicio de su fabricante: por eso se avisa y se pide permiso en cada visita.
 * Acá no se guarda ni se registra lo que se dijo; sólo si anduvo, el error y cuánto tardó.
 */
const llano = (t: string) => t.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9ñ ]+/g, " ").replace(/\s+/g, " ").trim();
const COSA: [RegExp, string][] = [[/\bviento\b/, "viento"], [/\bsombras?\b/, "sombras"], [/\b(follaje|hojas)\b.*\btodos\b/, "follaje_todos"], [/\b(follaje|hojas)\b/, "follaje"], [/\brealis(ta|mo)\b/, "realista"], [/\bfractal(es)?\b/, "piso_fractal"], [/\b(relieve|suelo|piso|curvas)\b/, "relieve_luz"], [/\b(bruma|niebla)\b/, "bruma"], [/\bsavia\b/, "savia"], [/\b(pajaros?|aves?)\b/, "sonido_pajaros"], [/\beco\b/, "sonido_eco"], [/\barmonia\b/, "sonido_armonia"], [/\bcuerdas?\b/, "sonido_cuerda"], [/\b(sonido|volumen)\b/, "sonido"]];
export interface Orden { q: string; de?: string; v?: number; o?: any; }

/** de una frase a una orden; null = no se entendió. `arboles` = [{ n, o }] */
export function entender(frase: string, arboles: { n: string; o: any }[]): Orden | null {
  const t = llano(frase).replace(/^(oye |hola |ok )?(el )?(forest|fores|bosque)\b ?/, ""); if (!t) return null;
  const va = /^(?:ir|anda|vamos|llevame|quiero ir|ve|vamonos)(?: al?| hasta| hacia)? (?:el |la |los |las |arbol )*(.+)$/.exec(t);
  if (va) { const P = va[1].split(" ").filter((x) => x.length > 2); let m: any = null, k = 0; for (const a of arboles) { const N = llano(a.n).split(" "), s = P.filter((x) => N.some((y) => y == x || (x.length > 4 && y.slice(0, 5) == x.slice(0, 5)))).length / Math.max(1, P.length); if (s > k) { k = s; m = a; } } return m && k >= .5 ? { q: "ir", o: m.o } : null; }
  if (/\b(como estaba|como antes|deshacer|deshace)\b/.test(t)) return { q: "nada" };
  if (/^(silencio|callate|sin sonido)$/.test(t)) return { q: "callar" };
  for (const [r, p] of COSA) if (r.test(t)) { if (/\b(sin|saca|quita|apaga)\b/.test(t)) return { q: "pon", de: p, v: -99 }; if (/\b(con|pone|pon|prende|activa|modo)\b/.test(t) && /^(sombras|follaje|follaje_todos|realista)$/.test(p)) return { q: "pon", de: p, v: 99 }; if (/\b(mas|sube|subi|subir|aumenta)\b/.test(t)) return { q: "pon", de: p, v: 2 }; if (/\b(menos|baja|bajar)\b/.test(t)) return { q: "pon", de: p, v: -2 }; return p == "sonido" ? { q: "sonar" } : null; }
  if (/\bmi (cuarto|casa|departamento|habitacion)\b/.test(t)) return { q: "mi-cuarto" };
  if (/\b(ayuda|que puedo decir)\b/.test(t)) return { q: "ayuda" }; if (/^(quiero )?(salir|salgamos)\b/.test(t)) return { q: "salir" };
  if (/\bcoment(ar|ario|a)\b/.test(t)) return { q: "comentar" }; if (/\bgraba(r|cion)?\b/.test(t)) return { q: "grabar" }; if (/\bcodigo\b/.test(t)) return { q: "codigo" };
  if (/\babejas?\b/.test(t)) return { q: "abeja" }; if (/^(ver |mostrar |mostra )?todo$/.test(t)) return { q: "todo" }; return null;
}

export class Habla {
  estado = "quieto";   // quieto · oye
  permiso = false; private r: any = null; private reloj: any = null;
  constructor(private listo: (frase: string) => void, private falla: (t: string) => void, private anota: (t: string) => void) {}
  static clase(): any { const W: any = window; return W.SpeechRecognition || W.webkitSpeechRecognition; }
  static puede(): boolean { return !!Habla.clase(); }
  empezar() {
    if (this.r) return; const C = Habla.clase(), t0 = performance.now(), ms = () => Math.round(performance.now() - t0); let dicho = false; if (!C) return; const r = this.r = new C(); r.lang = "es-ES"; r.continuous = false; r.interimResults = false; r.maxAlternatives = 1;
    const fin = (f: () => void) => { if (this.r != r || dicho) return; dicho = true; this.cortar(); f(); };
    r.onresult = (e: any) => { const x = e.results && e.results[0] && e.results[0][0]; fin(() => { this.anota("habla=ok " + ms()); this.listo((x && x.transcript || "").trim()); }); };
    r.onerror = (e: any) => fin(() => { const c = "" + (e && e.error); this.anota("habla=" + c.replace(/[^a-z-]/g, "").slice(0, 24) + " " + ms()); this.falla(c == "no-speech" ? "No te oí" : c == "not-allowed" || c == "service-not-allowed" ? "Sin permiso para reconocer la voz" : c == "language-not-supported" ? "Este casco no reconoce español" : "No se pudo reconocer la voz"); });
    r.onend = () => fin(() => { this.anota("habla=nada " + ms()); this.falla("No te oí"); });
    this.reloj = setTimeout(() => fin(() => { this.anota("habla=tarde " + ms()); this.falla("No te oí"); }), 8000);
    this.estado = "oye"; try { r.start(); } catch (e) { fin(() => { this.anota("habla=no-empieza"); this.falla("No se pudo reconocer la voz"); }); }
  }
  /** deja de escuchar ya */
  cortar() { clearTimeout(this.reloj); const r = this.r; this.r = null; this.estado = "quieto"; if (r) { r.onresult = r.onerror = r.onend = null; try { r.abort(); } catch (e) { /* ya había terminado */ } } }
  salir() { this.cortar(); this.permiso = false; }
}
