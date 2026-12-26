// CUERDA pulsada (Karplus-Strong) — Moldeo, 26-dic-2026. Cuatro cuerdas: las notas se superponen en lugar de cortarse.
// Convención de Moldeo: freqN y gateN los maneja el reproductor; los demás controles, en orden, son faust_1, faust_2 y faust_3.
import("stdfaust.lib");
brillo = hslider("[0]brillo", 0.5, 0, 1, 0.01) : si.smoo;
largo = hslider("[1]largo", 0.6, 0, 1, 0.01) : si.smoo;
cuerpo = hslider("[2]cuerpo", 0.3, 0, 1, 0.01) : si.smoo;
cuerda(i) = pua : (+ : de.fdelay4(4096, max(2, ma.SR / f - 1 - s))) ~ (apaga : *(g)) : fi.dcblocker
with {
  f = hslider("[3]freq%i", 220, 30, 4000, 0.01); gate = button("[4]gate%i");
  s = 0.5 * (1 - brillo) + 0.02;                       // cuánto se apagan los agudos en cada vuelta
  apaga(x) = (1 - s) * x + s * x';
  g = pow(0.001, 1 / (f * (0.4 + 7 * largo)));         // la cuerda tarda `largo` en callarse
  pua = no.noise * en.ar(0.0005, 1.5 / f, gate) : fi.lowpass(1, 700 + 9000 * brillo);
};
caja(x) = x + cuerpo * 0.9 * (fi.resonbp(118, 7, 1, x) + fi.resonbp(223, 9, 1, x) + 0.6 * fi.resonbp(431, 8, 1, x));
process = par(i, 4, cuerda(i)) :> *(1.5) : caja <: _, _;
