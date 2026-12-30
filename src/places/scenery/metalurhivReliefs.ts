import type {Outline} from './metalurhivFaces.ts'

// Small hand-drawn ridges in the casting's own metre coordinates. One
// quadrant per face keeps the relief and the oxide in a single material.
export function castingGrain(noise:()=>number){
  const n=512,heights=new Float32Array(n*n)
  const stroke=(side:number,path:Outline,width=1.8)=>{
    for(let i=1;i<path.length;i++){
      const [x,y]=path[i-1],[a,b]=path[i]
      const steps=Math.ceil(Math.hypot(a-x,b-y)*280)
      for(let k=0;k<=steps;k++){
        const u=(side%2+(x+.72+(a-x)*k/steps)/1.44)*256
        const v=((side>>1)+(y-1.62+(b-y)*k/steps)/1.7)*256
        const span=Math.ceil(width)
        for(let j=Math.floor(v)-span;j<=v+span;j++)for(let l=Math.floor(u)-span;l<=u+span;l++){
          const r=Math.hypot(l-u,j-v)/width
          const h=Math.max(0,1-r*r)
          heights[j*n+l]=Math.max(heights[j*n+l],h)
        }
      }
    }
  }
  const worker=(side:number,x:number,y:number,h:number,reach:number)=>{
    const line=(points:Outline,w:number)=>stroke(side,points.map(([a,b])=>[x+a*h,y+b*h]),w)
    const scale=h/.45
    const lean=reach>.7?.05:-.038
    line([[lean,.84],[lean,.907]],5.1*scale)
    line([[lean-.081,.898],[lean+.059,.91]],2.35*scale)
    line([[lean,.81],[0,.68],[-.024,.48]],6.7*scale)
    line([[-.066,.728],[.041,.723]],5.6*scale)
    line([[-.067,.63],[-.089,.46],[.045,.46],[.064,.64]],3.9*scale)
    line([[-.061,.47],[-.117,.27],[-.18,.059]],4.4*scale)
    line([[.011,.46],[.105,.24],[.14,.047]],4.65*scale)
    line([[-.23,.028],[-.16,.044]],2.9*scale)
    line([[.13,.042],[.206,.029]],2.9*scale)
    line([[-.085,.735],[-.183,.613],[-.213,.47]],3.15*scale)
    line([[.049,.73],[.158,.696],[.235,reach]],3.27*scale)
  }
  const mill=(s:number,x:number,y:number,w:number)=>{
    stroke(s,[[x,y],[x+w,y],[x+w,y+.12],[x,y+.12],[x,y]],1.4)
    for(let j=1;j<6;j++){
      const u=x+j*w/6
      stroke(s,[[u,y],[u,y+.12]],1)
      if(j%2)stroke(s,[[u,y+.12],[u,y+.22]],2.3)
    }
    stroke(s,[[x,y+.06],[x+w,y+.06]],1)
  }
  mill(0,-.49,2.06,.275)
  worker(0,.17,2.02,.55,.58)
  stroke(0,[[.12,2.07],[.39,2.38],[.38,2.57]])
  worker(1,-.025,2.48,.48,.54)
  worker(1,.2,2.54,.4,.89)
  worker(1,.345,1.95,.48,.95)
  stroke(1,[[.22,1.93],[.21,2.3],[.38,2.46],[.47,2.23],[.47,1.97]])
  mill(2,-.28,2.67,.235)
  worker(2,-.377,2.025,.43,.71)
  worker(2,-.208,2.16,.31,.49)
  worker(2,.273,2.486,.445,.94)
  stroke(2,[[.165,2.95],[.402,2.95],[.372,2.9],[.18,2.9]])
  stroke(2,[[.468,1.94],[.484,2.18],[.526,1.94],[.468,1.94]],1.3)
  worker(3,-.32,2.56,.295,.67)
  worker(3,-.17,2.535,.38,.88)
  worker(3,.326,2.57,.38,.49)
  stroke(3,[[-.42,2.39],[-.17,2.4],[.12,2.48]])
  stroke(3,[[-.42,2.44],[-.17,2.45],[.12,2.53]],1.1)
  for(let i=0;i<11;i++){
    const x=-.395+i*.045,y=2.389+Math.max(0,x+.19)*.27
    stroke(3,[[x,y],[x-.017,y+.064]],.95)
  }
  const data=new Uint8Array(n*n*4)
  for(let i=0;i<heights.length;i++){
    const pit=noise()<.1
    // Encode the narrow shadow around each crest so the relief stays
    // legible on the north-east face even when it receives only skylight.
    const rim=Math.max(heights[i-n*2]??0,heights[i-2]??0,heights[i+2]??0)
    const shade=125*heights[i]-87*rim+56*((heights[i+n]??0)-(heights[i-n]??0))
    const v=Math.min(255,Math.max(10,(pit?68:115+65*noise())+shade))
    data[i*4]=data[i*4+1]=data[i*4+2]=v
    data[i*4+3]=255
  }
  return data
}
