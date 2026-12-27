import {shopMark,cell,printCell,type Print,type Chain} from './chains.ts'
import {Face} from './masonry.ts'

export function poster(f:Face,id:Print,x:number,y:number,w:number,h:number,depth=.28){
  const {l,t}=printCell(id)
  f.imprint(x,y,w,h,depth,l,t,76,120)
}

export function windowTrim(f:Face,chain:Chain,door:number,y:number,lintel:number,span:number){
  const id=chain.id
  if(id==='francua'){
    const at=door+1.23
    f.panel(at,y+.43,.7,.93,.394,0x8a5832)
    f.panel(at,y+.465,.63,.86,.397,0x283430)
    f.text('КРУАСАНИ',at,y+1.08,.12,.405,0xfff3cc)
    f.text('ХОТ-ДОГИ',at,y+.9,.12,.405,0xfff3cc)
    for(let i=0;i<3;i++)f.panel(at,y+.6+i*.078,.4-i*.07,.013,.404,0xfff3cc)
  }
  const accent=id==='anc'||id==='capital'?0xfcd02f:id==='dnipro'?0xff5824:id==='gold'?0x782a39:undefined
  if(accent){
    for(const side of [-1,1])f.box(door+side*.666,y+.18,.061,lintel-.18,.364,.06,accent)
    f.panel(door,y+lintel-.09,1.38,.068,.371,accent)
  }
  // The red Apelmon surround continues down both sides of the entrance.
  // Opt's white uprights meet the green band above the transom.
  if(id==='apelmon'||id==='opt'){
    for(const side of [-1,1])f.box(door+side*.667,y+.18,.09,lintel-.18,.384,.072,chain.metal)
    f.panel(door,y+lintel-.11,1.42,.1,.386,chain.metal)
  }
  if(id==='apelmon'){
    // Bordeaux glazing bars and a small repeat on the fixed pane, clear of the handle.
    const mid=door+.684+span/2
    f.panel(mid,y+.83,span-.08,.084,.289,chain.metal)
    const w=Math.min(1.03,span-.13)
    f.panel(mid,y+1.21,w,.33,.289,chain.tone)
    shopMark(f,id,mid,y+1.24,w-.05,.27,.294)
  }
  const print=id==='anc'?'pharmacy':id==='allo'?'allo':id==='blago'?'pawn':id==='kyivstar'?'star':undefined
  if(print){
    const w=Math.min(span*.62,id==='blago'?.83:.58)
    poster(f,print,door+.684+span/2,y+1.26-w*.75,w,w*1.5)
  }
  if(id==='ukrsib'||id==='oschad'||id==='econom'||id==='pumb'){
    const color=id==='oschad'?0xf4da28:id==='ukrsib'?0x068555:chain.tone
    f.panel(door,y+1.07,1.22,.058,.281,color)
    f.panel(door,y+1.14,1.22,.015,.281,color)
  }
}

// A perpendicular blade reads on approach from either end of the pavement.
// The bracket starts at the fascia, entirely above the walkable doorway.
function blade(f:Face,id:Chain['id'],x:number,y:number,d:number){
  const cross=id==='anc'||id==='opt'||id==='med'
  const frame=0x272b29,arm=.165
  f.box(x,y-.038,.073,.076,d+.31,.33,frame)
  const front=new Face([f.x+x*f.u-(d+.49)*f.v,f.z+x*f.v+(d+.49)*f.u],
    [f.x+x*f.u-(d+1.49)*f.v,f.z+x*f.v+(d+1.49)*f.u],f.batches)
  const back=new Face([front.x,front.z],[front.x-front.u,front.z-front.v],f.batches)
  if(cross){
    front.box(0,y-arm/2,.52,arm,.048,.096,frame)
    front.box(0,y-.26,arm,.52,.048,.096,frame)
    for(const plane of [front,back]){
      plane.lightStrip(0,y-.052,.458,.104,.051,0x22ce6b)
      for(const side of [-1,1])plane.lightStrip(0,y+side*.14-.088,.104,.176,.051,0x22ce6b)
    }
    return
  }
  if(id==='allo'){
    front.box(0,y-.22,.44,.44,.05,.1,0xd81235)
    for(const plane of [front,back])shopMark(plane,'allo',0,y-.1,.41,.2,.054)
    return
  }
  // The bank uses a round projecting lightbox with a darker metal rim.
  for(let i=0;i<16;i++){
    const a=i*Math.PI/8,b=a+Math.PI/8
    const l=.25*Math.cos(a),u=y+.25*Math.sin(a),r=.25*Math.cos(b),v=y+.25*Math.sin(b)
    front.poly([l,u,-.05],[r,v,-.05],[r,v,.05],[l,u,.05],0x992436)
    for(const plane of [front,back])plane.poly([0,y,.05],[l,u,.05],[r,v,.05],[0,y,.05],0xfaf8ed)
  }
  for(const plane of [front,back])shopMark(plane,'pumb',0,y-.08,.39,.16,.054)
}

