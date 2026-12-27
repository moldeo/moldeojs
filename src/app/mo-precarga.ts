/**
 * Precarga de las .cfg de un proyecto.
 *
 * La consola inicia los objetos en orden y cada uno pide su .cfg recién cuando terminó el anterior: con 22 objetos y
 * 0,18 s por pedido son ~4,5 s de espera con el procesador ocioso. Acá, al llegar el .mol, se piden las .cfg que nombra
 * de a MO_PRECARGA_JUNTAS y quedan en memoria; el orden de inicio NO cambia, sólo encuentra el texto ya bajado.
 *
 * APAGADA salvo que la URL del player traiga `precarga=1`: hay proyectos cuyo arranque depende de la demora de la red (con la
 * precarga, Bosque_Forest, L10_Bajorrelieve y L11_Memoria se ven distintos). Encenderla sólo donde se comparó el dibujo.
 *
 * - De a cuatro: el server corta a 16 pedidos simultáneos por visitante (429) y las imágenes no se reintentan. De a seis, dos
 *   personas con la misma conexión perdían imágenes; de a cuatro no, y tarda lo mismo (medido 27-dic-2026).
 * - Un uso por pieza y vence al minuto: en el editor, volver a cargar una .cfg la pide de nuevo.
 * - Si la precarga de una pieza falla, se pide como siempre.
 * - Se ENTREGAN en el orden en que se piden: los recursos (cámara, recorte de persona) piden su .cfg antes que las capas y
 *   crean texturas que las capas buscan por nombre; si la capa se adelanta, no la encuentra (espejo/01_Recorte).
 */
import { HttpClient } from "@angular/common/http";
import { moCacheBust } from "./mo-cache-bust";

export const MO_PRECARGA_JUNTAS = 4;
const VENCE_MS = 60000;

interface Pieza {
  largar: () => void;
  apurar: () => void;
  texto: Promise<string>;
  hasta: number;
}

const piezas = new Map<string, Pieza>();
let entregaAnterior: Promise<void> = Promise.resolve();

export function moPrecargaActiva(): boolean {
  return new URLSearchParams(window.location.search).get("precarga") === "1";
}

function pedir(http: HttpClient, url: string) {
  return http.get(moCacheBust(url + "?rd=" + (Math.random() * 1000000000)), { responseType: "text" });
}

/** Nombres de .cfg que nombra un .mol: el 2.º dato de cada objeto (clase, configuración, etiqueta…), sin repetir. */
export function moConfigsDelMol(mol: string): string[] {
  const nombres: string[] = [];
  const doc = new DOMParser().parseFromString(mol, "text/xml");
  if (doc.getElementsByTagName("parsererror").length) { return nombres; }
  Array.from(doc.getElementsByTagName("PARAM")).forEach((param) => {
    if (param.getAttribute("type") !== "MOLDEOOBJECT") { return; }
    Array.from(param.getElementsByTagName("VAL")).forEach((val) => {
      const datos = val.getElementsByTagName("D");
      const nombre = datos.length > 1 ? (datos[1].textContent || "").trim() : "";
      if (nombre && nombres.indexOf(nombre) < 0) { nombres.push(nombre); }
    });
  });
  return nombres;
}

function precargar(http: HttpClient, urlMol: string, mol: string) {
  piezas.clear();
  const base = urlMol.replace(/[^\/]*$/, "");
  const cola: Pieza[] = [];
  let enCurso = 0;
  const seguir = () => {
    while (enCurso < MO_PRECARGA_JUNTAS && cola.length) { cola.shift().largar(); }
  };
  moConfigsDelMol(mol).forEach((nombre) => {
    const url = base + nombre + ".cfg";
    const pieza: Pieza = { largar: null, apurar: null, texto: null, hasta: Date.now() + VENCE_MS };
    pieza.texto = new Promise<string>((ok, mal) => {
      pieza.largar = () => {
        enCurso++;
        const fin = () => { enCurso--; seguir(); };
        pedir(http, url).subscribe((t) => { ok(t); fin(); }, (e) => { mal(e); fin(); });
      };
    });
    pieza.apurar = () => {
      const i = cola.indexOf(pieza);
      if (i > 0) { cola.splice(i, 1); cola.unshift(pieza); }
    };
    pieza.texto.catch(() => { /* la pide de nuevo quien la necesite */ });
    piezas.set(url, pieza);
    cola.push(pieza);
  });
  seguir();
}

/** Pide un archivo de texto; si es un .mol, adelanta sus .cfg; si es una .cfg adelantada, usa la que ya bajó. */
export function moPedirTexto(http: HttpClient, url: string, listo: (texto: string) => void, falla: (error: any) => void) {
  const directo = (fin?: () => void) => pedir(http, url).subscribe((texto) => {
    if (/\.mol$/i.test(url) && moPrecargaActiva()) {
      try { precargar(http, url, texto); } catch (e) { console.warn("precarga de .cfg:", e); }
    }
    try { listo(texto); } finally { if (fin) { fin(); } }
  }, (error) => {
    try { falla(error); } finally { if (fin) { fin(); } }
  });
  const pieza = piezas.get(url);
  piezas.delete(url);
  if (!pieza || Date.now() > pieza.hasta) { directo(); return; }
  pieza.apurar();
  const turno = entregaAnterior;
  entregaAnterior = new Promise<void>((fin) => {
    // la siguiente espera a que ésta se entregue (o a que se vuelva a pedir, si falló)
    turno.then(() => pieza.texto).then(
      (texto) => { try { listo(texto); } finally { fin(); } },
      () => { directo(fin); });
  });
}
