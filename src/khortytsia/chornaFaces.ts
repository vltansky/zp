import * as T from 'three'

type Vertex=[number,number,number,number]

// The lower edge meets the bench. Higher rings step inland into the
// slope, so the projecting fins have roots even when viewed alongshore.
function buttress(lean:number,dip:number,split:number,cut:number){
  const outline=[
    [1,.34],[.57,.85],[-.61,.86],[-.97,.34],[-1,-.34],
    [-.78,-.72],[-.46,-.93],[-.21,-.84],[-.08,-.59],
    [.04,-.91],[.34,-.98],[.51,-.75],[.77,-.84],[.98,-.41]
  ]
  const columns=outline.map(([x,z],i):Vertex[]=>{
    // Stagger the fissures. Some close halfway up the face and others
    // cross the bedding, avoiding a line of identical vertical slots.
    const groove=lean<-.4?6:lean>.5?11:8
    const relief=i===groove&&cut>.1
    const front=i>=5&&i<=12
    const tone=relief?.67:1
    const chip=.055*Math.sin(i*7+dip*14)
    const joint=split+dip*x+chip
    const crown=Math.max(joint+.19,.88+chip+.08*z-.12*lean*x)
    const notch=(1+chip*7)*cut
    const at=(h:number,depth:number,shift:number,tint:number):Vertex=>{
      const part=Math.sin(lean*9+i*1.27+h*5)
      const seam=relief?.32*(.59+.41*part):0
      const face=front?-.83+.11*part+.07*x+seam:z
      const shear=lean*(h-.46)+.19*Math.sin(h*7+split*15)
      return [x*(1-.22*h)+shear+shift,h,face*depth+.83*h*h+chip*h,tint*tone]
    }
    return [
      at(-.06,.79,0,.54),at(.09+chip,.97,-chip,.81),
      at(joint-.05,1,chip,.99),at(joint-.009,.98,0,.89),
      at(joint,.98-notch,0,.33),at(joint+.016,.91,chip,.72),
      at(joint+.062,.99,chip,1.07),at(crown-.11,.91,-chip,.96),
      at(crown,.72,0,1.09)
    ]
  })
  const positions:number[]=[],colors:number[]=[]
  function triangle(a:Vertex,b:Vertex,c:Vertex){
    for(const [x,y,z,t] of [a,b,c]){
      positions.push(x,y,z)
      colors.push(t*.96,t*.97,t)
    }
  }
  for(let i=0;i<columns.length;i++){
    const a=columns[i],b=columns[(i+1)%columns.length]
    for(let j=0;j<a.length-1;j++){
      triangle(a[j],a[j+1],b[j])
      triangle(b[j],a[j+1],b[j+1])
    }
    triangle(a[8],[lean*.54+.19*Math.sin(7+split*15),1,.94,1],b[8])
    triangle(a[0],b[0],[-lean*.52+.19*Math.sin(split*15-.42),-.06,0,.5])
  }
  const geometry=new T.BufferGeometry()
  geometry.setAttribute('position',new T.Float32BufferAttribute(positions,3))
  geometry.setAttribute('color',new T.Float32BufferAttribute(colors,3))
  geometry.computeVertexNormals()
  return geometry
}

export const chornaFaces=[
  buttress(.37,-.21,.39,.17),buttress(-.52,.2,.43,.14),
  buttress(-.12,-.09,.54,.08),buttress(.62,.13,.35,.22)
]
