import {condenser,opening,pick} from './fittings.ts'
import type {Face} from './masonry.ts'
import {displayGlass} from './shopGlass.ts'
import type {Frontage} from './storefronts.ts'

// The report shows the last two businesses along the avenue before Myru.
// Key by node and wall, leaving the side café and other stores untouched.
const crockery=14175391651,chemist=14175391650
const nodeOf=(s:Frontage)=>'node' in s.source?s.source.node:undefined
const stone=[0xb3997e,0xc4ac90,0xc9b198,0xb99e82,0xc7af93,0xbfa589,0xc3a88b]
const trim=0xd7d4c7
const pink=0xad3161

function cabinet(f:Face,x:number,y:number,w:number,near:boolean){
  f.box(x,y+.4,w+.15,2.39,.126,.12,0x644e3a)
  f.box(x,y+.46,w+.056,2.27,.182,.082,trim)
  displayGlass(f,x,y+.53,w,2.07,0)
  f.box(x,y+.427,w+.16,.058,.287,.22,0xb9a794)
  if(!near)return
  for(const side of [-1,1])f.box(x+side*w*.5,y+.51,.052,2.13,.3,.18,trim)
  for(let i=0;i<5;i++){
    const sy=y+.541+i*.38
    f.panel(x,sy,w,.025,.274,0x918677)
    for(let j=0;j<4;j++){
      const px=x+((j+.5)/4-.5)*w,half=w*.091
      const seed=i*11+j+Math.floor(w*81)
      const c=pick([0xb2aaa0,0x8a9285,0x377485,0x477374,0x735744,0xa8a196],seed)
      if((seed+2*i)%3===0){
        for(let k=0;k<3;k++){
          f.panel(px,sy+.027+.033*k,half*1.8,.028,.277,c)
          f.panel(px,sy+.047+.033*k,half*1.93,.011,.279,0xced9c9)
        }
        continue
      }
      if((seed+3*i)%4===1){
        f.panel(px,sy+.027,half*1.68,.168,.277,c)
        f.panel(px-half*.49,sy+.042,.014,.135,.279,0xb9bdaf)
        f.panel(px,sy+.19,half*1.9,.012,.279,0xdbc399)
        f.panel(px,sy+.202,half*.52,.019,.278,0x403d3a)
        continue
      }
      f.poly([px-half*.59,sy+.03,.277],[px+half*.59,sy+.03,.277],
        [px+half,sy+.144,.277],[px-half,sy+.144,.277],c)
      f.panel(px,sy+.135,half*2,.017,.278,0xccc1a6)
    }
  }
}

function poster(f:Face,x:number,y:number,w:number,accent:number,near:boolean){
  f.box(x,y+.37,w+.105,2.34,.124,.11,0x5c4c44)
  f.panel(x,y+.416,w,2.25,.13,accent)
  if(!near)return
  // Colour fields for the campaign boards. No photographed faces, artwork,
  // promotion text, prices or dates are transcribed from the reference.
  if(accent===0xe3bc7e){
    f.panel(x,y+.43,w,.37,.134,0xf3e1b8)
    for(const s of [-1,1]){
      const u=x+s*w*.218
      f.panel(u,y+.84,w*.385,.23,.138,0x93592f)
      f.panel(u,y+1.074,w*.439,.033,.14,0x654430)
      f.panel(u,y+.88,w*.35,.014,.14,trim)
    }
    f.panel(x,y+1.62,w*.67,.16,.14,0xaf3e2a)
    f.panel(x,y+2.27,w*.85,.083,.14,0x9e342b)
    return
  }
  f.panel(x,y+.42,w,.28,.134,pink)
  f.poly([x-w*.5,y+.72,.135],[x+w*.47,y+.72,.135],[x+w*.47,y+1.64,.135],[x-w*.5,y+1.18,.135],0xc15376)
  if(accent===0xb0be4f){
    for(let i=0;i<3;i++){
      const u=x+(i-1)*.25
      f.panel(u,y+.76,.198,.73+i*.13,.14,[0x733f4d,0xe6c48c,0xf8e1be][i])
      f.panel(u,y+1.49+i*.13,.127,.14,.142,0x4b3c3e)
    }
    return
  }
  f.panel(x-.08,y+1.09,w*.29,.88,.14,0xf5d7b4)
  f.panel(x-.08,y+1.97,w*.19,.103,.14,0x463330)
  f.panel(x-.08,y+1.39,w*.29,.23,.142,0xb96a71)
  for(let k=0;k<3;k++)f.panel(x,y+2.22+k*.106,w*(.54+.11*k),.045,.137,0x55433a)
}

function doorway(f:Face,x:number,y:number,near:boolean){
  f.box(x,y-.32,2.03,3.45,.143,.172,0x53453d)
  displayGlass(f,x,y+.105,1.76,2.4,7)
  for(const s of [-1,1]){
    const u=x+s*1.034
    f.box(u,y-.13,.263,3.22,.43,.452,0xdec4a1)
    f.box(x+s*.84,y+.07,.079,2.55,.321,.182,trim)
    f.panel(x+s*.43,y+.114,.8,.39,.302,trim)
    if(near){
      for(let j=0;j<3;j++)f.box(u+(j-1)*.062,y+.25,.021,2.48,.452,.043,0xae9275)
      f.box(x+s*.08,y+.87,.04,.44,.367,.067,0x96958d,true)
    }
  }
  f.box(x,y+.085,.064,2.046,.326,.108,trim)
  f.box(x,y+2.12,1.72,.078,.353,.154,trim)
  f.box(x,y+2.45,1.8,.15,.361,.163,0xa9a79c)
  f.box(x,y+2.6,1.95,.259,.382,.293,0x483c36)
  f.box(x,y-.24,2.31,.348,.83,.86,0x8d7e70)
  f.box(x,y+.106,1.52,.019,.81,.49,0x433e36)
}

