import {hash,type Face} from './masonry.ts'

// On generic stair bays the metal leaves end below the three transom panes
// at 1.997 m. The personal courtyard doors have their own surveyed joinery.
export function residentialEntryDetails(f:Face,x:number,y:number,w:number,seed:number){
  const b=f.batches
  const leaf=[0x56655f,0x754d43,0x505c67,0x5d4037,0x3e5c5a][Math.floor(hash(seed+49)*5)]
  const frame=0x312c28
  f.panel(x,y+.131,w,1.87,.184,frame,b.steel,1.7)
  const hinge=x-w*.5+.059,split=hinge+.962
  for(const [l,r] of [[hinge,split],[split,x+w*.5-.059]]){
    f.panel((l+r)/2,y+.157,r-l-.016,1.812,.199,leaf,b.steel,1.42)
    f.panel((l+r)/2,y+.166,r-l-.051,.11,.205,0x8c8176,b.steel,.61,.77)
    f.patina((l+r)/2,y+.175,r-l-.028,.265,.209,seed%3)
    f.panel(l+.016,y+.172,.013,1.789,.206,0xb3a998,b.steel,.72,.48)
  }
  for(const h of [.31,1.677])f.box(hinge,y+h,.036,.137,.228,.044,0x4a4036)
  // The pull is mounted to the wide leaf, clear of the fixed leaf's seam.
  const grip=split-.133
  f.panel(grip,y+.962,.098,.386,.206,0x3b3734,b.steel,.55)
  for(const h of [1.011,1.28])f.box(grip,y+h,.037,.032,.287,.092,0x685849)
  f.box(grip,y+1.006,.031,.301,.304,.038,0x8b7768)
  f.panel(grip-.006,y+1.028,.008,.261,.307,0xb9ab91)
  f.box(split+.162,y+1.345,.124,.251,.236,.044,0x4d4c47)
  f.panel(split+.162,y+1.51,.091,.058,.24,0x282624)
  for(let row=0;row<4;row++)for(let i=-1;i<=1;i++)
    f.panel(split+.162+i*.029,y+1.366+row*.032,.018,.018,.241,0xc1b6a2)

  // A shallow board sits against the wall outside the jamb. No invented
  // resident names or text. Use paper remnants and strips of torn tabs.
  const bx=x+w*.5+.493
  f.box(bx,y+1.287,.484,.419,.086,.087,0x675748)
  f.panel(bx,y+1.308,.446,.375,.089,0xb19d87,b.steel,.52)
  for(let i=0;i<3;i++){
    const u=bx+(i-1)*.137,h=y+1.364+.107*hash(seed+i)
    f.panel(u,h,.129,.184,.094,hash(seed+8*i)>.5?0xddd6c7:0xd4d8ce)
    f.panel(u,h+.144,.122,.032,.097,i===0?0x754d43:0x566872)
    for(let j=0;j<4;j++)f.panel(u,h+.048+j*.022,.063+.04*hash(seed+3*i+j),.009,.098,0x756c65)
    for(let j=0;j<4;j++)if(hash(i+seed+j)>.3)f.panel(u-.053+j*.031,h-.029,.023,.038,.097,0xd2cbba)
  }
  const half=(w+.59)/2
  for(const [dx,z] of [[-half,.93],[half,.93],[half,.17],[-half,.17]]){
    f.vertex(b.basement,[x+dx,y+.133,z],0xb3a99c,dx*.58,z*.58,.72)
  }
  b.basement.quad()
  f.panel(x,y+.027,w+.586,.1,.934,0x948c82,b.basement,1.7)
}
