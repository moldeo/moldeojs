import { moEscena, SOPLO } from "../../app/mo-escena";
import * as MO from "moldeojs";
import * as THREE from "three";
import { SOMBRA } from "./bosque3d-sombra";
import { MemoriaViva, marcoDe } from "./memoria-viva";
import { aereas } from "./particlesfractal-aereas";
import { Mano } from "./particlesfractal-mano";
import { Tejido } from "./particlesfractal-tejido"; import { Organo } from "./particlesfractal-organo"; import { Bandada } from "./particlesfractal-bandada"; import { Bandada3 } from "./particlesfractal-bandada3"; import { Anual } from "./particlesfractal-anual"; import { TextoOrgano, cualEs } from "./particlesfractal-organo-texto";
import { Crianza } from "./particlesfractal-crianza";
import { Oido } from "./oido";
import { Gesto } from "./gesto";
import { GLTFExporter } from "three/examples/jsm/exporters/GLTFExporter";
import { OBJExporter } from "three/examples/jsm/exporters/OBJExporter";
import { STLExporter } from "three/examples/jsm/exporters/STLExporter";
import { moCubrir } from "../../app/mo-cover";
import { moCacheBust } from "../../app/mo-cache-bust";
import { moVisDe } from "../../app/mo-visual";

/**
 * particlesfractal — port del plugin ParticlesFractal de Moldeo (C++/OpenGL) a moldeojs (three r110, WebGL1). FASE 1.
 * Registrado como `particlesfractal` (nombre original) y como `particle_fractal` / `semilla` / `semi` (capa «semilla» de FCA).
 * Estudio del original: .roots/moldeolab/docs/particlesfractal-original.md (§4 = la lógica que se porta acá).
 *
 * CÓMO PIENSA (igual que el original):
 *  · cada píxel de una grilla N×N (N = potencia de 2) es una CÉLULA y una PARTÍCULA a la vez;
 *  · todo nace de UNA célula madre, el píxel (0,0) = la semilla;
 *  · la genealogía está en el índice: whereIsMyFather(i,j) (pfractalA/Birth.glsl:78-130) ⇒ árbol binario implícito que llena
 *    la grilla en K = 2·log2(N) generaciones (1·2·4·…·N²);
 *  · reloj de madurez: cada paso age += incremento_madurez; con age ≥ 1−inc la célula se DIVIDE: renace (regla derecha, gira
 *    −right_rep_angle) y su hijo nace en SU posición heredando la velocidad girada +left_rep_angle (regla izquierda);
 *  · entre divisiones cada célula serpentea ±left/right_mov_angle y avanza (pos += velocidad);
 *  · el árbol se dibuja uniendo cada partícula con la posición ACTUAL de su padre (rsGeometryTreeLines ⇒ acá LineSegments).
 *
 * ESTADO EN GPU (texturas float N×N, ping-pong A/B con WebGLRenderTarget a mano — orden explícito: el motionShader lee el
 * estado de ESTE paso, cosa que GPUComputationRenderer no permite):
 *   tState  = (generación [entera], madurez, rol 0 nonato · 1 nacido/izq · 2 renacido/der, evento del paso 0 · 1 nació · 2 dividió)
 *   tMotion = (x, y, z, factor de velocidad [viscosity lo frena])
 *   tHead   = (rumbo θ [rad], elevación φ [rad], 0, 0) — Fase 3D (18-nov): el plano de división gira `angulo_z` por generación
 *   tGene   = (u padre, v padre, generación de nacimiento, 1 si es la semilla) — CONSTANTE, calculada UNA vez en JS
 *             (WebGL1 / GLSL ES 1.0 no tiene operadores de bits ⇒ whereIsMyFather va en JS: pfGenealogia()).
 * La condición de nacimiento del original (GenSon/2 + scale == n−1 | n, Birth.glsl:146-185) es equivalente a
 * «padre maduro y generación del padre + 1 == generación de nacimiento de la célula» ⇒ se usa esa forma (sin bits).
 *
 * FALLBACK CPU: si el navegador no puede renderizar a texturas float (o no lee texturas en el vertex shader) corre la MISMA
 * máquina de estados en JS (Float32Array) y dibuja por atributos. `forceCPU = true` lo fuerza (test).
 *
 * PARAMS (todos FUNCTION, evaluados por nombre; si el .cfg no trae uno vale su default):
 *   nombres ORIGINALES: width/height (⇒ N = nextPow2(max)), incremento_madurez, left_rep_angle_min/max, right_rep_angle_min/max
 *   (radianes; como el original — rdivide = 1 — se usa el max), left_mov_angle_min/max, right_mov_angle_min/max (rad/paso),
 *   randomvelocity (avance por paso en centésimas de pantalla), randomvelocityx/y (rumbo inicial; default hacia arriba),
 *   viscosity (frenado por paso, 0..1), alpha, color, blending (1/5 aditivo).
 *   geometry_mode — DISCRETO (FCA 18-nov): con `options="puntos,árbol (líneas),puntos + líneas"` en el PARAM el valor es el
 *   índice 0 puntos · 1 árbol (sólo líneas hijo→padre) · 2 puntos + líneas · 3 tela · 4 tela + árbol (la etiqueta manda:
 *   «tela/malla/mesh» ⇒ tela). Sin `options` (.cfg viejo) se lee el código del original: 0 = puntos · 3 QUADS = tela ·
 *   6 (rsGeometryTreeLines) = árbol · otro = puntos + líneas (2 sprites no está portado); con `options`, un 6 suelto
 *   (fuera de rango) también se lee como árbol. Relación con `forma`: forma MUEVE las partículas (0 nube ⇄ 1 árbol) y además atenúa las líneas
 *   (alpha·lineas·forma); geometry_mode elige QUÉ se dibuja. Con forma≈0 las líneas no se ven ⇒ en «árbol» se muestran los
 *   puntos para que la capa no quede vacía. (Estela = no borrar el cuadro queda fuera: el render limpia el lienzo entero.)
 *   capa «semilla» (borrador de FCA, se usa si el .cfg NO trae el nombre original equivalente):
 *   niveles (⇒ N = 2^ceil(niveles/2)), angulo (grados ⇒ ambos rep_angle), largo (⇒ randomvelocity tal que el largo de rama ≈
 *   largo), balanceo (grados: asimetría izq/der), forma (0 nube de partículas ⇄ 1 árbol con líneas), dispersion (radio de la
 *   nube), crece (ritmo de la simulación: 0 = quieto, 1 = 60 pasos/s), lineas, tamano, pos_x, pos_y, escala.
 *   3D: angulo_z (grados que gira el PLANO de división en cada generación; default 90 si `orbita` está activa, si no 0 =
 *   árbol plano de Fase 1), orbita (1 = cámara orbital propia: arrastrar con el botón izquierdo rota yaw/pitch con inercia,
 *   rueda = zoom 0.25..8, doble clic = vista inicial; no actúa en modo Edit del touchEdit ni sobre la interfaz).
 *   TÁCTIL (FCA 08-dic, tablet): 1 dedo = rotar · 2 dedos = PELLIZCAR (zoom) + arrastrar los dos (desplazar) · doble toque = vista
 *   inicial. El lienzo lleva touch-action:none mientras la órbita está activa (si no, el navegador se queda con el pellizco).
 *   tela (18-nov): opacidad de la malla (× alpha, default 0.55 = semitransparente).
 *   MEDIO (18-nov, texturas del original §2 del doc — «datos» que deforman/tiñen; acá van al RENDER, no a la simulación):
 *   texture_altitude (TEXTURE; «más claro = más importante») ⇒ cada célula se dibuja desplazada en z
 *   altitude_amp · rojo(textura en su uv de grilla (i+½, j+½)/N) — puntos, líneas y tela (las normales de la tela incluyen el
 *   relieve ⇒ el sombreado lo muestra aun de frente). altitude_amp (default 0 = sin relieve) no existe en el original (allí el
 *   relieve era `medium.z` fijo sobre la esfera). texture_medium (TEXTURE) ⇒ tiñe el color (× rgb). "default" o sin cargar =
 *   sin efecto. Motor CPU: el relieve se suma en JS leyendo los píxeles de la imagen (canvas, una vez por imagen).
 *   texture_memoria (TEXTURE) + escala_memoria (0..1, 22-dic): MEMORIA ESCALAR, ver MEMO. Puntos, líneas y tela; sólo motor GPU.
 *     `video_memoria` (TXT) = .mp4/.webm del proyecto, en bucle y sin sonido; mientras carga se ve `texture_memoria`.
 *     También una textura en vivo con nombre: `LIVEIN0` = la cámara (la abre el efecto `camera`), `MPPERSONA0` = la persona recortada (recurso `mediapipe`).
 *     `sonido_memoria` (TXT) = archivo de sonido del proyecto o `microfono` (oido.ts): cada OCTAVA mueve una ESCALA, los graves las manchas grandes y los
 *     agudos el detalle; en silencio queda el promedio. `sonido_escala` 0..1 = cuánto manda, `sonido_ganancia` = dB. Empieza con el primer toque.
 *     `gesto_memoria` (gesto.ts) = mouse o dedo: donde se queda, la imagen va a lo fino (1) o al promedio (−1); `gesto_radio`, `gesto_demora`, `gesto_recuerdo` (s).
 *     `memoria_espejo` 1 = como en un espejo; `memoria_ajuste` 0 = estirar al cuadrado, 1 = cubrir (recorta al centro, no deforma).
 *     Si la imagen se mueve (video, canvas) se reescribe en cada cuadro (memoria-viva.ts) y `recuerdo_grueso` / `recuerdo_fino` (segundos, 0 = sólo
 *     el presente) dicen cuánto tarda en olvidar la primera y la última generación.
 *   reposo (0..1, 18-nov): resorte de cada célula hacia su LUGAR DE GRILLA ((i+½)/N − ½, (j+½)/N − ½, 0) — 12 %·reposo por
 *   paso, después de la dinámica. 0 = la dinámica del original; 1 (con randomvelocity 0) = «tela que se extiende»: la hija
 *   nace en la posición del padre (como siempre) y se DESLIZA a su lugar; lo que avanza con las generaciones es qué celdas
 *   están vivas ⇒ la tela crece desde la esquina de la semilla y se completa por refinamiento fractal (retícula 2×2 → 4×4
 *   → … → N×N; área ¼ → 9⁄16 → … → 1). Intermedios = la forma del árbol tirada hacia la tela (primer resorte — ver Fase
 *   siguiente). pfStats().reposo = {dMedio, dMax} distancia de las vivas a su lugar.
 *   PRESETS de L08 (pfractal.cfg): 0 árbol · 1 nube (puntos) · 2 semilla (quieta) · 3 ciclo · 4 tela (árbol dinámico como
 *   piel + relieve 0.12) · 5 «tela que se extiende» (reposo 1, velocidad 0, relieve 0.15, escala 0.5).
 *
 * LUCES — lugares de reposo DESDE UNA LISTA + titila (18-nov, L06_Anim «cada lucecita = una partícula»):
 *   puntos (TEXT): archivo .json DEL PROYECTO (ruta relativa a la carpeta del .mol) con
 *     {"size": [W, H], "semilla": [x, y], "luces": [[x, y], …]}   (px de una imagen W×H, origen arriba-izq; "puntos" = "luces")
 *   o un array pelado [[x, y], …] en 0..1. Se eligió JSON y no una textura de posiciones: se escribe/lee a mano, se versiona
 *   legible y lo genera cualquier detector (L06: tools de detección ⇒ luces.json). Cada punto pasa a las coordenadas de una
 *   capa `image` que cubre el lienzo: x = px/W − ½, y = (½ − py/H)·(alto/ancho del lienzo) ⇒ con pos_x/pos_y/escala iguales a
 *   pos_cuad_x/pos_cuad_y/anc_cuad_x de esa capa (p. ej. `micelio.pos_cuad_x`) la partícula queda sobre su punto y sigue el
 *   parallax de la capa. Reparto POR GENEALOGÍA: las células en orden de nacimiento (generación de nacimiento, índice) toman
 *   los puntos ordenados por distancia a `semilla` ⇒ las primeras en nacer van a los más cercanos y las luces se encienden de
 *   la semilla hacia afuera. La célula 0 va al punto `semilla` y NO se dibuja (es la madre: las hijas nacen ahí y se deslizan
 *   a su luz con `reposo`); las células sobrantes no se dibujan. width ≥ √(puntos+1) (L06: 18 luces ⇒ width 8 = 64 células).
 *   Con `reposo` = 1 y randomvelocity 0 cada célula viva se asienta en su punto (resorte 12 %/paso).
 *   titila (0..1) + titila_vel (rad/s): brillo b = 1 − titila + titila·(½ + ½·sin(fase + fase_i)), fase += dt·titila_vel
 *   (integrada: cambiar la velocidad no salta; para que siga al proyecto, en el .cfg `titila_vel` = k·escena.ritmo);
 *   alpha × b y tamaño × (1 − 0.35·titila + 0.35·titila·w). fase_i = frac(rango_de_nacimiento·φ)·2π ⇒ dos células que nacen
 *   seguidas quedan desfasadas (alternado, nunca todas juntas). glow (0..1): sprite redondo de luz (núcleo blanco + halo
 *   cuadrático) en vez del disco duro; con blending aditivo (1) se suma a lo que hay debajo. tamano_rel (> 0) = diámetro como
 *   fracción del ancho del lienzo × escala (el `tamano` en px no sigue al lienzo). pfLuces() = medición headless.
 *
 * MODO TELA (geometry_mode «tela» / «tela + árbol»; código viejo 3 = QUADS del original, rsGeometryQuads):
 *   la célula es partícula Y vértice de una malla. Malla indexada de triángulos (2 por celda (i,j)-(i+sx,j)-(i+sx,j+sy)-(i,j+sy));
 *   el vertex shader lee la posición de cada vértice de la MISMA textura tMotion que puntos y líneas, y la normal por
 *   diferencias con los vecinos (i±sx, j±sy) ⇒ lambert con luz fija + ambiente + rim, doble cara, color/alpha del efecto; mezcla
 *   NORMAL con depth test/write propio (la aditiva del efecto, en una piel plegada, quema a blanco: se usa sólo en puntos/líneas).
 *   ORDEN DE LA GRILLA = EL DE LA GENEALOGÍA (como el original: los vecinos son vecinos de ÍNDICE, no de espacio). Pero el
 *   original unía vecinos inmediatos (paso 1) porque en pfractalA todas las células estaban vivas (emisor esfera); acá crecen
 *   desde una ⇒ con paso 1 la tela sólo existiría en las 2 últimas generaciones. Como todas las células dividen al mismo ritmo,
 *   tras G divisiones las vivas forman una RETÍCULA REGULAR de la grilla (G par: paso 2^(n−G/2) en i y en j; G impar: la mitad
 *   en i). Se arma una malla por generación y se dibuja sólo la de la generación actual de la semilla (las otras colapsan a un
 *   punto): 1 celda en G=2, 2 en G=3, 9 en G=4 … (N−1)² al final. Las aristas de la retícula unen a cada célula con su hija de la
 *   última división (en un eje) y con sus primas de la generación anterior (en el otro): la tela es la red de PARENTESCO y se
 *   pliega con el árbol (con angulo_z ≠ 0 la superficie se curva en 3D). «tela + árbol» suma las líneas hijo→padre: el
 *   esqueleto genealógico sobre la piel (se lee mejor que el wireframe de la propia malla, que a N=64 son ~8000 aristas de ruido
 *   y repiten lo que el sombreado ya muestra). Celdas con algún vértice no vivo ⇒ discard en el fragment.
 *   Fallback CPU: la misma malla con posición/normal por atributos (normales en JS, sólo de la retícula visible).
 *
 * NO PORTADO EN FASE 1 (queda para Fase 2/3/4, ver el doc §6.3): física 3D (gravity, attractor*, randommotion, flow_*), emisores
 * (emittertype), texturas de medio, sprites (geometry_mode 2), color/escala por célula, genoma CellCode. El original
 * tampoco interpretaba los opcodes del genoma. `multiplica` del borrador no aplica (la multiplicación es la mitosis).
 */

/** genealogía implícita del original (port de .roots/moldeolab/scripts/particlesfractal/genealogia.py) */
export function pfGenealogia(N: number): { fi: Int32Array, fj: Int32Array, gb: Int32Array, K: number } {
  const n = Math.round(Math.log2(N)), K = 2 * n;
  const fi = new Int32Array(N * N), fj = new Int32Array(N * N), gb = new Int32Array(N * N);
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
    const k = j * N + i;
    if (i == 0 && j == 0) { fi[k] = 0; fj[k] = 0; gb[k] = 0; continue; }
    let a = i, b = j, s = 0;
    while (a % 2 == 0 && b % 2 == 0) { a /= 2; b /= 2; s++; }
    const p = Math.pow(2, s);
    if (b % 2 == 1) { fi[k] = a * p; fj[k] = (b - 1) * p; gb[k] = 2 * (n - s); }          // división VERTICAL (gen par)
    else { fi[k] = (a - 1) * p; fj[k] = b * p; gb[k] = 2 * (n - 1 - s) + 1; }              // división HORIZONTAL (gen impar)
  }
  return { fi, fj, gb, K };
}

const SIM_VS = `varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }`;

/** Birth (State): máquina de estados de pfractalA/Birth.glsl:235-331 */
const STATE_FS = `
uniform sampler2D tState; uniform sampler2D tGene; uniform float uInc; uniform float uReset;
varying vec2 vUv;
void main() {
  if (uReset > 0.5) { gl_FragColor = vec4(0.0); return; }
  vec4 s = texture2D(tState, vUv); vec4 g = texture2D(tGene, vUv);
  float M = 1.0 - uInc - 1e-4;
  if (s.b < 0.5) {                                   // nonata
    if (g.a > 0.5) { gl_FragColor = vec4(0.0, uInc, 1.0, 1.0); return; }          // BIG BANG (la semilla)
    vec4 f = texture2D(tState, g.rg);
    if (f.b > 0.5 && f.g >= M && abs(f.r + 1.0 - g.b) < 0.5) {                      // NACIMIENTO (regla izquierda)
      gl_FragColor = vec4(f.r + 1.0, uInc, 1.0, 1.0); return;
    }
    gl_FragColor = vec4(0.0); return;
  }
  if (s.g >= M) gl_FragColor = vec4(s.r + 1.0, uInc, 2.0, 2.0);                     // DIVISIÓN (regla derecha: renace)
  else gl_FragColor = vec4(s.r, s.g + uInc, s.b, 0.0);                               // maduración / migración
}`;

/** Velocity.bk + Position.bk en 3D. Dos pasadas del MISMO shader (uPass) leyendo el estado anterior:
 *  pasada 0 ⇒ tMotion = (x, y, z, factor de velocidad) · pasada 1 ⇒ tHead = (rumbo θ, elevación φ, 0, 0).
 *  El PLANO DE DIVISIÓN gira con la generación: ψ = (gen−1)·uAngZ; el giro ±rep_angle se reparte en θ·cosψ + φ·sinψ
 *  (uAngZ = 0 ⇒ ψ = 0 ⇒ el árbol plano de Fase 1, idéntico). La primera división (gen 1) queda siempre en el plano. */
const MOTION_FS = `
uniform sampler2D tState; uniform sampler2D tMotion; uniform sampler2D tHead; uniform sampler2D tGene; uniform sampler2D tTgt;
uniform float uList, uTgtAsp, uTgtW, uTgtDX, uTgtDY, uPass, uReset, uSpeed, uVisc, uTheta0, uLRep, uRRep, uLMovMin, uLMovMax, uRMovMin, uRMovMax, uSeed, uN, uAngZ, uRepo, uAcorta, uSerp, uRulo, uPaso, uTiende, uTiendeA, uOndea, uIndi, uLado;
varying vec2 vUv;
float h(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
vec4 outp(vec3 p, float w, float th, float ph) { return uPass < 0.5 ? vec4(p, w) : vec4(th, ph, 0.0, 0.0); }
vec3 lugar() {                                     // lugar de reposo: el punto de la lista (y × 1/aspecto) o el de grilla
  if (uList > 0.5) { vec4 t = texture2D(tTgt, vUv); if (t.a > 0.25) return vec3(t.x * uTgtW + uTgtDX, t.y * uTgtAsp + uTgtDY, 0.0); }
  return vec3(vUv - 0.5, 0.0);
}
void main() {
  vec4 s = texture2D(tState, vUv);                 // estado de ESTE paso
  if (uReset > 0.5 || s.b < 0.5) { gl_FragColor = outp(vec3(0.0), 0.0, uTheta0, 0.0); return; }
  vec4 m = texture2D(tMotion, vUv); vec4 hd = texture2D(tHead, vUv);
  float psi = max(s.r - 1.0, 0.0) * uAngZ, abre = 1.0, sigue = 1.0, corta = 1.0;
#ifdef PF_RUMBO
  if (uLado > 0.0) { psi = max(s.r - 1.0, 0.0) * mix(uAngZ, 2.39996, uLado); abre = 1.0 + 0.9 * uLado; sigue = 1.0 - 0.85 * uLado; corta = 1.0 - 0.45 * uLado; }   // RAMAS LATERALES (idea de ProcThreeTree, MIT): una hija sigue de largo y la otra sale al costado, más abierta y más corta ella y lo que venga de ella; cada una gira el ángulo de oro respecto de la anterior
#endif
  vec2 pl = vec2(cos(psi), sin(psi));
  if (s.a > 0.5 && s.a < 1.5) {                    // recién nacida
    vec4 g = texture2D(tGene, vUv);
    if (g.a > 0.5) { gl_FragColor = outp(uList > 0.5 ? lugar() : vec3(0.0), 1.0, uTheta0, 0.0); return; }   // la semilla (con lista: en su punto)
    vec4 f = texture2D(tMotion, g.rg); vec4 fh = texture2D(tHead, g.rg);  // nace en la posición del padre, girada +left_rep_angle
    gl_FragColor = outp(f.xyz, f.w * corta, fh.x + uLRep * abre * pl.x, fh.y + uLRep * abre * pl.y); return;
  }
  if (s.a > 1.5) { gl_FragColor = outp(m.xyz, m.w, hd.x - uRRep * sigue * pl.x, hd.y - uRRep * sigue * pl.y); return; }  // se dividió: −right_rep_angle
  float r = h(vUv * uN + vec2(uSeed, uSeed * 0.37));
  float d = s.b < 1.5 ? mix(uLMovMin, uLMovMax, r) : mix(uRMovMin, uRMovMax, r);    // serpenteo (en el plano de su división)
  hd.x += d * pl.x; hd.y += d * pl.y;
#ifdef PF_RUMBO
  {   // el rumbo dobla suave (no es ruido por paso): cada linaje a su manera
    float a = 6.2832 * h(vUv * uN + 3.1 + uIndi), b = 6.2832 * h(vUv * uN + 7.7 + uIndi);
    hd.x += uSerp * sin(uPaso * 0.13 + a); hd.y += uSerp * sin(uPaso * 0.17 + b);
    hd.x += uRulo * (a > 3.1416 ? 1.0 : -1.0) * smoothstep(0.1, 0.6, sin(uPaso * 0.03 + b));   // rulo: ráfagas de giro parejo, como un marcador
    if (uTiende > 0.0) {   // TROPISMO: lo que crece tiende a una altura (1 arriba, 0 tendida, -1 abajo), más cuanto más nueva es la rama; con uOndea sube y baja, cada linaje a su tiempo
      vec3 u = vec3(cos(hd.y) * cos(hd.x), cos(hd.y) * sin(hd.x), sin(hd.y)); u.y += uTiende * smoothstep(0.5, 3.0, s.r) * (clamp(uTiendeA + uOndea * sin(uPaso * 0.13 + a), -1.0, 1.0) - u.y);
      u = normalize(u + 1e-5); hd.x = atan(u.y, u.x); hd.y = asin(clamp(u.z, -1.0, 1.0));
    }
  }
#endif
  m.w *= (1.0 - uVisc);
#ifdef PF_RUMBO
  m.xyz += uSpeed * pow(uAcorta, max(s.r - 1.0, 0.0)) * m.w * vec3(cos(hd.y) * cos(hd.x), cos(hd.y) * sin(hd.x), sin(hd.y));
#else
  m.xyz += uSpeed * m.w * vec3(cos(hd.y) * cos(hd.x), cos(hd.y) * sin(hd.x), sin(hd.y));
#endif
  if (uRepo > 0.0) m.xyz = mix(m.xyz, lugar(), uRepo * 0.12);   // reposo: resorte a su lugar (grilla o lista «puntos»)
  gl_FragColor = outp(m.xyz, m.w, hd.x, hd.y);
}`;

/** MEMORIA ESCALAR (FCA, 22-dic-2026): la imagen guardada EN la genealogía. La semilla guarda el promedio de todo; cada célula, al nacer,
 *  guarda un solo dato por color: en qué difiere su mitad del territorio de la de su madre. Leer = recorrer el linaje sumando hasta la
 *  generación `uMemG` (fraccional: la última entra de a poco). Con todas, la imagen es exacta; con pocas, la misma en grueso; volver
 *  atrás no borra nada. Es ESCALA (desde qué distancia se mira lo mismo), no dimensión. Escritura: pfMemoria(). */
export const MEMO = `
uniform sampler2D tMemo; uniform float uMemG, uMemN, uMemA[8]; varying vec3 vMem;   // uMemA[k] = cuánto se CALLA la escala k (0 = nada: lo que queda si nadie lo escribe)
vec3 memoG(vec2 uv, float G) {
  vec2 c = floor(uv * uMemN); vec3 m = texture2D(tMemo, vec2(0.5 / uMemN)).rgb; float w = uMemN;
  for (int k = 0; k < 8; k++) {
    if (w < 1.5) break;
    float g = float(2 * k + 1), h = w * 0.5; vec2 b = floor(c / w) * w;
    float sx = c.x - b.x < h ? 1.0 : -1.0, sy = c.y - b.y < h ? 1.0 : -1.0;
    float s = 1.0 - uMemA[k];
    m += s * clamp(G - g + 1.0, 0.0, 1.0) * sx * texture2D(tMemo, (b + vec2(h, 0.0) + 0.5) / uMemN).rgb;
    m += s * clamp(G - g, 0.0, 1.0) * sy * texture2D(tMemo, (vec2(b.x + (sx > 0.0 ? 0.0 : h), b.y + h) + 0.5) / uMemN).rgb;
    w = h;
  }
  return m;
}
vec3 memo(vec2 uv) { return memoG(uv, uMemG); }
`;
/** gesto (gesto.ts): donde se toca la PANTALLA, la generación que se lee va hacia la última (uGes > 0) o hacia el promedio (< 0) */
const GESTO = `
uniform sampler2D tGes; uniform float uGes, uGesK;
vec3 memoT(vec2 uv, vec4 clip) {
  float t = uGes * texture2D(tGes, clip.xy / clip.w * 0.5 + 0.5).r;
  return memoG(uv, mix(uMemG, t > 0.0 ? uGesK : 0.0, abs(t)));
}
`;
/** 64 × 64 números al azar, siempre los mismos; en r, g, b, a: la esquina propia, la de la derecha, la de arriba y la diagonal */
let RUIDO: any = null;   // una sola para todos: se hacía una por árbol cada vez que se rehacía el bosque, y no se soltaban (15 por ida y vuelta a la nave)
export function texturaRuido(): any {
  if (RUIDO) return RUIDO;
  const n = 64, v = new Float32Array(n * n), d = new Float32Array(n * n * 4); let s = 20261227; for (let i = 0; i < v.length; i++) { s = (s * 48271) % 2147483647; v[i] = s / 2147483647; }
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { const X = (x + 1) % n, Y = (y + 1) % n; d.set([v[y * n + x], v[y * n + X], v[Y * n + x], v[Y * n + X]], (y * n + x) * 4); }
  const t = new THREE.DataTexture(d, n, n, THREE.RGBAFormat, THREE.FloatType); t.minFilter = t.magFilter = THREE.NearestFilter; t.generateMipmaps = false; t.needsUpdate = true; return RUIDO = t;
}
/** escribe la memoria: `px` = N×N×RGBA 0..255 con la fila 0 ABAJO. Devuelve N×N×4 floats: la diferencia va en la celda de la hija que nace */
export function pfMemoria(px: ArrayLike<number>, N: number): Float32Array {
  const M = new Float32Array(N * N * 4); let w = N, h = N, a = new Float64Array(N * N * 3);
  for (let k = 0; k < N * N; k++) for (let c = 0; c < 3; c++) a[k * 3 + c] = px[k * 4 + c] / 255;
  while (w > 1) {
    const sx = N / w, sy = N / h, h2 = h / 2, b = new Float64Array(w * h2 * 3);      // generación par: mitades en j
    for (let j = 0; j < h2; j++) for (let i = 0; i < w; i++) for (let c = 0; c < 3; c++) {
      const p = a[(2 * j * w + i) * 3 + c], q = a[((2 * j + 1) * w + i) * 3 + c]; b[(j * w + i) * 3 + c] = (p + q) / 2; M[((2 * j + 1) * sy * N + i * sx) * 4 + c] = (p - q) / 2;
    }
    const w2 = w / 2; a = new Float64Array(w2 * h2 * 3);                              // generación impar: mitades en i
    for (let j = 0; j < h2; j++) for (let i = 0; i < w2; i++) for (let c = 0; c < 3; c++) {
      const p = b[(j * w + 2 * i) * 3 + c], q = b[(j * w + 2 * i + 1) * 3 + c]; a[(j * w2 + i) * 3 + c] = (p + q) / 2; M[(j * 2 * sy * N + (2 * i + 1) * sx) * 4 + c] = (p - q) / 2;
    }
    w = w2; h = h2;
  }
  for (let c = 0; c < 3; c++) M[c] = a[c];
  return M;
}

/* EN UNA ESCENA (param `escena`, ver mo-escena.ts): x,y de la partícula = plano del suelo; altura = textura con nombre (`altura_de`). Cada hilo madre-hija va partido celda por celda para apoyarse en el terreno */
const SUELO = `
uniform sampler2D tMotion, tState, tRel; uniform float uAncho, uRelOn, uRelAncho, niebla, t, uLuzE, fino, uPie; uniform vec2 uBase; uniform vec3 uColor; uniform float uComba;
float comba(vec2 p) { float r = length(p), k = min(0.9, r * uComba); return uComba > 0.0 ? (1.0 - sqrt(1.0 - k * k)) / uComba * smoothstep(9.0, 26.0, r) : 0.0; }   // desde la altura, el piso sigue la curva del planeta (bosque3d-aguila.ts); al lado de los árboles, nada
float rel(vec2 u) { if (uRelOn < 0.5) return 0.0; u = (u * uAncho / uRelAncho + 0.5) * 256.0 - 0.5; vec2 i = floor(u), f = u - i; i = (i + 0.5) / 256.0; vec2 e = vec2(1.0 / 256.0, 0.0);
  return mix(mix(texture2D(tRel, i).r, texture2D(tRel, i + e.xy).r, f.x), mix(texture2D(tRel, i + e.yx).r, texture2D(tRel, i + e.xx).r, f.x), f.y); }
`;
const SUELO_VS = SUELO + `
attribute vec2 aCell, aPad; attribute float aT, aGen; varying vec3 v;
void main() {
  if (texture2D(tState, aCell).b < 0.5) { v = vec3(0.0); gl_Position = vec4(2.0, 2.0, 2.0, 1.0); return; }
  vec3 m = mix(texture2D(tMotion, aCell).xyz, texture2D(tMotion, aPad).xyz, aT); vec2 p = m.xy;
  vec4 q = modelViewMatrix * (uPie > 0.5 ? vec4(m.x * uAncho, m.y * uAncho + rel(uBase / uAncho), m.z * uAncho, 1.0) : vec4(p.x * uAncho, rel(p) + 0.02 - comba(p * uAncho), -p.y * uAncho, 1.0));
  float r = uPie > 0.5 ? 0.0 : length(p) * 2.0, s = fract(aGen - t * 0.05), luz = mix(1.0, 0.5, aGen) + 1.2 * smoothstep(0.94, 1.0, s);   // las primeras generaciones, más claras; una luz baja por el linaje con la savia
  v = uColor * luz * uLuzE * fino * (1.0 - smoothstep(0.78, 1.0, r)) * exp(-max(0.0, -q.z * 1.3 - 6.0) * niebla);
  gl_Position = projectionMatrix * q;
}`;
/* el terreno, invisible: sólo escribe profundidad, para que una loma tape lo que tiene atrás */
const TAPA_VS = SUELO + `
void main() { vec2 p = position.xy; gl_Position = projectionMatrix * modelViewMatrix * vec4(p.x * uAncho, rel(p) - 0.06 - comba(p * uAncho), -p.y * uAncho, 1.0); }`;

