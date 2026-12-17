import type {PorchForm} from './porchPlan.ts'
import {hash,type Face} from './masonry.ts'

// On generic stair bays the metal leaves end below the transom
// at 1.997 m. The personal courtyard doors have their own surveyed joinery.
export function residentialEntryDetails(f:Face,x:number,y:number,w:number,seed:number,form:PorchForm){
  const b=f.batches
  const leaf=form==='vault'?0x615650:form==='panel'?0x355a5b:[0x56655f,0x754d43,0x505c67,0x5d4037,0x3e5c5a][Math.floor(hash(seed+49)*5)]
  const frame=0x312c28
  f.panel(x,y+.131,w,1.87,.184,frame,b.steel,1.7)
  const hinge=x-w*.5+.059,split=hinge+(form==='vault'?.543:form==='slab'?.893:.962)
  for(const [l,r] of [[hinge,split],[split,x+w*.5-.059]]){
    f.panel((l+r)/2,y+.157,r-l-.016,1.812,.199,leaf,b.steel,1.42)
    f.panel((l+r)/2,y+.166,r-l-.051,.11,.205,0x635c53,b.steel,.61,.61)
    f.patina((l+r)/2,y+.175,r-l-.028,.265,.209,seed%3)
    f.panel(l+.016,y+.172,.013,1.789,.206,0xb3a998,b.steel,.72,.48)
  }
  for(const h of [.31,1.677])f.box(hinge,y+h,.036,.137,.228,.044,0x4a4036)
  // The pull is mounted to the wide leaf, clear of the fixed leaf's seam.
  const grip=split-.133,lock=form==='vault'?hinge+.27:split+.162
  f.panel(grip,y+.962,.098,.386,.206,0x3b3734,b.steel,.55)
  for(const h of [1.011,1.28])f.box(grip,y+h,.037,.032,.287,.092,0x685849)
  f.box(grip,y+1.006,.031,.301,.304,.038,0x8b7768)
  f.panel(grip-.006,y+1.028,.008,.261,.307,0xb9ab91)
  f.box(lock,y+1.345,.124,.251,.236,.044,0x4d4c47)
  f.panel(lock,y+1.51,.091,.058,.24,0x282624)
  f.panel(lock,y+1.529,.062,.014,.244,seed%2?0x8caa7e:0xa45843)
  for(let i=0;i<3;i++)f.panel(lock,y+1.573+i*.006,.061,.003,.243,0x171818)
  f.box(lock,y+1.26,.079,.065,.232,.035,0x2c302d)
  f.box(lock,y+1.273,.041,.038,.239,.012,0xaaa799)
  f.box(grip-.15,y+1.878,.25,.071,.242,.044,0x474845)
  f.box(grip-.034,y+1.945,.041,.057,.248,.047,0x99917d)
  f.box(grip+.044,y+1.989,.184,.02,.248,.028,0x605e54)
  for(let row=0;row<4;row++)for(let i=-1;i<=1;i++)
    f.panel(lock+i*.029,y+1.366+row*.032,.018,.018,.241,0xc1b6a2)

  // A shallow board sits against the wall outside the jamb. No invented
  // resident names or text. Use paper remnants and strips of torn tabs.
  if(form==='vault'||form==='slab'||hash(seed+82)<.29){
    const u=x-w*.5-.39
    for(let i=0;i<6;i++){
      const dx=u+.43*(hash(seed+8*i)-.5),dy=y+.76+i*.113+hash(seed+i*4)*.16
      const width=.062+.097*hash(seed+47*i)
      f.panel(dx,dy,width,.048+.091*hash(seed+i),.063+i*.002,i%2?0xb4aa98:0x8f887c,b.paint,.38,.65)
      if(i%2)f.panel(dx,dy+.03,width*.8,.014,.064+i*.002,0x694f43)
    }
  }else noticeBoard(f,x+w*.5+.435,y,seed)
  threshold(f,x,y,w,seed)
}

function noticeBoard(f:Face,bx:number,y:number,seed:number){
  const b=f.batches
  f.box(bx,y+1.287,.484,.419,.086,.087,0x675748)
  f.panel(bx,y+1.308,.446,.375,.089,0xb19d87,b.steel,.52)
  for(let i=0;i<3;i++){
    const u=bx+(i-1)*.137,h=y+1.364+.107*hash(seed+i)
    f.panel(u,h,.129,.184,.094,hash(seed+8*i)>.5?0xddd6c7:0xd4d8ce)
    f.panel(u,h+.144,.122,.032,.097,i===0?0x754d43:0x566872)
    for(let j=0;j<4;j++)f.panel(u,h+.048+j*.022,.063+.04*hash(seed+3*i+j),.009,.098,0x756c65)
    for(let j=0;j<4;j++)if(hash(i+seed+j)>.3)f.panel(u-.053+j*.031,h-.029,.023,.038,.097,0xd2cbba)
  }
}

function threshold(f:Face,x:number,y:number,w:number,seed:number){
  // Keep the rough finish just above the structural step at each LOD.
  const concrete=f.batches.paint
  for(const [half,front,rear,top] of [[(w+.59)/2,.93,.17,.134],[(w+.8)/2,1.15,.93,-.006]]){
    for(const [dx,z] of [[-half,front],[half,front],[half,rear],[-half,rear]]){
      f.vertex(concrete,[x+dx,y+top,z],0x857e73,dx*.69+hash(seed),z*.69,z===front?.93:.56)
    }
    concrete.quad()
    f.panel(x,y+top-.137,half*2,.133,front+.005,0x877e72,concrete,1.27,.46)
    f.patina(x,y+top-.128,half*2,.124,front+.009,seed%3)
  }
}
