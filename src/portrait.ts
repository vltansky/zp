import {BufferAttribute,MathUtils,type Texture,type BufferGeometry,type WebGLProgramParametersWithUniforms} from 'three'

// Keep the original eyelid, lip, jaw and finger seams at arm's length.
// This is the exposure mask used by data/pedestrian_lod.mjs, without
// mesh simplification. Never replace the player's shared index.
export function portraitIndex(g:BufferGeometry){
  const p=g.attributes.position,src=g.index!.array
  const ids=[]
  const visible=(i:number)=>p.getY(i)>1.41||Math.abs(p.getX(i))>.41
  for(let i=0;i<src.length;i+=3){
    if(visible(src[i])||visible(src[i+1])||visible(src[i+2]))ids.push(src[i],src[i+1],src[i+2])
  }
  return new BufferAttribute(new Uint16Array(ids),1)
}

// The same passer can move between three batches. Derive the shape from
// their persistent identity, never from the current draw order.
export function haircut(seed:number){
  const k=(Math.imul(seed^(seed>>>13),0x27d4eb2d)>>>0)%16
  if(k<2)return 'cap'
  if(k<5)return 'short01'
  if(k<8)return 'short04'
  if(k<11)return 'short03'
  if(k<14)return 'bob02'
  return 'ponytail01'
}

// Garment cut. The first three are long sleeves, rare in July. The mix must
// differ from haircut()'s: sharing it put every cap above a sweater.
export function garb(seed:number){
  const h=Math.imul(seed^(seed>>>16),0x7feb352d)>>>0
  return (h>>>16)%100<7?h%3:3+(h>>>8)%5
}
// Trouser colour, independent of the hair and shirt that follow seed>>>3.
export const trouserDye=(seed:number)=>(Math.imul(seed^(seed>>>14),0x85ebca6b)>>>0)/2**32
// Hem height of the legwear in bind-pose metres: 0 for full length, about .53
// for shorts to the knee, .37 for capris. Pensioners mostly keep trousers.
export function hemline(seed:number,cut:number,tile:number){
  const h=Math.imul(seed^(seed>>>12),0x297a2d39)>>>0,share=(h>>>16)/65536
  if(cut<3||share>=(tile%4===3?.12:.5))return 0
  return tile<4?share<.17?.37:share<.33?.53:.63:.5+.05*((h&255)/255)
}
export function features(seed:number){
  const key=Math.imul(seed^(seed>>>16),0x45d9f3b)>>>0
  const width=(key&255)/127.5-1
  const jaw=((key>>>8)&255)/127.5-1
  const stubble=(key>>>16)%5<2?.51+.39*((key>>>24)/255):0
  const cut=haircut(seed)
  const length=cut==='cap'?-.5:((key>>>25)/127-.5)*.55
  const silver=(seed>>>3)%5===2
  const age=(silver?.77:.02)+((key>>>12)%47)/46*(silver?.23:.48)
  const frame=((seed>>>16)%113)/56-1
  const soft=cut==='bob02'||cut==='ponytail01'||(!stubble&&cut==='short03'&&frame<-.35)
  // Rows share a UV layout, columns progress from young to old.
  const tile=(soft?0:4)+(silver?3:age>.31?2:age>.16?1:0)
  return {age,frame,width,jaw,stubble:soft?0:stubble,length,cut,tile}
}

export function blink(seed:number,time:number){
  const period=3.1+(seed%43)*.049
  const t=(time+.42+((seed>>>12)%239)/100) % period
  return MathUtils.smoothstep(t,0,.089)-MathUtils.smoothstep(t,.108,.249)
}

// Looks are separated by a long forward gaze. A slightly different
// cycle per walker avoids synchronising people on the same pavement.
export function glance(seed:number,time:number){
  const t=(time+((seed>>>11)%197)*.031)%(10.8+(seed%43)*.062)
  const look=(at:number,hold:number)=>MathUtils.smoothstep(t,at,at+.35)-MathUtils.smoothstep(t,at+hold,at+hold+.5)
  return ((seed&1)?-1:1)*(.39+.13*((seed>>>8)%19)/18)*(look(2.2,1.08)-.72*look(7.6,1.42))
}

export function portraitPart(name:string){
  if(name.endsWith('.body'))return 'skin'
  if(name.endsWith('low-poly'))return 'eyes'
  if(name.endsWith('eyebrow001'))return 'brows'
  if(name.endsWith('short01'))return 'hair'
  return ''
}