/* ESTELA: el trazo es la MEMORIA DEL RECORRIDO (FCA 26-dic: «¿es compatible lo de los trazos?»). tHist = una columna por partícula, una fila por paso.
   Una hija nace donde estaba su madre ⇒ el camino completo de una hoja es el de sus antepasados y después el propio: `aCol` ya trae qué antepasado es cada tramo. Muchos caminos juntos son un tronco; al dividirse, ramas */
const ESTELA_VS = SUELO + `
uniform sampler2D tHist; uniform float uFilas, uHaz, uTorsion; attribute vec4 aEst; attribute vec3 aHilo; varying vec3 v;
#ifdef PF_PERFIL
uniform float uPerfil[12], uRayas, uAplana;
float perfil(float y) { float p = clamp(y, 0.0, 0.9999) * 11.0, r = 0.0; for (int i = 0; i < 12; i++) r += uPerfil[i] * smoothstep(1.0, 0.0, abs(p - float(i))); return r; }
#endif
// aEst = columna, fila 0..1, generación (fraccional), fase · aHilo = dirección dentro del haz
void main() {
  if (aEst.y > uFilas) { v = vec3(0.0); gl_Position = vec4(2.0, 2.0, 2.0, 1.0); return; }
  vec3 m = texture2D(tHist, vec2(aEst.x, aEst.y)).xyz * uAncho;
  float a = uTorsion * aEst.y, c = cos(a), d = sin(a), g = uHaz * uAncho * (pow(0.62, aEst.z) + 0.8 * exp(-aEst.y * 26.0)); m += vec3(aHilo.x * c - aHilo.z * d, aHilo.y * 0.25, aHilo.x * d + aHilo.z * c) * g;
  m.xz += 0.012 * m.y * vec2(sin(t * 0.7 + m.y * 0.6 + aEst.w), cos(t * 0.6 + m.y * 0.5 + aEst.w * 1.7));
#ifdef PF_PERFIL
  /* un CUERPO: el haz se abre y se cierra según uPerfil, y las hebras van por la superficie */
  { vec2 h = normalize(aHilo.xz + 1e-4) * (0.7 + 0.3 * length(aHilo.xz)) * uHaz * uAncho * perfil(aEst.y); m = texture2D(tHist, vec2(aEst.x, aEst.y)).xyz * uAncho + vec3(h.x * c - h.y * d, 0.0, (h.x * d + h.y * c) * (1.0 - uAplana)); }
#endif
  vec4 q = modelViewMatrix * vec4(m.x, m.y + rel(uBase / uAncho), m.z, 1.0);
  float s = fract(aEst.y - t * 0.07 + aEst.w), luz = mix(0.028, 0.34, pow(aEst.y, 1.6)) + 0.16 * smoothstep(0.95, 1.0, s);
  v = mix(vec3(1.0, 0.85, 0.65), uColor, smoothstep(0.0, 0.3, aEst.y)) * luz * uLuzE * fino * exp(-max(0.0, -q.z - 6.0) * niebla);
#ifdef PF_PERFIL
  v = uColor * (0.22 + 0.16 * smoothstep(0.95, 1.0, s)) * (uRayas > 0.0 ? mix(0.12, 1.0, smoothstep(-0.35, 0.35, sin(aEst.y * uRayas * 6.2832))) : 1.0) * uLuzE * fino * exp(-max(0.0, -q.z - 6.0) * niebla);
#endif
  gl_Position = projectionMatrix * q;
}`;
/** EL VIENTO EN LAS RAMAS (FCA #180 y #188: «más cerca del tronco, más rígido»).
   y = recorrido desde el pie: 0 en la tierra, 1 en la punta. El tronco no cede, la rama gruesa casi nada, la punta es la que se mueve.
   Donde una rama se divide las dos hijas vienen con el mismo recorrido, así que se mueven juntas y nada se despega. Las raíces no se mueven */
export const BRISA = `
vec3 brisa(vec3 p, float t, float y) {
  float cede = y * y * y, brazo = length(p);
  float f = dot(modelMatrix[3].xz, vec2(0.8, 0.6)) * 0.22 + dot(p.xz, vec2(0.10, 0.07));
  float empuje = 0.055 * (0.5 + 0.5 * sin(t * 0.45 - f)), sube = 0.018 * sin(t * 0.8 - f * 1.3);
  return viento * cede * brazo * vec3(0.8 * empuje, sube, 0.6 * empuje);
}
`;
/** LAS RAÍCES (FCA #190: «continuar las líneas del tronco, pero para abajo, y ahí empezar a abrirse hacia todo el plano del suelo»).
   `copias` veces la misma planta, acostada y repartida alrededor del pie: cada una nace adentro del tronco, baja por su lado y se abre a ras de la tierra. aCopia = ángulo, largo, espejo */
const RAIZ = `
uniform float uCopias, uTronco; attribute vec3 aCopia;
vec3 raiz(vec3 p) {
  if (uCopias < 0.5) return p;
  float o = 0.25 * uTronco + p.y * aCopia.y, l = p.x * aCopia.z * aCopia.y, r = length(vec2(o, l)), c = cos(aCopia.x), s = sin(aCopia.x);
  return vec3(c * o - s * l, uTronco * (2.8 * exp(-r / (0.95 * uTronco)) - 0.22 * smoothstep(2.0, 9.0, r / uTronco)) + 0.16 * p.z * smoothstep(uTronco, 4.0 * uTronco, r), s * o + c * l);
}
`;
/** lo mismo que raiz() para quien cuelga algo de una punta */
export function raizEn(p: number[], T: number, q: number[]): number[] { const o = .25 * T + p[1] * q[1], l = p[0] * q[2] * q[1], r = Math.hypot(o, l), c = Math.cos(q[0]), s = Math.sin(q[0]), k = Math.max(0, Math.min(1, (r - T) / (3 * T))); return [c * o - s * l, T * 2.8 * Math.exp(-r / (.95 * T)) + .16 * p[2] * k * k * (3 - 2 * k), s * o + c * l]; }
/** LA ÉPOCA (el contexto cambia el color): la misma historia que da el largo de cada tramo lo tiñe. Más de lo normal, cálido; menos, gris azulado. `vida_color` 0 = sin teñir */
const EPOCA = `
uniform float uAnio[12], uTine;
vec3 epoca(float g) { if (uTine < 0.001) return vec3(1.0); float x = clamp(g, 0.0, 10.999), i = floor(x), e = mix(uAnio[int(i)], uAnio[int(i) + 1], smoothstep(0.25, 0.75, x - i)) - 1.0; return mix(vec3(1.0), e > 0.0 ? vec3(1.42, 1.00, 0.66) : vec3(0.70, 0.88, 1.06), uTine * clamp(abs(e) * 1.8, 0.0, 1.0)); }
`;
/* UN INDIVIDUO de una especie (`especie` 1): el mismo trazo, con su propio recorrido, puesto en metros y mirando al mundo. `uApoya`: raíz, sigue la altura real del terreno · `uRas`: en un cuarto, acostada sobre el piso */
/** CADA RAMA CON SU RELOJ (FCA #231): hasta dónde llegó ESTA rama. `tReloj` = columna × tiempo, dos momentos seguidos por punto; `uDes` 0 = todas a la vez */
export const FRENTE = `
uniform sampler2D tReloj; uniform float uReloj, uDes;
float frente(float col) { if (uDes < 0.001) return uFilas; float r = clamp(uReloj, 0.0, 1.0) * 127.0, i = min(floor(r), 126.0); vec4 q = floor(texture2D(tReloj, vec2(col, (i + 0.5) / 128.0)) * 255.0 + 0.5); return mix(uFilas, mix(q.r * 256.0 + q.g, q.b * 256.0 + q.a, r - i) / 65535.0, uDes); }
`;
const ARBOL_VS = SUELO + SOPLO + BRISA + RAIZ + EPOCA + `
uniform sampler2D tHist; uniform float uPasoH, uFilas, uHaz, uTorsion, uGira, uEsc, uSube, uApoya, uRas, uCorteza, uCostillas, uFinR; uniform vec3 uMadera, tinte; attribute vec4 aEst; attribute vec4 aHilo; varying vec3 v;` + FRENTE + `
void main() {
  float va = frente(aEst.x); vec4 est = aEst; if (aEst.y > va && aEst.y <= va + uPasoH) est.y = va;   // el último tramo termina en la punta que está creciendo, no fuera de la pantalla (FCA #221: «una línea que siempre apunta al infinito»)
  if (est.y > va) { v = vec3(0.0); gl_Position = vec4(2.0, 2.0, 2.0, 1.0); return; }
  float a = uTorsion * aEst.y, c = cos(a), d = sin(a), g = uHaz * uAncho * (pow(0.62, aEst.z) + 0.8 * exp(-aEst.y * 26.0));
  vec3 e = aHilo.xyz; float gordo = uCorteza * pow(0.78, aEst.z), an = atan(e.z, e.x), ra = length(e.xz);   // CORTEZA: las hebras van a la superficie y se juntan en costillas; cuanto más fina la rama, menos
  if (uCostillas > 0.5) an -= gordo * 0.85 * sin(an * uCostillas) / uCostillas; ra = mix(ra, 0.9 + 0.1 * ra, gordo) * (1.0 + 0.22 * gordo * (uCostillas > 0.5 ? cos(an * uCostillas) : 0.0)); e.x = cos(an) * ra; e.z = sin(an) * ra;
  g = uHaz * uAncho * (pow(0.7071, aEst.z + aHilo.w) + (uApoya > 0.5 ? 0.0 : 0.8 * exp(-aEst.y * 26.0)));   // REGLA DE LEONARDO: al dividirse, el área se conserva; las raíces suman lo mismo que el tronco
  vec3 en = vec3(e.x * c - e.z * d, e.y * 0.25, e.x * d + e.z * c); if (uCopias > 0.5) en = vec3(-sin(aCopia.x) * en.x, en.z, cos(aCopia.x) * en.x);
  vec3 h = texture2D(tHist, est.xy).xyz; if (est.y != aEst.y) { vec3 nada = texture2D(tHist, vec2(est.x, 0.0)).xyz - h; if (dot(nada, nada) < 1e-10) h = texture2D(tHist, aEst.xy).xyz; }   // al dividirse, la hija todavía no nació en esa fila: termina donde nace. Si no, cada punta nueva se unía con una recta al pie del tronco (FCA #230)
  vec3 m = raiz(h * uAncho) + en * g;
  vec2 nr = vec2(e.x * c - e.z * d, e.x * d + e.z * c);
  m *= uEsc; c = cos(uGira); d = sin(uGira); m = vec3(m.x * c - m.z * d, m.y + uSube, m.x * d + m.z * c); nr = normalize(vec2(nr.x * c - nr.y * d, nr.x * d + nr.y * c) + 1e-4);
  float fuera = 1.0; if (uApoya > 0.5) { if (uRas < 0.5) { m.y = mix(m.y, -0.22 * uTronco * uEsc, smoothstep(uFinR - 2.4, uFinR - 0.2, aEst.z)); fuera = 1.0 - smoothstep(uFinR - 0.6, uFinR + 0.3, aEst.z); } m.y += rel((uBase + vec2(m.x, -m.z)) / uAncho) - rel(uBase / uAncho); }   // LA MISMA REGLA QUE LA RAÍZ DE CORTEZA (FCA #420: «seguir a las raíces reales y a la vez estar acotada»): se hunde donde ella se hunde y termina donde ella termina
  if (uRas > 0.5) m.y = 0.015 + 0.25 * max(0.0, m.y); else if (uApoya < 0.5) m += brisa(m, t, aEst.y);
  vec4 q = modelViewMatrix * vec4(m, 1.0);
  float s = fract(aEst.y - t * 0.07 + aEst.w), luz = mix(0.07, 0.34, pow(aEst.y, 1.3)) + 0.16 * smoothstep(0.95, 1.0, s);
  v = mix(uMadera, uColor, smoothstep(0.1, 0.55, aEst.y)) * epoca(aEst.z) * tinte * luz * min(1.0, 0.2 + 1.1 * uEsc) * (uApoya > 0.5 ? smoothstep(-0.05, 0.4, aEst.y) : 1.0) * uLuzE * fino * fuera * exp(-max(0.0, -q.z - 6.0) * niebla);
  float cara = dot(normalize((viewMatrix * modelMatrix * vec4(nr.x, 0.0, nr.y, 0.0)).xyz), normalize(-q.xyz));   // de frente a quien mira: enciende; atrás del tronco: se apaga
  v *= mix(1.0, 0.12 + 1.75 * smoothstep(-0.15, 0.85, cara), gordo);
  if (aEst.y > va) v = vec3(0.0);   // el tramo que sigue sí cruza hasta afuera: sin luz en las dos puntas, no se ve
  gl_Position = projectionMatrix * q;
}`;
/* EL RELIEVE INTERPRETADO (FCA 26-dic: «un shader que interpreta los vértices, las texturas y las alturas, y después renderiza, por ejemplo, líneas de nivel»): no hay líneas en la geometría, las decide cada pixel.
   uOrg 0 = curva de plano · 1 = orgánica: el nivel ondula, la línea engorda, afina y se corta */
const PIEL_VS = SUELO + `
varying vec2 w; varying float z;
void main() { vec2 p = position.xy; w = p; vec4 q = modelViewMatrix * vec4(p.x * uAncho, rel(p) + 0.01 - comba(p * uAncho), -p.y * uAncho, 1.0); z = -q.z; gl_Position = projectionMatrix * q; }`;
const PIEL_FS = `precision highp float;` + SUELO + `
uniform float uCurvas, uCada, uOrg, uFunde; varying vec2 w; varying float z;
uniform sampler2D tRuido;
// EL RUIDO SE LEE, NO SE CALCULA (FCA #186: «ese corte molesta… es como que se quiebra»): cada punto trae las cuatro esquinas de su cuadrícula, así las dos vecinas leen el mismo número y la línea sigue entera
float ru(vec2 p) { vec2 i = floor(p), f = p - i; f = f * f * f * (f * (f * 6.0 - 15.0) + 10.0); vec4 c = texture2D(tRuido, (i - 64.0 * floor(i / 64.0) + 0.5) / 64.0); return mix(mix(c.r, c.g, f.x), mix(c.b, c.a, f.x), f.y); }
float fb(vec2 p) { return ru(p) * 0.55 + ru(p * 2.1 + 9.0) * 0.3 + ru(p * 4.3 + 4.0) * 0.15; }
void main() {
  vec2 x = w * uAncho; float o = fb(x * 0.22 + 0.02 * t), h = rel(w) + uOrg * uCada * 2.4 * (o - 0.5), e = h / uCada, d = abs(fract(e - 0.5) - 0.5), f = max(fwidth(e), 1e-5);
  float gordo = mix(1.0, 0.5 + 3.2 * pow(fb(x * 0.6 + 31.0), 2.0), uOrg), linea = 1.0 - smoothstep(gordo * 0.5, gordo * 0.5 + 1.0, d / f); linea *= 1.0 - smoothstep(0.25, 0.6, f);   // muy juntas: se funden en vez de titilar
  float halo = exp(-d * 9.0) * 0.10 * uOrg, corta = mix(1.0, smoothstep(0.28, 0.5, fb(x * 0.33 + 70.0)), uOrg);
  float luz = (linea * corta * 0.75 + halo) * uCurvas * (1.0 - smoothstep(0.78, 1.0, length(w) * 2.0)) * mix(exp(-max(0.0, z * 1.3 - 6.0) * niebla), 1.0, 0.6 * uFunde);
  gl_FragColor = vec4(uColor * luz, 1.0);
}`;
/* EL MISMO TERRENO, REALISTA (FCA #187: «si hay poca pendiente hay pasto, si hay mucha pendiente hay roca»). Mismas alturas, otra manera de dibujarlas.
   De noche y con luna, para que convivan con los árboles de alambre. `realista` 0 a 1 funde un estilo en el otro; `roca_desde` = pendiente desde la que asoma la piedra */
const TIERRA_COMUN = SUELO + SOMBRA + `
uniform float uReal, uRoca, uSenda; uniform sampler2D tRuido, tSenda;
float ru(vec2 p) { vec2 i = floor(p), f = p - i; f = f * f * f * (f * (f * 6.0 - 15.0) + 10.0); vec4 c = texture2D(tRuido, (i - 64.0 * floor(i / 64.0) + 0.5) / 64.0); return mix(mix(c.r, c.g, f.x), mix(c.b, c.a, f.x), f.y); }
vec2 baja(vec2 u) { float e = 0.35; vec2 d = vec2(e / uAncho, 0.0); return vec2(rel(u + d.xy) - rel(u - d.xy), rel(u + d.yx) - rel(u - d.yx)) / (2.0 * e); }   // cuánto sube por metro, hacia x y hacia y
float roca(vec2 g, vec2 x) { return smoothstep(uRoca * 0.75, uRoca * 1.25, length(g) + 0.35 * uRoca * (ru(x * 0.9) + 0.5 * ru(x * 2.7) - 0.75)); }
uniform vec3 uLunaDir, uLunaCol, uSolDir, uSolCol, uAmbiente, uHorizonte;   // la luz viene del cielo (bosque3d-cielo.ts)
float senda(vec2 u, vec2 x) { return uSenda < 0.5 ? 0.0 : smoothstep(0.22, 0.62, texture2D(tSenda, u + 0.5).r * (0.72 + 0.56 * ru(x * 2.3 + 50.0))); }   // cuán pisado está: ahí el pasto no crece
vec3 verde(vec2 x) { return mix(vec3(0.050, 0.090, 0.040), vec3(0.150, 0.170, 0.065), ru(x * 0.5) * 0.6 + ru(x * 3.1 + 7.0) * 0.4); }   // el mismo verde para el suelo y para el pie de cada hoja
`;
/** la misma cadencia que la brisa de las copas, para algo que llega al tobillo */
const BRISA_PASTO = `vec2 sopla(vec2 p, float t) { float f = dot(p, vec2(0.8, -0.6)) * 0.22; return vec2(0.8, -0.6) * (0.16 + 0.14 * sin(t * 0.7 - f * 3.0 + 1.5 * ru(p * 0.7))); }`;
/** CORTEZA (FCA 27-dic: «los árboles en formato realista, corteza, después puede cambiar el color»). La misma planta que ARBOL_VS, pero maciza: un tubo por rama, sobre la misma memoria del recorrido,
   con el mismo grosor (Leonardo) y el mismo viento. `uFin` = hasta qué generación se dibuja: ahí la rama se afina hasta cerrar (FCA #206: «como que se cortan, muy corte a cuchillo»). aNudo = columna, fila, generación, ángulo · aVec = la fila de antes y la de después: de ahí sale hacia dónde va la rama. `corteza_tono`: 0 gris, 1 rojiza */
const TUBO_VS = SUELO + SOPLO + BRISA + RAIZ + EPOCA + `
uniform sampler2D tHist; uniform float uFilas, uHaz, uGira, uEsc, uSube, uApoya, uRas, uCorteza, uCostillas, uFin, uUnion, uTabla, uRug, uGordo; attribute vec4 aNudo, aVec; attribute vec4 aHer; varying vec3 n, p, wP, epo, vB, vT; varying vec2 k; varying float z, sube, vA;` + FRENTE + `
/* ruido con su pendiente (xyz) y su valor (w) */
vec4 bulto(vec3 q) { vec3 a = sin(q), b = cos(q); return vec4(b.x * b.z - a.y * a.x, b.y * b.x - a.z * a.y, b.z * b.y - a.x * a.z, a.x * b.z + a.y * b.x + a.z * b.y); }
const mat3 GA = mat3(0.36, 0.48, -0.80, -0.80, 0.60, 0.0, 0.48, 0.64, 0.60), GB = mat3(0.60, 0.0, 0.80, 0.64, 0.60, -0.48, -0.48, 0.80, 0.36);
void main() {
  epo = epoca(aNudo.z); float y = aNudo.y, g = aNudo.z, an = aNudo.w, pie = exp(-y * 26.0), c = cos(uGira), d = sin(uGira);
  vec3 m = raiz(texture2D(tHist, aNudo.xy).xyz * uAncho), T = normalize(raiz(texture2D(tHist, aVec.zw).xyz * uAncho) - raiz(texture2D(tHist, aVec.xy).xyz * uAncho) + vec3(0.0, 1e-5, 0.0));
  if (aHer.y > 0.0) {   // recién nacida, la rama mira todavía como su madre (la media entre las dos hermanas) y se va torciendo: si el anillo se inclinaba de golpe, en un tronco grueso su borde salía por el otro lado
    vec3 Th = normalize(raiz(texture2D(tHist, vec2(aHer.y, aVec.w)).xyz * uAncho) - raiz(texture2D(tHist, vec2(aHer.x, aVec.y)).xyz * uAncho) + vec3(0.0, 1e-5, 0.0)); T = normalize(mix(normalize(T + Th + vec3(0.0, 1e-3, 0.0)), T, smoothstep(0.0, 0.7, fract(g)))); }
  float r = uHaz * uAncho * (pow(0.7071, g + aHer.w) + (uApoya > 0.5 ? 0.0 : 0.8 * pie)) * smoothstep(0.0, 0.03, frente(aNudo.x) - y) * pow(clamp((uFin - g) / (uApoya > 0.5 ? 1.5 : 1.0), 0.0, 1.0), 0.6) * (1.0 - smoothstep(0.93, 1.0, y)) * (uCopias > 0.5 ? smoothstep(-0.02, 0.07, y) : 1.0);
  float surco = uCostillas > 0.5 ? uCorteza * (0.10 * pow(0.7, g) + 0.22 * pie) : 0.0, l = an * uCostillas + 0.9 * sin(an * 2.0 + 1.0), rr = 1.0 + surco * cos(l), dr = -surco * sin(l) * (uCostillas + 1.8 * cos(an * 2.0 + 1.0));
  vec3 e = vec3(cos(an), 0.0, sin(an)), o = vec3(-e.z, 0.0, e.x), v = e * rr, N = e * rr - o * dr, h = T + vec3(0.0, 1.0, 0.0); float q = max(0.02, 1.0 + T.y);
  v -= h * dot(h, v) / q; N -= h * dot(h, N) / q;   // el anillo gira lo justo para quedar atravesado a la rama
  vec3 eje = m; m += v * r; N = normalize(N);
  if (aHer.z * uUnion > 0.001 && r > 1e-5) {   // LA HORQUETA (idea de ProcThreeTree, MIT, con otra cuenta): las dos hermanas son un solo cuerpo mientras están cerca. Unión suave de dos cilindros: donde se tocan, la superficie sale lo justo para que no haya filo
    vec3 b0 = raiz(texture2D(tHist, vec2(aHer.x, aVec.y)).xyz * uAncho), b = raiz(texture2D(tHist, vec2(aHer.y, aVec.w)).xyz * uAncho) - b0, w = m - b0; w -= b * dot(w, b) / max(1e-9, dot(b, b));
    float dB = length(w), kk = r * uUnion * aHer.z, hh = max(0.0, 1.0 - abs(dB - r) / kk); N = normalize(mix(N, w / max(1e-5, dB), 0.5 * hh)); m += N * hh * hh * kk * 0.25; }
  if (uApoya > 0.5 && uTabla > 0.001) {   // CONTRAFUERTES: cerca del tronco la raíz es una tabla de canto: alta, fina y cerrada hasta el suelo
    float ra = length(eje.xz) / uTronco, B = uTabla * pow(0.7, max(0.0, g - 1.0)) * (1.0 - smoothstep(1.8, 4.6, ra)), B1 = min(1.0, 1.5 * B); vec3 L = normalize(vec3(-T.z, 0.0, T.x) + vec3(1e-4, 0.0, 0.0)), D = m - eje; float ab = clamp(-D.y / max(1e-5, r), 0.0, 1.0);
    D -= L * dot(D, L) * 0.5 * B1; D.y *= 1.0 + 0.5 * B; eje.y += 0.75 * uTronco * B * exp(-(ra - 1.5) * (ra - 1.5) / 1.1); m = eje + D; m.y = mix(m.y, min(m.y, -0.15 * uTronco), B1 * smoothstep(0.05, 0.75, ab)); N = normalize(vec3(N.x, N.y * (1.0 - 0.8 * B1 * step(D.y, 0.0)), N.z) + 1e-5); }
  vA = 0.0; { vec3 q = ((m - eje) / uGordo + eje * 0.24) * uEsc; vB = vec3(q.x * c - q.z * d, q.y, q.x * d + q.z * c); vT = vec3(T.x * c - T.z * d, T.y, T.x * d + T.z * c); }
  if (uRug > 0.001 && r > 1e-6) {   // RUGOSIDAD (FCA 29-dic: «que no sea tan recta… una especie de noise displacement»): el eje serpentea un poco y la superficie sube y baja, en proporción a lo gruesa que es ahí la rama
    // LA COORDENADA ES LA DE LA RAMA (FCA #263: «que tenga que ver con la coordenada de donde se va a aplicar, o de la rotación»): la vuelta alrededor del eje, y el largo comprimido cuatro veces. Los bultos salen alargados en el sentido de la fibra, no como grumos
    // y a lo largo se mide en grosores del árbol ADULTO (FCA #278: «no tiene que hacer ondas mientras crece»): medido en el grosor del momento, al engrosar el dibujo se corría por la rama como una onda
    float f = 1.0 / (uHaz * uAncho), fa = f * uGordo, nace = smoothstep(0.0, 0.08, y); vec3 w = (m - eje) * f + eje * 0.24 * fa, qe = GA * eje * fa * 0.75, q1 = GA * w * 1.1, q2 = GB * w * 2.7 + 4.0, q3 = GA * w * 5.3 + 9.0; vec4 a = bulto(q1), b = bulto(q2), e3 = bulto(q3);
    vec3 pen = ((a.xyz * 1.1 * 0.095) * GA + (b.xyz * 2.7 * 0.050) * GB + (e3.xyz * 5.3 * 0.020) * GA) * r * f * uRug; pen -= T * dot(pen, T) * (1.0 - 0.24 * uGordo); vA = a.w * 0.5 + b.w * 0.35 + e3.w * 0.15;
    m += N * (a.w * 0.095 + b.w * 0.050 + e3.w * 0.020) * uRug * r + vec3(bulto(qe + 2.0).w, 0.0, bulto(qe.zxy + 5.0).w) * 0.26 * uRug * r * nace; N = normalize(N - (pen - N * dot(N, pen))); }
  m *= uEsc; n = N; m = vec3(m.x * c - m.z * d, m.y + uSube, m.x * d + m.z * c); p = m; n = vec3(n.x * c - n.z * d, n.y, n.x * d + n.z * c);
  if (uApoya > 0.5) { float en = smoothstep(uFin - 2.4, uFin - 0.2, g); m.y = mix(m.y, -0.22 * uTronco * uEsc, en); m.y += rel((uBase + vec2(m.x, -m.z)) / uAncho) - rel(uBase / uAncho); }   // LA RAÍZ TERMINA ADENTRO (FCA #205: «que salgan y entren… las puntas es importante que se vayan hacia dentro»)
  if (uRas > 0.5) m.y = 0.015 + 0.25 * max(0.0, m.y); else if (uApoya < 0.5) m += brisa(m, t, y);
  sube = uApoya > 0.5 ? 0.0 : clamp(p.y / (uHaz * uAncho * uEsc * 8.0), 0.0, 1.5);   // cuán alto en el árbol, medido en grosores del tronco
  wP = (modelMatrix * vec4(m, 1.0)).xyz; vec4 w = modelViewMatrix * vec4(m, 1.0); z = -w.z; k = vec2(0.5 + 0.5 * cos(l), uApoya > 0.5 ? 0.6 : pie + 0.25 * exp(-y * 7.0)); gl_Position = projectionMatrix * w;
}`;
const TUBO_FS = `precision highp float;` + TIERRA_COMUN + `
uniform float uTono, uMusgo, uRug; uniform vec3 tinte; varying vec3 n, p, wP, epo, vB, vT; varying vec2 k; varying float z, sube, vA;
vec4 bulto(vec3 q) { vec3 a = sin(q), b = cos(q); return vec4(b.x * b.z - a.y * a.x, b.y * b.x - a.z * a.y, b.z * b.y - a.x * a.z, a.x * b.z + a.y * b.x + a.z * b.y); }
const mat3 GA = mat3(0.36, 0.48, -0.80, -0.80, 0.60, 0.0, 0.48, 0.64, 0.60), GB = mat3(0.60, 0.0, 0.80, 0.64, 0.60, -0.48, -0.48, 0.80, 0.36);
float tres(vec3 q, vec3 b) { return ru(q.zy) * b.x + ru(q.xz + 17.0) * b.y + ru(q.xy + 31.0) * b.z; }
void main() {
  vec3 N = normalize(n), b = N * N; b /= b.x + b.y + b.z;
  float cerca = 1.0 - smoothstep(5.0, 14.0, z), mancha = tres(p * 0.9 + 40.0, b), veta = tres(vB * 8.0 + 1.5 * mancha, b), lente = tres(p * vec3(21.0, 30.0, 21.0) + 5.0, b), alto = veta * 0.65 + 0.35 * lente * cerca;
  // relieve de la corteza: la luz lo toca sin agregar triángulos. SURCOS a lo largo, con la pendiente exacta: por diferencia entre píxeles (dFdx) salía de a bloques y la corteza parecía hecha de rayas cruzadas (FCA 29-dic)
  float ru2 = 0.35 + 0.65 * uRug, su = 0.0; vec3 pe = vec3(0.0); /* vB: la misma coordenada que mueve la superficie. Antes los surcos corrían siempre verticales, también en las ramas acostadas */ if (cerca > 0.003) { vec4 s1 = bulto(GA * (vB * 34.0) + 2.2 * mancha + 1.3 * veta), s2 = bulto(GB * (vB * 83.0) + 2.0 * veta); float c1 = s1.w / sqrt(s1.w * s1.w + 0.05), c2 = s2.w / sqrt(s2.w * s2.w + 0.05);
    pe = ((s1.xyz * c1) * GA * 0.55 + (s2.xyz * c2) * GB * 0.30) * cerca * ru2; pe -= vT * dot(pe, vT) * 0.76; su = cerca * (0.65 * abs(c1) + 0.35 * abs(c2) - 0.72); alto = clamp(alto + 0.55 * ru2 * su, 0.0, 1.3); }
  alto = clamp(alto + 0.30 * uRug * vA, 0.0, 1.4);   // lo que sobresale, claro; lo hundido, oscuro: el bulto y el dibujo son una sola cosa
  N = normalize(N - 0.55 * (pe - N * dot(N, pe)));
  vec3 col = mix(vec3(0.420, 0.385, 0.335), vec3(0.440, 0.240, 0.145), uTono) * epo * (0.55 + 0.75 * alto) * mix(0.82, 1.18, mancha) * mix(1.0, 0.45 + 0.65 * k.x, min(1.0, k.y + 0.35));
  col = mix(col, verde(p.xz + p.y) * 1.7, 0.65 * min(1.0, k.y) * smoothstep(0.45, 0.75, mancha + 0.25 * veta));   // musgo, abajo
  // musgo de verdad (FCA #200): un degradé desde el pie, que se agarra de lo rugoso y de lo que mira hacia arriba; sus bordes brillan como felpa
  float lana = tres(p * 46.0, b), agarra = uMusgo * (0.62 - 0.52 * sube + 0.34 * N.y), mu = smoothstep(0.0, 0.26, agarra - 0.80 * (0.60 * (1.0 - mancha) + 0.40 * veta)) * step(0.001, uMusgo);
  vec3 felpa = mix(vec3(0.070, 0.092, 0.030), vec3(0.190, 0.215, 0.070), 0.55 * mancha + 0.45 * mix(0.5, lana, cerca)) * (0.70 + 0.55 * mix(0.5, lana, cerca)) * mix(1.0, 0.6 + 0.5 * k.x, min(1.0, k.y + 0.2)); col = mix(col, mix(felpa, vec3(0.30, 0.33, 0.13), 0.35 * sube), 0.92 * mu);
  vec2 sS = aCual(sombra(wP + normalize(n) * 0.04)); col *= tinte * (uAmbiente * (0.6 + 0.4 * N.y) + uLunaCol * sS.y * max(0.0, dot(N, uLunaDir)) + uSolCol * sS.x * max(0.0, dot(N, uSolDir)));
  gl_FragColor = vec4(mix(uHorizonte, col, exp(-max(0.0, z * 0.8 - 6.0) * niebla * 0.6)), uReal);
}`;
const TIERRA_VS = TIERRA_COMUN + `
varying vec2 w; varying float z;
void main() { vec2 p = position.xy; w = p; vec4 q = modelViewMatrix * vec4(p.x * uAncho, rel(p) + 0.012 - comba(p * uAncho), -p.y * uAncho, 1.0); z = -q.z; gl_Position = projectionMatrix * q; }`;
const TIERRA_FS = `precision highp float;` + TIERRA_COMUN + `
varying vec2 w; varying float z; uniform float uFunde, uDespeja;   // con el planeta debajo, el borde no va al horizonte: se vuelve transparente
void main() {
  vec2 x = w * uAncho, g = baja(w); float k = roca(g, x), lejos = smoothstep(4.0, 16.0, z), a = ru(x * 0.5), b = ru(x * 3.1 + 7.0), c = ru(x * 11.0 + 3.0), cerca = 1.0 - smoothstep(1.5, 9.0, z), fi = mix(0.5, ru(x * 37.0 + 5.0), cerca), gr = 1.0 - abs(2.0 * ru(x * 1.3 + 0.6 * b) - 1.0), gf = 1.0 - abs(2.0 * ru(x * 4.7 + 13.0) - 1.0), v = 0.6 * ru(x * 2.0 + a) + 0.4 * c;
  vec2 m = (vec2(ru(x * 5.0 + 1.7), ru(x * 5.0 + 21.3)) - 0.5) * mix(0.5, 1.3, k) * (1.0 - 0.7 * lejos) + (vec2(ru(x * 17.0), ru(x * 17.0 + 31.0)) - 0.5) * mix(0.5, 1.0, k) * cerca; vec3 n = normalize(vec3(-g.x - m.x, 1.0, g.y + m.y));
  vec3 pasto = verde(x) * (0.55 + 0.45 * mix(c, 0.5, lejos) + 0.5 * fi), piedra = mix(vec3(0.12, 0.125, 0.14), vec3(0.27, 0.26, 0.25), v * 0.6 + b * 0.4) * (0.65 + 0.3 * mix(c, 0.5, lejos) + 0.4 * fi) * (1.0 - 0.75 * smoothstep(0.90, 1.0, gr)) * (1.0 - 0.5 * smoothstep(0.88, 1.0, gf) * (1.0 - lejos));
  float se = senda(w, x); vec3 barro = mix(vec3(0.150, 0.105, 0.065), vec3(0.260, 0.195, 0.130), 0.55 * b + 0.45 * a) * (0.60 + 0.35 * mix(c, 0.5, lejos) + 0.4 * fi); k *= 1.0 - 0.6 * se; pasto = mix(pasto, barro, se);
  vec2 sS = aCual(sombra(vec3(x.x, rel(w), -x.y))); vec3 col = mix(pasto, piedra, k) * (uAmbiente * (0.6 + 0.4 * n.y) + uLunaCol * sS.y * max(0.0, dot(n, uLunaDir)) + uSolCol * sS.x * max(0.0, dot(n, uSolDir)));
  float r = length(w) * 2.0; gl_FragColor = vec4(mix(uHorizonte, col, mix(exp(-max(0.0, z * 0.8 - 6.0) * niebla) * (1.0 - (1.0 - uFunde) * smoothstep(0.7, 1.0, r)), 1.0, uDespeja)), uReal * (1.0 - smoothstep(0.86, 0.99, r)) * (1.0 - uFunde * smoothstep(0.42, 0.80, r + 0.16 * (a - 0.5))));
}`;
/* las matas: cada hoja es un triángulo. Siempre las mismas en el mismo lugar del suelo; se dibujan las que caen cerca de quien mira */
const PASTO_VS = TIERRA_COMUN + BRISA_PASTO + `
attribute vec4 aHoja; attribute vec2 aLado; varying vec3 v; const float L = 13.0; uniform float uMata;
void main() {
  vec3 ojo = -vec3(dot(viewMatrix[0].xyz, viewMatrix[3].xyz), dot(viewMatrix[1].xyz, viewMatrix[3].xyz), dot(viewMatrix[2].xyz, viewMatrix[3].xyz));
  vec2 o = vec2(ojo.x, -ojo.z), p = aHoja.xy * L; p += L * floor((o - p) / L + 0.5); float d = length(p - o);
  vec3 fr = -vec3(viewMatrix[0].z, viewMatrix[1].z, viewMatrix[2].z); if (d >= 6.4 || dot(p - o, vec2(fr.x, -fr.z)) + max(-fr.y * 8.0, fr.y * 2.0) < -0.3) { gl_Position = vec4(2.0, 2.0, 2.0, 1.0); return; }   // lejos o a la espalda: antes de leer el terreno, el sendero y la sombra
  vec2 u = p / uAncho, g = baja(u); float k = roca(g, p);
  float alto = (0.04 + 0.10 * aHoja.z) * (0.25 + 1.3 * ru(p * 0.8 + 5.0)) * (1.0 - smoothstep(3.5, 6.4, d)) * step(k, 0.35 + 0.3 * aHoja.z) * step(0.5, uReal) * step(length(u), 0.4) * (1.0 - senda(u, p));
  if (alto < 0.004) { gl_Position = vec4(2.0, 2.0, 2.0, 1.0); return; }
  float a = aHoja.w * 6.2832; vec2 dir = vec2(cos(a), sin(a)), q = p + dir * aLado.x * (0.004 + 0.0014 * d) * uMata; float h = aLado.y; vec2 dobla = (vec2(-dir.y, dir.x) * 0.45 + sopla(p, t)) * alto * h * h;
  vec4 e = modelViewMatrix * vec4(q.x + dobla.x, rel(u) + 0.005 + alto * h - comba(p), -(q.y + dobla.y), 1.0);
  vec2 sS = aCual(sombraV(vec3(p.x, rel(u) + alto * h, -p.y)));
  v = verde(p) * (uAmbiente * 0.62 + (uLunaCol * sS.y * max(0.15, uLunaDir.y) + uSolCol * sS.x * max(0.15, uSolDir.y)) * 0.80) * mix(0.95, 1.9 + 1.1 * aHoja.z, h) * mix(vec3(1.0), vec3(1.15, 1.05, 0.85), aHoja.w) * exp(-max(0.0, -e.z * 0.8 - 6.0) * niebla) * smoothstep(0.5, 1.0, uReal); gl_Position = projectionMatrix * e;
}`;

