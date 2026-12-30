// Keep a margin around mixed pixels. The blue channel also marks water,
// so testing just the red grass weight would plant the river.
export function plantable(rgba:Uint8ClampedArray,i:number){
  return rgba[i]>122&&rgba[i+1]<6&&rgba[i+2]<6&&rgba[i+3]>136
}

// Each grass cell covers four native terrain pixels. Averaging them
// erases thin asphalt edges, so keep the weakest valid coverage instead.
export function plantingMask(rgba:Uint8ClampedArray,width:number){
  const mask=new Uint8Array(width*width/4)
  const stride=4*width
  for(let row=0,k=0;row<width;row+=2){
    for(let i=row*stride;i<(row+1)*stride;i+=8,k++){
      const j=i+stride
      if(plantable(rgba,i)&&plantable(rgba,i+4)&&plantable(rgba,j)&&plantable(rgba,j+4)){
        mask[k]=Math.min(rgba[i],rgba[i+4],rgba[j],rgba[j+4])
      }
    }
  }
  return mask
}

export const terrainStep=4
export function terrainY(x:number,z:number,cols:number,y:(i:number)=>number){
  const u=x/terrainStep,v=z/terrainStep,i=Math.floor(u),j=Math.floor(v)
  const a=u-i,b=v-j,k=j*(cols+1)+i
  // Match the diagonal in PlaneGeometry rather than sampling the smoother
  // DEM again. Bilinear interpolation lets clumps float over steep banks.
  return a+b<=1?y(k)*(1-a-b)+y(k+1)*a+y(k+cols+1)*b:
    y(k+cols+2)*(a+b-1)+y(k+1)*(1-b)+y(k+cols+1)*(1-a)
}

// Half a four-metre camera square on the diagonal plus the 7.6 m
// vertex fade. Beyond this radius no blade is visible at any heading.
export const reach=10.5
const rate=4
export const capacity=(2*reach*rate)**2
function lawnSeed(a:number,b:number){
  let seed=Math.imul(a,73856093)^Math.imul(b,19349663)
  seed=Math.imul(seed^(seed>>>16),0x7feb352d)
  seed=Math.imul(seed^(seed>>>15),0x846ca68b)
  return seed^(seed>>>16)
}

// Float32 instance positions on the eastern edge can round the last
// jitter step up into the next planting cell. Keep each root in its cell.
function rootX(a:number,seed:number,rate:number){
  const x=Math.fround((a+(seed&255)/256)/rate)
  return x===(a+1)/rate?x-2/(rate*256):x
}

export function lawnPoints(cx:number,cz:number,visit:(x:number,z:number,seed:number)=>void,far=reach,rate=4){
  for(let a=(cx-far)*rate;a<(cx+far)*rate;a++){
    for(let b=(cz-far)*rate;b<(cz+far)*rate;b++){
      const seed=lawnSeed(a,b)
      let x=rootX(a,seed,rate)
      const z=(b+((seed>>>8)&255)/256)/rate
      if(rate===2){
        // Both layers are needed during the fade. If their roots coincide,
        // move the sod half a planting cell without crossing a paving edge.
        const i=Math.floor(x*4),j=Math.floor(z*4),near=lawnSeed(i,j)
        if(rootX(i,near,4)===x&&(j+((near>>>8)&255)/256)/4===z){
          x+=x-i/4<.125 ? .125 : -.125
        }
      }
      visit(x,z,seed>>>16)
    }
  }
}

// Match the texture unit's linear lookup in the flipped aerial grid. The
// density used to jump by an entire pixel (about 10 m) across a straight line.
export function coverAt(data:Uint8Array,width:number,height:number,u:number,v:number){
  const x=Math.min(width-1,Math.max(0,u*width-.5))
  const z=Math.min(height-1,Math.max(0,v*height-.5))
  const i=Math.floor(x),j=Math.floor(z),a=x-i,b=z-j
  const k=4*(width*j+i)+3,right=i+1<width?4:0,down=j+1<height?4*width:0
  const green=((data[k]*(1-a)+data[k+right]*a)*(1-b)+(data[k+down]*(1-a)+data[k+down+right]*a)*b)/255
  // Match aerialWeight and lawnTone outside the original Sentinel image.
  // Clamping alone repeats a single shore pixel across the western extension.
  if(u>=0&&u<=1&&v>=0&&v<=1)return green
  const t=Math.min(1,Math.max(-u*11445,(u-1)*11445,-v*10563,(v-1)*10563)/55)
  return green+(.5-green)*t*t*(3-2*t)
}

