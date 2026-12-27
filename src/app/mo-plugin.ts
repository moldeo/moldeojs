import {moText}from"./mo-text";
import { moMoldeoObjectType, moMoldeoObjectTypeToText } from"./mo-moldeo-object-type.enum";
import {
  moEffect, moPreEffect, moPostEffect, moMasterEffect,
  moPreEffectsArray, moPostEffectsArray, moMasterEffectsArray,
  moEffectState, moSceneEffect
} from "./mo-effect";
import {
  moIODevice, moIODeviceArray, moIODevices
} from "./mo-iodevice";
import {
  moResource
} from "./mo-resource";
import {
  moDataManager
} from "./mo-data-manager";

//import { moEffectImage } from "../plugins/effects/image";
export const moPluginExtension = ".ts";
export class moPluginDefinition {
    m_Name : moText;
    m_FullPath : moText;
    m_MoldeoObjectType : moMoldeoObjectType;

    Constructor : any;

    constructor(name?: string, fullpath?: string, type?: moMoldeoObjectType, pconstructor?: any ) {
      this.m_Name = name;
      this.m_FullPath = fullpath;
      this.m_MoldeoObjectType = type;
      this.Constructor = pconstructor;
      PluginsDefinitionsMap[name] = this;
      if (PluginsDefinitionsMapType[type] == undefined) {
        PluginsDefinitionsMapType[type] = {};
        PluginsDefinitionsMapTypeArray[type] = [];
        PluginsDefinitionsMapTypes.push(type);
      }
      PluginsDefinitionsMapType[type][name] = this;
      PluginsDefinitionsMapTypeArray[type].push(this);
    }
}
export type moPluginDefinitions = moPluginDefinition[];
export const PluginsDefinitions: moPluginDefinitions = [];
export const PluginsDefinitionsMap = {};
export const PluginsDefinitionsMapType = {};
export const PluginsDefinitionsMapTypeArray = {};
export const PluginsDefinitionsMapTypes = [];

/// Effect Plane ====================================================================
import { moMobile } from "../plugins/iodevices/mobile";
PluginsDefinitions.push( new moPluginDefinition(
  "mobile",
  "/plugins/iodevices/mobile.ts",
  moMoldeoObjectType.MO_OBJECT_IODEVICE,
moMobile ) );

import { moMouse } from "../plugins/iodevices/mouse";
PluginsDefinitions.push( new moPluginDefinition(
  "mouse",
  "/plugins/iodevices/mouse.ts",
  moMoldeoObjectType.MO_OBJECT_IODEVICE,
moMouse ) );

/// PreEffect Erase ====================================================================
import { moPreEffectErase } from "../plugins/preeffects/erase";
PluginsDefinitions.push( new moPluginDefinition(
  "erase",
  "/plugins/preeffects/erase.ts",
  moMoldeoObjectType.MO_OBJECT_PREEFFECT,
moPreEffectErase ) );

/// PreEffect MirrorG ====================================================================
import { moPreEffectMirrorG } from "../plugins/preeffects/mirrorg";
PluginsDefinitions.push( new moPluginDefinition(
  "mirrorg",
  "/plugins/preeffects/mirrorg.ts",
  moMoldeoObjectType.MO_OBJECT_PREEFFECT,
moPreEffectMirrorG ));

/// Effect Image ====================================================================
import { moEffectImage } from "../plugins/effects/image";
PluginsDefinitions.push( new moPluginDefinition(
  "image",
  "/plugins/effects/image.ts",
  moMoldeoObjectType.MO_OBJECT_EFFECT,
moEffectImage ));

/// Effect Camera ====================================================================
import { moEffectCamera } from "../plugins/effects/camera";
PluginsDefinitions.push( new moPluginDefinition(
  "camera",
  "/plugins/effects/camera.ts",
  moMoldeoObjectType.MO_OBJECT_EFFECT,
moEffectCamera ));

/// Effect Icon ====================================================================
import { moEffectIcon } from "../plugins/effects/icon";
PluginsDefinitions.push( new moPluginDefinition(
  "icon",
  "/plugins/effects/icon.ts",
  moMoldeoObjectType.MO_OBJECT_EFFECT,
moEffectIcon ));