const DRAW_VS = MEMO + GESTO + `
uniform sampler2D tMotion; uniform sampler2D tState; uniform sampler2D tAlt; uniform sampler2D tTgt;
uniform float uAltR, uAltG; float ALT(vec2 uv) { vec4 a = texture2D(tAlt, uv); return a.r * uAltR + a.g * uAltG; }
uniform vec2 uPos; uniform float uEsc, uForma, uDisp, uSize, uAltAmp, uList, uTit, uTPh;
attribute vec2 aRef; attribute vec2 aCell; attribute vec2 aCloud; attribute float aPhase; attribute float aLuz;
#ifdef PF_CPU
attribute vec4 aMot;
#endif
varying float vAlive; varying vec2 vMuv; varying float vB; varying float vL;
void main() {
  vMuv = aRef; vMem = vec3(1.0);
  vL = aLuz;                                           // luz encendida por quien mira (0 = como siempre)
  float w = 0.5 + 0.5 * sin(uTPh + aPhase);                         // titila: fase propia por célula (aPhase)
  vB = 1.0 - uTit + uTit * w;
#ifdef PF_CPU
  vec3 tree = aMot.xyz; float alive = aMot.w;                        // (la altitud ya viene sumada desde JS)
#else
  vec3 tree = texture2D(tMotion, aRef).xyz + vec3(0.0, 0.0, uAltAmp * ALT(aRef));
  float alive = step(0.5, texture2D(tState, aCell).b);
  if (uList > 0.5) alive *= step(0.75, texture2D(tTgt, aCell).a);   // lista: sólo las células con punto visible
#endif
  vec3 p = vec3(uPos, 0.0) + mix(vec3(aCloud * uDisp, 0.0), tree, uForma) * uEsc;
  vAlive = alive;
  gl_Position = alive > 0.5 ? projectionMatrix * modelViewMatrix * vec4(p, 1.0) : vec4(2.0, 2.0, 2.0, 1.0);
  if (uMemG >= 0.0 && alive > 0.5) vMem = uGes == 0.0 ? memo(aRef) : memoT(aRef, gl_Position);
  gl_PointSize = uSize * mix(1.0 - 0.35 * uTit + 0.35 * uTit * w, 1.0, min(vL, 1.0)) * (1.0 + 0.8 * vL);
}`;

const DRAW_FS = `
uniform vec3 uColor; uniform float uAlpha, uMedAmt, uGlow; uniform sampler2D tMed;
varying float vAlive; varying vec2 vMuv; varying float vB; varying vec3 vMem; varying float vL;
void main() {
  if (vAlive < 0.5) discard;
  vec3 col = uColor * vMem * mix(vec3(1.0), texture2D(tMed, vMuv).rgb, uMedAmt); float a = uAlpha * vB;
  if (vL > 0.0) { float l = min(vL, 1.0); col = mix(col, vec3(1.0, 0.74, 0.22), l); a = mix(a, 1.0, l); }   // encendida: dorada y sin titilar
#ifdef PF_POINTS
  vec2 c = gl_PointCoord - 0.5; float r = 2.0 * length(c); if (r > 1.0) discard;
  if (uGlow > 0.0) {                                                  // sprite de luz: núcleo blanco + halo que se apaga suave
    float halo = (1.0 - r) * (1.0 - r), core = smoothstep(0.32, 0.0, r);
    col = mix(col, vec3(1.0), core * 0.75 * uGlow);
    a *= mix(1.0, min(1.0, halo * 0.85 + core * 0.6), uGlow);
  }
#endif
  gl_FragColor = vec4(col, a);
}`;

/** TELA (geometry_mode QUADS del original, rsGeometryQuads): malla indexada sobre la RETÍCULA VIVA de la generación actual.
 *  aLvl = (paso u, paso v, generación G de la retícula). Sólo se dibuja la retícula G = min(generación de la semilla, K): las
 *  otras colapsan a un punto fuera de pantalla (triángulos degenerados). Normal = cruz de las diferencias con los vecinos de
 *  retícula (i±sx, j±sy) leídas de la MISMA textura de posición. Un vértice no vivo ⇒ vAlive < 1 en el triángulo ⇒ discard. */
const TELA_VS = MEMO + GESTO + `
uniform sampler2D tMotion; uniform sampler2D tState; uniform sampler2D tAlt;
uniform float uAltR, uAltG; float ALT(vec2 uv) { vec4 a = texture2D(tAlt, uv); return a.r * uAltR + a.g * uAltG; }
uniform vec2 uPos; uniform float uEsc, uForma, uDisp, uGen, uK, uN, uAltAmp, uHideK;
attribute vec2 aCell; attribute vec2 aCloud; attribute vec3 aLvl;
#ifdef PF_CPU
attribute vec4 aMot; attribute vec3 aNrm;
#endif
varying float vAlive; varying vec3 vN; varying vec3 vV; varying vec2 vMuv; varying vec3 vNw;
vec3 P(vec2 uv) { return texture2D(tMotion, uv).xyz + vec3(0.0, 0.0, uAltAmp * ALT(uv)); }  // + relieve
void main() {
  vMuv = aCell; vMem = vec3(1.0);
#ifdef PF_CPU
  float gen = uGen; vec3 tree = aMot.xyz; float alive = aMot.w; vec3 n = aNrm;
#else
  float gen = texture2D(tState, vec2(0.5 / uN)).r;                 // generación de la semilla = la de todo el árbol (síncrono)
  vec3 tree = P(aCell); float alive = step(0.5, texture2D(tState, aCell).b);
  vec2 du = vec2(aLvl.x, 0.0), dv = vec2(0.0, aLvl.y);
  vec2 a = aCell + du, b = aCell - du, c = aCell + dv, d = aCell - dv;
  vec3 px = (a.x < 1.0 ? P(a) : tree) - (b.x > 0.0 ? P(b) : tree);
  vec3 py = (c.y < 1.0 ? P(c) : tree) - (d.y > 0.0 ? P(d) : tree);
  vec3 n = cross(px, py);
#endif
  if (abs(aLvl.z - min(gen, uK)) > 0.5 || (uHideK > 0.5 && gen >= uK - 0.5)) { vAlive = 0.0; vN = vec3(0.0, 0.0, 1.0); vV = vN; gl_Position = vec4(2.0, 2.0, 2.0, 1.0); return; }
  vec3 p = vec3(uPos, 0.0) + mix(vec3(aCloud * uDisp, 0.0), tree, uForma) * uEsc;
  vec4 mv = modelViewMatrix * vec4(p, 1.0);
  vec3 nn0 = dot(n, n) > 1e-14 ? normalize(n) : vec3(0.0, 0.0, 1.0);
  vN = normalMatrix * nn0; vNw = nn0;   // vNw = normal del OBJETO (la órbita gira el grupo: luz_mundo 1 queda pegada al relieve)
  vV = projectionMatrix[3][3] > 0.5 ? vec3(0.0, 0.0, 1.0) : -mv.xyz;  // ortográfica: mira por −z
  vAlive = alive;
  gl_Position = projectionMatrix * mv;
  if (uMemG >= 0.0) vMem = uGes == 0.0 ? memo(aCell) : memoT(aCell, gl_Position);
}`;

/** luz de la tela (8-dic, «para leer la forma»): dirección por luz_azimut/luz_altura; luz_mundo 0 = sigue a la cámara (lo de
 *  siempre), 1 = fija al objeto (rasante: al girar con la órbita la sombra se mueve sobre el relieve); luz_ambiente,
 *  luz_especular + luz_brillo (Blinn-Phong), luz_borde (rim). Defaults = la luz anterior exacta (57.5°, 49°, 0.3, 0, 0.35). */
const TELA_FS = `
uniform vec3 uColor; uniform float uAlpha, uMedAmt; uniform sampler2D tMed;
uniform vec3 uLuz; uniform float uLuzMundo, uAmb, uSpec, uShin, uRim;
varying float vAlive; varying vec3 vN; varying vec3 vV; varying vec2 vMuv; varying vec3 vNw;
#ifdef PF_MEMO
varying vec3 vMem;
#endif
void main() {
  if (vAlive < 0.999) discard;
  vec3 base = uColor * mix(vec3(1.0), texture2D(tMed, vMuv).rgb, uMedAmt);   // texture_medium tiñe
#ifdef PF_MEMO
  base *= vMem;
#endif
  vec3 n = normalize(vN), v = normalize(vV);
  float sgn = dot(n, v) < 0.0 ? -1.0 : 1.0;                          // doble cara: la cara que mira a la cámara
  n *= sgn;
  vec3 nl = uLuzMundo > 0.5 ? normalize(vNw) * sgn : n;              // normal en el espacio de la luz
  vec3 L = normalize(uLuz);
  float dif = max(dot(nl, L), 0.0);
  vec3 h = normalize(L + (uLuzMundo > 0.5 ? L : v));
  float spe = uSpec > 0.0 ? uSpec * pow(max(dot(nl, uLuzMundo > 0.5 ? normalize(L + vec3(0.0, 0.0, 1.0)) : h), 0.0), uShin) : 0.0;
  float rim = pow(1.0 - max(dot(n, v), 0.0), 2.0);
  vec3 col = base * (uAmb + (1.0 - uAmb) * dif) + spe + rim * uRim * (0.5 * base + 0.5);
  gl_FragColor = vec4(col, uAlpha * (0.7 + 0.3 * rim));
}`;

/** TELA TESELADA (8-dic, FCA, proyecto bajorrelieve de Manu): sólo la retícula completa (G = K), cada celda partida en T×T
 *  sub-celdas. Posición = interpolación bilineal de las 4 células de la esquina (la dinámica de la tela) + relieve muestreado
 *  del mapa EN la uv de la sub-celda ⇒ el detalle del mapa entre partículas aparece (teselacion). Cada sub-celda tiene sus 4
 *  vértices propios (aQc = su centro) ⇒ puede irse a su BALDOSA: tiles_x × tiles_y sobre la caja de la retícula, separadas
 *  tiles_gap (unidades de la tela, antes de `escala`) — el mismo corte que exporta tiles_stl.py a STL. Sólo motor GPU. */
const TESE_VS = `
uniform sampler2D tMotion; uniform sampler2D tState; uniform sampler2D tAlt;
uniform float uAltR, uAltG; float ALT(vec2 uv) { vec4 a = texture2D(tAlt, uv); return a.r * uAltR + a.g * uAltG; }
uniform vec2 uPos; uniform float uEsc, uForma, uDisp, uN, uK, uAltAmp, uT, uTx, uTy, uGap; uniform vec4 uBox; uniform vec4 uRec;
attribute vec2 aCell; attribute vec2 aStep; attribute vec2 aSub; attribute vec2 aQc; attribute vec2 aCloud;
varying float vAlive; varying vec3 vN; varying vec3 vV; varying vec2 vMuv; varying vec3 vNw;
vec3 m00; vec3 m10; vec3 m01; vec3 m11;
vec3 Q(vec2 st) { return mix(mix(m00, m10, st.x), mix(m01, m11, st.x), st.y) + vec3(0.0, 0.0, uAltAmp * ALT(aCell + st * aStep)); }
void main() {
  vec2 du = vec2(aStep.x, 0.0), dv = vec2(0.0, aStep.y);
  m00 = texture2D(tMotion, aCell).xyz; m10 = texture2D(tMotion, aCell + du).xyz;
  m01 = texture2D(tMotion, aCell + dv).xyz; m11 = texture2D(tMotion, aCell + du + dv).xyz;
  float gen = texture2D(tState, vec2(0.5 / uN)).r;
  float alive = step(0.5, texture2D(tState, aCell).b) * step(0.5, texture2D(tState, aCell + du).b)
              * step(0.5, texture2D(tState, aCell + dv).b) * step(0.5, texture2D(tState, aCell + du + dv).b);
  if (gen < uK - 0.5) { vAlive = 0.0; vN = vec3(0.0, 0.0, 1.0); vV = vN; vMuv = aCell; gl_Position = vec4(2.0, 2.0, 2.0, 1.0); return; }
  vec2 uv = aCell + aSub * aStep; vMuv = uv;
  vec2 qc = aCell + aQc * aStep;
  if (qc.x < uRec.x || qc.x > uRec.z || qc.y < uRec.y || qc.y > uRec.w) alive = 0.0;   // recorte (uv)
  vec3 tree = Q(aSub);
  float e = 0.5 / uT;
  vec3 n = cross(Q(aSub + vec2(e, 0.0)) - Q(aSub - vec2(e, 0.0)), Q(aSub + vec2(0.0, e)) - Q(aSub - vec2(0.0, e)));
  vec2 f = (aCell + aQc * aStep - uBox.xy) / max(uBox.zw - uBox.xy, vec2(1e-6));
  vec2 tile = clamp(floor(f * vec2(uTx, uTy)), vec2(0.0), vec2(uTx - 1.0, uTy - 1.0));
  tree.xy += (tile - 0.5 * vec2(uTx - 1.0, uTy - 1.0)) * uGap;
  vec3 p = vec3(uPos, 0.0) + mix(vec3(aCloud * uDisp, 0.0), tree, uForma) * uEsc;
  vec4 mv = modelViewMatrix * vec4(p, 1.0);
  vec3 nn0 = dot(n, n) > 1e-14 ? normalize(n) : vec3(0.0, 0.0, 1.0);
  vN = normalMatrix * nn0; vNw = nn0;   // vNw = normal del OBJETO (la órbita gira el grupo: luz_mundo 1 queda pegada al relieve)
  vV = projectionMatrix[3][3] > 0.5 ? vec3(0.0, 0.0, 1.0) : -mv.xyz;
  vAlive = alive;
  gl_Position = projectionMatrix * mv;
}`;

export enum moParticlesFractalParamIndex {
  PF_INLET = 0, PF_OUTLET, PF_SCRIPT, PF_ALPHA, PF_COLOR, PF_SYNC, PF_PHASE, PF_BLENDING, PF_FIRST_CUSTOM
};

/** ¿esta obra corre dentro de otra escena (la pieza de un árbol)? */
const ADENTRO = (() => { try { return new URLSearchParams(window.location.search).get("salida") == "bosque"; } catch (e) { return false; } })();
export class moEffectParticlesFractal extends MO.moEffect {

  RM: MO.moRenderManager;
  GL: MO.moGLManager;
  Camera: MO.moCamera3D;
  Scene: any;

  /** lado de la grilla y cantidad de generaciones (públicos para el test headless) */
  public N = 0; public K = 0;
  /** "gpu" | "cpu" */
  public modo = "";
  /** forzar el motor CPU (test / navegadores sin float RT) */
  public forceCPU = false;
  /** debug: registra (generación de la semilla → vivas) en `historia` en cada división de la semilla */
  public debug = false;
  public historia: { gen: number, vivas: number, paso: number }[] = [];
  public pasos = 0;

  private gene: { fi: Int32Array, fj: Int32Array, gb: Int32Array, K: number };
  private R: any;
  // GPU
  private stateRT: any[] = []; private motionRT: any[] = []; private headRT: any[] = []; private ic = 0;
  private geneTex: any; private simScene: any; private simCam: any; private simMesh: any;
  private stateMat: any; private motionMat: any;
  // CPU
  private cS: Float32Array; private cS2: Float32Array; private cM: Float32Array; private cM2: Float32Array;
  private cH: Float32Array; private cH2: Float32Array;
  // render
  private pts: any; private lines: any; private pMat: any; private lMat: any;
  private tela: any; private tMat: any;
  /** tela teselada (sólo GPU): T = sub-celdas por lado; se rearma si cambia T o N */
  private tese: any = null; private teseT = 0; private cloud: Float32Array = null;
  /** retículas de la tela: por generación G, paso (sx, sy) en celdas, primer vértice, columnas, filas; y por vértice su célula */
  private telaLv: { G: number, sx: number, sy: number, base: number, cols: number, rows: number }[] = [];
  private telaCell: Int32Array;
  private acc = 0; private lastT = 0; private lastDur = -1; private needReset = true;
  private U: any = {};
  /** lista `puntos`: orden de nacimiento, rango por célula, fase de titila, lugar (x, y sin aspecto, 0, 1 visible · 0.5 oculto) */
  private orden: number[] = []; private rango: Int32Array; private fase: Float32Array;
  /** encendido por célula (atributo aLuz): 0 como siempre · 1 encendida · >1 destello */
  private luz: Float32Array = null; private luzAttr: any = null;
  private tgt: Float32Array; private tgtTex: any = null; private tgtKey = ""; private lista: { pts: number[][], semilla: number[] } = null;
  private listaUrl = ""; private listaN = 0; private tph = 0;

  constructor() {
    super();
    this.SetName("particlesfractal");
  }

  Init(callback?: any): boolean {
    this.RM = this.m_pResourceManager.GetRenderMan();
    this.GL = this.m_pResourceManager.GetGLMan();
    if (this.PreInit((res) => { if (callback) callback(res); }) == false) return false;
    return true;
  }

  /**
   * ESFERA ∿ para la MALLA (FCA 08-dic, L10 Bajorrelieve): rango (un pase del dedo = todo el rango útil), opciones y ayuda (i) de los
   * params de la malla de impresión (altitude_amp/escala: rango en el .cfg del proyecto, no acá — L07/L08 los usan con otros valores). El ORDEN «a mano» y qué se oculta van en el .cfg del proyecto (`a_mano="N"`, `oculto="1"`).
   */
  static RANGOS_MALLA: { [k: string]: { min: number, max: number, log?: boolean, entero?: boolean } } = {
    teselacion: { min: 1, max: 8, entero: true },
    tiles_x: { min: 1, max: 8, entero: true }, tiles_y: { min: 1, max: 8, entero: true }, tiles_gap: { min: 0, max: 0.15 },
    luz_azimut: { min: 0, max: 360 }, luz_altura: { min: 2, max: 90 }, luz_ambiente: { min: 0, max: 1 },
    luz_especular: { min: 0, max: 1 }, luz_brillo: { min: 2, max: 200, log: true }, luz_borde: { min: 0, max: 1 },
    export_ancho_mm: { min: 50, max: 600 }, export_relieve_mm: { min: 0, max: 30 },
    export_base_mm: { min: 0.5, max: 10 },
    recorte_x0: { min: 0, max: 1 }, recorte_y0: { min: 0, max: 1 }, recorte_x1: { min: 0, max: 1 }, recorte_y1: { min: 0, max: 1 },
  };
  static AYUDAS_MALLA: { [k: string]: string } = {
    altitude_amp: "Altura del relieve: cuánto sube la malla donde el mapa de alturas es blanco. 0 = plano.",
    teselacion: "Subdivisiones por celda de la tela: más = superficie más suave y más detalle (y más peso al exportar).",
    tiles_x: "Cantidad de baldosas a lo ancho (las piezas que se imprimen por separado).",
    tiles_y: "Cantidad de baldosas a lo alto.",
    tiles_gap: "Separación visible entre baldosas, para ver por dónde se corta. No cambia lo que se exporta.",
    luz_azimut: "Desde dónde viene la luz, en grados alrededor del relieve (0 = derecha, 90 = arriba).",
    luz_altura: "Qué tan rasante es la luz: baja (pocos grados) marca más el volumen; 90 = luz cenital.",
    luz_ambiente: "Luz pareja de fondo: más = sombras más suaves.",
    luz_especular: "Brillo de la superficie (0 = mate, como yeso o resina sin pulir).",
    luz_brillo: "Tamaño del brillo: alto = brillo chico y concentrado.",
    luz_borde: "Luz de contorno en los bordes que miran de costado.",
    luz_mundo: "La luz queda fija al relieve (al girarlo, la sombra se mueve con él) o sigue a la cámara.",
    escala: "Tamaño de la malla en pantalla.",
    export_ancho_mm: "Ancho total de la pieza exportada, en milímetros (el alto sale de la proporción de la imagen).",
    export_relieve_mm: "Altura máxima del relieve al exportar, en mm. 0 = proporcional a la altura que se ve.",
    export_base_mm: "Espesor de la base plana debajo del relieve, en mm.",
    recorte_x0: "Recorte: borde izquierdo (0..1 de la imagen).", recorte_x1: "Recorte: borde derecho (0..1).",
    recorte_y0: "Recorte: borde inferior (0..1).", recorte_y1: "Recorte: borde superior (0..1).",
  };
  static GLIFOS_MALLA: { [k: string]: string } = {
    altitude_amp: "△", teselacion: "▦", tiles_x: "▥", tiles_y: "▤", tiles_gap: "┼",
    luz_azimut: "☼↻", luz_altura: "☼∠", luz_ambiente: "☁", luz_especular: "✦", luz_brillo: "✧", luz_borde: "◐", luz_mundo: "☼⚓",
    escala: "⤢", export_ancho_mm: "↔mm", export_relieve_mm: "↕mm", export_base_mm: "▁mm",
    recorte_x0: "⇤", recorte_x1: "⇥", recorte_y0: "⤓", recorte_y1: "⤒",
  };
  glifoParam(n: string): string { return moEffectParticlesFractal.GLIFOS_MALLA[n] || null; }
  rangoParam(n: string) { return moEffectParticlesFractal.RANGOS_MALLA[n] || null; }
  ayudaParam(n: string): string { return moEffectParticlesFractal.AYUDAS_MALLA[n] || null; }
  opcionesParam(n: string): string[] { return n == "luz_mundo" ? ["sigue la cámara", "fija al relieve"] : null; }

  /** ¿el .cfg trae este param? (los definidos en GetDefinition existen igual, con su default) */
  private has(n: string): boolean {
    const P = this.m_Config && this.m_Config.m_ParamsByName;
    return !!(P && P[n] && P[n].m_XmlAttributes);
  }
  /** valor de un param por nombre, con default si falta o no es número */
  num(n: string, def: number): number {
    const P = this.m_Config && this.m_Config.m_ParamsByName;
    if (!P || !P[n]) return def;
    try { const v = Number(this.m_Config.Eval(n)); return isNaN(v) ? def : v; } catch (e) { return def; }
  }

  private gridN(): number {
    let want = 16;
    if (this.has("width") || this.has("height")) want = Math.max(this.num("width", 16), this.num("height", 16));
    else if (this.has("niveles")) want = Math.pow(2, Math.ceil(Math.max(1, this.num("niveles", 8)) / 2));
    want = Math.max(2, Math.min(256, Math.round(want)));
    return Math.pow(2, Math.ceil(Math.log2(want)));
  }

  private floatRTOk(R: any): boolean {
    try {
      const caps = R.capabilities;
      if (!caps || caps.maxVertexTextures < 2) return false;
      if (!caps.isWebGL2 && !R.extensions.get("OES_texture_float")) return false;
      const rt = this.makeRT(2);
      const prev = R.getRenderTarget();
      R.setRenderTarget(rt);
      const gl = R.getContext();
      const ok = gl.checkFramebufferStatus(gl.FRAMEBUFFER) === gl.FRAMEBUFFER_COMPLETE;
      R.setRenderTarget(prev);
      rt.dispose();
      return ok;
    } catch (e) { return false; }
  }

  private makeRT(N: number): any {
    return new THREE.WebGLRenderTarget(N, N, {
      type: THREE.FloatType, format: THREE.RGBAFormat, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter,
      wrapS: THREE.ClampToEdgeWrapping, wrapT: THREE.ClampToEdgeWrapping, depthBuffer: false, stencilBuffer: false,
    });
  }

  private dispose() {
    for (const rt of this.stateRT.concat(this.motionRT, this.headRT)) rt.dispose();
    this.stateRT = []; this.motionRT = []; this.headRT = [];
    if (this.geneTex) this.geneTex.dispose();
    for (const k of Object.keys(this.ind)) { const q = this.ind[k]; if (q.hist) q.hist.dispose(); q.hist = null; q.listo = false; } if (this.cria) this.cria = this.histRT = null; this.histM = null; this.soltarMallas();
    if (this.memoTex) { this.memoTex.dispose(); this.memoTex = null; } this.memoIm = null;
    if (this.tgtTex) { this.tgtTex.dispose(); this.tgtTex = null; }
    for (const o of [this.pts, this.lines, this.tela, this.tese]) if (o) { o.geometry.dispose(); o.material.dispose(); }
    this.pts = this.lines = this.tela = this.tese = null; this.teseT = 0;
    if (this.grupo) { if (this.grupo.parent) this.grupo.parent.remove(this.grupo); for (const o of this.grupo.children) { if (o.geometry) { o.geometry.dispose(); o.material.dispose(); } } this.grupo = null; this.hebras = this.piel = null; if (this.histRT) { this.histRT.dispose(); this.histRT = null; } }
  }