// The skin, eyes and brows share one spatial deformation before skinning.
// Changing a head bone alone would separate the cap and the neckline.
const shape=`
  float jaw=1.-smoothstep(1.563,1.658,position.y);
  float face=smoothstep(1.502,1.542,position.y);
  float front=smoothstep(.077,.135,position.z);
  float cheek=smoothstep(1.55,1.62,position.y)*(1.-smoothstep(1.63,1.683,position.y));
  float nose=(1.-smoothstep(.006,.023,abs(position.x)))*cheek*front;
  transformed.x*=1.+face*(.071*features.x+.127*features.y*jaw+.048*cheek*features.x);
  transformed.y+=face*(.008*features.x*jaw+.005*features.y*front*(1.-jaw));
  float mature=expression.w*face*front;
  transformed.y-=mature*(.005*jaw+.0035*cheek);
  transformed.z+=mature*(.004*nose+.003*jaw);
  float smile=(1.-smoothstep(.007,.021,abs(position.y-1.575)))*smoothstep(.002,.027,abs(position.x))*(1.-smoothstep(.026,.047,abs(position.x)));
  transformed.y+=front*smile*(.002+.0016*features.y);
  transformed.z+=face*front*(.006*jaw*features.y+.009*nose*features.x);
`


// The same rig carries separately modelled eyes and brows. Warp the
// sockets and their contents together, before the eyelids close.
const proportions=`
  float soft=1.-step(3.5,features.w);
  float side=abs(position.x);
  float chin=(1.-smoothstep(1.532,1.611,position.y))*front*face;
  float bridge=(1.-smoothstep(.008,.031,side))*front*cheek;
  float orbit=smoothstep(1.619,1.645,position.y)*(1.-smoothstep(1.666,1.7,position.y))*front;
  float lips=(1.-smoothstep(.009,.027,abs(position.y-1.577)))*(1.-smoothstep(.018,.045,side))*front;
  transformed.x*=1.-soft*(.11*chin+.058*bridge)+.073*features.y*orbit;
  transformed.x+=position.x*lips*(.083*features.x+.044*soft);
  transformed.y+=.005*soft*chin+.0028*features.y*lips;
  transformed.z+=.003*soft*lips-.007*soft*bridge+.0025*features.y*orbit;
`

const complexion=`
  // Atlas rows follow the GLB's top-left UV origin, with the original
  // colour fading back before the jaw, ear seams and distant mip levels.
  vec2 texel=(vMapUv*2048.-vec2(1536.,802.))/512.;
  vec2 margin=min(texel,1.-texel);
  float coverage=smoothstep(.018,.126,min(margin.x,margin.y))*smoothstep(.051,.114,facePoint.z);
  coverage*=smoothstep(1.52,1.555,facePoint.y)*(1.-smoothstep(.008,.05,length(fwidth(texel))));
  vec2 tile=vec2(mod(faceTile,4.),floor(faceTile*.25));
  vec3 detail=texture2D(complexions,(tile+clamp(texel,.014,.986))*vec2(.25,.5)).rgb;
  diffuseColor.rgb=mix(diffuseColor.rgb,detail,atlasReady*coverage*(1.-.23*faceDetail.w));
`

const lids=`
  float eye=1.-smoothstep(.009,.018,abs(abs(position.x)-.032));
  float openZone=(1.-smoothstep(.004,.012,abs(position.y-1.654)))*eye*front;
  transformed.y+=openZone*expression.x*(1.653-position.y);
  transformed.z+=openZone*expression.x*.0034;
`

const hair=`
  float crown=smoothstep(1.663,1.783,position.y);
  float back=(1.-smoothstep(.007,.089,position.z))*(1.-crown);
  float longHair=max(0.,features.w);
  transformed.x*=1.+longHair*(.069+.174*back);
  transformed.y+=longHair*(crown*.022-back*.117);
  if(features.w<-.4){
    float under=smoothstep(1.686,1.744,position.y);
    transformed.y-=under*.022;
    transformed.z=mix(transformed.z,.047+.80*(transformed.z-.047),under);
    transformed.x*=1.-.082*under;
  }
  transformed.z-=longHair*(.011*crown+.05*back);
`

