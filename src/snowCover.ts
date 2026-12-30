import type * as T from 'three'
import {winter} from './season.ts'

// Snow on everything that faces the sky: roofs, sills, cars, benches, branches,
// shoulders. It is laid in the last step before a surface is lit, inside Three's
// own shader chunks, so every material gets it without knowing about winter.
// The terrain, crowns and far country lay their own (`SNOW_OWN`).

// x how much lies, y where it begins to fade out near the eye, so hands and a
// dashboard stay clean. A typed array stays shared when Three copies uniforms.
export const holidaySnow={value:0}
const rule=new Float32Array([Number(winter),.55,0,0])
export const snowRule={value:rule}

/** Indoors nothing lies on the floor, and in a cabin nothing on the wheel. */
export function layoutSnow(indoors:boolean,cabin:boolean,rooms:number,reduced=false){
  rule[0]=indoors?0:Math.max(Number(winter),holidaySnow.value)
  rule[1]=cabin?1.9:.55
  rule[2]=rooms
  rule[3]=Number(reduced) // The frame budget can recover without recompiling shaders.
}

export const snowPowder='vec3(.80,.845,.91)'

/** Mark a material whose shader lays its own snow, or none at all. */
export function ownSnow<M extends T.Material>(m:M):M{
  m.defines={...m.defines,SNOW_OWN:''}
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
export const groundSnow=(powder:boolean)=>`
 float snowLay=0.;
 vec2 snowSlope=vec2(0.);
 float snowWet=0.;
 {
   // A shallow wind-packed surface. Offset only the powder together with
   // its normal detail, keeping kerbs, road markings and water registered.
   vec2 wind=vec2(.86,.51);
   mat2 grainFrame=mat2(wind.x,-wind.y,wind.y,wind.x);
   vec2 ridgeUV=(grainFrame*st)*vec2(.72,1.85);
   vec3 ridgeSample=snowSample(ridgeUV);
   float bank=ridgeSample.x;
   float loose=1.-smoothstep(.12,.84,m.g+m.b+paint);
   float depthScale=mix(.018,.065,loose)*(1.-smoothstep(8.,24.,camDist));
   vec3 ray=cameraPosition-terrainPosition;
   vec2 powderAt=st+ray.xz/max(abs(ray.y),.28*camDist+.01)*(bank-.5)*depthScale;
   vec3 fineSample=snowSample(powderAt*1.7),roughSample=snowSample(powderAt*7.3);
   float snowBroad=groundNoise(st*.19+3.),snowFine=fineSample.x,snowRough=roughSample.x;
   vec3 powder=${snowPowder}*(.93+.1*snowBroad);
   float broken=(snowRough-.5)*.28+(snowFine-.5)*.35;
   float hardWalk=smoothstep(.16,1.,m.b+broken*2.1+(bank-.5)*.55),carriage=smoothstep(.24,.85,m.g+paint+broken*.42);
   // Feet pack a pavement in wandering patches and leave the rest soft.
   float trod=smoothstep(.36,.66,groundNoise(st*.42+11.)*.55+snowFine*.3+snowRough*.15);
   vec3 pressed=mix(powder*.96,vec3(.52,.565,.635)*(.86+.28*snowRough),.62*trod);
   // Two bands per lane from the wear map, then the slush thrown to the kerb.
   float worn=_wear.r*(1.-_wear.b)*_fade;
   // Break the rut lips with the same granular field that perturbs the
   // normal. Filter it before the clods shrink below a screen pixel.
   float rutGrain=(snowRough-.5)*(1.-smoothstep(.025,.105,max(length(stDx),length(stDy))));
   float band=smoothstep(.22,.62,worn+(snowFine-.5)*.68+(snowBroad-.5)*.38+rutGrain*.65);
   float pile=smoothstep(.12,.5,_wear.g*(1.-_wear.r)*_fade+(snowFine-.5)*.3);
   vec3 ice=mix(vec3(.49,.525,.58),vec3(.36,.375,.4),smoothstep(.35,.75,snowBroad*.6+snowRough*.4));
   vec3 lane=mix(ice,mix(vec3(.17,.17,.175),diffuseColor.rgb*.8,.6),band*(.55+.3*snowRough));
   lane=mix(lane,powder*mix(.8,.97,snowRough),pile*.9);
   lane=mix(lane,mix(ice,powder,.3),1.-_fade);
   // Sand collects on both lips of a rut. The bottom stays dark and wet.
   float slush=smoothstep(.15,.55,band)*(1.-smoothstep(.55,.95,band));
   lane=mix(lane,vec3(.34,.31,.275)*(.68+.58*snowRough),slush*.78+pile*.13);
   snowWet=carriage*band*(1.-pile)*(.55+.45*snowFine);
   lane*=1.-.34*snowWet+rutGrain*(.32+.86*slush)*_fade;
   vec3 cover=mix(powder,pressed,hardWalk);
   cover=mix(cover,lane,carriage);
   snowLay=${powder?'protectedGround':'underRoof(terrainPosition)'}?0.:1.-smoothstep(.02,.4,water);
   // Feet and wheels: the floor of a print lies deeper, so look it up where
   // the ray through this pixel meets it. Lawns are soft, the road is thin.
   vec2 trodSlope=vec2(0.);
   if(camDist<27.&&snowRule.w<.5){
     float thick=mix(mix(.17,.075,hardWalk),.02,carriage);
     vec2 pit=trailAt(st);
     if(pit.x+pit.y>.004){
       vec2 slant=ray.xz/max(ray.y,.35*camDist+.01)*thick;
       vec2 floorAt=st-slant*pit.x;
       pit=trailAt(floorAt);
       vec2 e=vec2(trailTexel,0.);
       vec2 east=trailAt(floorAt+e.xy)-trailAt(floorAt-e.xy),south=trailAt(floorAt+e.yx)-trailAt(floorAt-e.yx);
       float keep=1.-smoothstep(17.,27.,camDist);
       trodSlope=clamp((vec2(east.x,south.x)-.5*vec2(east.y,south.y))*thick/(2.*trailTexel),-1.1,1.1)*keep;
       // Pressed snow is denser and bluer, and its floor sees less sky.
       float firm=pit.x*keep*(1.-.8*carriage);
       cover*=mix(vec3(1.),vec3(.70,.775,.88),firm*mix(1.,.8,hardWalk));
       cover=mix(cover,powder*1.05,.5*pit.y*keep*(1.-.6*carriage));
     }
   }
   diffuseColor.rgb=mix(diffuseColor.rgb,cover,snowLay);
   // Soft hollows of a metre and less. They fade before they could shimmer.
   float near=(1.-smoothstep(30.,75.,camDist))*snowLay;
   if(near>0.){
     float deep=mix(mix(1.,.72-.39*trod,hardWalk),.24+.78*pile+.47*slush,carriage);
     // A cool occluded side and a pale crest keep the relief legible
     // even when the diffuse sky supplies nearly all the light.
     float crest=smoothstep(.16,.84,bank*.66+snowFine*.24+snowRough*.1);
     vec3 relief=mix(vec3(.64,.71,.81),vec3(1.12,1.11,1.08),crest);
     float contact=smoothstep(.25,1.,groundMask.a);
     diffuseColor.rgb*=mix(vec3(1.),relief,deep*near)*mix(1.-.21*near,1.,contact);
     // Frequency-scaled derivatives. Roll off the finest relief before
     // a pixel covers a significant fraction of a clump.
     float footprint=max(length(stDx),length(stDy));
     float fine=1.-smoothstep(.018,.055,footprint);
     // Granular crust breaks into clods along compressed paths.
     // Filter in world units, before the grain drops below two pixels.
     float macroGrain=smoothstep(.22,.76,snowRough*.72+snowFine*.28);
     float crystals=1.-smoothstep(.009,.024,footprint);
     float crust=.5;
     if(crystals>0.&&snowRule.w<.5)crust=groundNoise(powderAt*31.+snowRough*.45);
     diffuseColor.rgb*=1.+near*(.48+.52*deep)*(
       .36*(macroGrain-.5)*fine+.46*(crust-.5)*crystals);
     vec2 ridge=ridgeSample.yz*vec2(.12,.30)*grainFrame;
     snowSlope=-(ridge+.20*fineSample.yz
                  +.28*fine*roughSample.yz)*deep*near;
     snowSlope+=trodSlope*snowLay;
     // A crystal stays in its cell as the eye turns. Its glint follows
     // the half-vector and fades out before the cell becomes subpixel.
     if(snowRule.w<.5&&riverSun.w>0.&&footprint<.024){
       vec2 grid=st*38.;
       float seed=groundHash(floor(grid));
       vec3 halfDir=normalize(riverSun.xyz+normalize(cameraPosition-terrainPosition));
       float alignment=dot(halfDir.xz,vec2(.8,.6));
       float flash=smoothstep(.987,1.,seed)*(1.-smoothstep(.015,.12,abs(alignment-(seed-.9935)*110.)));
       vec2 q=fract(grid)-.5;
       flash*=1.-smoothstep(.015,.25,dot(q,q));
       diffuseColor.rgb+=flash*(1.-smoothstep(.006,.024,footprint))*riverSun.w*(1.-carriage*.8)*snowLay;
     }
   }
 }
`
/** Whitens a flat colour of the far country. `wild` is where trees break it. */
export const farSnow=(land:string,wild='0.')=>winter?`${land}=mix(${land},vec3(.62,.665,.735),mix(.9,.42,${wild}));`:''
