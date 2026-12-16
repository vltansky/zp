import type * as T from 'three'

type Program=Parameters<T.MeshStandardMaterial['onBeforeCompile']>[0]

const folds=`
  varying vec3 vSheet;
  void foldedSteel(inout vec3 paint,inout float rough,inout vec3 n){
    vec2 uv=vSheet.xy;
    vec2 pixel=fwidth(uv);
    if(abs(vSheet.z)<1.)return;
    bool laps=vSheet.z<0.;
    float pitch=abs(vSheet.z);
    float at=laps?uv.y:uv.x;
    float span=(laps?pixel.y:pixel.x)/pitch;
    float visible=1.-smoothstep(.16,.72,span);
    float u=fract(at/pitch+.5)-.5;
    // Siding has a lower lip. Pressed steel has shallow rounded
    // shoulders on either side of each narrow raised rib.
    float blur=.018+.42*span;
    float band=1.-smoothstep(.113-blur,.113+blur,abs(u));
    float slope=sign(u)*max(0.,1.-abs(abs(u)-.113)/(.073+blur));
    if(laps){
      float aa=max(.005,span);
      band=clamp((.038+.5*aa-abs(u))/aa,0.,min(1.,.076/aa));
      slope=.22-band*1.35;
    }
    if(pitch>300.){
      band=1.-smoothstep(.007-blur*.21,.007+blur*.21,abs(u));
      slope=0.;
    }
    float rib=floor(at/pitch+.5);
    float grain=fract(sin(rib*5.63+pitch)*378.48)-.5;
    float runoff=1.-smoothstep(.0,118.,uv.y);
    float stain=(.15+.16*grain)*runoff;
    float contrast=laps?.27:pitch>300.?.38:.13;
    paint*=1.-stain+visible*(grain*.068-contrast*band);
    rough=mix(rough,.86,clamp(stain+visible*band*.14,.0,1.));
    vec3 up=mat3(viewMatrix)[1];
    vec3 axis=laps?up:cross(up,n);
    n=normalize(n+visible*axis*slope*(laps?.36:.37));
  }
`
export function claddingShader(s:Program){
  s.vertexShader='attribute vec3 sheetProfile; varying vec3 vSheet;\n'+s.vertexShader.replace(
    '#include <begin_vertex>','#include <begin_vertex>\n vSheet=sheetProfile;')
  s.fragmentShader=folds+s.fragmentShader.replace('#include <normal_fragment_maps>',`
    #include <normal_fragment_maps>
    foldedSteel(diffuseColor.rgb,roughnessFactor,normal);
  `)
}