/// Effect Plane ====================================================================
import { moEffectPlane } from "../plugins/effects/plane";
PluginsDefinitions.push( new moPluginDefinition(
  "plane",
  "/plugins/effects/plane.ts",
  moMoldeoObjectType.MO_OBJECT_EFFECT,
moEffectPlane ) );

/// Effect Particles Simple ====================================================================
import { moEffectParticlesSimple } from "../plugins/effects/particlessimple";
PluginsDefinitions.push( new moPluginDefinition(
  "particlessimple",
  "/plugins/effects/particlessimple.ts",
  moMoldeoObjectType.MO_OBJECT_EFFECT,
moEffectParticlesSimple ) );

/// Effect ParticlesFractal (port GPU del plugin de Moldeo, Fase 1) = «semilla» / «semi» (Moldeo 2.0, FCA 18-nov) ==========
import { moEffectParticlesFractal, moEffectParticleFractalGPU, moEffectSemilla, moEffectSemi } from "../plugins/effects/particlesfractalgpu";
PluginsDefinitions.push( new moPluginDefinition( "particlesfractal", "/plugins/effects/particlesfractalgpu.ts", moMoldeoObjectType.MO_OBJECT_EFFECT, moEffectParticlesFractal ) );
PluginsDefinitions.push( new moPluginDefinition( "particle_fractal", "/plugins/effects/particlesfractalgpu.ts", moMoldeoObjectType.MO_OBJECT_EFFECT, moEffectParticleFractalGPU ) );
PluginsDefinitions.push( new moPluginDefinition( "semilla", "/plugins/effects/particlesfractalgpu.ts", moMoldeoObjectType.MO_OBJECT_EFFECT, moEffectSemilla ) );
PluginsDefinitions.push( new moPluginDefinition( "semi", "/plugins/effects/particlesfractalgpu.ts", moMoldeoObjectType.MO_OBJECT_EFFECT, moEffectSemi ) );
/// borrador CPU sin estado (árbol explícito niveles×ramas) — queda como `semilla_cpu`
import { moEffectParticleFractal } from "../plugins/effects/particlefractal";
PluginsDefinitions.push( new moPluginDefinition( "semilla_cpu", "/plugins/effects/particlefractal.ts", moMoldeoObjectType.MO_OBJECT_EFFECT, moEffectParticleFractal ) );

/// Effect Trazos: partículas que caminan y dejan una línea de marcador (FCA 05-dic-2026, dibujo de Luciana Melina) ==========
import { moEffectTrazos, moEffectLineas } from "../plugins/effects/trazos";
PluginsDefinitions.push( new moPluginDefinition( "trazos", "/plugins/effects/trazos.ts", moMoldeoObjectType.MO_OBJECT_EFFECT, moEffectTrazos ) );
PluginsDefinitions.push( new moPluginDefinition( "lineas", "/plugins/effects/trazos.ts", moMoldeoObjectType.MO_OBJECT_EFFECT, moEffectLineas ) );

/// Effect Arbol3d: el árbol de la carta (LDP) en 3D, rotable (FCA 16-dic-2026) ==========
import { moEffectArbol3d, moEffectArbolCarta } from "../plugins/effects/arbol3d";
PluginsDefinitions.push( new moPluginDefinition( "arbol3d", "/plugins/effects/arbol3d.ts", moMoldeoObjectType.MO_OBJECT_EFFECT, moEffectArbol3d ) );
PluginsDefinitions.push( new moPluginDefinition( "arbol_carta", "/plugins/effects/arbol3d.ts", moMoldeoObjectType.MO_OBJECT_EFFECT, moEffectArbolCarta ) );

/// Effect Bosque3d: «Entrar al Forest», los proyectos de un autor como bosque caminable (FCA 22-dic-2026) ==========
import { moEffectBosque3d } from "../plugins/effects/bosque3d";
PluginsDefinitions.push( new moPluginDefinition( "bosque3d", "/plugins/effects/bosque3d.ts", moMoldeoObjectType.MO_OBJECT_EFFECT, moEffectBosque3d ) );

