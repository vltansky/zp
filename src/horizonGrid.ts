// World distances are measured from the north-west of the map. Treat the
// middle of each sample cell as its anchor, including at the outer border.
export function coastWeight(pixels:Uint8Array,width:number,height:number,x:number,z:number,cell=10){
  if(x<0||z<0||x>=width*cell||z>=height*cell)return 0
  const u=Math.max(0,Math.min(width-1,x/cell-.5)),v=Math.max(0,Math.min(height-1,z/cell-.5))
  const i=Math.min(width-2,Math.floor(u)),j=Math.min(height-2,Math.floor(v))
  const a=u-i,b=v-j,k=4*(j*width+i)+2,step=width*4
  return ((1-b)*(pixels[k]*(1-a)+pixels[k+4]*a)+b*(pixels[k+step]*(1-a)+pixels[k+step+4]*a))/255
}

// Downsample the 10 m RGBA horizon survey by an integer factor while keeping
// the green water sentinel (>=128) strictly separate from tree crowns (<128),
// so shoreline blocks never average into tall trees or mix river and cliff heights.
export function downsampleHorizon(pixels:Uint8Array,width:number,height:number,step:number){
  const outW=Math.ceil(width/step),outH=Math.ceil(height/step)
  const out=new Uint8Array(outW*outH*4)
  for(let oy=0;oy<outH;oy++){
    const y0=oy*step,y1=Math.min(height,y0+step)
    for(let ox=0;ox<outW;ox++){
      const x0=ox*step,x1=Math.min(width,x0+step)
      let total=0,waterN=0,waterR=0,landN=0,landR=0,landG=0,sumB=0,maxA=0
      for(let y=y0;y<y1;y++)for(let x=x0;x<x1;x++){
        const k=4*(y*width+x),r=pixels[k],g=pixels[k+1],b=pixels[k+2],a=pixels[k+3]
        total++;sumB+=b
        if(a>maxA)maxA=a
        if(g>=128){waterN++;waterR+=r}
        else{landN++;landR+=r;landG+=g}
      }
      const dst=4*(oy*outW+ox)
      if(waterN*2>=total&&waterN>0){
        out[dst]=Math.round(waterR/waterN)
        out[dst+1]=255
      }else{
        out[dst]=landN?Math.round(landR/landN):0
        out[dst+1]=landN?Math.min(127,Math.round(landG/landN)):0
      }
      out[dst+2]=total?Math.round(sumB/total):0
      out[dst+3]=maxA
    }
  }
  return {pixels:out,width:outW,height:outH}
}

// Outer strips are submitted first. Interpolating a range on a logarithmic
// scale keeps the projected spacing similar at the quay and across the river.
export function reachGrid(quality:number){
  const n=[128,224,304][quality],m=[58,94,122][quality]
  const positions=new Float32Array(3*(n+1)*(m+1)),indices=new Uint16Array(6*n*m)
  let index=0
  for(let j=0;j<=m;j++){
    const r=4400*Math.pow(210/4400,j/m)
    for(let i=0;i<=n;i++){
      const k=j*(n+1)+i
      positions[3*k]=2*i/n-1
      positions[3*k+1]=r
      if(i===n||j===m)continue
      indices[index++]=k;indices[index++]=k+1;indices[index++]=k+n+1
      indices[index++]=k+1;indices[index++]=k+n+2;indices[index++]=k+n+1
    }
  }
  return {positions,indices}
}

// The RGB survey owns height, cover and coast weight. Reuse the decoded
// alpha channel for the strongest granite sample in each 10 m footprint.
export function projectGranite(pixels:Uint8Array,width:number,height:number,left:number,top:number,
  cells:Iterable<{i:number;j:number;stone?:Uint8Array}>){
  for(let k=3;k<pixels.length;k+=4)pixels[k]=0
  for(const {i,j,stone} of cells){
    if(!stone)continue
    for(let k=0;k<stone.length;k++){
      if(!stone[k])continue
      const x=Math.floor((i*128+(k%33)*4-left)/10),z=Math.floor((j*128+Math.floor(k/33)*4-top)/10)
      if(x<0||z<0||x>=width||z>=height)continue
      const a=(z*width+x)*4+3
      pixels[a]=Math.max(pixels[a],stone[k])
    }
  }
}

// Angular height of the opposite bank seen from the waterline. The green
// channel marks water (255) or tree cover. Start each sightline only after
// crossing open water so a high embankment behind the viewer can't reflect.
let lutLen=0,lutCos=new Float64Array(0),lutSin=new Float64Array(0)
export function bankProfile(pixels:Uint8Array,width:number,height:number,x:number,z:number,profile:Float32Array,cell=10){
  const len=profile.length
  if(len!==lutLen){
    lutLen=len;lutCos=new Float64Array(len);lutSin=new Float64Array(len)
    for(let i=0;i<len;i++){const a=2*Math.PI*i/len;lutCos[i]=Math.cos(a);lutSin[i]=Math.sin(a)}
  }
  const invCell=1/cell
  profile.fill(0)
  for(let i=0;i<len;i++){
    const dx=lutCos[i],dz=lutSin[i]
    let level=0,wet=0,best=0
    for(let r=10;r<3500;r+=r<600?10:25){
      const u=Math.floor((x+dx*r)*invCell),v=Math.floor((z+dz*r)*invCell)
      if(u<0||v<0||u>=width||v>=height)break
      const k=4*(v*width+u),g=pixels[k+1]
      if(g===255){
        if(!wet)level=pixels[k]*.5
        wet++
      }else if(wet>=3){
        const crown=g*.33<5.5?g*.33:5.5
        const slope=(pixels[k]*.5+crown-level)/r
        if(slope>best)best=slope
      }else wet=0
    }
    profile[i]=best
  }
}