  // ---------------------------------------------------------------- EN UNA ESCENA (mo-escena.ts)
  public grupo: any = null; public prendido = false; public intensidad = 1; public realista = 0; private suelos: any[] = []; private tapaS: any = null; private hilosS: any = null; private tubos: any = null; private enEsc: moEscena = null; private uE: any = null;
  private texto(n: string): string { if (!this.has(n)) return ""; try { const P: any = this.m_Config.m_ParamsByName[n]; return ("" + P.m_Values[Math.max(0, P.GetIndexValue())].m_List[0].m_Text).trim(); } catch (e) { return ""; } }
  /** false = no está en ninguna escena */
  private anotarse(): boolean {
    const n = this.texto("escena"); if (!n || n == "default") return false;
    this.enEsc = moEscena.de(n); const yo = "" + this.GetLabelName(); if (this.enEsc.hijos[yo] !== (this as any)) this.enEsc.hijos[yo] = this as any; return true;
  }
  sitio() { return { x: this.num("lugar_x", 0), y: this.num("lugar_y", 0), z: this.num("lugar_z", 0), gira: this.num("gira", 0), inclina: this.num("inclina", 0), ladea: this.num("ladea", 0), tamano: this.num("tamano_3d", 1), madre: this.texto("madre") }; }
  radio(): number { return Math.max(.01, this.num("ancho", 1)) * 1.2; }
  /** acostada: los hilos se apoyan en el terreno (suelo). `de_pie` 1: crece hacia arriba desde el terreno (árbol), con los x, y, z de la simulación */
  private histRT: any = null; private histM: any = null; private histE: any = null; private filas = 0; private anotado = -1; private hebras: any = null; private piel: any = null;
  /** `perfil` = hasta 12 grosores separados por espacios, del comienzo a la punta («0.1 0.8 1 0.3»): el haz deja de ser rama y pasa a ser cuerpo. Vacío = no hay */
  private perfil(): number[] {
    const L = this.texto("perfil").split(/[\s,;]+/).map(Number).filter((n) => n >= 0); if (L.length < 2) return null;
    return [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11].map((i) => { const p = i / 11 * (L.length - 1), a = Math.floor(p), b = Math.min(L.length - 1, a + 1); return L[a] + (L[b] - L[a]) * (p - a); });
  }
  /** cuántos pasos recuerda (`estela`, 0 = no recuerda) */
  private memoria(): number { return Math.max(0, Math.min(512, Math.round(this.num("estela", 0)))); }
  /** los caminos de todas las hojas, listos para leer una memoria de M pasos. Barajados: con los primeros mil o con los primeros cien se ve el mismo árbol, más o menos tupido */
  /** cuánto más fina o más gruesa es una rama de lo que le toca por su generación (`laterales`). Lo usan la corteza y las líneas */
  private corrimiento(): (x: number, ge: number, fr: number) => number {
    const g = this.gene, pad = (k: number) => g.fj[k] * this.N + g.fi[k]; const lado = Math.max(0, Math.min(1, this.num("laterales", 0))), parte = .5 - .42 * lado, menos = lado ? -Math.log(parte) / Math.LN2 - 1 : 0, mas = lado ? -Math.log(1 - parte) / Math.LN2 - 1 : 0, corre = (x: number, ge: number, fr: number): number => { if (!lado || ge < 1) return 0; if (ge > this.K) return corre(x, this.K, 1); const n = x && g.gb[x] == ge; return n ? corre(pad(x), ge - 1, 1) + menos * Math.min(1, fr / .4) : corre(x, ge - 1, 1) + mas * fr; }; return corre;
  }
  private hilosDe(M: number, baraja = false): any {
    const N = this.N, N2 = N * N, g = this.gene, pad = (k: number) => g.fj[k] * N + g.fi[k];
    // el reloj de la simulación, igual que STATE_FS: todas las células van por la misma generación ⇒ se sabe de antemano cuándo se divide cada una
    const G: number[] = [], f = Math.fround, inc = f(this.P.inc), lim = f(1 - inc - 1e-4); let ge = 0, ma = 0; for (let i = 0; i < M; i++) { if (i == 0) { ge = 0; ma = inc; } else if (ma >= lim) { ge++; ma = inc; } else ma = f(ma + inc); G.push(ge + ma); }
    const orden = Array.from({ length: N2 }, (_, k) => k); if (baraja) for (let k = N2 - 1, z = 7; k > 0; k--) { z = (z * 1103515245 + 12345) & 0x7fffffff; const w = (z >> 8) % (k + 1), q = orden[k]; orden[k] = orden[w]; orden[w] = q; } const corre = this.corrimiento();
    const E: number[] = [], H: number[] = [], sal = 3; let a = 0x51A7E; const rnd = () => { a = (a * 1103515245 + 12345) & 0x7fffffff; return a / 0x7fffffff; };
    for (const k of orden) {
      const an = rnd() * 6.2832, ra = Math.sqrt(rnd()), dx = Math.cos(an) * ra, dy = rnd() * 2 - 1, dz = Math.sin(an) * ra, fa = rnd(), col: number[] = []; let q = k;
      for (let i = M - 1; i >= 0; i--) { while (q && g.gb[q] > Math.floor(G[i])) q = pad(q); col[i] = q; }
      for (let i = 0; i + sal < M; i += sal) for (const j of [i, i + sal]) { E.push((col[j] + .5) / N2, (j + .5) / M, Math.min(this.K, G[j]), fa); const ge = Math.floor(G[j]); H.push(dx, dy, dz, corre(col[j], ge, G[j] - ge)); }
    }
    const B = new THREE.BufferGeometry(); B.setAttribute("position", new THREE.BufferAttribute(new Float32Array(E.length / 4 * 3), 3)); B.setAttribute("aEst", new THREE.BufferAttribute(new Float32Array(E), 4)); B.setAttribute("aHilo", new THREE.BufferAttribute(new Float32Array(H), 4));
    return B;
  }
  /** quién ocupa cada rama en el paso i: una hoja puede colgar de una columna que en ese momento todavía era su antepasado */
  columnas(M: number): (i: number, k: number) => number { const N = this.N, g = this.gene, f = Math.fround, inc = f(this.P.inc), lim = f(1 - inc - 1e-4), G: number[] = []; let ge = 0, ma = 0; for (let i = 0; i < M; i++) { if (i == 0) { ge = 0; ma = inc; } else if (ma >= lim) { ge++; ma = inc; } else ma = f(ma + inc); G.push(ge); } return (i, k) => { while (k && g.gb[k] > G[i]) k = g.fj[k] * N + g.fi[k]; return k; }; }
  /** los tubos de la corteza: un anillo cada tantos pasos, con más lados cuanto más gruesa la rama. Ordenados de gruesa a fina: de lejos se dibujan menos */
  /** `ralo`: para una planta que se ve muy chica (menos de unos 6° de alto): un anillo cada tres en toda la rama y un tercio de los lados. En el valle, 30 clientes eran un millón y medio de caras por cuadro */
  private tubosDe(M: number, ralo = false): any {
    const N = this.N, N2 = N * N, g = this.gene, pad = (k: number) => g.fj[k] * N + g.fi[k], f = Math.fround, inc = f(this.P.inc), lim = f(1 - inc - 1e-4), G: number[] = []; let ge = 0, ma = 0; for (let i = 0; i < M; i++) { if (i == 0) { ge = 0; ma = inc; } else if (ma >= lim) { ge++; ma = inc; } else ma = f(ma + inc); G.push(ge + ma); }
    const F: number[] = []; for (let i = 0, salto = 0; i < M; i++) { const x = Math.floor(G[i]); if (i % 3 && (x > 2 || ralo)) continue; /* en lo grueso, un anillo por paso: si no, entre uno y otro el contorno queda recto y la rugosidad no se ve */ const nueva = !F.length || Math.floor(G[F[F.length - 1]]) != x, fr = G[i] - x; if (ralo && x >= 2 && !nueva && (fr < .45 || F.length > 1 && Math.floor(G[F[F.length - 2]]) == x)) continue; /* dos anillos por generación */ if (x >= 4 && !nueva && fr > .3 && !salto) { salto = 1; continue; } salto = 0; F.push(i); }   // las ramas finas llevan la mitad de los anillos, salvo donde nacen: ahí está la unión
    if (F[F.length - 1] != M - 1) F.push(M - 1);
    const A: number[] = [], V: number[] = [], He: number[] = [], hija: { [k: string]: number } = {}, nudo: { [k: string]: number } = {}, visto: { [k: string]: number } = {}, por: number[][] = [], por2: number[][] = [], RZ = this.repite.length > 0, lados = (x: number) => ralo ? RZ ? (x < 2 ? 5 : x < 4 ? 4 : 3) : x < 2 ? 14 : x < 4 ? 8 : x < 6 ? 5 : 3 : RZ ? (x < 2 ? 14 : x < 4 ? 9 : x < 6 ? 5 : 3) : x < 2 ? 44 : x < 4 ? 20 : x < 6 ? 11 : x < 8 ? 6 : 3, u = (q: number) => (q + .5) / N2, w = (i: number) => (i + .5) / M;
    // GROSOR DE LA LATERAL: con `laterales`, al dividirse la que sigue se queda con más área y la del costado con menos; juntas suman lo mismo (Leonardo). Va como corrimiento de la generación: 0 = mitad y mitad
    const corre = this.corrimiento();
    for (let k = 1; k < N2; k++) hija[pad(k) + "," + g.gb[k]] = k;   // quién nació de quién en cada división
    for (let k = 0; k < N2; k++) {
      const C: number[] = []; let q = k; for (let h = F.length - 1; h >= 0; h--) { while (q && g.gb[q] > Math.floor(G[F[h]])) q = pad(q); C[h] = q; }
      const anillo = (h: number, S: number) => { const a = Math.max(0, h - 1), b = Math.min(F.length - 1, h + 1), c = [h, C[h], S].join(); if (c in nudo) return nudo[c]; const o = nudo[c] = A.length / 4, ge = Math.floor(G[F[h]]), fr = G[F[h]] - ge, x = C[h], her = ge < 1 || ge > this.K ? undefined : g.gb[x] == ge ? pad(x) : hija[x + "," + ge], su = (q: number) => { q = Math.max(0, Math.min(1, q)); return q * q * (3 - 2 * q); }, cw = corre(x, ge, fr), H = her === undefined ? [0, 0, 0] : [Math.floor(G[F[a]]) < ge ? u(C[a]) : u(her), u(her), su(fr / .22) * (1 - su((fr - .6) / .4))]; for (let j = 0; j < S; j++) { He.push(H[0], H[1], H[2], cw); A.push(u(C[h]), w(F[h]), Math.min(this.K, G[F[h]]), j / S * 6.2831853); V.push(u(C[a]), w(F[a]), u(C[h]), w(F[b])); } return o; };   // un anillo por célula y paso: la madre y las dos hijas usan el mismo, y no queda rendija
      for (let h = 0; h + 1 < F.length; h++) { const c = (h + 1) + "," + C[h + 1]; if (c in visto) continue; visto[c] = 1; const n = Math.floor(G[F[h + 1]]), S = lados(Math.floor(G[F[h]])), Z = lados(n), a = anillo(h, S), b = anillo(h + 1, Z), mitad = (g: number, x: number) => g < 2 && !RZ ? x : Math.max(3, Math.ceil(x / 2)), S2 = mitad(Math.floor(G[F[h]]), S), Z2 = mitad(n, Z);
        const cose = (I: number[], s: number, z: number) => { const A = (i: number) => a + Math.floor((i % s) * S / s), B = (j: number) => b + Math.floor((j % z) * Z / z); for (let i = 0, j = 0; i < s || j < z;) if (j >= z || i < s && (i + 1) * z <= (j + 1) * s) { I.push(A(i), B(j), A(i + 1)); i++; } else { I.push(A(i), B(j), B(j + 1)); j++; } };   // si cambia la cantidad de lados, se cose una con otra
        cose(por[n] = por[n] || [], S, Z); cose(por2[n] = por2[n] || [], S2, Z2); }   // `por2`: la misma rama, con la mitad de los lados, para verla de lejos y para la sombra. El tronco no: con menos lados se pierden las costillas; las raíces sí, que no tienen y se repiten alrededor del pie: eran 7 de cada 10 caras del valle
    }
    let I: number[] = []; const hasta: number[] = [], hasta2: number[] = [], C = this.repite, nv = A.length / 4, K: number[] = []; for (let n = 0; n < por.length; n++) { const L = por[n] || []; for (let c = 0; c < Math.max(1, C.length); c++) I = I.concat(c ? L.map((x) => x + c * nv) : L); hasta.push(I.length); }
    const lleno = I.length; for (let n = 0; n < por2.length; n++) { const L = por2[n] || []; for (let c = 0; c < Math.max(1, C.length); c++) I = I.concat(c ? L.map((x) => x + c * nv) : L); hasta2.push(I.length - lleno); }
    if (C.length) { const A0 = A.slice(), V0 = V.slice(), H0 = He.slice(); for (let c = 0; c < C.length; c++) { if (c) { for (const x of A0) A.push(x); for (const x of V0) V.push(x); for (const x of H0) He.push(x); } for (let i = 0; i < nv; i++) K.push(C[c][0], C[c][1], C[c][2]); } }
    const at = (L: number[], t: number) => new THREE.BufferAttribute(new Float32Array(L), t), P = at(new Array(A.length / 4 * 3).fill(0), 3), X = at(A, 4), Y = at(V, 4), Z = at(He, 4), J = new THREE.BufferAttribute(new Uint32Array(I), 1), KA = K.length ? at(K, 3) : null;
    const NI = RZ ? [7, 6, 5, 4] : [99, 8, 7, 6]; return (ralo ? NI : NI.concat(NI)).map((n, q) => { const B = new THREE.BufferGeometry(); let fin = 0; for (const i of F) if (Math.floor(G[i]) <= n) fin = Math.max(fin, Math.min(this.K, G[i])); B.userData = { fin }; B.setAttribute("position", P); B.setAttribute("aNudo", X); B.setAttribute("aVec", Y); B.setAttribute("aHer", Z); if (KA) B.setAttribute("aCopia", KA); B.setIndex(J); if (q < 4) B.setDrawRange(0, hasta[Math.min(n, hasta.length - 1)]); else B.setDrawRange(lleno, hasta2[Math.min(n, hasta2.length - 1)]); return B; });
  }
  /** esta especie tiene corteza maciza en modo realista */
  /** cuántas veces se repite alrededor del pie, y cómo: ángulo, largo, espejo. Siempre lo mismo */
  get repite(): number[][] { const n = Math.max(0, Math.min(12, Math.round(this.num("copias", 0)))), h = (k: number) => { const x = Math.sin(k * 12.9898 + 4.1) * 43758.5453; return x - Math.floor(x); }; return Array.from({ length: n }, (_, k) => [6.2831853 * (k + .55 * (h(k) - .5)) / n, .72 + .5 * h(k + 40), h(k + 80) < .5 ? -1 : 1]); }
  /** un paso del recorrido de un individuo. Se guarda: leerlo obliga a esperar a la placa (hasta 26 ms en un cuadro) y las hojas y raíces lo pedían de nuevo cada vez que se rehacía el bosque. No modificar lo que devuelve */
  fila(q: any, j: number): Float32Array {
    if (q.filasDe !== q.hist) { q.filasDe = q.hist; q.filas = {}; } if (q.filas[j]) return q.filas[j]; const n = q.hist.width, b = new Float32Array(n * 4); this.R.readRenderTargetPixels(q.hist, 0, j, n, 1, b); if (q.listo) q.filas[j] = b; return b;
  }
  /** ya se leyó: pedirlo no cuesta nada */ tieneFila(q: any, j: number): boolean { return q.filasDe === q.hist && !!q.filas[j]; }
  /** las puntas de un individuo, ya repartidas alrededor de un pie de radio `T` */
  puntasDe(q: any, T: number): Float32Array { const C = this.repite, P = q.puntas; if (!C.length) return P; const R: number[] = []; for (const c of C) for (let i = 0; i < P.length; i += 3) R.push(...raizEn([P[i], P[i + 1], P[i + 2]], T, c)); return new Float32Array(R); }
  /** repite una geometría de a tandas de `uno` vértices, para que al cortarla de lejos queden todas las copias */
  private repetir(B: any, uno: number) {
    const C = this.repite; if (!C.length) return B; const G = new THREE.BufferGeometry(), n = B.attributes.position.count, tandas = Math.floor(n / uno);
    for (const k of Object.keys(B.attributes)) { const a = B.attributes[k], t = a.itemSize, D = new Float32Array(n * C.length * t); for (let q = 0; q < tandas; q++) { const T = a.array.subarray(q * uno * t, (q + 1) * uno * t); for (let c = 0; c < C.length; c++) D.set(T, (q * C.length + c) * uno * t); } G.setAttribute(k, new THREE.BufferAttribute(D, t)); }
    const K = new Float32Array(n * C.length * 3); for (let i = 0; i < n * C.length; i++) K.set(C[Math.floor(i / uno) % C.length], i * 3); G.setAttribute("aCopia", new THREE.BufferAttribute(K, 3)); return G;
  }
  maciza() { return this.num("piel", 0) > .5; }
  private memoriaNueva(M: number) {
    const N = this.N, N2 = N * N; this.filas = M; this.anotado = -1;
    this.histRT = new THREE.WebGLRenderTarget(N2, M, { type: THREE.FloatType, format: THREE.RGBAFormat, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter, depthBuffer: false, stencilBuffer: false });
    if (!this.histM) {
    this.histM = new THREE.Mesh(new THREE.PlaneBufferGeometry(2, 2), new THREE.ShaderMaterial({ depthTest: false, depthWrite: false, blending: THREE.NoBlending, uniforms: { m: { value: null }, n: { value: N } }, vertexShader: "void main(){gl_Position=vec4(position.xy,0.,1.);}", fragmentShader: "precision highp float;uniform sampler2D m;uniform float n;void main(){float c=floor(gl_FragCoord.x);float j=floor((c+.5)/n);gl_FragColor=texture2D(m,vec2(c-j*n+.5,j+.5)/n);}" })); this.histM.frustumCulled = false; this.histE = new THREE.Scene(); this.histE.add(this.histM);
    }
  }
  private armarEstela(M: number) {
    this.memoriaNueva(M); const B = this.hilosDe(M);
    Object.assign(this.uE, { tHist: { value: this.histRT.texture }, uFilas: { value: 0 }, uHaz: { value: .02 }, uTorsion: { value: 0 } });
    const forma = this.perfil(); if (forma) Object.assign(this.uE, { uPerfil: { value: forma }, uRayas: { value: 0 }, uAplana: { value: 0 } });
    this.hebras = new THREE.LineSegments(B, new THREE.ShaderMaterial({ defines: forma ? { PF_PERFIL: 1 } : {}, vertexShader: ESTELA_VS, fragmentShader: "varying vec3 v;void main(){gl_FragColor=vec4(v,1.);}", uniforms: this.uE, transparent: true, depthTest: true, depthWrite: false, blending: THREE.AdditiveBlending })); this.hebras.frustumCulled = false; this.hebras.renderOrder = -9; this.grupo.add(this.hebras); this.anotado = -1;
  }
  // ---------------------------------------------------------------- ESPECIE: de un mismo .cfg nacen muchos individuos
  private ind: { [clave: string]: any } = {}; private cria: any = null; private forma = ""; private ver = 0; private niveles3: any[] = null;
  /** `especie` 1: no se dibuja. Cría de a un individuo por vez y guarda su recorrido; quien dirige la escena los planta */
  esEspecie(): boolean { return this.num("especie", 0) > .5; }
  version(): number { return this.ver; }
  criados(): boolean { const K = Object.keys(this.ind); return !!this.N && K.every((k) => this.ind[k].listo); }
  /** cambia mientras algún individuo sigue creciendo */
  avance(): string { return Object.keys(this.ind).filter((k) => this.ind[k].listo).length + "/" + this.anotado; }
  individuo(clave: string, semilla: number): any { return this.ind[clave] || (this.ind[clave] = { semilla, hist: null, listo: false, puntas: null, alto: 1, vasto: 1, tronco: 0, base: 0 }); }
  /** las mallas de la especie, compartidas por todos sus árboles: sólo se sueltan cuando cambia la forma */
  private soltarMallas() { for (const g of (this.niveles3 || []).concat(this.tubos || [])) g.dispose(); this.niveles3 = this.tubos = null; }
  soltar(uso: any) { for (const k of Object.keys(this.ind)) if (!uso[k]) { if (this.ind[k].hist) this.ind[k].hist.dispose(); if (this.cria === this.ind[k]) this.cria = this.histRT = null; delete this.ind[k]; } }
  /** radio del tronco, en metros, sin escalar */
  grosor(): number { return Math.max(.001, this.num("haz", .02)) * Math.max(.01, this.num("ancho", 1)); }
  private criar() {
    const f = ["angulo", "angulo_z", "largo", "acorta", "serpentea", "rulo", "tiende", "tiende_a", "ondea", "vida", "laterales", "estela", "ancho", "incremento_madurez", "lugar_y"].map((n) => this.num(n, 0)).join() + this.N;
    if (f != this.forma) { this.forma = f; this.cria = this.histRT = null; this.soltarMallas(); for (const k of Object.keys(this.ind)) { const q = this.ind[k]; if (q.hist) q.hist.dispose(); q.hist = null; q.listo = false; } }   // otra forma: vuelven a crecer
    const k = Object.keys(this.ind).find((n) => !this.ind[n].listo); if (!k) return; const q = this.ind[k], P = this.P, M = this.memoria() || 180, az = (n: number) => { const x = Math.sin(q.semilla * 12.9898 + n * 78.233) * 43758.5453; return x - Math.floor(x); };
    P.lRep *= .85 + .3 * az(1); P.rRep *= .85 + .3 * az(2); P.angZ += (az(3) - .5) * .5; P.acorta = 1 + (P.acorta - 1) * (.9 + .2 * az(4)); P.indi = 1 + Math.floor(az(5) * 60);   // hermanos, no copias
    if (this.cria !== q) { this.cria = q; this.memoriaNueva(M); q.hist = this.histRT; this.step(true); this.step(); this.recordarPaso(); }
    // LA VIDA (idea de ProcThreeTree, MIT: el año que pasó deja algo para el siguiente): cada generación es un período del proyecto, y crece más o menos según cómo le fue. `vida` 0 = todos iguales
    const sp = P.speed, vi = q.ciclos ? Math.max(0, Math.min(1, this.num("vida", 0))) : 0, C = q.ciclos;
    for (let i = 0; i < 12 && this.anotado < this.filas - 1; i++) { if (vi) P.speed = sp * (1 + vi * (C[Math.min(C.length - 1, Math.floor(this.pasos * P.inc))] - 1)); this.step(); this.recordarPaso(); } P.speed = sp; P.indi = 0; if (this.anotado < this.filas - 1) return;
    const n = this.N * this.N, b = new Float32Array(n * 4), a = Math.max(.01, this.num("ancho", 1)), L: number[] = [], p = new Float32Array(n * 3); this.R.readRenderTargetPixels(q.hist, 0, M - 1, n, 1, b); let alto = .01;
    for (let i = 0; i < n; i++) { for (let j = 0; j < 3; j++) p[i * 3 + j] = b[i * 4 + j] * a; alto = Math.max(alto, p[i * 3 + 1]); L.push(Math.hypot(p[i * 3], p[i * 3 + (this.repite.length ? 1 : 2)])); } L.sort((x, y) => x - y);
    q.puntas = p; q.alto = alto; q.vasto = Math.max(.01, L[Math.floor(n * .97)]); q.tronco = this.num("largo", .1) * a; q.base = this.num("lugar_y", 0); q.recorrido = null; q.listo = true; this.cria = this.histRT = null; if (this.criados()) this.ver++;
  }
  malla(q: any): any {
    const M = this.filas || this.memoria(); if (!this.niveles3) { const B0 = this.hilosDe(M, true), n2 = this.N * this.N, B = this.repetir(B0, B0.attributes.aEst.count / n2), T = B.attributes.aEst.count, uno = T / n2; this.niveles3 = [1, .4, .14].map((f) => { const g = new THREE.BufferGeometry(); for (const n of Object.keys(B.attributes)) g.setAttribute(n, B.attributes[n]); g.setDrawRange(0, Math.floor(this.N * this.N * f) * uno); return g; }); }
    const e = this.enEsc.entorno, cero = () => ({ value: 0 }), U: any = { tHist: { value: q.hist.texture }, tRel: { value: null }, uAncho: { value: 1 }, uRelOn: cero(), uRelAncho: { value: 1 }, uFilas: cero(), uFinR: { value: 99 }, uPasoH: { value: 3.01 / M }, uUnion: { value: 1.1 }, uPadre: { value: null }, uJoven: cero(), tReloj: { value: null }, uReloj: cero(), uDes: cero(), uPobla: { value: 1 }, uHojaC: { value: 1 }, uOtono: cero(), uTabla: cero(), uRug: cero(), uGordo: { value: 1 }, uAnio: { value: q.ciclos || new Array(12).fill(1) }, uTine: cero(), uFin: { value: 99 }, uHaz: cero(), uTorsion: cero(), uGira: cero(), uEsc: { value: 1 }, uSube: cero(), uApoya: cero(), uRas: cero(), uCorteza: cero(), uCostillas: cero(), uCopias: { value: this.repite.length }, uTronco: { value: 1 }, uBase: { value: new THREE.Vector2() }, uColor: { value: null }, uMadera: { value: null }, uLuzE: { value: 1 }, niebla: e.niebla, t: e.t, fino: e.fino, uReal: cero(), uRoca: cero(), uTono: cero(), uMusgo: cero(), tinte: { value: new THREE.Vector3(1, 1, 1) }, tRuido: { value: texturaRuido() }, uLunaDir: e.luna.dir, uLunaCol: e.luna.col, uSolDir: e.sol.dir, uSolCol: e.sol.col, uAmbiente: e.ambiente, uHorizonte: e.horizonte }; Object.assign(U, this.enEsc.sombra.U);
    const m = new THREE.LineSegments(this.niveles3[0], new THREE.ShaderMaterial({ vertexShader: ARBOL_VS, fragmentShader: "varying vec3 v;void main(){gl_FragColor=vec4(v,1.);}", uniforms: U, transparent: true, depthTest: true, depthWrite: false, blending: THREE.AdditiveBlending })); m.frustumCulled = false; m.renderOrder = -9; return m;
  }
  /** raíces aéreas: se arman una vez, con el recorrido de este individuo */
  colgarAereas(m: any, q: any) {
    const c = Math.max(0, Math.min(40, Math.round(this.num("aereas", 0)))); if (!c || m.userData.aereas) return; const n = this.N * this.N, M = this.filas || this.memoria(), a = Math.max(.01, this.num("ancho", 1));
    const G = aereas(m.material.uniforms, c, q.semilla, (y) => { const b = this.fila(q, Math.round(y * (M - 1))), p = new Float32Array(n * 3); for (let i = 0; i < n; i++) for (let j = 0; j < 3; j++) p[i * 3 + j] = b[i * 4 + j] * a; return p; }, q.alto, q.vasto, this.P.inc, M, SUELO + SOPLO + BRISA, TUBO_FS);
    if (G) { m.userData.aereas = G; m.add(G); }
  }
  /** CRECER POR CICLOS (FCA 28-dic: «no es realista porque crece una sola vez, y no es como crecen los árboles»; «cada animal tiene su frecuencia»). Un ciclo = una división de las células: en un árbol, un año.
   *  En cada ciclo: estirón, engrosamiento y reposo. El grosor es el de siempre (Leonardo) pero en el tiempo: una rama tiene el grosor de las puntas que sostiene HOY, así que el tronco nace como un tallo.
   *  `ciclo` 0 = de una sola vez, 1 = por ciclos · `ciclo_dura` segundos · `ciclo_reposo` qué parte descansa · `ciclo_engrosa` · `ciclo_hojas` cuánto se le caen al reposar.
   *  `u` = 0 semilla, 1 entero. Devuelve null si crece de una vez */
  /** `ciclo_suave` (FCA #240: «arranca rápido y frena… que sea más smooth»): 0 = estirón y descanso en cada ciclo · 1 = no para nunca, sólo respira: entre ciclo y ciclo va un poco más lento, y en el último se va deteniendo.
   *  `f` = parte del ciclo · `ult` = es el último · devuelve cuánto del ciclo se creció */
  private tramo(f: number, re: number, ult: boolean, su: (x: number) => number, k = Math.max(0, Math.min(1, this.num("ciclo_suave", 1)))): number { const g = Math.max(0, Math.min(1, f)), v = ult ? g + g * g * (1 - g) : g - .30 * Math.sin(g * 2 * Math.PI) / (2 * Math.PI), b = su(g / (1 - re)); return b + (v - b) * k; }
  ciclo(u: number, cuanto = 1): any {
    const c = Math.max(0, Math.min(1, this.num("ciclo", 0) * cuanto)); if (c < .01) return null; const M = this.filas || this.memoria() || 180, E = Math.max(1, M * this.P.inc), n = this.ciclos(), su = (a: number, b: number, x: number) => { x = Math.max(0, Math.min(1, (x - a) / (b - a))); return x * x * (3 - 2 * x); };
    const t = Math.max(0, Math.min(1, u)) * n, i = Math.min(n - 1, Math.floor(t)), f = t - i, re = Math.max(0, Math.min(.85, this.num("ciclo_reposo", .35))), ult = i == n - 1, sv = Math.max(0, Math.min(1, this.num("ciclo_suave", 1))), y = Math.min(1, (i + this.tramo(f, re, ult, (x) => su(0, 1, x))) / E), madera = Math.min(E, i + su(.15, 1, f) * (1 - sv) + this.tramo(f, 0, ult, (x) => x) * sv), cae = Math.max(0, Math.min(1, this.num("ciclo_hojas", 1))) * (1 - .75 * sv), s = u * (2 - u);
    return { i, n, y: Math.max(.02, s + (y - s) * c), gordo: Math.pow(.7071, (E - (ult && f > .99 ? E : madera)) * Math.max(0, Math.min(1, this.num("ciclo_engrosa", 1))) * c), pobla: Math.pow(2, Math.min(0, i + su(0, .5, f) * (1 - sv) + f * sv - E + 1.6)), hoja: 1 - cae * (1 - su(.04, .4, f) * (ult ? 1 : 1 - su(.82, .97, f))), otono: ult ? 0 : cae * su(.6, .8, f) };
  }
  filasDe(): number { return this.filas || this.memoria(); }
  /** cuántos ciclos lleva hacerse entero */
  ciclos(): number { return Math.max(1, Math.ceil((this.filas || this.memoria() || 180) * this.P.inc - .15)); }
  /** quién era cada partícula en cada paso: su antepasado, si todavía no había nacido */
  private padreT: any = null; private padreK = ""; private padreH: any = null;
  /** arma la tabla de a `filas` por vez, para que empezar a crecer no trabe el casco. true = ya está */
  adelantar(filas: number): boolean {
    const M = this.filas || this.memoria(), n = this.N * this.N, k = [M, n, this.P.inc].join(); if (this.padreT && this.padreK == k) return true; if (this.padreT) this.padreT.dispose(); this.padreT = null;
    let h = this.padreH; if (!h || h.k != k) h = this.padreH = { k, i: 0, col: this.columnas(M), D: new Uint8Array(n * M * 4) }; const { col, D } = h; for (const a = Math.min(M, h.i + filas); h.i < a; h.i++) for (let j = 0; j < n; j++) { const q = col(h.i, j), o = (h.i * n + j) * 4; D[o] = q >> 8; D[o + 1] = q & 255; D[o + 3] = 255; }
    if (h.i < M) return false; if (this.desfase() > 0 && this.relojK == "") { if (filas >= 1e6) this.reloj(); else { const fin = performance.now() + 3; if (!this.relojG) { this.relojG = this.relojear(this.relojDe()); this.relojGK = this.relojDe(); } while (!this.relojG.next().done) if (performance.now() > fin) return false; this.relojG = null; return false; } } const t = this.padreT = new THREE.DataTexture(D, n, M, THREE.RGBAFormat, THREE.UnsignedByteType); t.minFilter = t.magFilter = THREE.NearestFilter; t.generateMipmaps = false; t.flipY = false; t.unpackAlignment = 1; t.needsUpdate = true; this.padreK = k; this.padreH = null; return true;
  }
  padre(): any { this.adelantar(1e6); return this.padreT; }
  /** CADA RAMA CON SU RELOJ (FCA #231: «no es realista que crezcan todas al mismo tiempo»). La yema de al lado espera a que la guía se aleje (dominancia apical), y sus hijas heredan ese atraso; cada una descansa cuando le toca.
   *  El atraso se recupera hacia el final: a u = 1 están todas. Nunca una hija antes que su madre. Tabla: columna × 128 tiempos → fila alcanzada */
  private relojT: any = null; private relojK = ""; private relojF: Float32Array = null;
  desfase(): number { return Math.max(0, Math.min(1, this.num("ciclo_desfase", 0))); }
  private relojG: any = null; private relojGK = "";
  private relojDe(): string { return [this.filas || this.memoria() || 180, this.N * this.N, this.P.inc, Math.max(0, Math.min(.85, this.num("ciclo_reposo", .35))), this.num("ciclo_suave", 1)].join(); }
  reloj(): any { const k = this.relojDe(); if (this.relojT && this.relojK == k) return this.relojT; const G = this.relojG && this.relojGK == k ? this.relojG : this.relojear(k); this.relojG = null; while (!G.next().done) { /* todo de una */ } return this.relojT; }
  /** lo arma de a pedazos: entero eran unos 20 ms por especie, en un solo cuadro */
  private *relojear(k: string): any {
    const M = this.filas || this.memoria() || 180, N = this.N, W = N * N, re = Math.max(0, Math.min(.85, this.num("ciclo_reposo", .35))), suave = Math.max(0, Math.min(1, this.num("ciclo_suave", 1)));
    const g = this.gene, E = Math.max(1, M * this.P.inc), n = this.ciclos(), nG = Math.ceil(E), R = 128, F = new Float32Array(W * R), D = new Uint8Array(W * R * 4), az = (a: number, b: number) => { const x = Math.sin(a * 12.9898 + b * 78.233 + 3.7) * 43758.5453; return x - Math.floor(x); };
    const su = (x: number) => { x = Math.max(0, Math.min(1, x)); return x * x * (3 - 2 * x); }, c: number[] = [], A: number[] = [], B: number[] = [], tope = (p: number) => Math.min(1, n / E) * (p + .6 * Math.max(0, E - p));   // lo más tarde que puede ir una rama sin dejar de llegar
    for (let x = 0; x < W; x++) {
      if (x % 64 == 63) yield; let q = x; for (let e = nG - 1; e >= 0; e--) { while (q && g.gb[q] > e) q = g.fj[q] * N + g.fi[q]; c[e] = q; }
      let T = 0, lento = 1; for (let e = 0; e < nG; e++) { const nueva = e > 0 && g.gb[c[e]] == e, z = az(c[e], e); if (nueva) lento = Math.min(1.35, lento * (1 + .18 * az(c[e], e + 40))); const lar = Math.min(1, E - e); A[e] = Math.max(T, Math.min(T + (nueva ? .45 + .75 * z : .1 * z), tope(e))); B[e] = Math.max(A[e] + .15 * lar, Math.min(A[e] + lar * lento * (.8 + .35 * az(c[e], e + 80)), tope(e + lar))); T = B[e]; }
      let e = 0; for (let r = 0; r < R; r++) { const t = r / (R - 1) * n; while (e < nG - 1 && t >= B[e]) e++; const f = (t - A[e]) / Math.max(1e-6, B[e] - A[e]); F[r * W + x] = r == R - 1 ? 1 : Math.max(.02, Math.min(1, (e + Math.min(1, E - e) * this.tramo(f, .6 * re, e == nG - 1, su, suave)) / E)); }
    }
    for (let r = 0; r < R; r++, r % 4 || (yield)) for (let x = 0; x < W; x++) { const a = Math.round(F[r * W + x] * 65535), b = Math.round(F[Math.min(R - 1, r + 1) * W + x] * 65535), o = (r * W + x) * 4; D[o] = a >> 8; D[o + 1] = a & 255; D[o + 2] = b >> 8; D[o + 3] = b & 255; }
    if (this.relojT) this.relojT.dispose(); this.relojF = F; const t = this.relojT = new THREE.DataTexture(D, W, R, THREE.RGBAFormat, THREE.UnsignedByteType); t.minFilter = t.magFilter = THREE.NearestFilter; t.generateMipmaps = false; t.flipY = false; t.unpackAlignment = 1; t.needsUpdate = true; this.relojK = k;
  }
  /** lo mismo que frente() en la placa: por dónde va la rama que termina en la partícula k */
  frenteDe(k: number, u: number, y: number, cuanto = 1): number { const d = this.desfase() * cuanto; if (d < .001) return y; this.reloj(); const W = this.N * this.N, r = Math.max(0, Math.min(1, u)) * 127, i = Math.min(126, Math.floor(r)), a = this.relojF[i * W + k], b = this.relojF[(i + 1) * W + k]; return y + (a + (b - a) * (r - i) - y) * d; }
  /** cada cuadro: cuánto creció (0–1), qué tan tupido se dibuja (0 cerca – 2 lejos) y los números del .cfg, que se pueden mover en vivo */
  vestir(m: any, crecio: number, nivel: number, r: any, solido = nivel, gordo = 1) {
    if (!this.niveles3) { m.visible = false; return; }   // cambió la forma de la especie y vuelve a crecer: sus mallas ya no están. Un cuarto de segundo después se planta de nuevo; antes esto tiraba un error que dejaba quietos a todos los efectos
    nivel = Math.min(2, nivel); m.material.uniforms.uTine.value = Math.max(0, Math.min(1, this.num("vida_color", 0))); const U = m.material.uniforms, quien = m.userData.de || this, re = quien.maciza() ? Math.max(0, Math.min(1, this.realista)) : 0; let S = m.userData.solido;
    // CON LA CORTEZA PUESTA, MENOS HEBRAS: las líneas de luz quedan casi tapadas y eran 4 de cada 10 puntos que calcula la placa. Con 0,5 o más se dibujan 2 de cada 5, más brillantes: se ve igual, de día y de noche. Con 0,75 o más, el nivel de lejos: les queda un cuarto de la luz. A más de 14 m también con 0,5: en la nave, con el bosque entero alrededor, eran casi un tercio de lo que se dibuja (#241)
    if (re >= .5) nivel = Math.max(re >= .75 || m.userData.lejos ? 2 : 1, nivel);
    if (re > .001) {
      if (!this.tubos) { const M = this.filas || this.memoria(); this.tubos = this.tubosDe(M).concat(this.tubosDe(M, true)); }
      if (!S) { S = m.userData.solido = new THREE.Mesh(this.tubos[0], new THREE.ShaderMaterial({ vertexShader: TUBO_VS, fragmentShader: TUBO_FS, uniforms: U, extensions: { derivatives: true } as any, transparent: true, depthTest: true, depthWrite: true, side: THREE.DoubleSide })); S.frustumCulled = false; S.renderOrder = -17; S.name = "corteza"; m.add(S); }
      { // las ramas y raíces finas CRECEN al acercarse y se guardan al alejarse, a una generación por segundo: nunca aparecen de golpe (FCA #209)
        const T = this.tubos, d = m.userData, ya = performance.now() / 1000, meta = T[Math.min(3, solido)].userData.fin, p = ya - d.finT; d.fin = !(p < .5) ? meta : d.fin < meta ? Math.min(meta, d.fin + p) : Math.max(meta, d.fin - p); d.finT = ya;
        let g = 3; while (g > 0 && T[g].userData.fin < d.fin - 1e-3) g--; if (g < 3 && U.uApoya.value > .5 && U.uRas.value < .5) g++; /* la última división de una raíz queda entera bajo tierra (`en` en TUBO_VS, que sigue midiendo desde `uFin`): no se dibuja y se ve igual. Sobre el piso del cuarto sí se ve */ S.geometry = T[g + (d.ralo ? 8 : d.lejos ? 4 : 0)]; U.uFin.value = d.fin; }
      U.uReal.value = re; U.uTono.value = Math.max(0, Math.min(1, quien.num("corteza_tono", .2))); U.uMusgo.value = Math.max(0, Math.min(1, quien.num("musgo", 0))); U.uTabla.value = Math.max(0, Math.min(1, quien.num("contrafuertes", 0))); { const g = (this.enEsc.entorno as any).rugosa; U.uRug.value = Math.max(0, Math.min(2.5, quien.num("rugosidad", .5) * (g === undefined ? 1 : g))); }
    } if (S) S.visible = re > .001; const G = m.userData.aereas; if (G) { G.children[0].visible = re > .001; G.children[1].visible = re < .999; } m.material.visible = re < .999; m.geometry = this.niveles3[nivel]; U.uFilas.value = crecio; U.uFinR.value = Math.min(this.K, 5.95); /* donde termina la raíz de corteza: `finoRaiz` del vivero, nivel 2 de NI en tubosDe */ if (m.userData.tronco) U.uTronco.value = m.userData.tronco() * gordo; U.uAncho.value = Math.max(.01, this.num("ancho", 1)); U.uHaz.value = m.userData.haz ? m.userData.haz() / U.uAncho.value : Math.max(0, this.num("haz", .02)); U.uHaz.value *= gordo; if (U.uGordo) U.uGordo.value = Math.max(.02, gordo); U.uTorsion.value = this.num("torsion", 0); U.uCorteza.value = Math.max(0, Math.min(1, this.num("corteza", 0))); U.uCostillas.value = Math.max(0, Math.round(this.num("costillas", 0))); U.uLuzE.value = (1 - re) * [1, 1.9, 4][nivel] * (m.userData.brillo || 1) * Math.max(0, this.num("alpha", 1)) * Math.max(0, this.num("lineas", 1)); U.uRelOn.value = r ? 1 : 0; if (r) { U.tRel.value = r.t; U.uRelAncho.value = r.ancho; }
  }
  /** anota dónde está cada partícula en este paso: una fila de la memoria */
  private recordarPaso() {
    const i = this.pasos - 1; if (!this.histRT || i < 0 || i >= this.filas || i == this.anotado) return; this.anotado = i; const R = this.R, v = R.getRenderTarget(), ac = R.autoClear; this.histM.material.uniforms.m.value = this.motionRT[this.ic].texture;
    this.histRT.viewport.set(0, i, this.N * this.N, 1); this.histRT.scissor.set(0, i, this.N * this.N, 1); this.histRT.scissorTest = true; R.autoClear = false; R.setRenderTarget(this.histRT); R.render(this.histE, this.simCam); R.setRenderTarget(v); R.autoClear = ac;
  }
  private armarSuelo() {
    const pie = this.num("de_pie", 0) > .5;
    const N = this.N, g = this.gene, C: number[] = [], D: number[] = [], T: number[] = [], G: number[] = [], K = Math.max(1, this.K), gb = (k: number) => Math.max(0, g.gb[k]) / K;
    for (let k = 1; k < N * N; k++) {
      const i = k % N, j = Math.floor(k / N), f = g.fj[k] * N + g.fi[k], n = pie ? 1 : Math.max(1, Math.abs(i - g.fi[k]), Math.abs(j - g.fj[k]));
      for (let s = 0; s < n; s++) for (const q of [s / n, (s + 1) / n]) { C.push((i + .5) / N, (j + .5) / N); D.push((g.fi[k] + .5) / N, (g.fj[k] + .5) / N); T.push(q); G.push(gb(k) + (gb(f) - gb(k)) * q); }
    }
    const e = this.enEsc.entorno; this.uE = { tMotion: { value: null }, tState: { value: null }, tRel: { value: null }, uAncho: { value: 1 }, uRelOn: { value: 0 }, uRelAncho: { value: 1 }, uLuzE: { value: 1 }, uPie: { value: pie ? 1 : 0 }, uBase: { value: new THREE.Vector2() }, uColor: { value: new THREE.Color(1, 1, 1) }, niebla: e.niebla, t: e.t, fino: e.fino };
    const L = new THREE.BufferGeometry(), at = (n: string, a: number[], k: number) => L.setAttribute(n, new THREE.BufferAttribute(new Float32Array(a), k)); at("position", new Array(T.length * 3).fill(0), 3); at("aCell", C, 2); at("aPad", D, 2); at("aT", T, 1); at("aGen", G, 1);
    const hilos = new THREE.LineSegments(L, new THREE.ShaderMaterial({ vertexShader: SUELO_VS, fragmentShader: "varying vec3 v;void main(){gl_FragColor=vec4(v,1.);}", uniforms: this.uE, transparent: true, depthTest: true, depthWrite: false, blending: THREE.AdditiveBlending })), tapa = new THREE.Mesh(new THREE.PlaneBufferGeometry(1, 1, 96, 96), new THREE.ShaderMaterial({ vertexShader: TAPA_VS, fragmentShader: "void main(){gl_FragColor=vec4(0.);}", uniforms: this.uE, colorWrite: false, transparent: true, side: THREE.DoubleSide }));
    if (!pie && this.has("curvas")) {
      Object.assign(this.uE, { uCurvas: { value: 0 }, uFunde: e.funde || (e.funde = { value: 0 }), uDespeja: e.despeja || (e.despeja = { value: 0 }), uComba: e.comba || (e.comba = { value: 0 }), uCada: { value: .2 }, uOrg: { value: 0 }, tRuido: { value: texturaRuido() } });
      this.piel = new THREE.Mesh(new THREE.PlaneBufferGeometry(1, 1, 128, 128), new THREE.ShaderMaterial({ vertexShader: PIEL_VS, fragmentShader: PIEL_FS, uniforms: this.uE, extensions: { derivatives: true } as any, transparent: true, depthTest: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide })); this.piel.frustumCulled = false; this.piel.renderOrder = -11;
      Object.assign(this.uE, { uReal: { value: 0 }, uMata: { value: 1 }, uRoca: { value: .4 }, uSenda: { value: 0 }, tSenda: { value: null }, uLunaDir: e.luna.dir, uLunaCol: e.luna.col, uSolDir: e.sol.dir, uSolCol: e.sol.col, uAmbiente: e.ambiente, uHorizonte: e.horizonte }, this.enEsc.sombra.U);
      const tierra = new THREE.Mesh(this.piel.geometry, new THREE.ShaderMaterial({ vertexShader: TIERRA_VS, fragmentShader: TIERRA_FS, uniforms: this.uE, transparent: true, depthTest: true, depthWrite: false, side: THREE.DoubleSide })); tierra.renderOrder = -19;
      const n = 40000, H = new Float32Array(n * 12), A = new Float32Array(n * 6); let z = 7; const r = () => (z = (z * 48271) % 2147483647) / 2147483647; for (let k = 0; k < n; k++) { const q = [r(), r(), r(), r()]; for (let j = 0; j < 3; j++) { H.set(q, (k * 3 + j) * 4); A.set([[-1, 0], [1, 0], [0, 1]][j], (k * 3 + j) * 2); } }
      const gp = new THREE.BufferGeometry(); gp.setAttribute("position", new THREE.BufferAttribute(new Float32Array(n * 9), 3)); gp.setAttribute("aHoja", new THREE.BufferAttribute(H, 4)); gp.setAttribute("aLado", new THREE.BufferAttribute(A, 2));
      const matas = new THREE.Mesh(gp, new THREE.ShaderMaterial({ vertexShader: PASTO_VS, fragmentShader: "precision highp float;varying vec3 v;void main(){gl_FragColor=vec4(v,1.);}", uniforms: this.uE, transparent: true, depthTest: true, depthWrite: true, side: THREE.DoubleSide })); matas.renderOrder = -18; tierra.frustumCulled = matas.frustumCulled = false; this.suelos = [tierra, matas];
    }
    hilos.frustumCulled = tapa.frustumCulled = false; tapa.renderOrder = -20; hilos.renderOrder = -10; this.grupo = new THREE.Group(); this.grupo.name = "hijo"; if (!pie) this.grupo.add(tapa); if (this.piel) { this.grupo.add(this.piel); for (const o of this.suelos) this.grupo.add(o); } this.tapaS = tapa; this.hilosS = hilos; if (this.piel) e.piso = { U: this.uE, grupo: this.grupo, tierra: TIERRA_FS, piel: PIEL_FS, esfera: false }; const M = pie ? this.memoria() : 0; if (M) this.armarEstela(M); else this.grupo.add(hilos);
  }
  private enEscena() {
    if (!this.grupo) this.armarSuelo(); const U = this.uE, r = this.enEsc.texturas[this.texto("altura_de")], c: any = this.m_Config.EvalColor("color");
    U.tMotion.value = this.motionRT[this.ic].texture; U.tState.value = this.stateRT[this.ic].texture; U.uAncho.value = Math.max(.01, this.num("ancho", 1)); U.uRelOn.value = r ? 1 : 0; if (r) { U.tRel.value = r.t; U.uRelAncho.value = r.ancho; }
    const o = this.grupo.position; U.uBase.value.set(o.x, -o.z); if (this.texto("madre")) U.uRelOn.value = 0;   // colgado de otro: su lugar ya es relativo a él
    if (this.histRT) { U.uFilas.value = Math.min(this.filas, this.anotado + 1) / this.filas; U.uHaz.value = Math.max(0, this.num("haz", .02)); U.uTorsion.value = this.num("torsion", 0); if (U.uPerfil) { U.uPerfil.value = this.perfil() || U.uPerfil.value; U.uRayas.value = this.num("rayas", 0); U.uAplana.value = Math.max(0, Math.min(1, this.num("aplana", 0))); } }
    if (this.piel) { const q = Math.max(0, Math.min(1, this.realista)); U.uReal.value = q; { const s = this.enEsc.texturas.senda; U.uSenda.value = s ? 1 : 0; U.tSenda.value = s ? s.t : null; } (this.suelos[0] as any).material.depthWrite = q > .5; U.uRoca.value = Math.max(.02, this.num("roca_desde", .3)); this.suelos[0].visible = q > .001; this.suelos[1].visible = q >= .5; { const p = (this.enEsc.entorno as any).pasto, k = p === undefined ? 1 : Math.max(.5, Math.min(1, p)); (this.suelos[1] as any).geometry.setDrawRange(0, Math.round(40000 * k) * 3); U.uMata.value = 1 / Math.sqrt(k); } /* si el casco no llega, menos briznas y un poco más anchas: salen y vuelven de a una */ U.uCurvas.value = (1 - q) * this.intensidad * Math.max(0, this.num("curvas", 0)); U.uCada.value = Math.max(.02, this.num("curvas_cada", .2)); U.uOrg.value = Math.max(0, Math.min(1, this.num("organico", 0))); this.piel.visible = U.uCurvas.value > .001; const es = this.enEsc.entorno.piso, e = !!es && es.esfera; this.tapaS.visible = !e; if (es) { es.ve = [this.suelos[0].visible, this.piel.visible]; es.macizo = q > .5; if (e) this.suelos[0].visible = this.piel.visible = false; } }   // en el planeta, el suelo se dibuja sobre los triángulos de la geodésica (planeta-geodesico.ts)
    U.uColor.value.setRGB(c.r, c.g, c.b); U.uLuzE.value = (this.piel ? 1 - Math.max(0, Math.min(1, this.realista)) : 1) * this.intensidad * Math.max(0, this.num("alpha", 1)) * Math.max(0, this.num("lineas", 1));
    if (this.piel && this.hilosS) { const p = (this.enEsc.entorno as any).pasto, k = this.realista < .5 || p === undefined ? 1 : Math.max(0, Math.min(1, (p - .4) / .3)); U.uLuzE.value *= k; this.hilosS.visible = k > 0; }   // con el terreno realista los hilos casi no se ven: si el casco no llega, se apagan de a poco
  }