/// Effect Escena: varios .cfg con una misma cámara y un mismo z-buffer (FCA 26-dic-2026) ==========
import { moEffectEscena } from "../plugins/effects/escena";
PluginsDefinitions.push( new moPluginDefinition( "escena", "/plugins/effects/escena.ts", moMoldeoObjectType.MO_OBJECT_EFFECT, moEffectEscena ) );

/// Effect Planeta: partículas fractales sobre una esfera geodésica (FCA 27-dic-2026) ==========
import { moEffectPlaneta } from "../plugins/effects/planeta-geodesico";
PluginsDefinitions.push( new moPluginDefinition( "planeta", "/plugins/effects/planeta-geodesico.ts", moMoldeoObjectType.MO_OBJECT_EFFECT, moEffectPlaneta ) );

/// Effect Sonido (Web Audio, sin librerías) =========================================
import { moEffectSonido } from "../plugins/effects/sonido";
PluginsDefinitions.push( new moPluginDefinition( "sonido", "/plugins/effects/sonido.ts", moMoldeoObjectType.MO_OBJECT_EFFECT, moEffectSonido ) );

/// Effect Sound ====================================================================
import { moEffectSound } from "../plugins/effects/sound";
PluginsDefinitions.push( new moPluginDefinition(
  "sound",
  "/plugins/effects/sound.ts",
  moMoldeoObjectType.MO_OBJECT_EFFECT,
moEffectSound ));

/// Effect Faust ====================================================================
import { moEffectFaust } from "../plugins/effects/faust";
PluginsDefinitions.push( new moPluginDefinition(
  "faust",
  "/plugins/effects/faust.ts",
  moMoldeoObjectType.MO_OBJECT_EFFECT,
moEffectFaust ));


/// Effect ML5 ====================================================================
import { moResourceMl5 } from "../plugins/resources/ml5";
PluginsDefinitions.push( new moPluginDefinition(
  "ml5",
  "/plugins/resources/ml5.ts",
  moMoldeoObjectType.MO_OBJECT_RESOURCE,
moResourceMl5 ) );

/// Resource MediaPipe (Espejo #1243) =============================================================
import { moResourceMediaPipe } from "../plugins/resources/mediapipe";
PluginsDefinitions.push( new moPluginDefinition(
  "mediapipe",
  "/plugins/resources/mediapipe.ts",
  moMoldeoObjectType.MO_OBJECT_RESOURCE,
moResourceMediaPipe ) );


/// IODevice NetOscIn ====================================================================
import { moNetOscIn } from "../plugins/iodevices/netoscin";
PluginsDefinitions.push( new moPluginDefinition(
  "netoscin",
  "/plugins/iodevices/netoscin.ts",
  moMoldeoObjectType.MO_OBJECT_IODEVICE,
moNetOscIn ) );

/// IODevice NetOscOut ====================================================================
import { moNetOscOut } from "../plugins/iodevices/netoscout";
PluginsDefinitions.push( new moPluginDefinition(
  "netoscout",
  "/plugins/iodevices/netoscout.ts",
  moMoldeoObjectType.MO_OBJECT_IODEVICE,
moNetOscOut ) );

/// IODevice NetSocketIO ====================================================================
import { moNetSocketIO } from "../plugins/iodevices/netsocketio";
PluginsDefinitions.push( new moPluginDefinition(
  "netsocketio",
  "/plugins/iodevices/netsocketio.ts",
  moMoldeoObjectType.MO_OBJECT_IODEVICE,
moNetSocketIO ) );


/*
export const PluginsTree = {
  "preeffects": {
    "erase": PluginsDefinitions[0],
    "mirrorg": PluginsDefinitions[1]
  },
  "effects": {
    "image": PluginsDefinitions[2],
    "icon": PluginsDefinitions[3],
    "plane": PluginsDefinitions[4],
    "particlessimple": PluginsDefinitions[5]
  },
  "posteffects": {},
  "mastereffects": {},
  "iodevices": {},
  "resources": {}
};
*/


export class moPlugin {
}
export type moPluginsArray = moPlugin[];

