import type {Face,Vertex} from './masonry.ts'
import {roundSection} from './roundSection.ts'

const pale=0xd3bd99,stone=0xbfa888,shade=0x947f66

// The regional council views show a classical head, feather fans and vines.
// Widths, carving depth and the repeat count are an interpretation at walking distance.
function boss(f:Face,x:number,y:number,d:number,w:number,h:number,depth:number,color:number,n=12){
  const at=(i:number,r:number,z:number):Vertex=>[x+Math.cos(i*2*Math.PI/n)*w*r,y+Math.sin(i*2*Math.PI/n)*h*r,d+z*depth]
  for(let i=0;i<n;i++){
    f.poly(at(i,1,0),at(i+1,1,0),at(i+1,.67,.74),at(i,.67,.74),color,.86)
    f.poly(at(i,.67,.74),at(i+1,.67,.74),at(i+1,0,1),at(i,0,1),color)
  }
}

function medallion(f:Face,x:number,y:number){
  boss(f,x,y,.167,.536,.574,.137,shade,24)
  boss(f,x,y,.166,.581,.621,.119,stone,24)
  const rim=Array.from({length:29},(_,i):Vertex=>[x+.501*Math.cos(i*Math.PI/14),y+.534*Math.sin(i*Math.PI/14),.31])
  roundSection(f,rim,.055,pale)
  boss(f,x,y-.022,.293,.243,.331,.108,stone,18)
  for(const s of [-1,1]){
    for(let j=0;j<7;j++){
      const a=j*.408
      boss(f,x+s*.276*Math.sin(a),y+.313*Math.cos(a),.288,.084,.088,.097,j%2?stone:pale,7)
    }
    roundSection(f,[[x+s*.028,y+.056,.396],[x+s*.099,y+.095,.401],[x+s*.174,y+.058,.371]],.029,pale,5,.012)
    boss(f,x+s*.101,y+.013,.39,.061,.029,.018,shade,7)
    boss(f,x+s*.118,y-.055,.37,.067,.062,.038,stone,8)
    // The quills fan upwards from the same place on each side of the roundel.
    for(let i=0;i<8;i++){
      const u=.616+i*.069,h=.48-.021*i
      const line:Vertex[]=[[x+s*.551,y+.432,.189],[x+s*(.655+i*.035),y+.129,.234],
        [x+s*u,y-h+.133,.242],[x+s*(u+.062),y-h,.241]]
      roundSection(f,line,.024,i%2?pale:stone,5,.048)
      boss(f,x+s*(u+.061),y-h,.174,.048,.063,.092,stone,6)
    }
  }
  roundSection(f,[[x,y+.077,.394],[x,y-.088,.438],[x,y-.111,.423]],.027,pale,5,.049)
  boss(f,x,y-.17,.388,.082,.023,.024,shade,8)
  boss(f,x,y-.214,.368,.067,.052,.044,pale,8)
}

function curls(f:Face,c:number,b:number,h:number,s:number){
  const count=Math.round((h-b)/.73),step=(h-b)/count
  const at=(t:number):Vertex=>[c+s*(1.464+.157*Math.sin(t*Math.PI)),b+t*step,.276]
  roundSection(f,Array.from({length:count*7+1},(_,i)=>at(i/7)),.022,stone,5)
  for(let i=0;i<count;i++){
    const sign=i%2?-s:s,base=at(i+.5)
    const spiral=Array.from({length:14},(_,k):Vertex=>{
      const a=k*.413,r=.158-.009*k
      return [base[0]+sign*(r*Math.cos(a)-.158),base[1]+r*Math.sin(a),.275]
    })
    roundSection(f,spiral,.018,pale,5,.012)
    const [x,y]=spiral[13]
    boss(f,x,y,.253,.033,.033,.057,stone,6)
    const [u,v]=at(i+.17)
    roundSection(f,[[u,v,.272],[u-.081*sign,v+.076,.299],[u-.114*sign,v+.17,.261]],.018,pale,5,.006)
  }
  for(let i=0;i<5;i++){
    const a=.135+i*.277,x=c+s*1.566*Math.cos(a),y=h+1.566*Math.sin(a)
    const point=(t:number,r:number):Vertex=>[c+s*r*Math.cos(a+t),h+r*Math.sin(a+t),.186]
    roundSection(f,[[x,y,.186],point(.135,1.646),point(.283,1.61)],.018,stone,5)
    roundSection(f,[point(.135,1.646),point(.201,1.478),point(.34,1.367)],.032,pale,5,.003)
  }
}

export function lyceumRelief(f:Face,c:number,b:number,arch:number,near:boolean){
  const count=near?32:16
  const p=(k:number,r:number,d:number):Vertex=>[c+r*Math.cos(Math.PI*k/count),arch+r*Math.sin(Math.PI*k/count),d]
  const profile=near?[[1.793,.158],[1.807,.287],[1.866,.304],[1.906,.275],[1.939,.311],[2.035,.311],[2.067,.377],[2.121,.377],[2.13,.012]]
    :[[1.8,.17],[1.83,.315],[2.12,.315],[2.13,.012]]
  for(let i=0;i<count;i++){
    const center:Vertex=[c,arch,.173]
    f.poly(center,p(i,2.07,.173),p(i+1,2.07,.173),center,stone)
    for(let j=1;j<profile.length;j++){
      const [a,d]=profile[j-1],[r,z]=profile[j]
      f.poly(p(i,a,d),p(i,r,z),p(i+1,r,z),p(i+1,a,d),j===1||j===3?shade:j%2?stone:pale)
    }
  }
  f.box(c,arch+1.831,.336,.521,.394,.429,stone)
  f.box(c,arch+2.31,.496,.105,.471,.495,shade)
  f.box(c,arch-.314,3.07,.084,.475,.5,pale)
  f.box(c,arch-.421,2.96,.118,.412,.437,shade)
  if(!near){
    boss(f,c,arch+.693,.163,.48,.52,.218,shade)
    return
  }
  medallion(f,c,arch+.693)
  for(const s of [-1,1]){
    curls(f,c,b+.084,arch,s)
    for(let i=0;i<3;i++){
      const x=c+s*(.04+i*.042)
      roundSection(f,[[x,arch+1.883,.402],[x,arch+2.091,.423],[x+s*.042,arch+2.256,.399]],.032,pale,5,.01)
    }
    f.box(c+s*1.23,arch-.651,.161,.231,.341,.186,stone)
    f.box(c+s*1.23,arch-.554,.226,.115,.384,.196,pale)
  }
}

export function wallLamp(f:Face,c:number,h:number,side:number){
  const x=c+side*2.789
  f.box(x,h-.078,.208,.226,.125,.171,0x927458)
  roundSection(f,[[x,h,.074],[x,h+.762,.185],[x,h+1.032,.32],[x,h+1.278,.598],[x,h+1.405,.877]],.026,0x6d563e)
  roundSection(f,[[x,h+1.291,.641],[x,h+1.456,1.05]],.115,0x484549,9,.158)
  boss(f,x,h+1.45,1.025,.14,.129,.064,0xc8bda6)
}

