import type * as T from 'three'
import {winter} from './season.ts'

// Snow on everything that faces the sky: roofs, sills, cars, benches, branches,
// shoulders. It is laid in the last step before a surface is lit, inside Three's
// own shader chunks, so every material gets it without knowing about winter.
// The terrain, crowns and far country lay their own (`SNOW_OWN`).

// x how much lies, y where it begins to fade out near the eye, so hands and a
// dashboard stay clean. A typed array stays shared when Three copies uniforms.
const rule=new Float32Array([1,.55,0,0])
export const snowRule={value:rule}

/** Indoors nothing lies on the floor, and in a cabin nothing on the wheel. */
export function layoutSnow(indoors:boolean,cabin:boolean,rooms:number){
  rule[0]=indoors?0:1
  rule[1]=cabin?1.9:.55
  rule[2]=rooms
}

export const snowPowder='vec3(.80,.845,.91)'

/** Mark a material whose shader lays its own snow, or none at all. */
export function ownSnow<M extends T.Material>(m:M):M{
  if(winter)m.defines={...m.defines,SNOW_OWN:''}
  return m
}

/** Summer plants, fountain jets and litter: gone until spring. */
export function untilSpring<M extends T.Material>(m:M):M{
  if(winter)m.visible=false
  return m
}

// The ground knows what it is made of. Lawns are deep in untouched powder,
// pavements are trodden, and on the carriageway tyres have pressed the snow to
// grey ice and opened the asphalt in two bands. Reads the names of surface.ts.
export const groundSnow=`
 float snowLay=0.;
 vec2 snowSlope=vec2(0.);
 {
   float snowBroad=groundNoise(st*.19+3.),snowFine=groundNoise(st*1.7);
   float snowRough=groundNoise(st*7.3);
   vec3 powder=${snowPowder}*(.93+.1*snowBroad);
   float hardWalk=smoothstep(.3,.75,m.b),carriage=smoothstep(.3,.75,m.g+paint);
   // Feet pack a pavement in wandering patches and leave the rest soft.
   float trod=smoothstep(.36,.66,groundNoise(st*.42+11.)*.55+snowFine*.3+snowRough*.15);
   vec3 pressed=mix(powder*.96,vec3(.52,.565,.635)*(.86+.28*snowRough),.62*trod);
   // Two bands per lane from the wear map, then the slush thrown to the kerb.
   float worn=_wear.r*(1.-_wear.b)*_fade;
   float band=smoothstep(.12,.7,worn+(snowFine-.5)*.5+(snowBroad-.5)*.35);
   float pile=smoothstep(.12,.5,_wear.g*(1.-_wear.r)*_fade+(snowFine-.5)*.3);
   vec3 ice=mix(vec3(.49,.525,.58),vec3(.36,.375,.4),smoothstep(.35,.75,snowBroad*.6+snowRough*.4));
   vec3 lane=mix(ice,mix(vec3(.17,.17,.175),diffuseColor.rgb*.8,.6),band*(.55+.3*snowRough));
   lane=mix(lane,powder*mix(.8,.97,snowRough),pile*.9);
   lane=mix(lane,mix(ice,powder,.3),1.-_fade);
   vec3 cover=mix(powder,pressed,hardWalk);
   cover=mix(cover,lane,carriage);
   snowLay=underRoof(terrainPosition)?0.:1.-smoothstep(.02,.4,water);
   diffuseColor.rgb=mix(diffuseColor.rgb,cover,snowLay);
   // Soft hollows of a metre and less. They fade before they could shimmer.
   float near=(1.-smoothstep(30.,75.,camDist))*snowLay;
   if(near>0.){
     float deep=mix(mix(1.,.55+.5*trod,hardWalk),.35+.9*pile,carriage);
     vec2 e=vec2(.09,0.);
     #define SNOW_H(p) (.34*groundNoise((p)*.9)+.12*groundNoise((p)*3.7+5.)+.035*groundNoise((p)*13.))
     float h0=SNOW_H(st);
     snowSlope=vec2(h0-SNOW_H(st+e),h0-SNOW_H(st+e.yx))*(4.4*deep*near);
     // A few crystals per square metre flash towards the eye.
     vec2 grid=st*95.,cellId=floor(grid);
     float flash=step(.9962,groundHash(cellId+floor(dot(normalize(cameraPosition-terrainPosition),vec3(37.,11.,53.)))));
     diffuseColor.rgb+=flash*(1.-smoothstep(5.,14.,camDist))*(1.-carriage*.8)*.55;
   }
 }
`
/** Whitens a flat colour of the far country. `wild` is where trees break it. */
export const farSnow=(land:string,wild='0.')=>winter?`${land}=mix(${land},vec3(.62,.665,.735),mix(.9,.42,${wild}));`:''
