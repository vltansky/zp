import type {Face} from './masonry.ts'

// September 2015, walk104. The two framed glazed stacks meet at the
// avenue corner. The retail signs below them cannot be read reliably.
export function avenueStack(f:Face,ground:number,bottom:number,top:number,levels:number,lod:number,corner:boolean){
  const w=f.length,c=w*.5,half=w*.31
  const stone=0xdbcbb2,rose=0xb58171,frame=0xebe5d8,glass=0x466078
  f.panel(c,bottom,w,top-bottom,0,stone,f.batches.stucco)
  f.panel(c,bottom,w,ground+5.7-bottom,.025,0x47484c)
  const columns=Math.max(3,Math.round(w/2.3))
  for(let i=0;i<columns;i++){
    const pitch=w/columns,x=(i+.5)*pitch
    f.pane(x,ground+.2,pitch-.13,3.22,.054,2)
    f.panel(x,ground+3.55,pitch-.13,1.9,.07,0x593943)
  }
  f.box(c,ground+5.45,w,.29,.43,.47,frame)
  const rise=(top-ground-5.7)/(levels-2)
  for(const side of [-1,1]){
    const x=c+side*half
    f.panel(x,ground+5.7,w*.138,top-ground-5.7,.038,glass)
    for(const sign of [-1,1])f.box(x+sign*w*.069,ground+5.65,.26,top-ground-5.65,.25,.28,rose)
    if(lod!==2)f.panel(x,ground+5.7,.085,top-ground-5.7,.06,frame)
  }
  // The projecting central bays and the narrow corner ribbon survive
  // distance changes. Only the thin mullions drop out past the street.
  const bays=w>15?5:3
  for(let i=0;i<bays;i++){
    const pitch=w*.415/bays,x=c+(i-(bays-1)*.5)*pitch
    const depth=.26+.49*Math.cos((x-c)/half*1.7)
    f.box(x,ground+5.65,pitch+.015,top-ground-5.65,depth,depth+.05,frame)
    for(let j=0;j<levels-2;j++){
      const y=ground+5.7+j*rise
      // Cells 12–15 hold doors, a fan and the house number at Pravdy.
      f.pane(x,y+.67,pitch-.09,rise-.9,depth+.024,(i+j*3)%12)
      if(lod===0)f.panel(x,y+.67,.054,rise-.9,depth+.046,frame)
    }
  }
  const edge=corner?w-.065*w:.065*w
  f.panel(edge,ground+5.7,w*.129,top-ground-6.12,.087,glass)
  for(let j=0;j<levels-2;j++){
    const y=ground+5.7+j*rise
    f.panel(edge,y,w*.129,.21,.098,frame)
    for(const sign of [-1,1])f.panel(c+sign*half,y,w*.134,.18,.08,frame)
  }
  for(let i=0;i<10;i++){
    const x=(j:number)=>c+(j/5-1)*half
    const h=(j:number)=>top-.55+1.83*(1-(j/5-1)**2)
    f.poly([x(i),top-1,.84],[x(i+1),top-1,.84],[x(i+1),h(i+1),.84],[x(i),h(i),.84],glass)
    f.poly([x(i),h(i),.85],[x(i+1),h(i+1),.85],[x(i+1),h(i+1)+.29,.85],[x(i),h(i)+.29,.85],rose)
    if(lod!==2)f.panel(x(i),top-1,.075,h(i)-top+1,.86,frame)
  }
}