// One indexed mesh per field. The same six blades bend in different
// directions, with a darker base under the tips of neighbouring blades.
export function bladeCluster(){
  const positions:number[]=[],colors:number[]=[],indices:number[]=[]
  for(let i=0;i<6;i++){
    const a=2.39996*i,dx=Math.cos(a),dz=Math.sin(a)
    const r=.022+.132*Math.sqrt(i/5),x=r*dx,z=r*dz
    const h=1-.078*i+.124*Math.sin(i*7.9)
    const lean=.11+.22*i/5
    const w=.010+.0035*Math.cos(i*5)
    const tint=.87+.19*Math.cos(i*1.7)
    const row=(t:number,angle:number,half:number)=>{
      const u=x+dx*lean*t*t,v=z+dz*lean*t*t
      positions.push(u-half*Math.sin(angle),t*h,v+half*Math.cos(angle))
      positions.push(u+half*Math.sin(angle),t*h,v-half*Math.cos(angle))
    }
    const k=positions.length/3
    row(0,a-.42,w)
    row(.61,a+.19,w*.69)
    positions.push(x+dx*lean,h,z+dz*lean)
    colors.push(.053,.071,.021, .068,.086,.026,
      .149*tint,.181*tint,.046, .112*tint,.166*tint,.039,
      .31*tint,.369*tint,.114*tint)
    indices.push(k,k+1,k+2, k+2,k+1,k+3, k+2,k+3,k+4)
  }
  return {positions,colors,indices}
}

// A computer sows whole turf instead of separate clumps. Short single-triangle
// blades cover a grid cell evenly. Ten of them have as many vertices as one
// clump above and 10 triangles instead of 18.
// Beyond the first ring stand larger sods, one per half-metre cell. Half a
// camera square plus their 15.5 m fade gives the outer radius.
export const sodReach=18.5
export const sodCapacity=capacity+(2*sodReach*2)**2
export function turfPatch(){
  const positions:number[]=[],colors:number[]=[],indices:number[]=[]
  for(let i=0;i<10;i++){
    const a=2.39996*i,r=.47*Math.sqrt((i+.4)/10),x=r*Math.cos(a),z=r*Math.sin(a)
    const turn=a*1.7+1.1*Math.sin(i*5.1),lean=.1+.24*Math.abs(Math.sin(i*3.3))
    const w=.03+.01*Math.cos(i*4.1),h=.78+.34*Math.sin(i*7.9)
    const c=Math.cos(turn),s=Math.sin(turn)
    positions.push(x-w*s,0,z+w*c, x+w*s,0,z-w*c, x+lean*c,h,z+lean*s)
    const tip=1.62+.34*Math.cos(i*2.3)
    colors.push(.5,.54,.44, .5,.54,.44, tip,tip*1.02,tip*.9)
    indices.push(i*3,i*3+1,i*3+2)
  }
  return {positions,colors,indices}
}

// The value noise of the ground shader, in single precision like the shader's
// own. Turf then stands on the green clumps drawn under it and leaves the
// trodden dust bare.
const f32=Math.fround,fract=(v:number)=>f32(v-Math.floor(v))
function groundHash(x:number,y:number){
  let a=fract(f32(x*f32(.1031))),b=fract(f32(y*f32(.1031))),c=a
  const d=f32(f32(f32(a*f32(b+33.33))+f32(b*f32(c+33.33)))+f32(c*f32(a+33.33)))
  a=f32(a+d);b=f32(b+d);c=f32(c+d)
  return fract(f32(f32(a+b)*c))
}
export function groundNoise(x:number,y:number){
  const i=Math.floor(x),j=Math.floor(y)
  let u=x-i,v=y-j
  u*=u*(3-2*u);v*=v*(3-2*v)
  const top=groundHash(i,j)*(1-u)+groundHash(i+1,j)*u
  return top*(1-v)+(groundHash(i,j+1)*(1-u)+groundHash(i+1,j+1)*u)*v
}