const skinTone=`
  vec3 p=facePoint;
  float cheek=smoothstep(.056,.116,p.z);
  float socket=length(vec2(abs(p.x)-.032,(p.y-1.66)*1.45));
  diffuseColor.rgb*=vec3(1.,.935,.88)*(1.-.29*cheek*(1.-smoothstep(.01,.035,socket)));
  float jawline=smoothstep(1.493,1.543,p.y);
  float temple=smoothstep(.029,.066,abs(p.x));
  float beard=1.-smoothstep(1.56,1.585+.058*temple,p.y);
  float lip=length(vec2(p.x,(p.y-1.573)*2.45));
  beard=max(beard,1.-smoothstep(.025,.033,lip))*smoothstep(.016,.025,lip);
  float root=fract(sin(dot(floor(p*810.),vec3(11.34,32.63,43.53)))*173.19);
  float grain=1.-smoothstep(.0004,.0015,length(fwidth(p)));
  diffuseColor.rgb*=1.-faceDetail.z*beard*jawline*cheek*(.68+(root-.5)*.4*grain);
  float browShade=smoothstep(1.622,1.67,p.y)*(1.-smoothstep(1.669,1.704,p.y))*cheek;
  float age=faceDetail.w;
  float a=abs(p.x);
  float cheekFold=1.-smoothstep(.0008,.005,abs(a-.018-(1.607-p.y)*.47));
  cheekFold*=smoothstep(1.554,1.572,p.y)*(1.-smoothstep(1.597,1.61,p.y));
  float eyeBags=length(vec2(a-.032,(p.y-1.652)*1.4));
  float lidShade=(1.-smoothstep(.001,.006,abs(eyeBags-.022)))*(1.-smoothstep(1.632,1.646,p.y));
  float forehead=1.-smoothstep(.022,.05,a);
  float wrinkles=sin(586.*(p.y-.18*a*a+.0006*sin(p.x*135.)));
  forehead*=smoothstep(1.681,1.693,p.y)*(1.-smoothstep(1.705,1.716,p.y));
  float closeup=1.-smoothstep(.002,.009,length(fwidth(p)));
  diffuseColor.rgb*=1.-.088*browShade-age*cheek*closeup*(.21*cheekFold+.18*lidShade+.033*forehead*wrinkles);
  float lipBand=(1.-smoothstep(.019,.026,lip))*cheek;
  diffuseColor.rgb*=vec3(1.+.051*lipBand,1.-.147*lipBand,1.-.106*lipBand);
  float blush=smoothstep(.025,.046,a)*(1.-smoothstep(.008,.03,abs(p.y-1.612)))*cheek;
  diffuseColor.rgb*=vec3(1.+.08*blush,1.-.055*blush,1.-.046*blush);
  diffuseColor.rgb*=1.+(root-.5)*.103*grain*jawline;
  diffuseColor.rgb*=vec3(1.+.054*faceDetail.y,1.-.053*faceDetail.x,1.-.089*faceDetail.x);
`

export function portraitShader(s:WebGLProgramParametersWithUniforms,part:string,atlas?:{map:{value:Texture|null};ready:{value:number}}){
  if(!part)return
  const mapped=part==='skin'&&atlas
  const varying='varying vec3 facePoint; varying vec4 faceDetail;\n'+(mapped?'flat varying float faceTile;\n':'')
  if(mapped){
    s.uniforms.complexions=atlas.map
    s.uniforms.atlasReady=atlas.ready
    s.fragmentShader='uniform sampler2D complexions; uniform float atlasReady;\n'+s.fragmentShader
  }
  const motion=part==='skin'?lids:part==='hair'?hair:part==='eyes'?'transformed.z-=expression.x*.004;':
    'transformed.z+=.0015;transformed.y+=.002+.0025*sin(60.*abs(position.x))+.003*features.x+soft*.002;'
  s.vertexShader=varying+'attribute vec4 features; attribute vec4 expression;\n'+s.vertexShader.replace('#include <begin_vertex>',
    '#include <begin_vertex>\n facePoint=position; faceDetail=vec4(features.xyz,expression.w);\n'+shape+(part==='hair'?'':proportions)+motion+(mapped?'faceTile=features.w;':'')+`
    float neck=smoothstep(1.509,1.552,position.y);
    vec2 pivot=vec2(0.,.043);
    mat2 look=mat2(expression.z,-expression.y,expression.y,expression.z);
    transformed.xz=mix(transformed.xz,pivot+look*(transformed.xz-pivot),neck);
  `)
  s.vertexShader=s.vertexShader.replace('#include <beginnormal_vertex>',`
    #include <beginnormal_vertex>
    mat2 normalTurn=mat2(expression.z,-expression.y,expression.y,expression.z);
    objectNormal.xz=mix(objectNormal.xz,normalTurn*objectNormal.xz,smoothstep(1.509,1.552,position.y));
  `)
  const shade=part==='skin'?(mapped?complexion:'')+skinTone:part==='eyes'?`
    float iris=1.-smoothstep(.072,.19,diffuseColor.g);
    float light=dot(diffuseColor.rgb,vec3(.42,.47,.11));
    vec3 tint=mix(vec3(.46,.65,.66),vec3(1.,.58,.32),.5+.5*faceDetail.y);
    diffuseColor.rgb=mix(diffuseColor.rgb*.82,tint*light*1.5,iris);
    vec2 glint=facePoint.xy-vec2(sign(facePoint.x)*.032-.002,1.657);
    diffuseColor.rgb+=vec3(.78,.84,.9)*(1.-smoothstep(.00035,.00142,length(glint)));
  `:part==='brows'?'diffuseColor.rgb+=vec3(.10,.067,.047)*(1.-.3*faceDetail.x)+vec3(.12)*pow(faceDetail.w,3.);':''
  s.fragmentShader=varying+s.fragmentShader.replace('#include <map_fragment>','#include <map_fragment>\n'+shade)
}