  /** arma (o rearma) todo para una grilla N×N */
  private setup(R: any, N: number) {
    this.dispose();
    this.R = R; this.N = N;
    this.gene = pfGenealogia(N); this.K = this.gene.K;
    const N2 = N * N, gene = this.gene;
    // orden de NACIMIENTO (generación de nacimiento, después índice): rango de cada célula ⇒ fase de titila y punto de la lista
    this.orden = Array.from({ length: N2 }, (_, k) => k).sort((p, q) => gene.gb[p] - gene.gb[q] || p - q);
    this.rango = new Int32Array(N2); this.orden.forEach((k, r) => this.rango[k] = r);
    this.tgt = new Float32Array(N2 * 4); this.tgtKey = "";
    const gpu = !this.forceCPU && this.floatRTOk(R);
    this.modo = gpu ? "gpu" : "cpu";
    if (!gpu && !this.forceCPU) console.warn("particlesfractal: sin texturas float renderizables ⇒ motor CPU");

    const uv = (k: number) => [((k % N) + 0.5) / N, (Math.floor(k / N) + 0.5) / N];
    const uvF = (k: number) => [(gene.fi[k] + 0.5) / N, (gene.fj[k] + 0.5) / N];
    // nube: offset determinista en un disco (mulberry32) por célula
    let a = 0x9E3779B9 >>> 0;
    const rnd = () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
    const cloud = new Float32Array(N2 * 2);
    for (let k = 0; k < N2; k++) { const r = Math.sqrt(rnd()), th = rnd() * Math.PI * 2; cloud[k * 2] = Math.cos(th) * r; cloud[k * 2 + 1] = Math.sin(th) * r; }
    this.cloud = cloud;

    if (gpu) {
      for (let i = 0; i < 2; i++) { this.stateRT.push(this.makeRT(N)); this.motionRT.push(this.makeRT(N)); this.headRT.push(this.makeRT(N)); }
      const gd = new Float32Array(N2 * 4);
      for (let k = 0; k < N2; k++) { const f = uvF(k); gd[k * 4] = f[0]; gd[k * 4 + 1] = f[1]; gd[k * 4 + 2] = gene.gb[k]; gd[k * 4 + 3] = k == 0 ? 1 : 0; }
      this.geneTex = new THREE.DataTexture(gd, N, N, THREE.RGBAFormat, THREE.FloatType);
      this.geneTex.minFilter = this.geneTex.magFilter = THREE.NearestFilter; this.geneTex.needsUpdate = true;
      if (!this.simScene) {
        this.simScene = new THREE.Scene(); this.simCam = new THREE.Camera();
        const mk = (fs: string, u: any) => new THREE.ShaderMaterial({ vertexShader: SIM_VS, fragmentShader: fs, uniforms: u, depthTest: false, depthWrite: false, blending: THREE.NoBlending });
        this.stateMat = mk(STATE_FS, { tState: { value: null }, tGene: { value: null }, uInc: { value: 0.05 }, uReset: { value: 0 } });
        const mu: any = { tState: { value: null }, tMotion: { value: null }, tHead: { value: null }, tGene: { value: null } };
        mu.tTgt = { value: null };
        for (const n of ["uAcorta", "uSerp", "uRulo", "uTiende", "uTiendeA", "uOndea", "uIndi", "uLado", "uPaso", "uList", "uTgtAsp", "uTgtW", "uTgtDX", "uTgtDY", "uPass", "uAngZ", "uRepo", "uReset", "uSpeed", "uVisc", "uTheta0", "uLRep", "uRRep", "uLMovMin", "uLMovMax", "uRMovMin", "uRMovMax", "uSeed", "uN"]) mu[n] = { value: 0 };
        this.motionMat = mk(MOTION_FS, mu);
        this.simMesh = new THREE.Mesh(new THREE.PlaneBufferGeometry(2, 2), this.stateMat);
        this.simMesh.frustumCulled = false; this.simScene.add(this.simMesh);
      }
      this.stateMat.uniforms.tGene.value = this.geneTex; this.motionMat.uniforms.tGene.value = this.geneTex;
      this.tgtTex = new THREE.DataTexture(this.tgt, N, N, THREE.RGBAFormat, THREE.FloatType);
      this.tgtTex.minFilter = this.tgtTex.magFilter = THREE.NearestFilter;
      this.motionMat.uniforms.tTgt.value = this.tgtTex;
    } else {
      this.cS = new Float32Array(N2 * 4); this.cS2 = new Float32Array(N2 * 4);
      this.cM = new Float32Array(N2 * 4); this.cM2 = new Float32Array(N2 * 4);
      this.cH = new Float32Array(N2 * 2); this.cH2 = new Float32Array(N2 * 2);
    }

    // ---- render: puntos (una célula = un punto) + líneas (hijo → padre, 2 vértices por célula salvo la semilla)
    this.U = {
      tMotion: { value: null }, tState: { value: null }, uPos: { value: new THREE.Vector2() }, uEsc: { value: 1 }, uForma: { value: 1 },
      uDisp: { value: 0.25 }, uSize: { value: 4 }, uColor: { value: new THREE.Color(1, 1, 1) }, uAlpha: { value: 1 },
      tAlt: { value: null }, uAltAmp: { value: 0 }, tMed: { value: null }, uMedAmt: { value: 0 },
      tTgt: { value: gpu ? this.tgtTex : null }, uList: { value: 0 },
      uAltR: { value: 1 }, uAltG: { value: 0 }, tMemo: { value: null }, uMemG: { value: -1 }, uMemN: { value: N }, uMemA: { value: [0, 0, 0, 0, 0, 0, 0, 0] }, tGes: { value: null }, uGes: { value: 0 }, uGesK: { value: 0 },
      uLuz: { value: new THREE.Vector3(0.35, 0.55, 0.75) }, uLuzMundo: { value: 0 }, uAmb: { value: 0.3 }, uSpec: { value: 0 }, uShin: { value: 32 }, uRim: { value: 0.35 }, uTit: { value: 0 }, uTPh: { value: 0 }, uGlow: { value: 0 },
    };
    const lU = Object.assign({}, this.U, { uAlpha: { value: 1 } });
    const defs: any = gpu ? {} : { PF_CPU: 1 };
    this.pMat = new THREE.ShaderMaterial({ vertexShader: DRAW_VS, fragmentShader: DRAW_FS, uniforms: this.U, defines: Object.assign({ PF_POINTS: 1 }, defs), transparent: true, depthTest: false, depthWrite: false });
    this.lMat = new THREE.ShaderMaterial({ vertexShader: DRAW_VS, fragmentShader: DRAW_FS, uniforms: lU, defines: Object.assign({}, defs), transparent: true, depthTest: false, depthWrite: false });

    const pg = new THREE.BufferGeometry();
    const pRef = new Float32Array(N2 * 2), pCl = new Float32Array(N2 * 2), pPh = new Float32Array(N2);
    // fase de titila por RANGO de nacimiento (razón áurea): dos células que nacen seguidas quedan lejos en fase ⇒ alternado
    this.fase = new Float32Array(N2);
    for (let k = 0; k < N2; k++) this.fase[k] = ((this.rango[k] * 0.6180339887) % 1) * Math.PI * 2;
    for (let k = 0; k < N2; k++) { const u = uv(k); pRef[k * 2] = u[0]; pRef[k * 2 + 1] = u[1]; pCl[k * 2] = cloud[k * 2]; pCl[k * 2 + 1] = cloud[k * 2 + 1]; pPh[k] = this.fase[k]; }
    pg.setAttribute("position", new THREE.BufferAttribute(new Float32Array(N2 * 3), 3));
    pg.setAttribute("aRef", new THREE.BufferAttribute(pRef, 2));
    pg.setAttribute("aCell", new THREE.BufferAttribute(pRef, 2));
    pg.setAttribute("aCloud", new THREE.BufferAttribute(pCl, 2));
    pg.setAttribute("aPhase", new THREE.BufferAttribute(pPh, 1));
    this.luz = new Float32Array(N2); this.luzAttr = new THREE.BufferAttribute(this.luz, 1); pg.setAttribute("aLuz", this.luzAttr);
    if (!gpu) pg.setAttribute("aMot", new THREE.BufferAttribute(new Float32Array(N2 * 4), 4));

    const L = (N2 - 1) * 2;
    const lg = new THREE.BufferGeometry();
    const lRef = new Float32Array(L * 2), lCell = new Float32Array(L * 2), lCl = new Float32Array(L * 2), lPh = new Float32Array(L);
    for (let k = 1, v = 0; k < N2; k++, v += 2) {
      const u = uv(k), f = uvF(k), fk = gene.fj[k] * N + gene.fi[k];
      lRef.set(u, v * 2); lRef.set(f, v * 2 + 2);
      lCell.set(u, v * 2); lCell.set(u, v * 2 + 2);
      lCl.set([cloud[k * 2], cloud[k * 2 + 1]], v * 2); lCl.set([cloud[fk * 2], cloud[fk * 2 + 1]], v * 2 + 2);
      lPh[v] = lPh[v + 1] = this.fase[k];
    }
    lg.setAttribute("position", new THREE.BufferAttribute(new Float32Array(L * 3), 3));
    lg.setAttribute("aRef", new THREE.BufferAttribute(lRef, 2));
    lg.setAttribute("aCell", new THREE.BufferAttribute(lCell, 2));
    lg.setAttribute("aCloud", new THREE.BufferAttribute(lCl, 2));
    lg.setAttribute("aPhase", new THREE.BufferAttribute(lPh, 1));
    if (!gpu) lg.setAttribute("aMot", new THREE.BufferAttribute(new Float32Array(L * 4), 4));

    this.pts = new THREE.Points(pg, this.pMat); this.lines = new THREE.LineSegments(lg, this.lMat);
    this.pts.frustumCulled = false; this.lines.frustumCulled = false;

    // ---- TELA: una retícula por generación G (las células vivas tras G divisiones forman una retícula regular de paso
    // sx×sy: G par = 2^(n−G/2) en ambos ejes; G impar = la mitad en i). Celda (i,j)-(i+sx,j)-(i+sx,j+sy)-(i,j+sy) = 2 triángulos.
    const nn = Math.round(Math.log2(N)), tCell: number[] = [], tLvl: number[] = [], tIdx: number[] = [];
    this.telaLv = [];
    for (let G = 1; G <= this.K; G++) {
      const m = Math.floor(G / 2), sy = Math.pow(2, nn - m), sx = G % 2 == 0 ? sy : sy / 2;
      const cols = N / sx, rows = N / sy, base = tCell.length;
      this.telaLv.push({ G, sx, sy, base, cols, rows });
      for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) { tCell.push(r * sy * N + c * sx); tLvl.push(sx / N, sy / N, G); }
      for (let r = 0; r < rows - 1; r++) for (let c = 0; c < cols - 1; c++) {
        const a0 = base + r * cols + c, b0 = a0 + 1, d0 = a0 + cols, e0 = d0 + 1;
        tIdx.push(a0, b0, e0, a0, e0, d0);
      }
    }
    const TV = tCell.length;
    this.telaCell = Int32Array.from(tCell);
    const tg = new THREE.BufferGeometry(), tRef = new Float32Array(TV * 2), tCl = new Float32Array(TV * 2);
    for (let v = 0; v < TV; v++) { const k = tCell[v], u = uv(k); tRef[v * 2] = u[0]; tRef[v * 2 + 1] = u[1]; tCl[v * 2] = cloud[k * 2]; tCl[v * 2 + 1] = cloud[k * 2 + 1]; }
    tg.setAttribute("position", new THREE.BufferAttribute(new Float32Array(TV * 3), 3));
    tg.setAttribute("aCell", new THREE.BufferAttribute(tRef, 2));
    tg.setAttribute("aCloud", new THREE.BufferAttribute(tCl, 2));
    tg.setAttribute("aLvl", new THREE.BufferAttribute(Float32Array.from(tLvl), 3));
    if (!gpu) { tg.setAttribute("aMot", new THREE.BufferAttribute(new Float32Array(TV * 4), 4)); tg.setAttribute("aNrm", new THREE.BufferAttribute(new Float32Array(TV * 3), 3)); }
    tg.setIndex(new THREE.BufferAttribute(TV > 65535 ? Uint32Array.from(tIdx) : Uint16Array.from(tIdx), 1));
    const tU = Object.assign({}, this.U, { uAlpha: { value: 0.55 }, uGen: { value: 0 }, uK: { value: this.K }, uN: { value: N }, uHideK: { value: 0 } });
    this.tMat = new THREE.ShaderMaterial({ vertexShader: TELA_VS, fragmentShader: TELA_FS, uniforms: tU, defines: Object.assign({ PF_MEMO: 1 }, defs),
      transparent: true, depthTest: true, depthWrite: true, side: THREE.DoubleSide });
    this.tela = new THREE.Mesh(tg, this.tMat); this.tela.frustumCulled = false;

