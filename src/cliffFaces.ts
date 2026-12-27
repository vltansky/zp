import * as T from 'three'

// Cross sections run around the block, with the exposed side at negative Z.
// The seam cuts into the same solid so it stays closed from above and below.
function splitFace(dip:number,split:number,lean:number,quarried=false,wear=0){
  const rim:[number,number][]=[
    [.96,.28],[.62,.82],[-.64,.78],[-1,.24],[-.88,-.56],
    [-.53,-.95],[.12,-.84],[.28,-.97],[.75,-.86],[.98,-.47]
  ]
  type Vertex=[number,number,number,number]
  const columns=rim.map(([x,z],i):Vertex[]=>{
    const top=.81+.14*x-.11*Math.sin(i*2+split*12)+.06*z
    const vein=T.MathUtils.clamp(split+dip*x+.13*z+.044*Math.cos(i*7+lean*9),-.32,top-.31)
    const aperture=(.56+.27*Math.cos(i*1.4+dip*10)+.22*Math.sin(lean*14))*(1-.62*wear)
    const recess=.86+.055*wear-.18*aperture
    const front=Math.min(0,z)
    const cut=.15+.11*Math.sin(i*5+dip*7)
    if(quarried){
      // The cut exposes a near-vertical face. Keep the central fracture
      // recessed as it crosses the bedding, with a broken lip at the rim.
      const groove=i===6&&lean<0
      const depth=groove?-.64:i===6?-.94:z
      const shade=groove?.37:1
      return [
        [x,-1,depth,.61*shade],
        [x*1.04,-.68+.09*x,depth*1.04,.81*shade],
        [x,vein-.018*aperture,depth,shade],
        [x*.95,vein-.008*aperture,depth*(lean<0?.85:.925),.32*shade],
        [x*.95,vein+.01*aperture,depth*(lean<0?.85:.925),.27*shade],
        [x,vein+.021*aperture,depth*.98,.84*shade],
        [x+lean*.4,.59+.09*x,depth*.96,shade],
        [x*.96+lean,top-.06,depth*.87+cut*.42,shade],
        [x*.87+lean,top,depth*.79+cut*.63,1.09]
      ]
    }
    return [
      [x*.73,-1,z*.71,.69],
      [x,-.5+.09*x,z,.91],
      [x*.98,vein-.05*aperture,z-.06*front,.96],
      [x*(.86+.08*wear),vein-.017*aperture,z*recess,.39+.18*wear],
      [x*(.86+.08*wear),vein+.013*aperture,z*recess,.26+.2*wear],
      [x*.94,vein+.035*aperture,z*(recess+.08),.63],
      [x*.97+lean*.22,vein+.07*aperture,z*.96,.98],
      [x*.88+lean*.7,top-.18,z*.83+cut,1],
      [x*.69+lean,top,z*.65+cut,1.11]
    ]
  })
  const positions:number[]=[],colors:number[]=[]
  function triangle(a:Vertex,b:Vertex,c:Vertex){
    for(const [x,y,z,t] of [a,b,c]){
      positions.push(x,y,z)
      colors.push(t,t*.99,t*.97)
    }
  }
  for(let i=0;i<columns.length;i++){
    const a=columns[i],b=columns[(i+1)%columns.length]
    for(let j=0;j<a.length-1;j++){
      triangle(a[j],a[j+1],b[j])
      triangle(b[j],a[j+1],b[j+1])
    }
    triangle(a[8],[lean,.86,.15,1.09],b[8])
    triangle(a[0],b[0],[0,-1,0,.68])
  }
  const g=new T.BufferGeometry()
  g.setAttribute('position',new T.Float32BufferAttribute(positions,3))
  g.setAttribute('color',new T.Float32BufferAttribute(colors,3))
  g.computeVertexNormals()
  return g
}

// Share a small set of instanced profiles across tiles and detail levels.
export const cliffFaces=[splitFace(.23,.08,.21),splitFace(-.24,-.06,-.14),splitFace(-.11,.21,.09)]
export const quarryFaces=[splitFace(.13,-.21,.08,true),splitFace(-.09,.25,-.11,true),splitFace(-.16,.04,.04,true)]

// On the low beach blocks the weathered joint opens only a little.
export const bankFaces=[splitFace(.33,.14,.16,false,1),splitFace(-.31,-.13,-.1,false,1),splitFace(.06,.23,.13,false,1)]
