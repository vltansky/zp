import type * as T from 'three'
import {boxProjection} from './boxProjection.ts'

// Chrome, lamps, rubber and wheels drawn with one material. Each vertex
// carries its own finish: roughness, metalness, clear layer and lens
// fluting. The caller supplies the probe uniforms and the shared car shading.
export function fittingShader(s:T.WebGLProgramParametersWithUniforms,noise:string){
  const varyings='varying vec4 carFinish; varying vec3 bodyPos; varying mat3 carAxes;\n'
  s.uniforms.clearcoat={value:1}
  s.uniforms.clearcoatRoughness={value:.03}
  s.vertexShader='attribute vec4 finish;\n'+varyings+s.vertexShader.replace('#include <begin_vertex>',`
    #include <begin_vertex>
    carFinish=finish;
    bodyPos=position;
    carAxes=mat3(modelViewMatrix);
    #ifdef USE_INSTANCING
      carAxes=carAxes*mat3(instanceMatrix);
    #endif
  `)
  s.fragmentShader=varyings+`
    uniform samplerCube streetSky,lastSky;
    uniform float streetReady,streetMix;
    uniform vec3 streetCenter,lastCenter;
    uniform mat3 streetBox,lastBox;
    ${boxProjection}
  `+noise+s.fragmentShader.replace('#include <color_fragment>',`
    #include <color_fragment>
    float lens=step(.5,carFinish.w);
    // Road film thins out with height. Lamps are wiped, and rubber sheds most
    // of it, leaving a grey bloom instead of brown.
    float rubber=step(.79,carFinish.x);
    float film=(.1+.3*blot(bodyPos*vec3(9.,13.,11.)))*(1.-smoothstep(.45,1.05,bodyPos.y))*mix(1.,.25,lens)*mix(.5,1.25,clamp(carAge,0.,1.))*mix(.62,.3,rubber);
    // Keep black seals dark. Dust collects on exposed trim, and stays
    // out of the cavities behind the grille and wheel vents.
    float exposed=smoothstep(.002,.018,max(diffuseColor.r,max(diffuseColor.g,diffuseColor.b)));
    film*=mix(.14,1.,exposed);
    diffuseColor.rgb=mix(diffuseColor.rgb,mix(vec3(.13,.115,.095),vec3(.085,.08,.074),rubber),film);
    float bulb=0.,cap=0.;
  `).replace('#include <roughnessmap_fragment>',`
    float roughnessFactor=mix(carFinish.x,.8,film);
  `).replace('#include <metalnessmap_fragment>',`
    float metalnessFactor=carFinish.y*(1.-film);
  `).replace('#include <normal_fragment_maps>',`
    #include <normal_fragment_maps>
    if(lens>.5){
      // Behind the glass sits a concave reflector: its normals lean the
      // opposite way to the lens. The clear layer keeps the lens normal.
      vec3 n=transpose(carAxes)*nonPerturbedNormal;
      // Buses and trams face +X, so their lamps are marked with a flute of 2.
      bool along=carFinish.w>1.5&&carFinish.w<2.5;
      if(along)n=n.zyx;
      float across=along?bodyPos.z:bodyPos.x;
      vec2 lean=clamp(n.xy/max(abs(n.z),.15)*2.4,-1.1,1.1);
      float fine=1.-smoothstep(.15,.7,fwidth(across)*420.);
      vec2 rib=vec2(sin(across*420.)*.2,sin(bodyPos.y*240.)*.1)*fine;
      // Prismatic cells in red and amber lenses. Fade to smooth glass
      // before the ridges become smaller than a pixel.
      if(carFinish.y<.5){
        vec2 grid=vec2(across,bodyPos.y)*72.;
        vec2 facet=fract(grid)-.5;
        float sharp=1.-smoothstep(.18,.75,max(fwidth(grid.x),fwidth(grid.y)));
        // The recessed reflector darkens at the gasket. A broad row
        // of prisms catches light above the bulb even at chase distance.
        float rim=smoothstep(.56,.98,max(abs(lean.x),abs(lean.y)));
        float glint=exp(-pow(abs(lean.y-.27)*7.,2.));
        diffuseColor.rgb*=.93+.39*glint-.33*rim;
        rib+=facet*.68*sharp;
        diffuseColor.rgb*=1.-.32*sharp*smoothstep(.28,.49,max(abs(facet.x),abs(facet.y)));
      }
      vec3 dish=vec3(rib-lean,sign(n.z));
      normal=normalize(carAxes*(along?dish.zyx:dish));
      if(carFinish.w>2.5){
        // A round bowl let into a pale square housing, behind moulded glass
        // whose broad flutes smear whatever it mirrors.
        vec2 q=lean*vec2(1.55,1.);
        float bowl=1.-smoothstep(.74,.84,length(q)),edge=smoothstep(.66,.79,length(q))*bowl;
        float crisp=1.-smoothstep(.2,.8,fwidth(across)*700.);
        vec2 flute=vec2(sin(across*700.)*.34,sin(bodyPos.y*260.)*.06)*crisp;
        normal=normalize(carAxes*vec3(mix(vec2(-lean.x*.25,.3-lean.y*.4),-q*1.15,bowl)+flute,sign(n.z)));
        diffuseColor.rgb*=mix(vec3(.60,.61,.56),vec3(1.),bowl)*(1.-.6*edge)*(1.-.10*crisp*(.5+.5*sin(across*700.)));
        lean=q;
      }
      bulb=1.-smoothstep(.2,.42,length(lean));
      cap=1.-smoothstep(.1,.15,length(lean));
    }
  `).replace('#include <lights_physical_fragment>',`
    #include <lights_physical_fragment>
    material.clearcoat=clamp(carFinish.z,0.,1.)*(1.-film);
    // Ribs too fine for the pixel become a wider lobe.
    material.roughness=max(material.roughness,lens*.2);
  `).replace('#include <aomap_fragment>',`
    if(streetReady>.5){
      vec3 eye=normalize(vViewPosition),pos=carWorld();
      float polish=smoothstep(.3,.65,metalnessFactor)*(1.-smoothstep(.35,.65,material.roughness));
      if(polish>.01){
        vec3 ray=transformDirectionByInverseViewMatrix(reflect(-eye,normal),viewMatrix);
        float lod=.3+6.5*material.roughness;
        vec3 seen=textureLod(streetSky,boxRay(pos,ray,streetCenter,streetBox,1.),lod).rgb;
        if(streetMix<1.)seen=mix(textureLod(lastSky,boxRay(pos,ray,lastCenter,lastBox,1.),lod).rgb,seen,streetMix);
        reflectedLight.indirectSpecular=mix(reflectedLight.indirectSpecular,seen*material.specularColorBlended*mix(.55,1.,clamp(ray.y*3.+1.,0.,1.)),polish);
      }
      #ifdef USE_CLEARCOAT
        if(carFinish.z>.3){
          vec3 ray=transformDirectionByInverseViewMatrix(reflect(-eye,clearcoatNormal),viewMatrix);
          vec3 seen=textureLod(streetSky,boxRay(pos,ray,streetCenter,streetBox,1.),.5).rgb;
          float graze=.045+.955*pow(clamp(1.-dot(clearcoatNormal,eye),0.,1.),5.);
          clearcoatSpecularIndirect=mix(clearcoatSpecularIndirect,seen*graze,step(.75,carFinish.z));
        }
      #endif
    }
    // The bulb and its cap hide the middle of the reflector.
    reflectedLight.indirectSpecular*=1.-.7*bulb*(1.-cap)*step(.75,metalnessFactor);
    #include <aomap_fragment>
  `).replace('#include <opaque_fragment>',`
    if(carFinish.w<0.){
      // Rotate the hub offset into world space without translation.
      float height=dot(carAxes*bodyPos,viewMatrix[1].xyz)/(-carFinish.w);
      float shade=.68*smoothstep(.3,1.,height)+.53*smoothstep(.66,1.,-height);
      outgoingLight*=1.-shade;
    }
    #include <opaque_fragment>
  `)
}
