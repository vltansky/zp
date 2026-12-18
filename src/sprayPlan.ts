export type Jet={x:number;z:number;height:number;floor?:number;crest:number;dx:number;dz:number;spread:number;count:number}

// Local coordinates are measured from the water plane. The two heights
// are absolute above it, so changing the nozzle does not move the crest.
export function upright(x:number,z:number,height=.06,crest=1.22,count=980):Jet{
  return {x,z,height,crest,dx:0,dz:0,spread:.41,count}
}

export function festivalJets(){
  const jets:Jet[]=[]
  for(const x of [-7.7,7.7])for(const z of [-7.7,7.7]){
    for(let i=0;i<16;i++){
      const angle=i*Math.PI/8,c=Math.cos(angle),s=Math.sin(angle)
      jets.push({x:x+3.65*c,z:z+3.65*s,height:.085,crest:1.62+.36*(i%2),
        dx:-2.38*c,dz:-2.38*s,spread:.19,count:211})
    }
  }
  for(let i=0;i<36;i++){
    const angle=i*Math.PI/18,c=Math.cos(angle),s=Math.sin(angle)
    jets.push({x:2.94*c,z:2.94*s,height:.42,crest:2.85+.64*Math.cos(angle*4),
      dx:2.24*c,dz:2.24*s,spread:.43,count:259})
  }
  jets.push({...upright(0,0,.84,4.82,3750),spread:1.18})
  return jets
}

export function bowlJets(){
  const jets=[upright(0,0,1.09,1.78,490)]
  for(let i=0;i<12;i++){
    const a=i*Math.PI/6,c=Math.cos(a),s=Math.sin(a)
    jets.push({x:c*.71,z:s*.71,height:1.02,crest:1.08,dx:c*.64,dz:s*.64,spread:.09,count:69})
  }
  return jets
}

// The May 2012 rim spans about 210 px and the brightest spray about 70 px.
// Local coordinates refer to the horizontal water surface, not the sloping apron.
export function poliakJets():Jet[]{
  const jets:Jet[]=[]
  for(let i=0;i<32;i++){
    const a=i*Math.PI/16,c=Math.cos(a),s=Math.sin(a)
    const reach=3.42+.075*Math.sin(a*9)
    jets.push({x:.21*c,z:.21*s,height:.67,crest:2.54+.17*Math.cos(a*8),
      dx:reach*c,dz:reach*s,spread:.136,count:i%2?111:151})
    jets.push({...upright((reach+.21)*c,(reach+.21)*s,.012,.09+.038*Math.cos(3*a),39),spread:.183})
  }
  for(let i=0;i<9;i++){
    const a=i*Math.PI*2/9
    jets.push({...upright(.08*Math.cos(a),.08*Math.sin(a),.6,2.78+.21*Math.sin(3*a),348),spread:.52})
  }
  jets.push({...upright(0,0,.07,1.27,2070),spread:.94})
  return jets
}

// Fraction of flight time, not of arc length. This keeps the bright
// continuous jet and the free droplets on the same parabolic path.
export function waterPath(j:Jet,t:number):[number,number,number]{
  const vy=Math.sqrt(19.62*(j.crest-j.height))
  const flight=(vy+Math.sqrt(vy*vy+19.62*(j.height-(j.floor??0))))/9.81
  const age=t*flight
  return [j.x+j.dx*t,j.height+age*(vy-4.905*age),j.z+j.dz*t]
}
