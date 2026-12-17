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
export function lawnPoints(cx:number,cz:number,visit:(x:number,z:number,seed:number)=>void){
  for(let a=(cx-reach)*rate;a<(cx+reach)*rate;a++){
    for(let b=(cz-reach)*rate;b<(cz+reach)*rate;b++){
      let seed=Math.imul(a,73856093)^Math.imul(b,19349663)
      seed=Math.imul(seed^(seed>>>16),0x7feb352d)
      seed=Math.imul(seed^(seed>>>15),0x846ca68b)
      seed^=seed>>>16
      visit((a+(seed&255)/256)/rate,(b+((seed>>>8)&255)/256)/rate,seed>>>16)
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
  return ((data[k]*(1-a)+data[k+right]*a)*(1-b)+(data[k+down]*(1-a)+data[k+down+right]*a)*b)/255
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