export class moPrePlugin {
}
export type moPrePluginsArray = moPrePlugin[];


export class moPostPlugin {
}
export type moPostPluginsArray = moPostPlugin[];


export class moMasterPlugin {
}
export type moMasterPluginsArray = moMasterPlugin[];


export class moIODevicePlugin {
}
export type moIODevicePluginsArray = moIODevicePlugin[];



export function moNewEffect(p_resname: moText, plugins: any): moEffect {

  //var MDataMan: moDataManager = this.m_pResourceManager.GetDataMan();

  //var complete_name : moText = MDataMan.GetModulesDir()+ "/effects/" + p_resname;
  //complete_name += moPluginExtension;
var PluginDef : moPluginDefinition = PluginsDefinitionsMap[""+p_resname];
  if (PluginDef) {
    //console.log( "PluginDef", PluginDef ) ;
    return new PluginDef.Constructor();
  }

  //LoadPlugin( complete_name );

  return new moEffect();
}

export function moNewPreEffect(p_resname: moText, plugins: any): moEffect {
  //var MDataMan: moDataManager = this.m_pResourceManager.GetDataMan();
  //var complete_name : moText = MDataMan.GetModulesDir()+ "/effects/" + p_resname;
  //complete_name += moPluginExtension;
  var PluginDef : moPluginDefinition = PluginsDefinitionsMap[""+p_resname];
  if (PluginDef) {
    //console.log( "PluginDef", PluginDef ) ;
    return new PluginDef.Constructor();
  }

  return new moPreEffect();
}

export function moNewPostEffect( p_resname : moText, plugins : any ) : moEffect {

  var PluginDef: moPluginDefinition = PluginsDefinitionsMap["" + p_resname];
  if (PluginDef) {
    //console.log( "PluginDef", PluginDef ) ;
    return new PluginDef.Constructor();
  }

  return new moPostEffect();
}

export function moNewMasterEffect( p_resname : moText, plugins : any ) : moEffect {
  var PluginDef : moPluginDefinition = PluginsDefinitionsMap[""+p_resname];
  if (PluginDef) {
    //console.log( "PluginDef", PluginDef ) ;
    return new PluginDef.Constructor();
  }

  return new moMasterEffect();
}


export function moNewIODevice( p_resname : moText, plugins : any ) : moIODevice {
  var PluginDef : moPluginDefinition = PluginsDefinitionsMap[""+p_resname];
  if (PluginDef) {
    //console.log( "PluginDef", PluginDef ) ;
    return new PluginDef.Constructor();
  }
  return new moIODevice();
}

export function moNewResource( p_resname : moText, plugins : any ) : moResource {
  var PluginDef : moPluginDefinition = PluginsDefinitionsMap[""+p_resname];
  if (PluginDef) {
    //console.log( "PluginDef", PluginDef ) ;
    return new PluginDef.Constructor();
  }
  return new moResource();
}

/*
{

  constructor(
                private viewref: ViewContainerRef ,
               private resolver: ComponentFactoryResolver,
               private loader:SystemJsNgModuleLoader,
                private compiler:Compiler)  {}

   openWebApp(menu) {
                this.loader.load(menu.modulePath)  // load the module and its components
                .then ((modFac) => {
                    // the missing step, need to use Compiler to resolve the module's embedded components
                    this.compiler.compileModuleAndAllComponentsAsync<any>(modFac.moduleType)
                        .then((factory) => {
                            let cmpFactory: any;
                            // now look for the module's main component so we can instantiate it
                            for (let i = factory.componentFactories.length - 1; i >= 0; i--) {
                                if (factory.componentFactories[i].componentType.name === menu.componentName) {
                                    cmpFactory = factory.componentFactories[i];
                                }
                            }
                            return cmpFactory;
                            })
                        .then(cmpFactory => {
                            // need to instantiate the Module so we can use it as the provider for the new component
                            let modRef = modFac.create(this.viewref.parentInjector);
                            let compRef = this.viewRef.createComponent(cmpFactory,0,modRef);
                            // done, now Module and main Component are known to NG2
                            ........
                        });
 */
