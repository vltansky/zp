import {markFront} from './damageFronts.ts'
import {interiors} from './retail.ts'
import type {Face} from './masonry.ts'
import {device} from './deviceProfile.ts'
import {hoursShader} from './shopHours.ts'

// Panes within a display share its width and consecutive intervals in U.
// Frames stay on their individual chords, including on the curved corner.
export type ShopBand=readonly [panel:number,count:number,span:number]

export function displayGlass(f:Face,x:number,y:number,w:number,h:number,index:number,band?:ShopBand,film=false,depth=.268,hours=0){
  markFront(f,'window',x,y,w,h,depth+.018)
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
  if(hours)buf.rooms?.shop(buf.positions.length/3,hours)
}

// Four rows of back walls and four corresponding transparent displays.
export const displayColumns=Math.ceil(interiors.length/4)
// Handheld budgets draw smaller cells instead of letting the renderer shrink
// a wide sheet, so a shop keeps the resolution it had with three columns.
export const displayScale=Math.min(1,2**Math.floor(Math.log2(device.textureSize/Math.max(displayColumns*512,2048))))
export const shopProjection=`
  const float displayColumns=${displayColumns}.;
  uniform sampler2D shopRooms;
  ${hoursShader}
  vec4 displaySample(vec2 uv,vec2 cell,float lod){
    // Cell numbers run down the canvas. Inside a cell +Y points up in the scene.
    // At fractional LOD the coarser mip still contributes. Keep its whole
    // bilinear footprint inside this shop, including the transparent layer.
    // The mobile upload cap shrinks each cell to 128×64 or 64×32.
    // Keep the footprint in source texels when selecting a smaller mip.
    vec2 pixels=vec2(textureSize(shopRooms,0))/vec2(displayColumns,8.);
    float level=max(0.,lod+log2(pixels.y/256.));
    vec2 inset=exp2(ceil(level))*.5/pixels;
    vec2 point=cell+clamp(vec2(uv.x,1.-uv.y),inset,1.-inset);
    return textureLod(shopRooms,vec2(point.x/displayColumns,1.-point.y*.125),level);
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
    // Distances to the closest side and the rear, in metres. Soften the
    // join on both faces without baking shadows into the merchandise.
    float wall=max(0.,min(pos.x,1.-pos.x)*size.x);
    float rear=2.34-t;
    vec3 room;
    if(t==2.34){
      room=displaySample(pos,cell,lod).rgb*(.62+.38*smoothstep(0.,.42,wall));
    }else if(hits.x<hits.y){
      // Each side borrows one rack, leaving the service door on the back
      // wall. Reverse the right-hand rack so both face the aisle.
      float rack=mix(.016,.379,t/2.34);
      if(pos.x>.5)rack=1.-rack;
      room=displaySample(vec2(rack,pos.y),cell,lod).rgb*(.23+.26*smoothstep(0.,.55,rear));
    }else{
      // Recessed light panels above a tiled aisle. Match the fixture spacing
      // to the width of the room, even on a multi-pane shopfront.
      float bays=max(1.,floor(size.x/1.8+.5));
      vec2 lamp=abs(fract(vec2(pos.x*bays,t/1.17))-.5);
      float corner=smoothstep(0.,.43,min(wall,rear));
      if(pos.y>.5){
        room=vec3(.37,.35,.30)*(.53+.47*corner);
        room+=vec3(1.7,1.6,1.37)*(1.-smoothstep(.032,.062,lamp.y))*(1.-smoothstep(.27,.31,lamp.x));
      }else{
        vec2 floorPos=vec2((pos.x-.5)*size.x,t);
        vec2 joint=abs(fract(floorPos/.6)-.5);
        float grout=(1.-smoothstep(.004,.027,min(joint.x,joint.y)))*(1.-smoothstep(1.,3.,lod));
        float pool=1.-smoothstep(.0,.55,length(lamp));
        room=vec3(.18,.16,.13)*(.55+.45*corner)*(.74+.37*pool-.19*grout);
        // Sample the display base directly above this tile. The aisle
        // stays bright between units, including gaps under tables.
        float base=displaySample(vec2(pos.x,.06),cell+vec2(0.,4.),3.).a;
        room*=1.-.68*base*(1.-smoothstep(.05,.51,abs(t-.53)));
      }
    }
    vec4 items=displaySample(uv+stepUV*.53,cell+vec2(0.,4.),lod);
    room=mix(room,items.rgb,items.a*step(.53,t));
    float edgeShade=smoothstep(0.,.055,min(min(uv.x,1.-uv.x),min(uv.y,1.-uv.y)));
    return room*(.32+.23*edgeShade)*vec3(.96,.98,1.);
  }`
