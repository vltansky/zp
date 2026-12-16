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

// The camera anchor moves in four-metre steps. The outer two metres
// never enter the visible radius, including during a diagonal step.
export const reach=12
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
