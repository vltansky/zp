import {interiors} from './retail.ts'
import type {Face} from './masonry.ts'

// Panes within a display share its width and consecutive intervals in U.
// Frames stay on their individual chords, including on the curved corner.
export type ShopBand=readonly [panel:number,count:number,span:number]

export function displayGlass(f:Face,x:number,y:number,w:number,h:number,index:number,band?:ShopBand,film=false,depth=.268){
  const [panel,count,span]=band??[0,1,w]
  // Keep V's integer part as the shop index. Reserve bit 14 of the
  // packed size for privacy film. Decode before computing parallax.
  // The .003 inset keeps both edges in the same Float32 cell.
  const code=(m:number,limit:number)=>Math.max(1,Math.min(limit,Math.round(m*10)))
  const u=2+256*code(h,63)+code(span,255)+(film?16384:0)
  const left=u+.003+.994*panel/count,right=u+.003+.994*(panel+1)/count
  const buf=f.batches.glass
  f.vertex(buf,[x-w/2,y,depth],0xffffff,left,index+.004)
  f.vertex(buf,[x+w/2,y,depth],0xffffff,right,index+.004)
  f.vertex(buf,[x+w/2,y+h,depth],0xffffff,right,index+.996)
  f.vertex(buf,[x-w/2,y+h,depth],0xffffff,left,index+.996)
  buf.quad()
}

// Four rows of back walls and four corresponding transparent displays.
export const displayColumns=Math.ceil(interiors.length/4)
export const shopProjection=`
  const float displayColumns=${displayColumns}.;
  uniform sampler2D shopRooms;
  vec4 displaySample(vec2 uv,vec2 cell,float lod){
    // Cell numbers run down the canvas. Inside a cell +Y points up in the scene.
    vec2 point=cell+clamp(vec2(uv.x,1.-uv.y),vec2(.009,.017),vec2(.991,.983));
    return textureLod(shopRooms,vec2(point.x/displayColumns,1.-point.y*.125),lod);
  }
  vec3 throughShop(vec2 code,vec3 delta,vec3 n,float lod){
    float index=floor(code.y);
    vec2 cell=vec2(mod(index,displayColumns),floor(index/displayColumns));
    vec2 uv=fract(code);
    uv.y=.061+uv.y*.808;
    vec3 right=vec3(n.z,0.,-n.x);
    float measures=floor(code.x)-2.;
    vec2 size=.1*vec2(mod(measures,256.),floor(measures/256.));
    vec2 stepUV=-vec2(dot(delta,right),delta.y)/max(.05,dot(delta,n))/size;
    stepUV.y*=.808;
    // Intersect a shallow box behind the panes. A separate display closer
    // to the glazing moves less than the back wall as the observer walks.
    vec2 hits=(step(vec2(0.),stepUV)-uv)/(sign(stepUV)*max(abs(stepUV),vec2(.0001))+vec2(.000001));
    if(abs(stepUV.x)<.0001)hits.x=99.;
    if(abs(stepUV.y)<.0001)hits.y=99.;
    float t=min(2.34,min(hits.x,hits.y));
    vec2 pos=uv+t*stepUV;
    vec3 room=displaySample(pos,cell,lod).rgb;
    if(t<2.34){
      vec2 side=hits.x<hits.y?vec2(t/2.34,pos.y):vec2(pos.x,t/2.34);
      vec3 returnWall=displaySample(side,cell,lod).rgb;
      room=hits.x<hits.y?returnWall*.36:mix(vec3(.085,.072,.059),vec3(.37,.35,.30),step(.5,pos.y));
      if(hits.y<hits.x&&pos.y>.5){
        vec2 lamp=abs(fract(side*vec2(3.,2.))-.5);
        room+=vec3(1.7,1.6,1.37)*(1.-smoothstep(.032,.062,lamp.y))*(1.-smoothstep(.27,.31,lamp.x));
      }
    }
    vec4 items=displaySample(uv+stepUV*.53,cell+vec2(0.,4.),lod);
    room=mix(room,items.rgb,items.a*step(.53,t));
    float edgeShade=smoothstep(0.,.055,min(min(uv.x,1.-uv.x),min(uv.y,1.-uv.y)));
    return room*(.32+.23*edgeShade)*vec3(.96,.98,1.);
  }`
