export type Jet={surge?:number;x:number;z:number;height:number;floor?:number;crest:number;dx:number;dz:number;spread:number;count:number}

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

// Фонтан Жизни, relative to its water plane (0.36 m above the site base).
// Forty rim nozzles arc onto the water just outside the red drum, ten
// uprights stand near the rim and a crown of sixteen rises above the
// sphere. Heights follow the 2013 Commons view; the programme varies.
export function lifeJets():Jet[]{
  const jets:Jet[]=[]
  for(let i=0;i<40;i++){
    const a=i*Math.PI/20,u=Math.sin(a),v=Math.cos(a)
    jets.push({x:5.86*u,z:5.86*v,height:.05,crest:i%2?1.35:2.18,dx:-4.02*u,dz:-4.02*v,spread:.12,count:i%2?105:135})
  }
  for(let i=0;i<10;i++){
    const a=(i+.5)*Math.PI/5
    jets.push({...upright(6*Math.sin(a),6*Math.cos(a),.05,1.84+.7*(i%2),240),spread:.3})
  }
  // The crown lands on the sphere and the upper dish, not on the basin.
  for(let i=0;i<16;i++){
    const a=i*Math.PI/8,r=.18+.1*(i%2),u=Math.sin(a),v=Math.cos(a)
    jets.push({x:u*r,z:v*r,height:2.64,crest:5.24+.65*((i*5)%3),floor:1.25,dx:.75*u,dz:.75*v,spread:.25,count:150})
  }
  return jets
}

// Вознесеновский парк pond: a radial fan of arcs from a submerged head
// and a sheaf of tall slightly splayed columns at its centre.
export function pondJets():Jet[]{
  const jets:Jet[]=[]
  for(let i=0;i<18;i++){
    const a=i*Math.PI/9,c=Math.cos(a),s=Math.sin(a),r=3.5+1.28*((i*7)%18)/17
    jets.push({x:0,z:0,height:.12,crest:2.12,dx:r*c,dz:r*s,spread:.16,count:120})
    jets.push({...upright(0,0,.05,3.8+((i*5)%9)/8,170),dx:.35*c,dz:.35*s,spread:.2})
  }
  return jets
}

// Water poured over the crown of a stone ball spreads into a low bell.
export function domeJets(top:number,reach:number):Jet[]{
  return Array.from({length:18},(_,i)=>{
    const a=i*Math.PI/9
    return {x:0,z:0,height:top,crest:top+.08,floor:.05,dx:reach*Math.cos(a),dz:reach*Math.sin(a),spread:.05,count:55}
  })
}

// Arcs are drawn as continuous streams and must keep their exact path.
// Only free columns and short bells breathe with the pump.
export const pulsing=(j:Jet)=>Math.hypot(j.dx,j.dz)<2

// Where each jet meets its floor. Neighbouring impacts merge into one
// spreading ring so a dense crown does not stack translucent discs.
export function splashes(jets:Jet[]){
  const out:{x:number;y:number;z:number;r:number}[]=[]
  for(const j of jets){
    const [x,,z]=waterPath(j,1),y=j.floor??0
    const r=Math.min(1.1,Math.max(.18,.14+.55*j.spread+.05*(j.crest-j.height)))
    const near=out.find(s=>s.y===y&&Math.hypot(s.x-x,s.z-z)<.45*(s.r+r))
    if(near)near.r=Math.max(near.r,r)
    else out.push({x,y,z,r})
  }
  return out
}

// Twelve jets on the rectangular walk-through grate. The row spacing
// is estimated from the opening photographs (see docs/places/balka-raduga.md).
export function jumpingJets():Jet[]{
  return Array.from({length:12},(_,i)=>{
    const row=Math.floor(i/4),col=i%4
    return {...upright((col-1.5)*1.5,(row-1)*1.3,.042,1.12,540),spread:.17,surge:.78}
  })
}