    // órbita: Scene → orbG (gira alrededor del pivote) → pivG (−pivote) → tela (con depth) + líneas + puntos (sin depth: van encima)
    this.orbG = new THREE.Group(); this.pivG = new THREE.Group();
    this.pivG.add(this.tela); this.pivG.add(this.lines); this.pivG.add(this.pts); this.orbG.add(this.pivG);
    this.Scene = new MO.moSceneNode(); this.Scene.add(this.orbG);
    this.pivOk = false;
    this.needReset = true;
    (window as any).moFractal = this;   // exportar desde la consola / el test: moFractal.exportar("glb"|"obj"|"stl")
  }

  // ---------------------------------------------------------------- EXPORTAR 3D (8-dic, FCA: .glb · .obj · .stl)
  /** recorte en uv de la grilla [x0, y0, x1, y1] (0..1; v = 0 abajo): la tela teselada, las baldosas y la exportación sólo
   *  usan lo de adentro (p. ej. la foto centrada en una textura cuadrada: sin los márgenes de relleno) */
  private recorte(): number[] {
    const c = (n: string, d: number) => Math.max(0, Math.min(1, this.num(n, d)));
    const x0 = c("recorte_x0", 0), y0 = c("recorte_y0", 0), x1 = c("recorte_x1", 1), y1 = c("recorte_y1", 1);
    return x1 > x0 && y1 > y0 ? [x0, y0, x1, y1] : [0, 0, 1, 1];
  }
  /** relieve 0..1 en (u, v), bilineal, con la codificación del mapa: rojo (8 bits) o rojo·256 + verde (16 bits, altitude_rg) */
  private texAltLin(tx: any, u: number, v: number): number {
    if (!tx) return 0;
    this.texRed(tx, 0, 0); const c = this.pix.get(tx), rg = this.num("altitude_rg", 0) > 0.5;
    const vv = tx.flipY === false ? v : 1 - v, x = u * c.w - 0.5, y = vv * c.h - 0.5;
    const x0 = Math.max(0, Math.min(c.w - 1, Math.floor(x))), y0 = Math.max(0, Math.min(c.h - 1, Math.floor(y)));
    const x1 = Math.min(c.w - 1, x0 + 1), y1 = Math.min(c.h - 1, y0 + 1), fx = Math.max(0, Math.min(1, x - x0)), fy = Math.max(0, Math.min(1, y - y0));
    const R = (xx: number, yy: number) => { const o = (yy * c.w + xx) * 4; return rg ? (c.d[o] * 256 + c.d[o + 1]) / 65535 : c.d[o] / 255; };
    return (R(x0, y0) * (1 - fx) + R(x1, y0) * fx) * (1 - fy) + (R(x0, y1) * (1 - fx) + R(x1, y1) * fx) * fy;
  }
  /** canal rojo con interpolación bilineal (como el muestreo LINEAR del shader) */
  private texRedLin(tx: any, u: number, v: number): number {
    if (!tx) return 0;
    this.texRed(tx, 0, 0); const c = this.pix.get(tx);
    const vv = tx.flipY === false ? v : 1 - v, x = u * c.w - 0.5, y = vv * c.h - 0.5;
    const x0 = Math.max(0, Math.min(c.w - 1, Math.floor(x))), y0 = Math.max(0, Math.min(c.h - 1, Math.floor(y)));
    const x1 = Math.min(c.w - 1, x0 + 1), y1 = Math.min(c.h - 1, y0 + 1), fx = Math.max(0, Math.min(1, x - x0)), fy = Math.max(0, Math.min(1, y - y0));
    const R = (xx: number, yy: number) => c.d[(yy * c.w + xx) * 4] / 255;
    return (R(x0, y0) * (1 - fx) + R(x1, y0) * fx) * (1 - fy) + (R(x0, y1) * (1 - fx) + R(x1, y1) * fx) * fy;
  }

  /** la malla que se VE, reconstruida en CPU (mismas cuentas que TESE_VS: bilineal de las 4 células + relieve en la uv de la
   *  sub-celda, baldosas por centro de sub-celda), en MILÍMETROS y SÓLIDA por baldosa (superficie + fondo + paredes en el
   *  contorno) ⇒ estanca para imprimir. Una THREE.Mesh por baldosa (nombre «baldosa_f<fila>_c<col>», fila 1 = arriba). */
  public mallaExport(): any[] {
    const R = this.R, N = this.N, L = this.telaLv[this.K - 1];
    if (!R || !L || this.modo != "gpu") return [];
    const mot = new Float32Array(N * N * 4), st = new Float32Array(N * N * 4);
    R.readRenderTargetPixels(this.motionRT[this.ic], 0, 0, N, N, mot);
    R.readRenderTargetPixels(this.stateRT[this.ic], 0, 0, N, N, st);
    const T = Math.max(1, this.teseT || Math.round(this.num("teselacion", 1)));
    const tlx = Math.max(1, Math.round(this.num("tiles_x", 1))), tly = Math.max(1, Math.round(this.num("tiles_y", 1)));
    const amp = this.altTx ? this.P.altAmp : 0, cols = L.cols, rows = L.rows, GI = (cols - 1) * T + 1, GJ = (rows - 1) * T + 1;
    const cellK = (c: number, r: number) => this.telaCell[L.base + r * cols + c];
    // posición (unidades de la tela) del sub-vértice global (gi, gj)
    const pos = new Float32Array(GI * GJ * 3);
    for (let gj = 0; gj < GJ; gj++) for (let gi = 0; gi < GI; gi++) {
      const c = Math.min(cols - 2, Math.floor(gi / T)), r = Math.min(rows - 2, Math.floor(gj / T)), s = (gi - c * T) / T, q = (gj - r * T) / T;
      const k00 = cellK(c, r), k10 = cellK(c + 1, r), k01 = cellK(c, r + 1), k11 = cellK(c + 1, r + 1), o = (gj * GI + gi) * 3;
      for (let a = 0; a < 3; a++) pos[o + a] = (mot[k00 * 4 + a] * (1 - s) + mot[k10 * 4 + a] * s) * (1 - q) + (mot[k01 * 4 + a] * (1 - s) + mot[k11 * 4 + a] * s) * q;
      const u = ((k00 % N) + 0.5 + s * L.sx) / N, v = (Math.floor(k00 / N) + 0.5 + q * L.sy) / N;
      pos[o + 2] += amp * this.texAltLin(this.altTx, u, v);
    }
    const vivo = (k: number) => st[k * 4 + 2] > 0.5;
    const rec = this.recorte(), uvQ = (qi: number, qj: number) => {
      const c = Math.min(cols - 2, Math.floor(qi / T)), r = Math.min(rows - 2, Math.floor(qj / T)), k = cellK(c, r);
      return [((k % N) + 0.5 + ((qi - c * T + 0.5) / T) * L.sx) / N, (Math.floor(k / N) + 0.5 + ((qj - r * T + 0.5) / T) * L.sy) / N];
    };
    const kA = cellK(0, 0), kB = cellK(cols - 1, rows - 1);
    const bx0 = Math.max(rec[0], ((kA % N) + 0.5) / N), by0 = Math.max(rec[1], (Math.floor(kA / N) + 0.5) / N);
    const bx1 = Math.min(rec[2], ((kB % N) + 0.5) / N), by1 = Math.min(rec[3], (Math.floor(kB / N) + 0.5) / N);
    // escala a mm: ancho del conjunto (sin gap) = export_ancho_mm; z: proporcional o export_relieve_mm
    let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9;
    for (let gj = 0; gj < GJ; gj++) for (let gi = 0; gi < GI; gi++) {
      const qi = Math.min(gi, GI - 2), qj = Math.min(gj, GJ - 2), uq = uvQ(qi, qj);
      if (uq[0] < rec[0] || uq[0] > rec[2] || uq[1] < rec[1] || uq[1] > rec[3]) continue;
      const i = gj * GI + gi; x0 = Math.min(x0, pos[i * 3]); x1 = Math.max(x1, pos[i * 3]); z0 = Math.min(z0, pos[i * 3 + 2]); z1 = Math.max(z1, pos[i * 3 + 2]);
    }
    const sXY = this.num("export_ancho_mm", 300) / Math.max(1e-9, x1 - x0), relMM = this.num("export_relieve_mm", 0);
    const sZ = relMM > 0 && z1 > z0 ? relMM / (z1 - z0) : sXY, base = Math.max(0.2, this.num("export_base_mm", 2));
    const gapMM = Math.max(0, this.num("tiles_gap", 0)) * sXY;
    const out: any[] = [];
    for (let ty = 0; ty < tly; ty++) for (let tx = 0; tx < tlx; tx++) {
      const vid = new Map<number, number>(), V: number[] = [], top: number[] = [];
      const ofx = (tx - 0.5 * (tlx - 1)) * gapMM, ofy = (ty - 0.5 * (tly - 1)) * gapMM;
      const vert = (gi: number, gj: number) => {
        const key = gj * GI + gi; let id = vid.get(key);
        if (id === undefined) { id = V.length / 3; vid.set(key, id); const o = key * 3; V.push((pos[o] - x0) * sXY + ofx, pos[o + 1] * sXY + ofy, base + (pos[o + 2] - z0) * sZ); }
        return id;
      };
      for (let qj = 0; qj < GJ - 1; qj++) for (let qi = 0; qi < GI - 1; qi++) {
        const uq = uvQ(qi, qj); if (uq[0] < rec[0] || uq[0] > rec[2] || uq[1] < rec[1] || uq[1] > rec[3]) continue;
        const fx = (uq[0] - bx0) / Math.max(1e-9, bx1 - bx0), fy = (uq[1] - by0) / Math.max(1e-9, by1 - by0);
        if (Math.min(tlx - 1, Math.floor(fx * tlx)) != tx || Math.min(tly - 1, Math.floor(fy * tly)) != ty) continue;
        const c = Math.min(cols - 2, Math.floor(qi / T)), r = Math.min(rows - 2, Math.floor(qj / T));
        if (!(vivo(cellK(c, r)) && vivo(cellK(c + 1, r)) && vivo(cellK(c, r + 1)) && vivo(cellK(c + 1, r + 1)))) continue;
        const a = vert(qi, qj), b = vert(qi + 1, qj), e = vert(qi + 1, qj + 1), d = vert(qi, qj + 1);
        top.push(a, b, e, a, e, d);
      }
      if (!top.length) continue;
      const nT = V.length / 3, F = top.slice();
      for (let i = 0; i < nT; i++) V.push(V[i * 3], V[i * 3 + 1], 0);                     // fondo plano en z = 0
      for (let i = 0; i < top.length; i += 3) F.push(top[i] + nT, top[i + 2] + nT, top[i + 1] + nT);
      // paredes: aristas del contorno (dirigidas, sin su opuesta en la superficie)
      const dir = new Set<string>();
      for (let i = 0; i < top.length; i += 3) for (let j = 0; j < 3; j++) dir.add(top[i + j] + "," + top[i + (j + 1) % 3]);
      for (let i = 0; i < top.length; i += 3) for (let j = 0; j < 3; j++) {
        const u = top[i + j], w = top[i + (j + 1) % 3];
        if (dir.has(w + "," + u)) continue;
        F.push(w, u, u + nT, w, u + nT, w + nT);
      }
      const g = new THREE.BufferGeometry();
      g.setAttribute("position", new THREE.BufferAttribute(Float32Array.from(V), 3));
      g.setIndex(new THREE.BufferAttribute(Uint32Array.from(F), 1));
      g.computeVertexNormals();
      const m = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.8 }));
      m.name = `baldosa_f${tly - ty}_c${tx + 1}`;
      out.push(m);
    }
    return out;
  }

  /** exporta la malla visible: "glb" (un archivo, todas las baldosas) · "obj" (uno) · "stl" (UNO POR BALDOSA, binario).
   *  Devuelve [{ nombre, blob }] y, con descargar = true, los baja desde el navegador. Desde la consola: moFractal.exportar("glb") */
  public async exportar(fmt: string, descargar = true): Promise<{ nombre: string, blob: Blob }[]> {
    const ms = this.mallaExport(), pref = String((this.GetLabelName && this.GetLabelName()) || "malla");
    if (!ms.length) return [];
    let res: { nombre: string, blob: Blob }[] = [];
    if (fmt == "stl") {
      const ex = new STLExporter();
      res = ms.map((m: any) => ({ nombre: `${pref}_${m.name}.stl`, blob: new Blob([ex.parse(m, { binary: true }) as any], { type: "model/stl" }) }));
    } else {
      const grp = new THREE.Group(); grp.name = pref; for (const m of ms) grp.add(m);
      if (fmt == "obj") res = [{ nombre: `${pref}.obj`, blob: new Blob([new OBJExporter().parse(grp)], { type: "text/plain" }) }];
      else {
        const ab: any = await new Promise((ok) => new GLTFExporter().parse(grp, (r: any) => ok(r), { binary: true }));
        res = [{ nombre: `${pref}.glb`, blob: new Blob([ab], { type: "model/gltf-binary" }) }];
      }
    }
    if (descargar) for (const r of res) {
      const a = document.createElement("a"); a.href = URL.createObjectURL(r.blob); a.download = r.nombre;
      document.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 2000);
    }
    for (const m of ms) { m.geometry.dispose(); m.material.dispose(); }
    return res;
  }

  /** arma la tela TESELADA sobre la retícula completa (G = K): T×T sub-celdas por celda, 4 vértices propios por sub-celda */
  private buildTese(T: number) {
    if (this.tese) { this.pivG.remove(this.tese); this.tese.geometry.dispose(); this.tese.material.dispose(); this.tese = null; }
    this.teseT = T;
    const L = this.telaLv[this.K - 1]; if (!L) return;
    const N = this.N, Q = (L.cols - 1) * (L.rows - 1) * T * T, V = Q * 4;
    const aCell = new Float32Array(V * 2), aStep = new Float32Array(V * 2), aSub = new Float32Array(V * 2), aQc = new Float32Array(V * 2), aCl = new Float32Array(V * 2);
    const idx = new Uint32Array(Q * 6), cl = this.cloud;
    let v = 0, q = 0;
    for (let r = 0; r < L.rows - 1; r++) for (let c = 0; c < L.cols - 1; c++) {
      const k = this.telaCell[L.base + r * L.cols + c], u0 = ((k % N) + 0.5) / N, v0 = (Math.floor(k / N) + 0.5) / N;
      for (let b = 0; b < T; b++) for (let a = 0; a < T; a++) {
        const corners = [[a, b], [a + 1, b], [a + 1, b + 1], [a, b + 1]];
        for (const [x, y] of corners) {
          aCell[v * 2] = u0; aCell[v * 2 + 1] = v0; aStep[v * 2] = L.sx / N; aStep[v * 2 + 1] = L.sy / N;
          aSub[v * 2] = x / T; aSub[v * 2 + 1] = y / T; aQc[v * 2] = (a + 0.5) / T; aQc[v * 2 + 1] = (b + 0.5) / T;
          aCl[v * 2] = cl ? cl[k * 2] : 0; aCl[v * 2 + 1] = cl ? cl[k * 2 + 1] : 0; v++;
        }
        const o = v - 4; idx.set([o, o + 1, o + 2, o, o + 2, o + 3], q * 6); q++;
      }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.BufferAttribute(new Float32Array(V * 3), 3));
    g.setAttribute("aCell", new THREE.BufferAttribute(aCell, 2)); g.setAttribute("aStep", new THREE.BufferAttribute(aStep, 2));
    g.setAttribute("aSub", new THREE.BufferAttribute(aSub, 2)); g.setAttribute("aQc", new THREE.BufferAttribute(aQc, 2));
    g.setAttribute("aCloud", new THREE.BufferAttribute(aCl, 2));
    g.setIndex(new THREE.BufferAttribute(idx, 1));
    const k0 = this.telaCell[L.base], k1 = this.telaCell[L.base + L.rows * L.cols - 1];
    const box = new THREE.Vector4(((k0 % N) + 0.5) / N, (Math.floor(k0 / N) + 0.5) / N, ((k1 % N) + 0.5) / N, (Math.floor(k1 / N) + 0.5) / N);
    const U = Object.assign({}, this.U, { uAlpha: this.tMat.uniforms.uAlpha, uK: { value: this.K }, uN: { value: N }, uT: { value: T },
      uTx: { value: 1 }, uTy: { value: 1 }, uGap: { value: 0 }, uBox: { value: box.clone() }, uRec: { value: new THREE.Vector4(0, 0, 1, 1) }, uBox0: { value: box } });
    const m = new THREE.ShaderMaterial({ vertexShader: TESE_VS, fragmentShader: TELA_FS, uniforms: U,
      transparent: true, depthTest: true, depthWrite: true, side: THREE.DoubleSide });
    this.tese = new THREE.Mesh(g, m); this.tese.frustumCulled = false;
    this.pivG.add(this.tese);
  }

  /** vuelve a la semilla (y el BIG BANG ocurre en el mismo llamado: la semilla se ve aunque crece = 0) */
  private held = false;
  public reset() { this.needReset = true; }

  private P: any = {};
  private readParams() {
    const P = this.P;
    P.inc = Math.max(0.001, Math.min(0.5, this.num("incremento_madurez", 0.05)));
    if (this.has("estela") && this.memoria()) P.inc = Math.pow(2, -Math.max(2, Math.min(7, Math.round(-Math.log2(P.inc)))));   // potencia de 2 = exacta también en media precisión: el reloj de armarEstela tiene que coincidir con el de la placa
    const period = Math.max(1, (1 - 2 * P.inc) / P.inc + 1);   // pasos entre divisiones
    P.period = period;
    const deg = Math.PI / 180, bal = this.num("balanceo", 0) * deg;
    const ang = this.has("angulo") ? this.num("angulo", 28.6) * deg : 0.5;
    P.lRep = (this.has("left_rep_angle_max") || this.has("left_rep_angle_min") ? this.num("left_rep_angle_max", this.num("left_rep_angle_min", 0.5)) : ang) + bal;
    P.rRep = (this.has("right_rep_angle_max") || this.has("right_rep_angle_min") ? this.num("right_rep_angle_max", this.num("right_rep_angle_min", 0.5)) : ang) - bal;
    P.lMovMin = this.num("left_mov_angle_min", 0); P.lMovMax = this.num("left_mov_angle_max", 0);
    P.rMovMin = this.num("right_mov_angle_min", 0); P.rMovMax = this.num("right_mov_angle_max", 0);
    if (this.has("randomvelocity")) P.speed = this.num("randomvelocity", 0.4) * 0.01;
    else P.speed = this.num("largo", 0.08) / period;
    const vx = this.has("randomvelocityx") ? this.num("randomvelocityx", 0) : 0, vy = this.has("randomvelocityy") ? this.num("randomvelocityy", 1) : 1;
    P.theta0 = (vx == 0 && vy == 0) ? Math.PI / 2 : Math.atan2(vy, vx);
    P.visc = Math.max(0, Math.min(1, this.num("viscosity", 0)));
    P.crece = Math.max(0, this.num("crece", 1));
    P.orbita = this.num("orbita", 0) > 0.5;
    P.repo = Math.max(0, Math.min(1, this.num("reposo", 0)));
    P.altAmp = this.num("altitude_amp", 0); P.acorta = Math.max(.3, Math.min(1.2, this.num("acorta", 1))); P.serp = Math.max(0, this.num("serpentea", 0)) * deg; P.rulo = Math.max(0, this.num("rulo", 0)) * deg; P.tiende = Math.max(0, Math.min(1, this.num("tiende", 0))); P.tiendeA = this.num("tiende_a", 0); P.ondea = this.num("ondea", 0); P.lado = Math.max(0, Math.min(1, this.num("laterales", 0)));
    P.tit = Math.max(0, Math.min(1, this.num("titila", 0))); P.titVel = this.num("titila_vel", 1.5);
    P.glow = Math.max(0, Math.min(1, this.num("glow", 0)));
    P.angZ = (this.has("angulo_z") ? this.num("angulo_z", 90) : (P.orbita ? 90 : 0)) * deg;
  }

  private gpuStep(reset: boolean) {
    const R = this.R, P = this.P, a = this.ic, b = 1 - a;
    const prev = R.getRenderTarget();
    const su = this.stateMat.uniforms, mu = this.motionMat.uniforms;
    su.tState.value = this.stateRT[a].texture; su.uInc.value = P.inc; su.uReset.value = reset ? 1 : 0;
    this.simMesh.material = this.stateMat; R.setRenderTarget(this.stateRT[b]); R.render(this.simScene, this.simCam);
    mu.tState.value = this.stateRT[b].texture; mu.tMotion.value = this.motionRT[a].texture; mu.tHead.value = this.headRT[a].texture;
    { const ru = P.acorta != 1 || P.serp > 0 || P.rulo > 0 || P.tiende > 0 || P.lado > 0, D: any = this.motionMat.defines || (this.motionMat.defines = {}); if (!!D.PF_RUMBO != ru) { if (ru) D.PF_RUMBO = 1; else delete D.PF_RUMBO; this.motionMat.needsUpdate = true; } }   // sin usar, el shader es letra por letra el de antes: hasta un ×1 cambia el redondeo
    mu.uAcorta.value = P.acorta; mu.uSerp.value = P.serp; mu.uRulo.value = P.rulo; mu.uTiende.value = P.tiende; mu.uTiendeA.value = P.tiendeA; mu.uOndea.value = P.ondea; mu.uIndi.value = P.indi || 0; mu.uLado.value = P.lado; mu.uPaso.value = this.pasos;
    mu.uAngZ.value = P.angZ; mu.uRepo.value = P.repo; mu.uList.value = this.U.uList.value; mu.uTgtAsp.value = this.tgtAsp; mu.uTgtW.value = this.tgtW; mu.uTgtDX.value = this.tgtDX; mu.uTgtDY.value = this.tgtDY;
    mu.uReset.value = reset ? 1 : 0; mu.uSpeed.value = P.speed; mu.uVisc.value = P.visc; mu.uTheta0.value = P.theta0;
    mu.uLRep.value = P.lRep; mu.uRRep.value = P.rRep; mu.uLMovMin.value = P.lMovMin; mu.uLMovMax.value = P.lMovMax;
    mu.uRMovMin.value = P.rMovMin; mu.uRMovMax.value = P.rMovMax; mu.uSeed.value = (this.pasos % 997) * 1.618; mu.uN.value = this.N;
    this.simMesh.material = this.motionMat;
    mu.uPass.value = 0; R.setRenderTarget(this.motionRT[b]); R.render(this.simScene, this.simCam);
    mu.uPass.value = 1; R.setRenderTarget(this.headRT[b]); R.render(this.simScene, this.simCam);
    R.setRenderTarget(prev);
    this.ic = b;
  }

  /** la MISMA máquina de estados en JS (fallback) */
  private cpuStep(reset: boolean) {
    const N = this.N, N2 = N * N, P = this.P, g = this.gene, S = this.cS, S1 = this.cS2, Mo = this.cM, M1 = this.cM2;
    const H = this.cH, H1 = this.cH2;
    if (reset) { S.fill(0); Mo.fill(0); for (let k = 0; k < N2; k++) { H[k * 2] = P.theta0; H[k * 2 + 1] = 0; } return; }
    const M = 1 - P.inc - 1e-4;
    for (let k = 0; k < N2; k++) {
      const o = k * 4;
      if (S[o + 2] < 0.5) {
        if (k == 0) { S1.set([0, P.inc, 1, 1], o); continue; }
        const f = (g.fj[k] * N + g.fi[k]) * 4;
        if (S[f + 2] > 0.5 && S[f + 1] >= M && Math.abs(S[f] + 1 - g.gb[k]) < 0.5) S1.set([S[f] + 1, P.inc, 1, 1], o);
        else S1.set([0, 0, 0, 0], o);
      } else if (S[o + 1] >= M) S1.set([S[o] + 1, P.inc, 2, 2], o);
      else S1.set([S[o], S[o + 1] + P.inc, S[o + 2], 0], o);
    }
    for (let k = 0; k < N2; k++) {
      const o = k * 4, q = k * 2;
      if (S1[o + 2] < 0.5) { M1.set([0, 0, 0, 0], o); H1[q] = P.theta0; H1[q + 1] = 0; continue; }
      const psi = Math.max(S1[o] - 1, 0) * P.angZ, cx = Math.cos(psi), sy = Math.sin(psi);
      if (S1[o + 3] > 0.5 && S1[o + 3] < 1.5) {
        if (k == 0) { const t = this.lugarCPU(0); M1.set(this.U.uList.value > 0.5 ? [t[0], t[1], t[2], 1] : [0, 0, 0, 1], o); H1[q] = P.theta0; H1[q + 1] = 0; continue; }
        const fk = g.fj[k] * N + g.fi[k], f = fk * 4;
        M1.set([Mo[f], Mo[f + 1], Mo[f + 2], Mo[f + 3]], o); H1[q] = H[fk * 2] + P.lRep * cx; H1[q + 1] = H[fk * 2 + 1] + P.lRep * sy; continue;
      }
      if (S1[o + 3] > 1.5) { M1.set([Mo[o], Mo[o + 1], Mo[o + 2], Mo[o + 3]], o); H1[q] = H[q] - P.rRep * cx; H1[q + 1] = H[q + 1] - P.rRep * sy; continue; }
      const r = Math.random();
      const d = S1[o + 2] < 1.5 ? P.lMovMin + (P.lMovMax - P.lMovMin) * r : P.rMovMin + (P.rMovMax - P.rMovMin) * r;
      const th = H[q] + d * cx, ph = H[q + 1] + d * sy, w = Mo[o + 3] * (1 - P.visc), v = P.speed * w;
      M1.set([Mo[o] + v * Math.cos(ph) * Math.cos(th), Mo[o + 1] + v * Math.cos(ph) * Math.sin(th), Mo[o + 2] + v * Math.sin(ph), w], o);
      if (P.repo > 0) {                                                   // reposo: resorte a su lugar de grilla
        const a = P.repo * 0.12, t = this.lugarCPU(k);
        M1[o] += (t[0] - M1[o]) * a; M1[o + 1] += (t[1] - M1[o + 1]) * a; M1[o + 2] += (t[2] - M1[o + 2]) * a;
      }
      H1[q] = th; H1[q + 1] = ph;
    }
    this.cS = S1; this.cS2 = S; this.cM = M1; this.cM2 = Mo; this.cH = H1; this.cH2 = H;
  }

  /** lugar de reposo de la célula k (lo mismo que lugar() del MOTION_FS): punto de la lista o lugar de grilla */
  private lugarCPU(k: number): number[] {
    const N = this.N, t = this.tgt;
    if (this.U.uList.value > 0.5 && t[k * 4 + 3] > 0.25) return [t[k * 4] * this.tgtW + this.tgtDX, t[k * 4 + 1] * this.tgtAsp + this.tgtDY, 0];
    return [((k % N) + 0.5) / N - 0.5, (Math.floor(k / N) + 0.5) / N - 0.5, 0];
  }

  // ---------------------------------------------------------------- lista `puntos` (lugares de reposo dados)
  /** lugar en el mundo = (x·tgtW + tgtDX, y·tgtAsp + tgtDY): estirar (W 1, Asp alto/ancho, sin corrimiento) o, con `ajuste` 1,
   *  el MISMO cuadro que `image` con ajuste 1 (moCubrir con el aspecto de `size` del .json) ⇒ las luces caen sobre su capa. */
  private tgtAsp = 1; private tgtW = 1; private tgtDX = 0; private tgtDY = 0; private listaAsp = 0;
  /** texto del param `puntos` (TEXT) o "" */
  private puntosTxt(): string {
    if (!this.has("puntos")) return "";
    const P: any = this.m_Config.m_ParamsByName["puntos"];
    let txt = ""; try { txt = ("" + P.m_Values[Math.max(0, P.GetIndexValue())].m_List[0].m_Text).trim(); } catch (e) {}
    return txt == "default" ? "" : txt;
  }
  /** baja el .json (relativo a la carpeta del proyecto) y lo deja en this.lista; al llegar, la semilla vuelve a nacer */
  private cargarLista(url: string) {
    this.listaUrl = url; this.lista = null; this.tgtKey = ""; this.U.uList.value = 0;
    if (!url) return;
    let base = ""; try { base = "" + this.m_pResourceManager.GetDataMan().GetDataPath(); } catch (e) {}
    const full = /^(https?:)?\/\//.test(url) || url[0] == "/" ? url : base + url;
    fetch(moCacheBust(full), { cache: "no-cache" }).then((r) => { if (!r.ok) throw new Error("HTTP " + r.status); return r.json(); }).then((j: any) => {
      if (this.listaUrl != url) return;
      const arr: any[] = Array.isArray(j) ? j : (j.luces || j.puntos || []);
      const sz: number[] = !Array.isArray(j) && j.size ? j.size : [1, 1];
      this.listaAsp = sz[1] > 0 ? sz[0] / sz[1] : 0;
      const nrm = (q: any) => [Number(q[0]) / sz[0] - 0.5, 0.5 - Number(q[1]) / sz[1]];   // px (y hacia abajo) ⇒ x∈[−½,½], y hacia arriba
      const pts = arr.filter((q) => q && q.length >= 2 && isFinite(+q[0]) && isFinite(+q[1])).map(nrm);
      const semilla = !Array.isArray(j) && j.semilla ? nrm(j.semilla) : null;
      this.lista = { pts, semilla }; this.needReset = true;
    }).catch((e) => console.warn("particlesfractal: no pude leer `puntos` " + full + ": " + e));
  }
  /** reparte la lista sobre las células EN ORDEN DE NACIMIENTO: la semilla (célula 0) al punto `semilla` (oculta) y las que
   *  nacen después a los puntos ordenados por distancia a la semilla ⇒ las luces se encienden de la semilla hacia afuera.
   *  Las células sobrantes quedan sin lugar (a = 0) y no se dibujan. */
  private aplicarLista() {
    const key = this.listaUrl + "|" + this.N + "|" + (this.lista ? this.lista.pts.length : -1);
    if (!this.lista || key == this.tgtKey) return;
    this.tgtKey = key;
    const t = this.tgt, N2 = this.N * this.N, L = this.lista;
    t.fill(0);
    const s0 = L.semilla || L.pts[0] || [0, 0];
    const pts = L.pts.slice().sort((p, q) => Math.hypot(p[0] - s0[0], p[1] - s0[1]) - Math.hypot(q[0] - s0[0], q[1] - s0[1]));
    let r = 0;
    if (L.semilla) { t.set([L.semilla[0], L.semilla[1], 0, 0.5], this.orden[0] * 4); r = 1; }
    let n = 0;
    for (const p of pts) { if (r >= N2) break; t.set([p[0], p[1], 0, 1], this.orden[r++] * 4); n++; }
    if (n < pts.length) console.warn("particlesfractal: `puntos` trae " + pts.length + " puntos y la grilla " + N2 + " células ⇒ subí width");
    this.listaN = n;
    if (this.tgtTex) this.tgtTex.needsUpdate = true;
    this.U.uList.value = 1;
  }

  /** E13 v2 (3c): enciende la luz dibujada más cercana a (x, y) — px de la ventana del player — si está a menos de
   *  `radio` px: destella y queda dorada. Devuelve si encendió alguna (`probar`: sólo dice si hay una a tiro). Sólo con lista `puntos` (las luces de un dibujo). */
  public encenderCerca(x: number, y: number, radio = 70, probar = false): boolean {
    if (!this.luz || !this.pts || !this.pts.visible || !(this.U.uList.value > 0.5) || this.U.uAlpha.value <= 0) return false;
    const b = this.R.domElement.getBoundingClientRect(); x -= b.left; y -= b.top;
    let k = -1, best = radio;
    for (const it of this.pfLuces().items) { const d = Math.hypot(it.x - x, it.y - y); if (d <= best) { best = d; k = it.k; } }
    if (k < 0 || probar) return k >= 0;
    this.luz[k] = 2.6; this.luzAttr.needsUpdate = true;
    return true;
  }
  /** el destello baja hasta 1 (encendida) en ~1,5 s de reloj, también en pausa: lo pidió quien toca */
  private apagarDestello(dt: number) {
    if (!this.luz) return;
    for (let k = 0; k < this.luz.length; k++) if (this.luz[k] > 1) { this.luz[k] = Math.max(1, 1 + (this.luz[k] - 1) * Math.exp(-dt * 2.2) - 0.002); this.luzAttr.needsUpdate = true; }
  }

  private step(reset = false) {
    if (this.modo == "gpu") this.gpuStep(reset); else this.cpuStep(reset);
    if (reset) { this.pasos = 0; this.historia = []; return; }
    this.pasos++;
    if (this.debug) {
      const st = this.readState();
      const gen = st[0], last = this.historia[this.historia.length - 1];
      if (!last || last.gen != gen) {
        let vivas = 0; for (let k = 0; k < this.N * this.N; k++) if (st[k * 4 + 2] > 0.5) vivas++;
        this.historia.push({ gen, vivas, paso: this.pasos });
      }
    }
  }

  private readTex(rts: any[], cpu: Float32Array): Float32Array {
    if (this.modo != "gpu") return cpu;
    const out = new Float32Array(this.N * this.N * 4);
    this.R.readRenderTargetPixels(rts[this.ic], 0, 0, this.N, this.N, out);
    return out;
  }
  private readState() { return this.readTex(this.stateRT, this.cS); }
  private readMotion() { return this.readTex(this.motionRT, this.cM); }

  /** geometry_mode ⇒ "puntos" | "arbol" | "ambos" | "tela" | "tela_arbol" (ver el comentario del archivo: índice si hay
   *  `options`, código viejo del original si no) */
  public geomMode(): string {
    if (!this.has("geometry_mode")) return "ambos";
    const v = Math.round(this.num("geometry_mode", 2));
    const P: any = this.m_Config.m_ParamsByName["geometry_mode"], pd: any = P && P.m_ParamDefinition;
    const opts = "" + ((pd && pd.m_OptionsStr) || (P && P.m_XmlAttributes && P.m_XmlAttributes["options"]) || "");
    if (opts.trim()) {
      const o = opts.split(",").map((x) => x.trim().toLowerCase());
      const lb = v >= 0 && v < o.length ? o[v] : (v == 6 ? "árbol" : v == 3 ? "tela" : "");
      const lin = /l[ií]nea|[aá]rbol/.test(lb);
      if (/tela|malla|mesh|quad/.test(lb)) return lin ? "tela_arbol" : "tela";
      if (/punto/.test(lb) && lin) return "ambos";
      if (/punto/.test(lb)) return "puntos";
      if (lin) return "arbol";
      return ["puntos", "arbol", "ambos", "tela", "tela_arbol"][Math.max(0, Math.min(4, v))];
    }
    /* .cfg viejo: códigos del original — 0 POINTS · 3 QUADS (rsGeometryQuads = superficie) · 6 TREE · otro = puntos + líneas */
    return v == 0 ? "puntos" : v == 6 ? "arbol" : v == 3 ? "tela" : "ambos";
  }

  /** textura de un param TEXTURE, o null si no está en el .cfg / vale "default" / la imagen no cargó */
  /** memoria escalar: `texture_memoria` se escribe una vez por imagen y grilla; `escala_memoria` 0..1 = cuántas generaciones se leen */
  private memoIm: any = null; private memoMk = ""; private memoN = 0; private memoTex: any = null;
  private carpeta(): string { try { return (new URLSearchParams(window.location.search).get("mol") || "").replace(/[^\/]*$/, ""); } catch (e) { return ""; } }
  private oido: Oido | null = null; private oidoDe = ""; private callado = [0, 0, 0, 0, 0, 0, 0, 0];
  private gesto: Gesto | null = null;
  /** cuánto manda el gesto (−1..1); sin `gesto_memoria` no se escucha nada */
  private tocar(): number {
    const a = Math.max(-1, Math.min(1, this.num("gesto_memoria", 0))); if (!a) { if (this.gesto) { this.gesto.dispose(); this.gesto = null; } return 0; }
    if (!this.gesto) this.gesto = new Gesto(this.RM.m_Renderer.domElement); this.gesto.paso(this.num("gesto_radio", .15), this.num("gesto_demora", .4), this.num("gesto_recuerdo", 4)); return a;
  }
  /** el oído que declara `sonido_memoria`, o null */
  private elOido(): Oido | null {
    let n = ""; if (this.has("sonido_memoria")) try { n = ("" + this.m_Config.Text("sonido_memoria")).trim(); } catch (e) {}
    if (n == "default") n = "";
    if (n != this.oidoDe) { if (this.oido) this.oido.dispose(); this.oidoDe = n; this.oido = n ? new Oido(n, this.carpeta(), (t) => console.warn("particlesfractal: " + t)) : null; }
    if (this.oido) this.oido.pausa(this.num("alpha", 1) <= 0); return this.oido;
  }
  /** lo que oye un grupo: 0..1 por octava, subiendo de golpe y bajando de a poco. Sin sonido, todo en 0: el grupo está en calma */
  private oyendo = [0, 0, 0, 0, 0, 0, 0, 0];
  private oirGrupo(dt: number): number[] { const o = this.elOido(), L = o ? o.oir(this.num("sonido_ganancia", 0)) : null, si = L && o.estado == "escuchando", a = Math.max(0, Math.min(1, this.num("sonido_escala", 1))), V = this.oyendo; for (let k = 0; k < 8; k++) { const q = si ? a * L[k] : 0; V[k] = q > V[k] ? V[k] + (q - V[k]) * (1 - Math.exp(-dt * 30)) : V[k] + (q - V[k]) * (1 - Math.exp(-dt * 5)); } return V; }
  /** cuánto se calla cada escala según el sonido (todo 0 si la obra no declara sonido) */
  private escuchar(): number[] {
    const C = this.callado; if (!this.elOido()) { C.fill(0); return C; } const L = this.oido.oir(this.num("sonido_ganancia", 0)), a = Math.max(0, Math.min(1, this.num("sonido_escala", 1)));
    // sin sonido posible (negado, no abre) la imagen queda entera: la obra no se apaga
    for (let k = 0; k < 8; k++) C[k] = this.oido.estado == "negado" || this.oido.estado == "error" ? 0 : a * (1 - L[k]);
    return C;
  }
  /** la textura del video de `video_memoria`, o null si no hay, todavía no cargó o falló (avisa una vez) */
  private vid: any = null; private vidTx: any = null; private vidDe = "";
  private videoMemoria(): any {
    let n = ""; if (this.has("video_memoria")) try { n = ("" + this.m_Config.Text("video_memoria")).trim(); } catch (e) {}
    if (n == "default") n = "";
    if (n != this.vidDe) {
      if (this.vid) { this.vid.pause(); this.vid.removeAttribute("src"); this.vid.load(); this.vidTx.dispose(); this.vid = this.vidTx = null; }
      this.vidDe = n; if (!n) return null;
      const v: any = this.vid = document.createElement("video"); v.muted = true; v.loop = true; v.playsInline = true; v.preload = "auto"; v.crossOrigin = "anonymous"; v.setAttribute("playsinline", "");
      v.onerror = () => { if (this.vid === v) console.warn("particlesfractal: no pude abrir el video " + n); }; v.src = moCacheBust(/^(https?:)?\//.test(n) ? n : this.carpeta() + n);
      this.vidTx = new THREE.VideoTexture(v); this.vidTx.minFilter = this.vidTx.magFilter = THREE.LinearFilter; this.vidTx.generateMipmaps = false;
    }
    if (!this.vid) return null;
    if (this.num("alpha", 1) <= 0) { if (!this.vid.paused) this.vid.pause(); } else if (this.vid.paused) { const q = this.vid.play(); if (q && q.catch) q.catch(() => {}); }
    return this.vid.readyState >= 2 && this.vid.videoWidth ? this.vidTx : null;
  }
  private memoViva: MemoriaViva | null = null; private memoNo = false; private memoT = 0;
  private recordar(U: any, lU: any) {
    const tx = this.videoMemoria() || this.texParam("texture_memoria"), N = this.N, mueve = !!tx && /^(VIDEO|CANVAS)$/.test(tx.image.tagName || "") && this.modo == "gpu" && !this.memoNo; let g = -1;
    const im = tx && tx.image, iw = im ? im.videoWidth || im.width : 1, ih = im ? im.videoHeight || im.height : 1, marco = marcoDe(iw, ih, this.num("memoria_ajuste", 0) > .5, this.num("memoria_espejo", 0) > .5), mk = marco.join();
    if (this.memoViva && (!mueve || this.memoViva.N != N)) { this.memoViva.dispose(); this.memoViva = null; }
    if (mueve) {
      const R: any = this.RM.m_Renderer, now = performance.now(); if (!this.memoViva) { this.memoViva = MemoriaViva.crear(R, N); this.memoNo = !this.memoViva; }
      if (this.memoViva) this.memoViva.escribir(R, tx, Math.min(.1, (now - this.memoT) / 1000), this.num("recuerdo_grueso", 0), this.num("recuerdo_fino", 0), marco); this.memoT = now;
    }
    const viva = this.memoViva ? this.memoViva.tex : null, callar = this.escuchar(), ges = tx ? this.tocar() : 0;
    if (tx) {
      if (!viva && (this.memoIm !== tx.image || this.memoN != N || this.memoMk != mk)) {
        this.memoIm = tx.image; this.memoN = N; this.memoMk = mk; if (this.memoTex) { this.memoTex.dispose(); this.memoTex = null; }
        try {
          const cv = document.createElement("canvas"); cv.width = cv.height = N; const x = cv.getContext("2d"); if (tx.flipY !== false) { x.translate(0, N); x.scale(1, -1); }
          if (marco[0] < 0) { x.translate(N, 0); x.scale(-1, 1); }
          const cw = iw * Math.abs(marco[0]), ch = ih * marco[1]; x.imageSmoothingQuality = "high"; x.drawImage(tx.image, (iw - cw) / 2, (ih - ch) / 2, cw, ch, 0, 0, N, N);
          const t = new THREE.DataTexture(pfMemoria(x.getImageData(0, 0, N, N).data, N), N, N, THREE.RGBAFormat, THREE.FloatType); t.minFilter = t.magFilter = THREE.NearestFilter; t.needsUpdate = true; this.memoTex = t;
        } catch (e) { console.warn("particlesfractal: no pude escribir la memoria", e); }
      }
      if ((viva || this.memoTex) && this.modo == "gpu") g = Math.max(0, Math.min(1, this.num("escala_memoria", 1))) * this.K;
    }
    for (const q of [U, lU, this.tMat.uniforms]) if (q.uMemG) { q.tMemo.value = viva || this.memoTex; q.uMemG.value = g; q.uMemN.value = N; if (q.uMemA) q.uMemA.value = callar; if (q.uGes) { q.uGes.value = ges; q.uGesK.value = this.K; q.tGes.value = this.gesto ? this.gesto.tex : null; } }
  }
  private texParam(n: string): any {
    if (!this.has(n)) return null;
    const P: any = this.m_Config.m_ParamsByName[n];
    let txt = ""; try { txt = ("" + P.m_Values[Math.max(0, P.GetIndexValue())].m_List[0].m_Text).trim(); } catch (e) {}
    if (!txt || txt == "default") return null;
    try { const t: any = this.m_Config.Texture(n), tx = t && t._texture, im = tx && tx.image; return im && (im.videoWidth || im.width || 0) > 0 && (im.tagName != "VIDEO" || im.readyState >= 2) ? tx : null; } catch (e) { return null; }
  }
  /** píxeles de una textura (para el motor CPU y las mediciones): canal rojo 0..1, con el flipY de three (v=0 abajo) */
  private pix = new WeakMap<any, { w: number, h: number, d: Uint8ClampedArray }>();
  private texRed(tx: any, u: number, v: number): number {
    let c = this.pix.get(tx);
    if (!c) {
      try {
        const im = tx.image, cv = document.createElement("canvas"); cv.width = im.width; cv.height = im.height;
        const g = cv.getContext("2d"); g.drawImage(im, 0, 0); c = { w: im.width, h: im.height, d: g.getImageData(0, 0, im.width, im.height).data };
      } catch (e) { c = { w: 1, h: 1, d: new Uint8ClampedArray(4) }; }
      this.pix.set(tx, c);
    }
    const x = Math.min(c.w - 1, Math.floor(u * c.w)), y = Math.min(c.h - 1, Math.floor((tx.flipY === false ? v : 1 - v) * c.h));
    return c.d[(y * c.w + x) * 4] / 255;
  }
  private altTx: any = null;
  /** relieve (z) de la célula k: altitude_amp · rojo(texture_altitude en su uv de grilla) — lo mismo que suma el shader */
  private altZ(k: number): number {
    if (!this.altTx || !this.P.altAmp) return 0;
    const N = this.N; return this.P.altAmp * this.texAltLin(this.altTx, ((k % N) + 0.5) / N, (Math.floor(k / N) + 0.5) / N);
  }

  /** tela: generación de la retícula visible y cuántas de sus celdas tienen los 4 vértices vivos (lo que se dibuja) */
  private telaStats(st: Float32Array): { nivel: number, celdas: number, triangulos: number, reticula: string } {
    const N = this.N, gen = st[2] > 0.5 ? Math.min(Math.round(st[0]), this.K) : 0;
    const L = this.telaLv[gen - 1];
    if (!L) return { nivel: gen, celdas: 0, triangulos: 0, reticula: "-" };
    const al = (k: number) => st[k * 4 + 2] > 0.5;
    let c = 0;
    for (let r = 0; r < L.rows - 1; r++) for (let q = 0; q < L.cols - 1; q++) {
      const k = r * L.sy * N + q * L.sx;
      if (al(k) && al(k + L.sx) && al(k + L.sy * N) && al(k + L.sy * N + L.sx)) c++;
    }
    return { nivel: gen, celdas: c, triangulos: 2 * c, reticula: L.cols + "x" + L.rows };
  }

  /** para el test headless: vivas, generación de la semilla, vivas por generación de nacimiento, bbox del árbol */
  public pfStats(): any {
    if (!this.N) return null;
    const st = this.readState(), mo = this.readMotion(), N2 = this.N * this.N;
    const porGen = new Array(this.K + 1).fill(0);
    let vivas = 0, x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9, z0 = 1e9, z1 = -1e9;
    for (let k = 0; k < N2; k++) {
      if (st[k * 4 + 2] < 0.5) continue;
      vivas++; porGen[this.gene.gb[k]]++;
      const x = mo[k * 4], y = mo[k * 4 + 1], z = mo[k * 4 + 2];
      x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); z0 = Math.min(z0, z); z1 = Math.max(z1, z);
    }
    const r = (v: number) => +v.toFixed(4);
    let dS = 0, dM = 0;                                                    // distancia a su lugar de grilla (reposo)
    for (let k = 0; k < N2; k++) {
      if (st[k * 4 + 2] < 0.5) continue;
      const t = this.lugarCPU(k), dx = mo[k * 4] - t[0], dy = mo[k * 4 + 1] - t[1], dz = mo[k * 4 + 2] - t[2];
      const d = Math.sqrt(dx * dx + dy * dy + dz * dz); dS += d; dM = Math.max(dM, d);
    }
    return { modo: this.modo, N: this.N, K: this.K, pasos: this.pasos, genSemilla: st[0], vivas, porGen,
      bbox: vivas ? { ancho: r(x1 - x0), alto: r(y1 - y0), prof: r(z1 - z0) } : null, lineas: !!(this.lines && this.lines.visible),
      puntos: !!(this.pts && this.pts.visible), geometry_mode: this.geomMode(),
      tela: Object.assign({ visible: !!(this.tela && this.tela.visible) }, this.telaStats(st)),
      reposo: { valor: r(this.P.repo || 0), dMedio: vivas ? r(dS / vivas) : 0, dMax: r(dM), celda: r(1 / this.N) },
      medio: { altitud: !!this.altTx, altitude_amp: r(this.P.altAmp || 0), medium: !!(this.U.tMed && this.U.tMed.value), memoria: this.U && this.U.uMemG ? r(this.U.uMemG.value) : -1 },
      orbita: { activa: !!this.P.orbita, yaw: r(this.yaw), pitch: r(this.pitch), zoom: r(this.zoom), pan: [r(this.panX), r(this.panY)], angulo_z: r((this.P.angZ || 0) * 180 / Math.PI) } };
  }

  /** para el test headless (lista `puntos` + titila): cada partícula DIBUJADA con su posición en el lienzo (px CSS, origen
   *  arriba-izq), en la imagen de la lista (px de `size`, ida y vuelta por pos_x/pos_y/escala) y su brillo actual
   *  b = 1 − titila + titila·(½ + ½·sin(fase_acumulada + fase_i)) — la misma cuenta que DRAW_VS. */
  public pfLuces(): any {
    if (!this.N) return null;
    const st = this.readState(), mo = this.readMotion(), N2 = this.N * this.N, U = this.U, lst = U.uList.value > 0.5;
    const rs = new THREE.Vector2(); this.R.getSize(rs);
    const asp = rs.x / rs.y, e = U.uEsc.value * U.uForma.value, px = U.uPos.value.x, py = U.uPos.value.y;
    const items: any[] = [];
    for (let k = 0; k < N2; k++) {
      if (st[k * 4 + 2] < 0.5 || (lst && this.tgt[k * 4 + 3] < 0.75)) continue;
      const x = px + mo[k * 4] * e, y = py + mo[k * 4 + 1] * e;          // mundo (ortográfica: x ∈ [−½,½], y ∈ ±½/aspecto)
      const w = 0.5 + 0.5 * Math.sin(U.uTPh.value + this.fase[k]);
      items.push({ k, rango: this.rango[k], x: (x + 0.5) * rs.x, y: (0.5 - y * asp) * rs.y,
        u: (mo[k * 4] - this.tgtDX) / this.tgtW + 0.5, v: 0.5 - (mo[k * 4 + 1] - this.tgtDY) / this.tgtAsp, b: 1 - U.uTit.value + U.uTit.value * w,
        lugar: lst ? [this.tgt[k * 4] + 0.5, 0.5 - this.tgt[k * 4 + 1]] : null });
    }
    return { modo: this.modo, N: this.N, lista: lst ? this.listaN : 0, puntos: this.listaUrl, titila: U.uTit.value, glow: U.uGlow.value,
      fase: U.uTPh.value, lienzo: [rs.x, rs.y], visibles: items.length, items };
  }

  Draw(p_tempo: MO.moTempo, p_parentstate: MO.moEffectState = null): void {
    this.BeginDraw(p_tempo, p_parentstate);
    if (this.RM == undefined) return;
    const R: any = this.RM.m_Renderer;

    const suelta = !this.anotarse(); if (!suelta && !this.prendido) { this.lastT = 0; this.EndDraw(); return; }   // apagado por su escena: ni calcula ni dibuja
    const N = this.gridN();
    if (!this.Scene || N != this.N || (this.forceCPU && this.modo == "gpu")) this.setup(R, N);
    this.readParams();
    { const rs0 = new THREE.Vector2(); R.getSize(rs0); const P = rs0.y > 0 ? rs0.x / rs0.y : 1;   // como image: estira (y × 1/aspecto) o cubre
      const cub = this.has("ajuste") && this.num("ajuste", 0) > 0.5 && this.listaAsp > 0
        ? moCubrir(P, this.listaAsp, this.num("ancla_x", 0.5), this.num("ancla_y", 0.5)) : { w: 1, h: 1 / P, dx: 0, dy: 0 };
      this.tgtW = cub.w; this.tgtAsp = cub.h; this.tgtDX = cub.dx; this.tgtDY = cub.dy; }
    if (this.num("anual", 0) > .5) { this.porAnos(R); this.EndDraw(); return; }
    if (this.num("bandada", 0) > .5 && this.modo == "gpu") { this.bandear(R); this.EndDraw(); return; }
    if (this.num("organo", 0) > .5 && this.modo == "gpu") { this.organizar(R); this.EndDraw(); return; }
    if (this.num("tejido", 0) > .5 && this.modo == "gpu") { this.tejer(R); this.EndDraw(); return; }
    const pu = this.puntosTxt();
    if (pu != this.listaUrl) this.cargarLista(pu);
    this.aplicarLista();

    if (!suelta && this.esEspecie()) { if (this.modo == "gpu") this.criar(); this.EndDraw(); return; }

    // si el tiempo del efecto vuelve atrás (rewind / reinicio) ⇒ de nuevo a la semilla
    try { const d = Number((this as any).m_EffectState.tempo.Duration()); if (d < this.lastDur - 200) this.needReset = true; this.lastDur = d; } catch (e) {}

    // transporte del proyecto (círculo de tiempo): pausa ⇒ no avanza · stop ⇒ vuelve a la semilla y queda quieta · play ⇒ crece
    const tr = (window as any).moTransport || "play";
    if (tr == "stop" && !this.held) { this.needReset = true; this.held = true; }
    if (tr != "stop") this.held = false;
    if (this.needReset) { this.needReset = false; this.step(true); this.step(); this.acc = 0; this.anotado = -1; if (!suelta && !this.grupo && this.modo == "gpu") this.armarSuelo(); if (this.histRT) this.recordarPaso(); }
    const now = performance.now(), dt = this.lastT ? Math.min(0.25, (now - this.lastT) / 1000) : 1 / 60;
    this.lastT = now; this.apagarDestello(dt);
    if (tr == "play") { this.acc += dt * 60 * this.P.crece; this.tph += dt * this.P.titVel; }
    let n = Math.floor(this.acc); this.acc -= n; n = Math.min(n, 4);
    if (!suelta && !this.grupo && this.modo == "gpu") this.armarSuelo();
    for (let i = 0; i < n; i++) { if (this.histRT && this.anotado >= this.filas - 1) break; this.step(); if (this.histRT) this.recordarPaso(); }   // con el recorrido completo ya no hace falta simular: queda en la memoria
    if (!suelta) { if (this.modo == "gpu") this.enEscena(); this.EndDraw(); return; }   // la dibuja la escena, con su cámara

    // ---- render
    const U = this.U, lU = this.lMat.uniforms;
    const forma = Math.max(0, Math.min(1, this.num("forma", 1)));
    const vz = moVisDe(this);   /* E9: multiplicador del árbol visual (null = igual que siempre) */
    const alpha = Math.max(0, Math.min(1, this.num("alpha", 1) * (vz ? vz.a : 1)));
    const rgb0: any = this.m_Config.EvalColor("color");
    const rgb: any = vz ? { r: rgb0.r * vz.r, g: rgb0.g * vz.g, b: rgb0.b * vz.b } : rgb0;
    U.uPos.value.set(this.num("pos_x", 0), this.num("pos_y", -0.25)); U.uEsc.value = this.num("escala", 1);
    U.uForma.value = forma; U.uDisp.value = this.num("dispersion", 0.25); U.uSize.value = Math.max(0.5, this.num("tamano", 4));
    // tamano_rel > 0: diámetro como fracción del ANCHO del lienzo × escala (sigue al lienzo y a la capa, como un nodo dibujado)
    const tRel = this.num("tamano_rel", 0);
    if (tRel > 0) { const cw = (R.domElement && R.domElement.width) || 1280; U.uSize.value = Math.max(0.5, tRel * cw * U.uEsc.value * this.tgtW); }   // × ancho del cuadro (cubrir: la capa es más ancha que el lienzo)
    U.uColor.value.setRGB(rgb.r, rgb.g, rgb.b); U.uAlpha.value = alpha;
    U.uTit.value = this.P.tit; U.uTPh.value = this.tph % (Math.PI * 2000); U.uGlow.value = this.P.glow;
    const altTx = this.texParam("texture_altitude"), medTx = this.texParam("texture_medium");
    this.altTx = altTx; U.tAlt.value = altTx; U.uAltAmp.value = altTx ? this.P.altAmp : 0;
    U.tMed.value = medTx; U.uMedAmt.value = medTx ? 1 : 0;
    this.recordar(U, lU);
    if (this.num("altitude_rg", 0) > 0.5) { U.uAltR.value = 65280 / 65535; U.uAltG.value = 255 / 65535; } else { U.uAltR.value = 1; U.uAltG.value = 0; }
    { const az = this.num("luz_azimut", 57.5) * Math.PI / 180, al = this.num("luz_altura", 49) * Math.PI / 180;
      U.uLuz.value.set(Math.cos(al) * Math.cos(az), Math.cos(al) * Math.sin(az), Math.sin(al));
      U.uLuzMundo.value = this.num("luz_mundo", 0) > 0.5 ? 1 : 0; U.uAmb.value = Math.max(0, Math.min(1, this.num("luz_ambiente", 0.3)));
      U.uSpec.value = Math.max(0, this.num("luz_especular", 0)); U.uShin.value = Math.max(1, this.num("luz_brillo", 32)); U.uRim.value = Math.max(0, this.num("luz_borde", 0.35)); }
    lU.uAlpha.value = alpha * Math.max(0, Math.min(1, this.num("lineas", 1))) * forma;
    const gm = this.geomMode(), esTela = gm == "tela" || gm == "tela_arbol", tU = this.tMat.uniforms;
    tU.uAlpha.value = alpha * Math.max(0, Math.min(1, this.num("tela", 0.55)));
    this.tela.visible = esTela && tU.uAlpha.value > 0.001;
    // teselacion / baldosas (8-dic): con teselacion 1 y tiles 1×1 la tela es la de siempre (L08/L09 no cambian)
    const teT = Math.max(1, Math.min(16, Math.round(this.num("teselacion", 1))));
    const tlx = Math.max(1, Math.round(this.num("tiles_x", 1))), tly = Math.max(1, Math.round(this.num("tiles_y", 1)));
    const rec = this.recorte(), recorta = rec[0] > 0 || rec[1] > 0 || rec[2] < 1 || rec[3] < 1;
    const usaTese = this.modo == "gpu" && this.tela.visible && (teT > 1 || tlx * tly > 1 || recorta);
    if (usaTese) {
      const Lk = this.telaLv[this.K - 1], cap = Lk ? Math.floor(Math.sqrt(2.5e6 / (4 * Math.max(1, (Lk.cols - 1) * (Lk.rows - 1))))) : 1;
      const T = Math.max(1, Math.min(teT, cap));
      if (!this.tese || this.teseT != T) this.buildTese(T);
    }
    if (this.tese) {
      this.tese.visible = usaTese;
      const eu = this.tese.material.uniforms; eu.uTx.value = tlx; eu.uTy.value = tly; eu.uGap.value = Math.max(0, this.num("tiles_gap", 0));
      eu.uRec.value.set(rec[0], rec[1], rec[2], rec[3]); const b0 = eu.uBox0.value;
      eu.uBox.value.set(Math.max(b0.x, rec[0]), Math.max(b0.y, rec[1]), Math.min(b0.z, rec[2]), Math.min(b0.w, rec[3]));
    }
    tU.uHideK.value = usaTese && this.tese ? 1 : 0;
    this.lines.visible = gm != "puntos" && gm != "tela" && lU.uAlpha.value > 0.001;
    // tela: antes de la 2ª división no hay celdas (retícula 2×1) ⇒ se ve la semilla como punto para que la capa no quede vacía
    if (esTela) this.pts.visible = !this.tela.visible || this.pasos < 2 * (this.P.period || 1) + 1;
    else this.pts.visible = gm != "arbol" || !this.lines.visible;
    const add = [1, 5].indexOf(Math.round(this.num("blending", 0))) >= 0;
    for (const m of [this.pMat, this.lMat]) m.blending = add ? THREE.AdditiveBlending : THREE.NormalBlending;
    // la tela SIEMPRE con mezcla normal + depth: aditiva sobre una piel plegada (miles de capas casi coplanares) quema a blanco
    // y se pierde la forma (medido en L08, blending=1); así se ve la capa de adelante sombreada y, semitransparente, lo de atrás.
    this.tMat.blending = THREE.NormalBlending;

    if (this.modo == "gpu") {
      U.tMotion.value = this.motionRT[this.ic].texture; U.tState.value = this.stateRT[this.ic].texture;
    } else this.fillCPU();

    if (this.Camera == undefined) this.Camera = new MO.moCamera3D();
    const rs: MO.moVector2 = new MO.moVector2();
    this.RM.m_Renderer.getSize(rs);
    this.drawT = now;
    if (this.tela.visible) { try { R.clearDepth(); } catch (e) {} }   // la tela usa depth propio (ver TELA_FS): no heredar el de otras capas
    if (this.P.orbita) {
      this.bindOrbit(R);
      this.orbitFrame(rs.width, rs.height, dt);
      this.RM.Render(this.Scene, this.pCam);
    } else {
      this.orbG.rotation.set(0, 0, 0); this.orbG.position.set(0, 0, 0); this.pivG.position.set(0, 0, 0);
      this.GL.SetDefaultOrthographicView(rs.width, rs.height);
      this.Camera.projectionMatrix = this.GL.GetProjectionMatrix();
      this.RM.Render(this.Scene, this.Camera);
    }
    this.EndDraw();
  }

  // ---------------------------------------------------------------- TEJIDO (particlesfractal-tejido.ts): una célula que se vuelve tela, tubo y animal
  public tejido: Tejido = null; /** varios a la vez, y se elige (`criar`) */ public crianza: Crianza = null;
  private numeros(n: string): number[] { return this.texto(n).split(/[ ,;]+/).map(Number).filter((x) => isFinite(x) && x !== 0); }
  private nuevaCrianza(R: any): Crianza {
    const C = new Crianza(R), N: { [k: string]: string } = { largo: "brote_largo", grueso: "brote_grueso" }; C.editando = () => { const w = window as any; return !!((w.moNotes && w.moNotes.editMode) || (w.moTouchEdit && w.moTouchEdit.enabled)); };
    C.guardar = (codigo, cuerpo) => { const q: { [k: string]: string } = { codigo }; for (const k of Object.keys(cuerpo)) q[N[k] || k] = "" + +cuerpo[k].toFixed(4); return this.dejar(q, "dejar el elegido"); }; return C;
  }
  /** escribe parámetros como lo hace el editor: se deshace, no toca otros presets y va al borrador */
  private dejar(q: { [k: string]: string }, que: string): boolean {
    const H = (window as any).moHistory, cfg: any = this.m_Config; try { if (H) H.record(this, que); for (const k of Object.keys(q)) { const P = cfg.GetParam(cfg.GetParamIndex(k)); if (!P) return false; const a = Math.max(0, P.GetIndexValue()), i = cfg.ForkForEdit ? cfg.ForkForEdit(P) : a; P.m_Values[i].m_List[0].SetVal(q[k]); (this as any).ResolveValue(P, i); } return true; } catch (e) { console.warn("crianza:", e); return false; }
  }
  /** `guion`: la pieza se cuenta sola. Cada tramo: segundos, momento de/a, gira de/a, escala de/a; separados por «;». Al final vuelve a empezar */
  private guionT = 0;
  private guion(dt: number, para: boolean): { [k: string]: number } | null {
    const L = this.texto("guion").split(";").map((x: string) => x.trim().split(/\s+/).map(Number)).filter((q: number[]) => q.length == 7 && q.every(isFinite) && q[0] > 0); if (!L.length) return null;
    const total = L.reduce((a: number, q: number[]) => a + q[0], 0); if (para || this.needReset) this.guionT = 0; else this.guionT = (this.guionT + dt) % total; let t = this.guionT, i = 0; while (i < L.length - 1 && t >= L[i][0]) t -= L[i++][0];
    const q = L[i], x = Math.min(1, t / q[0]), e = x * x * (3 - 2 * x); return { momento: q[1] + (q[2] - q[1]) * x, gira: q[3] + (q[4] - q[3]) * x, escala: q[5] + (q[6] - q[5]) * e };
  }
  /** un árbol que crece por años y lee su contexto (arbol-anual.ts la regla, particlesfractal-anual.ts el dibujo) */ public anual: Anual = null; /** el mismo árbol al lado: sin leer nada (`al_lado` 1) o donde no sopla (`al_lado` 2) */ public anualCiego: Anual = null;
  private porAnos(R: any) {
    const n = (k: string, d: number) => this.num(k, d), c: any = this.m_Config.EvalColor("color"), tr = (window as any).moTransport || "play", now = performance.now(), dt = this.lastT ? Math.min(.1, (now - this.lastT) / 1000) : 1 / 60, rs = new THREE.Vector2(); this.lastT = now; this.drawT = now; R.getDrawingBufferSize(rs); if (this.P.orbita) this.bindOrbit(R); const A = this.anual || (this.anual = new Anual()), nuevo = this.needReset; this.needReset = false;
    const q: any = { semilla: Math.round(n("semilla", 7)), media: n("clima_media", 12), amplitud: n("clima_cambia", 10), frio: Math.max(0, n("pide_frio", 50)), lee: n("lee_contexto", 1) > .5, pared: n("pared", 0) > .5, corta: Math.max(0, n("corta_punta", 0)), anos: Math.max(.1, Math.min(40, n("anos", 14))), dura: Math.max(.3, n("ano_dura", 4)), hoja: Math.max(0, n("hoja_talle", .2)), viento: Math.max(0, Math.min(3, n("viento", 0))), /* el que LEE al crecer; `viento` sólo lo mueve */ sopla: Math.max(-3, Math.min(3, n("lee_viento", 0))), repite: n("repite", 1) > .5, maximo: Math.max(50, Math.min(30000, n("maximo", 900))), momento: tr == "stop" ? 0 : n("momento", -1), codigo: { recuerda: Math.max(0, Math.min(1, n("recuerda", .5))) }, color: [c.r, c.g, c.b], alpha: Math.max(0, Math.min(1, n("alpha", 1))), nuevo }, d = tr == "play" ? dt : 0, v = { gx: n("inclina", 0) - this.pitch, gy: n("gira", 0) + this.yaw, zoom: this.zoom * n("escala", 1), x: n("pos_x", 0) + this.panX, y: n("pos_y", 0) + this.panY }; A.cuadro(q, d); try { R.clearDepth(); } catch (e) {}
    if (n("al_lado", 0) < .5) { if (this.anualCiego) { this.anualCiego.soltar(); this.anualCiego = null; } A.vestir(rs.x, rs.y, v); this.RM.Render(A.Scene, A.cam); return; }
    const B = this.anualCiego || (this.anualCiego = new Anual()); if (q.momento < 0) q.momento = A.t; if (n("al_lado", 0) > 1.5) { q.sopla = 0; q.viento = 0; } else q.lee = !q.lee; B.cuadro(q, d); const a = A.talla(), b = B.talla(), s = (a[1] + b[1]) * .55 + .3, al = Math.max(a[0], b[0]), an = (a[1] + b[1]) * 1.05 + .3; A.vestir(rs.x, rs.y, v, -s, al, an); this.RM.Render(A.Scene, A.cam); B.vestir(rs.x, rs.y, v, s, al, an); this.RM.Render(B.Scene, B.cam);
  }
  /** la mano, el mouse o el dedo sobre el grupo (`mano` = con cuánta fuerza, 0 = no; `mano_radio` = hasta dónde, en anchos) */ private mano: Mano = null;
  /** un grupo que se mueve junto (particlesfractal-bandada.ts) */ public bando: Bandada | Bandada3 = null;
  private bandear(R: any) {
    const n = (k: string, d: number) => this.num(k, d), pos = (k: string, d: number) => Math.max(0, n(k, d)), c: any = this.m_Config.EvalColor("color"), tr = (window as any).moTransport || "play", now = performance.now(), dt = this.lastT ? Math.min(.1, (now - this.lastT) / 1000) : 1 / 60, rs = new THREE.Vector2(); this.lastT = now; this.drawT = now; R.getDrawingBufferSize(rs); if (this.P.orbita) this.bindOrbit(R);
    const vol = n("volumen", 0) > .5, ve = Math.round(Math.max(0, Math.min(vol ? 7 : 6, n("vestido", 0)))); if (this.bando && this.bando instanceof Bandada3 != vol) { this.bando.soltar(); this.bando = null; } const B: Bandada | Bandada3 = this.bando || (this.bando = vol ? new Bandada3(R) : new Bandada(R)), nuevo = this.needReset; this.needReset = false;
    const fm = Math.max(0, n("mano", 0)), ma = fm > 0 ? (this.mano || (this.mano = new Mano(R.domElement))).cuadro(dt, B.cam, B.giro, !vol) : [0, 0, 0, 0];
    B.cuadro({ pasea: Math.max(0, Math.min(1, n("pasea", 0))), mano: [ma[0], ma[1], ma[2], ma[3] * fm, Math.max(.02, n("mano_radio", .3)) * Math.max(12, n("espacio", 96))], cuantos: Math.max(1, Math.min(65536, Math.round(n("cuantos", 1500)))), espacio: Math.max(12, Math.min(600, n("espacio", 96))), cerca: Math.max(.3, n("cerca", 1.3)), lejos: Math.max(.5, n("lejos", 5)), separar: pos("separar", 1), alinear: pos("alinear", 1), juntar: pos("juntar", .5), deambula: pos("deambula", .6), giro: pos("giro", 4), lento: pos("lento", 2), rapido: Math.max(.01, n("rapido", 6)), rumbo: [n("rumbo_x", 0), n("rumbo_y", 0), n("rumbo_fuerza", 0), n("rumbo_z", 0)], volumen: Math.min(600, n("volumen", 0)), horizontal: Math.max(0, Math.min(1, n("horizontal", 0))), bate: pos("bate", 3), oye: this.oirGrupo(dt), late: pos("sonido_late", 0), rastro: pos("rastro", 0), dura: Math.max(1, n("rastro_dura", 20)), antena: Math.max(.5, n("antena", 3)), veRastro: Math.max(0, Math.min(1, n("ve_rastro", 1))), nido: [n("nido_x", 0), n("nido_y", 0), Math.max(.5, n("nido_radio", 3))], comida: this.texto("comida").split(";").map((x: string) => x.trim().split(/\s+/).map(Number)).filter((q: number[]) => q.length == 3 && q.every(isFinite) && q[2] > 0).slice(0, 4), rinde: pos("comida_rinde", 0), vida: pos("reserva", 0), cria: pos("cria", 0), empiezan: Math.round(pos("empiezan", 0)), vive: !vol && (n("reserva", 0) > 0 || n("cria", 0) > 0 || /\b(criar|gastar)\b/.test(this.texto("codigo"))), vuelve: pos("comida_vuelve", 0), obstaculos: vol ? [] : this.texto("obstaculos").split(";").map((x: string) => x.trim().split(/\s+/).map(Number)).filter((q: number[]) => q.length == 3 && q.every(isFinite) && q[2] > 0).slice(0, 6), cuerpo: pos("cuerpo", 1.2), veRumbo: Math.max(0, Math.min(1, n("ve_rumbo", 0))), enlazar: Math.max(0, Math.min(1, n("enlazar", 0))), tramo: Math.max(.05, n("enlace_largo", 1)), nace: n("nace", 0) > .5 ? 1 : 0, vestido: vol || ve == 6 ? ve : Math.min(4, ve), crece: pos("cuerpo_crece", 12), cuerpoVaria: Math.max(0, Math.min(1, n("cuerpo_varia", 0))), zancada: pos("zancada", .8), organismo: ve == 6 && !vol ? { semilla: Math.round(n("semilla", 7)), ciclos: 16, maximo: 900, alarga: .72, lugar: 7, codigo: this.texto("codigo_cuerpo").trim(), muta: 0, junta: Math.max(1, n("junta", 5.2)), ve: 0, capas: 3, pasadas: 140, dura: 1, pares: [], abre: n("abre", 112), largo: Math.max(.1, n("brote_largo", 14)), grueso: n("brote_grueso", .75), cae: n("cae", .95), anda: n("anda", .3), sangre: 1, vaso: 0, recuerdo: 0, apuro: 0, linaje: 0, nervio: .998, talles: this.numeros("talles"), onda: n("onda", .16), alpha: 1, colores: [[c.r, c.g, c.b], [.965, .804, .502], [.910, .549, .478]] } : null, vestidoLargo: pos("vestido_largo", 2.5), vestidoAncho: pos("vestido_ancho", .5), condicionamiento: Math.max(0, Math.min(1, n("condicionamiento", 1))), veCaracter: Math.max(0, Math.min(1, n("ve_caracter", 0))), codigo: this.texto("codigo").trim(), muta: Math.max(0, n("muta", 0)), semilla: Math.round(n("semilla", 7)), momento: tr == "stop" ? 0 : n("momento", -1), alpha: Math.max(0, Math.min(1, n("alpha", 1))), color: [c.r, c.g, c.b], nuevo }, tr == "play" ? dt : 0);
    B.vestir(rs.x, rs.y, { gx: n("inclina", 0) - this.pitch, gy: n("gira", 0) + this.yaw, zoom: this.zoom * n("escala", 1), x: n("pos_x", 0) + this.panX, y: n("pos_y", 0) + this.panY }); try { R.clearDepth(); } catch (e) {} this.RM.Render(B.Scene, B.cam);
  }
  /** un órgano solo, con los cuatro elementos adentro (particlesfractal-organo.ts) */ public organo: Organo = null; /** lo que explica, escrito al lado (`explica` 1) */ public dicho: TextoOrgano = null;
  private organizar(R: any) {
    const n = (k: string, d: number) => this.num(k, d), tr = (window as any).moTransport || "play", now = performance.now(), dt = this.lastT ? Math.min(.1, (now - this.lastT) / 1000) : 1 / 60, rs = new THREE.Vector2(); this.lastT = now; this.drawT = now; R.getDrawingBufferSize(rs); if (this.P.orbita) this.bindOrbit(R);
    const pata = n("elemento", 0) > 3.5; if (this.organo && this.organo.pata != pata) { this.organo.soltar(); this.organo = null; } const O = this.organo || (this.organo = new Organo(R, pata)), nuevo = this.needReset; this.needReset = false; O.cuadro({ semilla: Math.round(n("semilla", 7)), elemento: n("elemento", 0), corte: n("corte", 1), mezcla: n("mezcla", 1), rompe: Math.max(0, n("rompe", 0)), aviso: Math.max(0, n("aviso", 0)), latido: Math.max(0, n("latido", 0)), lamina: n("lamina", 1) > .5 ? 1 : 0, momento: tr == "stop" ? 0 : n("momento", -1), alpha: Math.max(0, Math.min(1, n("alpha", 1))), nuevo, porPartes: ADENTRO /* abierta dentro del Forest: armarla de una trababa el casco (FCA, 30-dic: más de un segundo quieto al abrir una pieza) */ }, tr == "play" ? dt : 0);
    const ex = n("explica", 0) > .5; let co = { x: 0, y: 0, k: 1 }; if (ex) { const T = this.dicho || (this.dicho = new TextoOrgano()), c = O.contar(); if (c) T.poner(cualEs(n("elemento", 0), n("lamina", 1)), c, Math.round(c[0] + c[1] + c[2] + c[3]), n("aviso", 0) > 0, n("latido", 0) > 0); co = T.enPantalla(rs.x, rs.y); }
    O.vestir(rs.x, rs.y, { gx: n("inclina", .3) + this.pitch, gy: n("gira", .3) + this.yaw, zoom: this.zoom * n("escala", 1) * co.k, x: n("pos_x", 0) + this.panX + co.x, y: n("pos_y", 0) + this.panY + co.y }); try { R.clearDepth(); } catch (e) {} this.RM.Render(O.Scene, O.cam); if (ex) this.dicho.dibujar((E, C) => this.RM.Render(E, C));
  }
  private tejer(R: any) {
    let gu: { [k: string]: number } | null = null; const n = (k: string, d: number) => gu && k in gu ? gu[k] : this.num(k, d), c: any = this.m_Config.EvalColor("color"), tr = (window as any).moTransport || "play", now = performance.now(), dt = this.lastT ? Math.min(.1, (now - this.lastT) / 1000) : 1 / 60; this.lastT = now;
    try { const d = Number((this as any).m_EffectState.tempo.Duration()); if (d < this.lastDur - 200) this.needReset = true; this.lastDur = d; } catch (e) {}
    gu = this.guion(tr == "play" ? dt : 0, tr == "stop"); const p = { semilla: Math.round(n("semilla", 7)), ciclos: Math.max(1, Math.round(n("ciclos", 16))), maximo: Math.max(1, Math.min(65536, Math.round(n("maximo", 900)))), alarga: n("alarga", .72), lugar: n("lugar", 7), codigo: this.texto("codigo").trim(), muta: n("muta", 0), junta: Math.max(1, n("junta", 21)), ve: Math.max(0, Math.min(1, n("ve_sustancia", .8))), capas: 3, pasadas: Math.max(20, Math.round(n("pasadas", 140))), dura: n("ciclo_dura", 1), momento: tr == "stop" ? 0 : n("momento", -1), repite: n("repite", 1) > .5,
      pares: this.numeros("pares"), abre: n("abre", 62), largo: Math.max(.1, n("brote_largo", 9)), grueso: n("brote_grueso", 1.9), cae: n("cae", .8), anda: n("anda", .32), sangre: Math.max(0, Math.min(1, n("sangre", 1))), vaso: Math.max(0, n("vaso_cuesta", 0)), recuerdo: Math.max(0, Math.min(1, n("recuerdo", 0))), apuro: Math.max(0, n("apuro", 0)), linaje: Math.max(0, Math.min(1, n("linaje", 0))), nervio: Math.max(0, Math.min(1, n("nervio", .998))), talles: this.numeros("talles"), onda: n("onda", .16), alpha: Math.max(0, Math.min(1, n("alpha", 1))), colores: [[c.r, c.g, c.b], [.965, .804, .502], [.910, .549, .478]] };
    const criar = Math.max(0, Math.min(16, Math.round(n("criar", 0)))), rs = new THREE.Vector2(), v = () => ({ gx: n("inclina", .45) - this.pitch, gy: n("gira", .5) + this.yaw, zoom: this.zoom * n("escala", 1), x: n("pos_x", 0) + this.panX, y: n("pos_y", 0) + this.panY });
    this.drawT = now; R.getDrawingBufferSize(rs); if (this.P.orbita) this.bindOrbit(R); if (!this.drag && (this.vYaw || this.vPitch)) { this.yaw += this.vYaw * dt; this.pitch += this.vPitch * dt; const f = Math.pow(.04, dt); this.vYaw *= f; this.vPitch *= f; if (Math.abs(this.vYaw) + Math.abs(this.vPitch) < .01) this.vYaw = this.vPitch = 0; }
    if (criar > 1) {   // cada uno en su pedazo del lienzo
      const C = this.crianza || (this.crianza = this.nuevaCrianza(R)), rt = (this.RM as any).m_RendererTarget; if (rt) rs.set(rt.width, rt.height); this.needReset = false; C.cuadro(p, criar, Math.max(0, n("cambio", 1)), tr == "play" ? dt : 0); try { R.setRenderTarget(rt); R.clearDepth(); } catch (e) {}
      const o = rt ? [rt.viewport.clone(), rt.scissor.clone(), rt.scissorTest] : null; C.dibujar(rs.x, rs.y, dt, v(), (T, x, y, w, h) => { if (rt) { rt.viewport.set(x, y, w, h); rt.scissor.set(x, y, w, h); rt.scissorTest = true; } else { const k = R.getPixelRatio(); R.setViewport(x / k, y / k, w / k, h / k); } this.RM.Render(T.Scene, T.cam); });
      if (rt) { rt.viewport.copy(o[0]); rt.scissor.copy(o[1]); rt.scissorTest = o[2]; } else { const k = R.getPixelRatio(); R.setViewport(0, 0, rs.x / k, rs.y / k); } return;
    }
    const T = this.tejido || (this.tejido = new Tejido(R)); if (this.needReset) { this.needReset = false; T.t = 1e9; if (p.momento < 0) p.repite = true; } T.cuadro(p, tr == "play" ? dt : 0);
    T.vestir(rs.x, rs.y, dt, v()); try { R.clearDepth(); } catch (e) {} this.RM.Render(T.Scene, T.cam);
  }

  /** fallback CPU: copia (x, y, viva) a los atributos de puntos y líneas */
  private fillCPU() {
    const N = this.N, N2 = N * N, S = this.cS, Mo = this.cM, g = this.gene;
    const pa = this.pts.geometry.attributes.aMot, la = this.lines.geometry.attributes.aMot;
    const p = pa.array as Float32Array, l = la.array as Float32Array;
    const lst = this.U.uList.value > 0.5, tgl = this.tgt;
    for (let k = 0; k < N2; k++) { p.set([Mo[k * 4], Mo[k * 4 + 1], Mo[k * 4 + 2] + this.altZ(k), S[k * 4 + 2] > 0.5 && (!lst || tgl[k * 4 + 3] > 0.75) ? 1 : 0], k * 4); }
    for (let k = 1, v = 0; k < N2; k++, v += 2) {
      const f = g.fj[k] * N + g.fi[k], alive = p[k * 4 + 3];
      l.set([p[k * 4], p[k * 4 + 1], p[k * 4 + 2], alive, p[f * 4], p[f * 4 + 1], p[f * 4 + 2], alive], v * 4);
    }
    pa.needsUpdate = true; la.needsUpdate = true;
    // tela: posición + viva por vértice, y la normal (diferencias con los vecinos de retícula) sólo en la retícula visible
    const tg = this.tela.geometry, ta = tg.attributes.aMot, tn = tg.attributes.aNrm;
    const tm = ta.array as Float32Array, nr = tn.array as Float32Array, cell = this.telaCell;
    const gen = S[2] > 0.5 ? Math.min(Math.round(S[0]), this.K) : 0;
    this.tMat.uniforms.uGen.value = gen;
    const L = this.telaLv[gen - 1];
    if (L) {
      const P = (k: number, c: number) => p[k * 4 + c];                  // posición + relieve (ya en los atributos de puntos)
      for (let r = 0; r < L.rows; r++) for (let q = 0; q < L.cols; q++) {
        const v = L.base + r * L.cols + q, k = cell[v];
        const kx1 = q + 1 < L.cols ? k + L.sx : k, kx0 = q > 0 ? k - L.sx : k;
        const ky1 = r + 1 < L.rows ? k + L.sy * N : k, ky0 = r > 0 ? k - L.sy * N : k;
        const ax = P(kx1, 0) - P(kx0, 0), ay = P(kx1, 1) - P(kx0, 1), az = P(kx1, 2) - P(kx0, 2);
        const bx = P(ky1, 0) - P(ky0, 0), by = P(ky1, 1) - P(ky0, 1), bz = P(ky1, 2) - P(ky0, 2);
        tm[v * 4] = P(k, 0); tm[v * 4 + 1] = P(k, 1); tm[v * 4 + 2] = P(k, 2); tm[v * 4 + 3] = S[k * 4 + 2] > 0.5 ? 1 : 0;
        nr[v * 3] = ay * bz - az * by; nr[v * 3 + 1] = az * bx - ax * bz; nr[v * 3 + 2] = ax * by - ay * bx;
      }
      ta.needsUpdate = true; tn.needsUpdate = true;
    }
  }

  // ---------------------------------------------------------------- órbita (param `orbita` = 1)
  public yaw = 0; public pitch = 0; public zoom = 1; public panX = 0; public panY = 0;
  private ptrs: { [id: number]: { x: number, y: number, x0: number, y0: number, t0: number } } = {};
  private pinch: { d0: number, z0: number, mx: number, my: number, px: number, py: number } = null;
  private lastTap = 0;
  private vYaw = 0; private vPitch = 0; private drag: { id: number, x: number, y: number, t: number } = null;
  private orbG: any; private pivG: any; private pCam: any; private orbBound = false; private drawT = 0;
  private piv = new THREE.Vector3(); private pivTgt = new THREE.Vector3(); private pivOk = false; private pivT = 0;

  /** ¿el gesto es para la órbita? activa, dibujada hace poco, fuera de modo Edit y sobre el lienzo (no sobre la interfaz) */
  private orbitWants(e: any): boolean {
    if (!this.P.orbita || performance.now() - this.drawT > 500) return false;
    const te = (window as any).moTouchEdit; if (te && te.enabled) return false;
    const t = e.target as HTMLElement;
    return !!t && (t === (this.R && this.R.domElement) || t.tagName == "CANVAS" || t.id == "moCanvas" || t.id == "moConnect");
  }

  private bindOrbit(R: any) {
    if (this.orbBound) return;
    this.orbBound = true;
    try { (R.domElement as HTMLElement).style.touchAction = "none"; } catch (x) { }
    const ids = () => Object.keys(this.ptrs).map(Number);
    const pinchStart = () => {
      const [a, b] = ids().map((i) => this.ptrs[i]);
      this.pinch = { d0: Math.max(10, Math.hypot(a.x - b.x, a.y - b.y)), z0: this.zoom, mx: (a.x + b.x) / 2, my: (a.y + b.y) / 2, px: this.panX, py: this.panY };
      this.drag = null; this.vYaw = this.vPitch = 0;                    // el pellizco corta la rotación de 1 dedo
    };
    window.addEventListener("pointerdown", (e: PointerEvent) => {
      if (e.pointerType != "mouse" && (this.P.orbita && performance.now() - this.drawT <= 500) && this.orbitWantsTouch(e)) {
        this.ptrs[e.pointerId] = { x: e.clientX, y: e.clientY, x0: e.clientX, y0: e.clientY, t0: performance.now() };
        if (ids().length == 2) { pinchStart(); if (e.cancelable) e.preventDefault(); return; }
        if (ids().length > 2) return;
      }
      if (this.pinch) return;
      const guia = this.mano && this.num("mano", 0) > 0; if (guia ? !(e.pointerType == "mouse" && (e.button == 2 || e.button == 0 && e.shiftKey)) : e.button !== 0) return; if (!this.orbitWants(e)) return;   // con la mano sobre el grupo, un dedo lo guía; se gira con el botón derecho o con Mayúsculas
      this.drag = { id: e.pointerId, x: e.clientX, y: e.clientY, t: performance.now() }; this.vYaw = this.vPitch = 0;
    });
    window.addEventListener("pointermove", (e: PointerEvent) => {
      const q = this.ptrs[e.pointerId]; if (q) { q.x = e.clientX; q.y = e.clientY; }
      if (this.pinch && q && ids().length == 2) {
        const [a, b] = ids().map((i) => this.ptrs[i]), P = this.pinch;
        this.zoom = Math.max(0.25, Math.min(8, P.z0 * Math.hypot(a.x - b.x, a.y - b.y) / P.d0));
        const W = Math.max(1, (R.domElement as HTMLElement).clientWidth || window.innerWidth);   // 1 unidad de mundo = el ancho a zoom 1
        this.panX = P.px - ((a.x + b.x) / 2 - P.mx) / (W * this.zoom);
        this.panY = P.py + ((a.y + b.y) / 2 - P.my) / (W * this.zoom);
        if (e.cancelable) e.preventDefault();
        return;
      }
      const d = this.drag; if (!d || e.pointerId !== d.id) return;
      const now = performance.now(), dx = e.clientX - d.x, dy = e.clientY - d.y, k = 0.008;
      this.yaw += dx * k; this.pitch = Math.max(-1.55, Math.min(1.55, this.pitch + dy * k));
      const dts = Math.max(1, now - d.t) / 1000;
      this.vYaw = dx * k / dts; this.vPitch = dy * k / dts;          // rad/s para la inercia
      d.x = e.clientX; d.y = e.clientY; d.t = now;
    });
    const up = (e: PointerEvent) => {
      const q = this.ptrs[e.pointerId];
      if (q) {
        delete this.ptrs[e.pointerId];
        if (this.pinch) { if (ids().length < 2) this.pinch = null; this.drag = null; return; }   // sin rotación al levantar un dedo
        const now = performance.now();
        if (e.type == "pointerup" && now - q.t0 < 250 && Math.hypot(q.x - q.x0, q.y - q.y0) < 12) {   // toque corto y quieto
          if (now - this.lastTap < 350) { this.yaw = this.pitch = 0; this.zoom = 1; this.panX = this.panY = 0; this.vYaw = this.vPitch = 0; this.lastTap = 0; }
          else this.lastTap = now;
        }
      }
      const d = this.drag; if (!d || e.pointerId !== d.id) return;
      if (performance.now() - d.t > 80) this.vYaw = this.vPitch = 0;   // soltó quieto ⇒ sin inercia
      this.drag = null;
    };
    window.addEventListener("pointerup", up); window.addEventListener("pointercancel", up);
    /* la rueda va sobre el canvas del renderer (en window Chrome la fuerza a pasiva y no deja frenar el scroll) */
    const cv: HTMLElement = R.domElement || window as any;
    cv.addEventListener("wheel", (e: WheelEvent) => {
      if (!this.orbitWants(e)) return;
      if (e.cancelable) e.preventDefault();
      const dy = e.deltaMode == 1 ? e.deltaY * 16 : e.deltaY;
      this.zoom = Math.max(0.25, Math.min(8, this.zoom * Math.exp(-dy * 0.0015)));
    }, { passive: false });
    cv.addEventListener("contextmenu", (e: Event) => { if (this.mano && this.num("mano", 0) > 0) e.preventDefault(); });
    window.addEventListener("dblclick", (e: MouseEvent) => {
      if (!this.orbitWants(e)) return;
      this.yaw = this.pitch = 0; this.zoom = 1; this.panX = this.panY = 0; this.vYaw = this.vPitch = 0;
    });
  }
  /** dedos para pellizcar: sobre el lienzo (no la interfaz); a diferencia de rotar, vale también en modo Edit (touchEdit no pellizca) */
  private orbitWantsTouch(e: any): boolean {
    const t = e.target as HTMLElement;
    return !!t && (t === (this.R && this.R.domElement) || t.tagName == "CANVAS" || t.id == "moCanvas" || t.id == "moConnect");
  }

  /** inercia + pivote (centro del árbol, suavizado) + cámara en perspectiva que a zoom 1 encuadra igual que la ortográfica */
  private orbitFrame(w: number, h: number, dt: number) {
    if (!this.drag && (this.vYaw || this.vPitch)) {
      this.yaw += this.vYaw * dt; this.pitch = Math.max(-1.55, Math.min(1.55, this.pitch + this.vPitch * dt));
      const f = Math.pow(0.04, dt);                                     // se apaga en ~1 s
      this.vYaw *= f; this.vPitch *= f;
      if (Math.abs(this.vYaw) + Math.abs(this.vPitch) < 0.01) this.vYaw = this.vPitch = 0;
    }
    const now = performance.now();
    if (now - this.pivT > 500) {                                        // centro de la caja del árbol (lectura chica, 2 por s)
      this.pivT = now;
      const st = this.readState(), mo = this.readMotion(), N2 = this.N * this.N;
      const lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9]; let n = 0;
      for (let k = 0; k < N2; k++) {
        if (st[k * 4 + 2] < 0.5) continue; n++;
        for (let c = 0; c < 3; c++) { const v = mo[k * 4 + c]; if (v < lo[c]) lo[c] = v; if (v > hi[c]) hi[c] = v; }
      }
      const U = this.U, e = U.uEsc.value * U.uForma.value;
      this.pivTgt.copy(n ? new THREE.Vector3(U.uPos.value.x + (lo[0] + hi[0]) / 2 * e, U.uPos.value.y + (lo[1] + hi[1]) / 2 * e, (lo[2] + hi[2]) / 2 * e)
                    : new THREE.Vector3(U.uPos.value.x, U.uPos.value.y, 0));
      if (!this.pivOk) { this.piv.copy(this.pivTgt); this.pivOk = true; }
    }
    this.piv.lerp(this.pivTgt, Math.min(1, dt * 2));
    this.orbG.position.copy(this.piv); this.pivG.position.copy(this.piv).multiplyScalar(-1);
    this.orbG.rotation.set(this.pitch, this.yaw, 0, "YXZ");
    const aspect = w / Math.max(1, h), fov = 45;
    if (!this.pCam) this.pCam = new THREE.PerspectiveCamera(fov, aspect, 0.001, 100);
    this.pCam.aspect = aspect; this.pCam.updateProjectionMatrix();
    const D = (0.5 / aspect) / Math.tan(fov / 2 * Math.PI / 180);       // altura visible = la de la vista ortográfica
    const k = this.zoom > 1 ? 1 - 1 / this.zoom : 0;                     // al acercar, el centro va hacia el pivote
    const tx = this.piv.x * k + this.panX, ty = this.piv.y * k + this.panY;
    this.pCam.position.set(tx, ty, D / this.zoom); this.pCam.lookAt(tx, ty, 0); this.pCam.updateMatrixWorld();
  }

  Update(p_Event: MO.moEventList): void { super.Update(p_Event); }

  GetDefinition(p_configdefinition?: MO.moConfigDefinition): MO.moConfigDefinition {
    p_configdefinition = super.GetDefinition(p_configdefinition);
    const F = MO.moParamType.MO_PARAM_FUNCTION;
    let idx = moParticlesFractalParamIndex.PF_FIRST_CUSTOM;
    p_configdefinition.Add("blending", MO.moParamType.MO_PARAM_BLENDING, moParticlesFractalParamIndex.PF_BLENDING, new MO.moValue("1", "NUM"));
    const defs: [string, string][] = [
      // nombres del .cfg original
      ["width", "16"], ["height", "16"], ["incremento_madurez", "0.05"],
      ["left_rep_angle_min", "0.5"], ["left_rep_angle_max", "0.5"], ["right_rep_angle_min", "0.5"], ["right_rep_angle_max", "0.5"],
      ["left_mov_angle_min", "0"], ["left_mov_angle_max", "0"], ["right_mov_angle_min", "0"], ["right_mov_angle_max", "0"],
      ["randomvelocity", "0.4"], ["randomvelocityx", "0"], ["randomvelocityy", "1"], ["viscosity", "0"], ["geometry_mode", "6"],
      // capa «semilla»
      ["pos_x", "0.0"], ["pos_y", "-0.25"], ["escala", "1.0"], ["forma", "1.0"], ["dispersion", "0.25"], ["crece", "1.0"],
      ["lineas", "1.0"], ["tamano", "4"], ["niveles", "8"], ["angulo", "28.6"], ["largo", "0.08"], ["balanceo", "0"],
      // 3D (18-nov)
      ["angulo_z", "90"], ["orbita", "0"],
      // tela (18-nov): opacidad de la malla (× alpha)
      ["tela", "0.55"], ["altitude_amp", "0"], ["reposo", "0"], ["escala_memoria", "1"], ["recuerdo_grueso", "0"], ["recuerdo_fino", "0"], ["memoria_espejo", "0"], ["memoria_ajuste", "0"], ["sonido_escala", "1"], ["sonido_ganancia", "0"], ["gesto_memoria", "0"], ["gesto_radio", "0.15"], ["gesto_demora", "0.4"], ["gesto_recuerdo", "4"],
      // malla para impresión / baldosas (8-dic): teselacion = sub-celdas por lado (interpola vértices y muestrea el relieve),
      // tiles_x × tiles_y = baldosas, tiles_gap = separación para VER el corte (altitude_amp = escala del relieve en z)
      ["teselacion", "1"], ["tiles_x", "1"], ["tiles_y", "1"], ["tiles_gap", "0"],
      // luz de la tela (8-dic) y exportación 3D (glb/obj/stl): ancho total en mm, relieve en mm (0 = proporcional), base en mm
      ["luz_azimut", "57.5"], ["luz_altura", "49"], ["luz_mundo", "0"], ["luz_ambiente", "0.3"], ["luz_especular", "0"], ["luz_brillo", "32"], ["luz_borde", "0.35"],
      ["export_ancho_mm", "300"], ["export_relieve_mm", "0"], ["export_base_mm", "2"],
      // altitude_rg 1 = mapa en 16 bits (rojo·256 + verde: sin escalones con luz rasante) · recorte en uv de la grilla
      ["altitude_rg", "0"], ["recorte_x0", "0"], ["recorte_y0", "0"], ["recorte_x1", "1"], ["recorte_y1", "1"],
      // luces (18-nov): titila 0..1 (amplitud del prende/apaga por célula), titila_vel (rad/s), glow 0 disco · 1 sprite de luz
      ["titila", "0"], ["titila_vel", "1.5"], ["glow", "0"], ["tamano_rel", "0"],
      // TEJIDO (29-dic, particlesfractal-tejido.ts): 1 = una célula que se vuelve tela, tubo y animal
      ["bandada", "0"], ["mano", "0"], ["mano_radio", "0.3"], ["cuantos", "1500"], ["espacio", "96"], ["cerca", "1.3"], ["lejos", "5"], ["separar", "1"], ["alinear", "1"], ["juntar", "0.5"], ["deambula", "0.6"], ["giro", "4"], ["lento", "2"], ["rapido", "6"], ["rumbo_x", "0"], ["rumbo_y", "0"], ["rumbo_fuerza", "0"], ["cuerpo", "1.2"], ["ve_rumbo", "0"], ["condicionamiento", "1"], ["ve_caracter", "0"], ["enlazar", "0"], ["enlace_largo", "1"], ["nace", "0"], ["vestido", "0"], ["vestido_largo", "2.5"], ["vestido_ancho", "0.5"], ["volumen", "0"], ["rumbo_z", "0"], ["pasea", "0"], ["horizontal", "0"], ["bate", "3"], ["sonido_late", "0"], ["rastro", "0"], ["rastro_dura", "20"], ["antena", "3"], ["ve_rastro", "1"], ["nido_x", "0"], ["nido_y", "0"], ["nido_radio", "3"], ["cuerpo_crece", "12"], ["cuerpo_varia", "0"], ["zancada", "0.8"], ["comida_rinde", "0"], ["reserva", "0"], ["cria", "0"], ["empiezan", "0"], ["comida_vuelve", "0"],   // particlesfractal-bandada.ts: un grupo que se separa, se alinea y se junta
      ["anual", "0"], ["anos", "14"], ["ano_dura", "4"], ["clima_media", "12"], ["clima_cambia", "10"], ["pide_frio", "50"], ["lee_contexto", "1"], ["al_lado", "0"], ["recuerda", "0.5"], ["pared", "0"], ["corta_punta", "0"], ["hoja_talle", "0.2"], ["viento", "0"], ["lee_viento", "0"],   // particlesfractal-anual.ts: un árbol que crece por años
      ["organo", "0"], ["elemento", "0"], ["corte", "1"], ["mezcla", "1"], ["rompe", "0"], ["aviso", "0"], ["latido", "0"], ["lamina", "1"], ["explica", "0"],   // particlesfractal-organo.ts: un órgano solo, con tierra, agua, aire y fuego adentro
      ["tejido", "0"], ["ciclos", "16"], ["maximo", "900"], ["alarga", "0.72"], ["lugar", "7"], ["pasadas", "140"], ["muta", "0"], ["junta", "21"], ["criar", "0"], ["cambio", "1"], ["ve_sustancia", "0.8"], ["momento", "-1"], ["repite", "1"], ["abre", "62"], ["brote_largo", "9"], ["brote_grueso", "1.9"], ["cae", "0.8"], ["anda", "0.32"], ["sangre", "1"], ["vaso_cuesta", "0"], ["nervio", "0.998"], ["recuerdo", "0"], ["linaje", "0"], ["apuro", "0"], ["onda", "0.16"]];
    for (const [n, v] of defs) p_configdefinition.Add(n, F, idx++, new MO.moValue(v, "FUNCTION"));
    // medio (texturas del original, §2 del doc): altitud = relieve (z) de cada célula, medio = tinte
    for (const n of ["escena", "altura_de", "madre", "perfil", "pares", "talles", "codigo", "guion"]) p_configdefinition.Add(n, MO.moParamType.MO_PARAM_TEXT, idx++, new MO.moValue("", "TXT")); for (const q of [["ancho", "1"], ["de_pie", "0"], ["especie", "0"], ["corteza", "0"], ["costillas", "0"], ["lugar_x", "0"], ["lugar_y", "0"], ["lugar_z", "0"], ["gira", "0"], ["inclina", "0"], ["ladea", "0"], ["rayas", "0"], ["aplana", "0"], ["tamano_3d", "1"], ["acorta", "1"], ["serpentea", "0"], ["rulo", "0"], ["tiende", "0"], ["tiende_a", "0"], ["ondea", "0"], ["vida", "0"], ["vida_color", "0"], ["aereas", "0"], ["contrafuertes", "0"], ["laterales", "0"], ["ciclo", "0"], ["ciclo_dura", "2.5"], ["ciclo_reposo", "0.35"], ["ciclo_engrosa", "1"], ["ciclo_hojas", "1"], ["ciclo_desfase", "0"], ["estela", "0"], ["haz", "0.02"], ["torsion", "0"], ["curvas", "0"], ["curvas_cada", "0.2"], ["organico", "0"]]) p_configdefinition.Add(q[0], F, idx++, new MO.moValue(q[1], "FUNCTION"));
    for (const n of ["texture_altitude", "texture_medium", "texture_memoria"]) p_configdefinition.Add(n, MO.moParamType.MO_PARAM_TEXTURE, idx++, new MO.moValue("default", "TXT"));
    // lugares de reposo desde una lista (18-nov): .json del proyecto — ver el comentario del archivo
    p_configdefinition.Add("puntos", MO.moParamType.MO_PARAM_TEXT, idx++, new MO.moValue("", "TXT"));
    p_configdefinition.Add("codigo_cuerpo", MO.moParamType.MO_PARAM_TEXT, idx++, new MO.moValue("", "TXT"));
    p_configdefinition.Add("obstaculos", MO.moParamType.MO_PARAM_TEXT, idx++, new MO.moValue("", "TXT"));
    p_configdefinition.Add("comida", MO.moParamType.MO_PARAM_TEXT, idx++, new MO.moValue("", "TXT"));
    p_configdefinition.Add("sonido_memoria", MO.moParamType.MO_PARAM_TEXT, idx++, new MO.moValue("", "TXT"));
    p_configdefinition.Add("video_memoria", MO.moParamType.MO_PARAM_TEXT, idx++, new MO.moValue("", "TXT"));
    return this.m_Config.GetConfigDefinition();
  }
}

/** alias con los nombres de FCA: el mismo motor */
export class moEffectParticleFractalGPU extends moEffectParticlesFractal { constructor() { super(); this.SetName("particle_fractal"); } }
export class moEffectSemilla extends moEffectParticlesFractal { constructor() { super(); this.SetName("semilla"); } }
export class moEffectSemi extends moEffectParticlesFractal { constructor() { super(); this.SetName("semi"); } }
