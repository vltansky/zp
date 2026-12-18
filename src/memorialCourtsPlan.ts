// These two OSM paths surround continuous paving in the overhead views.
// Other closed paths enclose lawns, flowers or an entire avenue.
export const courts=[
  {way:1160660803,x:3332.55,z:2127.12,radius:15.5,outer:17.15,pattern:'arcs'},
  {way:946552678,x:-1239.65,z:-1178.79,radius:10,outer:11.3,pattern:'tree'}
] as const

export function onMemorialCourt(x:number,z:number){
  return courts.some(c=>(x-c.x)**2+(z-c.z)**2<=c.outer*c.outer)
}

// Both masks share the same world origin and gutter. Erase only the
// footpath wear underneath the paving, before vehicle lanes are painted.
export function paintMemorialCourts(g:CanvasRenderingContext2D,x:number,z:number,size:number,wear=false){
  const tau=2*Math.PI
  for(const court of courts){
    const {outer,pattern}=court
    if(Math.abs(x+size/2-court.x)>size/2+outer+1||Math.abs(z+size/2-court.z)>size/2+outer+1)continue
    g.save()
    g.translate(court.x,court.z)
    const circle=(r:number,color:string)=>{
      g.beginPath();g.arc(0,0,r,0,tau)
      g.fillStyle=color;g.fill()
    }
    circle(outer,wear?'#000000':'#0011b0')
    if(!wear){
      circle(outer-.35,'#0000ed')
      if(pattern==='arcs'){
        // The monument is off centre. The arcs and bands follow the
        // courtyard, not the position of the plinth.
        circle(11.8,'#00308b')
        g.beginPath();g.arc(0,0,11.8,0,tau);g.clip()
        g.strokeStyle='#0000ff'
        for(const r of [8.5,11.6]){
          g.lineWidth=.54
          g.beginPath();g.arc(0,0,r,0,tau);g.stroke()
        }
        g.rotate(-.39)
        g.lineWidth=.37
        for(const angle of [0,Math.PI/2]){
          g.save();g.rotate(angle)
          for(let i=-2;i<=2;i++){
            g.beginPath();g.moveTo(-12,4.2*i);g.lineTo(12,4.2*i);g.stroke()
          }
          g.restore()
        }
      }else{
        circle(6.3,'#001998')
        circle(5.89,'#0000da')
        circle(2.3,'#002091')
      }
    }
    g.restore()
  }
}
