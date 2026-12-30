import './polyfills.ts';

import { platformBrowserDynamic } from '@angular/platform-browser-dynamic';
import { enableProdMode } from '@angular/core';
import { environment } from './environments/environment';
import { AppModule } from './app/';

if (environment.production) {
  enableProdMode();
}

const arrancar = () => platformBrowserDynamic().bootstrapModule(AppModule);
/* EN ESPERA (`?espera=1`, sólo adentro de otra página del mismo sitio): el programa ya está leído pero no arranca hasta que esa página le dice qué obra es, con moArrancar(dirección).
   Así el Forest abre una pieza sin leer el programa entero con el casco puesto (bosque3d-espera.ts). */
if (window.parent !== window && /[?&]espera=1(&|$)/.test(window.location.search)) (window as any).moArrancar = (u: string) => { (window as any).moArrancar = null; window.history.replaceState(null, "", u); arrancar(); };
else arrancar();
