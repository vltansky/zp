import type {Boulder} from '../talus.ts'

// Survey outlines refer to the pre-2023 pool. The basin's exact seat on
// the small rock is estimated from the outline, not a surveyed position.
export function bowlStone(rocks:Boulder[]){
  return rocks.find(b=>b.formation===154912323&&Math.hypot(b.x+2402,b.z+1740)<1)
}

export function stackProfile({formation,x,z}:Boulder){
  switch(formation){
    case 154912323:return {width:.62,tilt:.12,tone:1.14}
    case 154912342:return {width:.68,tilt:.10,tone:1.31}
    case 154912343:return {width:.54,tilt:.18,tone:1.23}
    // Pokhylyi has tilted slabs. Project a common dip across the block
    // faces instead of reversing it at every alternating fracture.
    case 154912344:return {width:.57,tilt:.125+.065*Math.sin(x*.26+z*.18),tone:1.21,dip:.85+.48*Math.sin(x*.12+z*.08)}
  }
}

export function carveBowl(rock:Boulder,position:number[],color:number[]){
  const {x,y,z,r,height}=rock
  const top=y+height
  const sides=20
  type Vertex=[number,number,number,number]
  function add([u,h,v,t]:Vertex){
    position.push(x+u,h,z+v)
    color.push(t*.96,t*.98,t)
  }
  const columns:Vertex[][]=[]
  for(let i=0;i<sides;i++){
    const a=2*Math.PI*i/sides,c=Math.cos(a),s=Math.sin(a)
    const crack=Math.sin(3*a)+.64*Math.sin(7*a+.7)
    const wear=.052*crack+.06*Math.cos(a+.75)
    const point=(radius:number,h:number,t:number):Vertex=>[radius*c,h,radius*s,t]
    columns.push([
      point(r*(1+.06*crack),y-.022,.57),
      point(r*(.89+.055*crack),top-1.03+.32*crack,.86),
      point(r*(.66+.044*crack),top-.21+.19*crack,1.15),
      point(1.34+.1*crack,top+wear,1.31),
      point(1.01+.055*crack,top-.025+wear,1.17),
      point(.92+.029*crack,top-.18+.36*wear,.68),
      point(.79+.02*crack,top-.81+.48*wear,.39),
      point(.49+.03*crack,top-1.13+wear,.26)
    ])
  }
  // Continue the same winding around the lip and down the inside wall.
  // A cap across the opening would hide the hollow when viewed from above.
  for(const [i,a] of columns.entries()){
    const b=columns[(i+1)%sides]
    for(let k=1;k<a.length;k++){
      add(a[k-1]);add(a[k]);add(b[k-1])
      add(b[k-1]);add(a[k]);add(b[k])
    }
    add(a[7]);add([0,top-1.26,0,.19]);add(b[7])
  }
}