export function avenueShops(f:Face,stores:Frontage[],y:number,rise:number,top:number,lod:number){
  const plates=stores.find(s=>nodeOf(s)===crockery),beauty=stores.find(s=>nodeOf(s)===chemist)
  if(!plates||!beauty||f.length<73)return false
  const near=lod===0,w=f.length
  // The buff blockwork and rusticated piers are visible on the two lower
  // floors. Continue the same colour above them, with inferred bay spacing.
  f.panel(w/2,y-.72,w,top-y+.71,.012,0x967e6a,f.batches.stucco,3)
  f.panel(w/2,y+7.23,w,top-y-7.24,.018,0xc2aa8d,f.batches.stucco,4)
  const n=near?Math.round(w/.71):1
  for(let j=0;j<18;j++){
    const pitch=w/n
    for(let i=0;i<n;i++){
      const x=(i+.5)*pitch
      f.panel(x,y+.06+j*.398,pitch-.009,.387,.027,near?pick(stone,3781+i+137*j):0xbfa88f,f.batches.stucco,3.42,.93)
    }
  }
  f.box(w/2,y-.36,w,.57,.15,.17,0x907764)
  f.box(w/2,y+.196,w,.093,.188,.211,0xbfa485)
  const step=w/21
  for(let i=0;i<21;i++){
    const x=(i+.5)*step
    for(let j=1;j<5;j++){
      const floor=y+1.85+rise*j
      opening(f,x,floor,1.64,1.74,i+j*13,near)
      if(near&&j===1)f.box(x,floor-.07,1.73,.047,.185,.17,0x856e57)
    }
    if(i<16&&!stores.some(s=>Math.abs(x-s.center)<s.width/2+1.1))
      opening(f,x,y+.82,1.69,2.54,301+i,near)
  }
  if(near){
    for(let j=0;j<16;j++)f.patina(2.31+j*4.65,y+3.18,4.54,1.51,.034,j%3)
    for(const x of [plates.center+.05,plates.center-3.29,w-.45]){
      for(let j=0;j<7;j++)f.box(x,y+3.92+j*.52,.718,.451,.125,.144,pick(stone,79+j))
    }
  }
  f.box(w/2,top-.32,w,.21,.392,.422,0xb29b80)
  f.box(w/2,top-.54,w,.098,.205,.232,0xdec8a8)
  const mid=plates.center+.05
  for(const x of [mid,mid-3.34,w-.45]){
    for(let j=0;j<10;j++)f.box(x,y+.303+j*.512,.691,.452,.125,.141,pick(stone,331+j))
  }
  cabinet(f,mid-1.26,y,1.07,near)
  cabinet(f,mid+1.37,y,1.51,near)
  if(near){
    condenser(f,mid-2.52,y+2.1,true)
    condenser(f,mid,y+5.76,true)
  }
  // The adjoining crockery shop still has no confirmed 2015 fascia.
  f.box(mid-.12,y+2.846,6.14,.926,.418,.42,0xd8d7cf)
  const door=beauty.center-1.21
  doorway(f,door,y,near)
  poster(f,door-1.91,y,1.12,0xe3bc7e,near)
  poster(f,door+1.99,y,1.31,0xb8b940,near)
  poster(f,door+4.17,y,1.12,0xb0be4f,near)
  // Fotobus 2166154, February 2015. The house number is visible
  // just past the red band. Preserve the existing opening and glass.
  f.box(door+.33,y+2.846,5.93,.933,.501,.516,0xb90c34)
  f.panel(door-.23,y+2.872,2.84,.869,.513,0xfff4ed)
  f.text('PROSTOR',door-.23,y+2.937,.69,.528,0x361830)
  f.text('O',door-.23-.69*.56,y+2.937,.69,.533,0xc5163b)
  f.text('МЕРЕЖА МАГАЗИНІВ',door+2.2,y+3.362,.19,.52,0xffeee6)
  f.text('КРАСИ ТА ДОГЛЯДУ',door+2.2,y+3.058,.19,.52,0xffeee6)
  f.box(door,y+2.76,2.44,.055,1.02,.89,0x595457)
  if(near)for(const side of [-1,1])f.box(door+side*1.09,y+2.784,.049,.055,.996,.62,0x3d3533)
  f.box(door,y+3.81,2.94,.14,.455,.47,0x9b8167)
  f.box(door,y+3.95,3.13,.093,.528,.541,0xd6bc96)
  f.box(door,y+4.05,3.28,.103,.614,.628,0xb19677)
  f.box(door,y+4.15,2.86,.62,.314,.32,0x8d7060)
  if(near){
    for(let i=0;i<21;i++)f.panel(door-1.34+i*.134,y+4.19,.022,.52,.32,0x685140)
    for(let i=0;i<44;i++){
      const x=door-2.58+i*.134
      const h=.028+(.5+.5*Math.sin(i*15))*.134
      f.panel(x,y+3.78-h,.018,h,.509,0x80334d)
    }
  }
  return true
}