export function chainFront(f:Face,chain:Chain,x:number,y:number,w:number,h:number,d:number,near:boolean,name:string=chain.names[0]){
  if(chain.id==='lviv'){
    for(const side of [-1,1]){
      const center=x+side*w*.25
      bakeryHood(f,center,y-.18,w*.49,near)
      fasciaMark(f,chain,center,y-.055,w*.49,h,1.27,near)
    }
    return
  }
  const id=chain.id
  if(id==='opt'||id==='apelmon'){
    for(const side of [-1,1])f.panel(x+side*(w/2-.05),y,.1,h,d+.008,chain.metal)
  }
  if(id==='oschad'||id==='ukrsib'){
    const accent=id==='oschad'?0xf3d423:0x00815b
    f.box(x,y+.018,id==='oschad'?w*.76:w,.045,d+.065,.072,accent)
    if(id==='ukrsib')f.panel(x,y+h-.034,w,.033,d+.007,accent)
  }
  if(near&&(id==='anc'||id==='med'||id==='opt'||id==='allo'||id==='pumb')){
    blade(f,id,x+(id==='allo'?-1:1)*(w/2-.026),y+h*.52,d)
  }
  if(id==='blago'||id==='econom'){
    f.box(x,y-.014,Math.min(w,h*chain.ratio+.09),h+.028,d+.07,.087,chain.tone)
  }
  if(id==='narodna'||id==='water'){
    const water=id==='water'
    const label=water?'ЖИВАЯ ВОДА':name.toUpperCase()
    const size=Math.min(h*.79,(w-h-.24)/(.56*label.length+(water?3.9:0)))
    const left=x-size*(.28*label.length+(water?1.95:0))
    shopMark(f,id,left,y,h*1.11,h,d+.042)
    const center=x+h*.57
    if(water)f.text('АПТЕКА',center-size*2.88,y+(h-size)/2,size,d+.032,0xd81917,true)
    f.text(label,center+(water?size*1.94:0),y+(h-size)/2,size,d+.032,water?0x07589e:0x208849,true)
    return
  }
  if(id==='kopiyka'){
    for(let i=1;i<=5;i++)f.panel(x,y+h*i/6,w,.017,d+.009,0xc1e629)
  }
  if(id==='med'){
    const size=Math.min(h*.8,(w-.65)/7)
    shopMark(f,id,x-size*3.04,y+.04,size,h-.08,d+.034)
    f.text('МЕД-СЕРВІС',x+size*.56,y+(h-size)/2,size,d+.028,0xffffff,true)
    return
  }
  fasciaMark(f,chain,x,y,w,h,d,near)
}

function fasciaMark(f:Face,chain:Chain,x:number,y:number,w:number,h:number,d:number,near:boolean){
  const {l,t,w:pixels}=cell(chain)
  const height=Math.min(h*(chain.id==='atb'?1.54:chain.id==='lviv'?.71:.96),(w-.23)/chain.ratio)
  const stretch=chain.id==='opt'
  const width=stretch?Math.min(w-.19,Math.max(w*.55,height*chain.ratio),height*chain.ratio*1.36):height*chain.ratio
  const bottom=y+(h-height)/2
  if(chain.id==='atb'){
    f.box(x,bottom-.015,width+.03,height+.03,d+.072,.105,0xfaf9ef)
    f.panel(x,bottom,width,height,d+.078,chain.tone)
    if(near)for(let i=1;i<(w-width)/.16;i++)for(const side of [-1,1]){
      f.panel(x+side*(width/2+.08*i),y,.014,h,d+.007,0x14345e)
    }
  }
  if(chain.id==='eva'){
    for(const s of [-1,1]){
      const span=(w-width)/2
      f.panel(x+s*(w+width)/4,y+h*.31,span,h*.38,d+.008,0xfdf8ee)
    }
  }
  if(chain.id==='mavra'){
    for(const s of [-1,1]){
      const span=(w-width)/2-.09
      if(span<.2)continue
      const u=x+s*(width/2+.04),v=u+span*s
      const a=[u,y+.07,d+.01] as const,b=[v,y+.07,d+.01] as const
      const c=[v,y+h-.07,d+.01] as const,e=[u+.16*s,y+h-.07,d+.01] as const
      if(s===1)f.poly([...a],[...b],[...c],[...e],0x30251d)
      else f.poly([...b],[...a],[...e],[...c],0x30251d)
    }
  }
  // U above one shares the emissive sign pass with the ordinary shop text.
  f.imprint(x,bottom,width,height,d+.085,1024+l,t,pixels,120)
}

// A quarter cylinder over the entrance, with scalloped edging and brass drops.
// Keep its lower edge above the door and within the previous awning footprint.
function bakeryHood(f:Face,x:number,y:number,w:number,near:boolean){
  const count=near?16:8,navy=0x252735
  for(let i=0;i<count;i++){
    const a=Math.PI*(i/count-.5),b=a+Math.PI/count
    const u=x+Math.sin(a)*w/2,v=x+Math.sin(b)*w/2
    const l=y+.85*Math.cos(a),r=y+.85*Math.cos(b)
    f.poly([u,y,1.33],[v,y,1.33],[v,r,1.33],[u,l,1.33],navy)
    f.poly([u,l,1.33],[v,r,1.33],[v,r,.29],[u,l,.29],navy)
    if(near){
      f.poly([u,l-.03,1.341],[v,r-.03,1.341],[v,r-.016,1.341],[u,l-.016,1.341],0xd7d8dc)
      f.panel((u+v)/2,y-.066,v-u,.067,1.33,navy)
      f.panel((u+v)/2,y-.014,v-u,.017,1.34,0xece5d4)
      if(i%2)f.box(u,y-.16,.038,.096,1.34,.05,0xc59149)
    }
  }
}
