import {finish} from './startupWork.ts'
import * as T from 'three'
import {device} from './deviceProfile.ts'
import {displayColumns,displayScale} from './shopGlass.ts'
import {bread,crates,goods,greenCross,mannequin} from './shopGoods.ts'
import {interiors,type Interior} from './retail.ts'
import {uploadOnce} from './uploadOnce.ts'

// One 512 × 256 back wall and one transparent close display per use.
// All cells face the same way so a moving camera sees a coherent shop
// behind independent panes of the same storefront.
export function shopAtlas(){return finish(shopDisplays())}
export function* shopDisplays(){
  const atlas=document.createElement('canvas')
  atlas.width=displayColumns*512*displayScale
  atlas.height=2048*displayScale
  // Mobile reads the pixels back for the exact atlas dimensions.
  const g=atlas.getContext('2d',{willReadFrequently:displayScale<1})!
  g.scale(displayScale,displayScale)
  for(const [i,kind] of interiors.entries()){
    for(const front of [false,true]){
      g.save()
      g.translate(i%displayColumns*512,(Math.floor(i/displayColumns)+(front?4:0))*256)
      g.beginPath();g.rect(0,0,512,256);g.clip()
      display(g,kind,front,277+i*67)
      g.restore()
      yield
    }
  }
  // The renderer would shrink a canvas wider than the handheld limit. The
  // cells are already painted at that size, so hand over their pixels.
  const map=displayScale<1?pixels(g,atlas):uploadOnce(new T.CanvasTexture(atlas))
  map.colorSpace=T.SRGBColorSpace
  map.anisotropy=Math.min(4,device.anisotropy)
  return map
}

function pixels(g:CanvasRenderingContext2D,{width,height}:HTMLCanvasElement){
  const map=new T.DataTexture(g.getImageData(0,0,width,height).data,width,height)
  map.flipY=true;map.generateMipmaps=true
  map.minFilter=T.LinearMipmapLinearFilter;map.magFilter=T.LinearFilter
  map.needsUpdate=true
  g.canvas.width=g.canvas.height=0
  return map
}

function display(g:CanvasRenderingContext2D,kind:Interior,front:boolean,seed:number){
  // Seed each cell separately so editing one arrangement preserves all others.
  const roll=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)
  const rect=(x:number,y:number,w:number,h:number,c:string|CanvasGradient)=>{
    g.fillStyle=c;g.fillRect(x,y,w,h)
  }
  const ellipse=(x:number,y:number,w:number,h:number,c:string)=>{
    g.fillStyle=c;g.beginPath();g.ellipse(x,y,w,h,0,0,Math.PI*2);g.fill()
  }
  const wood=kind==='bake'||kind==='cafe'
  const medical=kind==='pharmacy'||kind==='studio'
  const palette=medical?['#e2f2ea','#b2cdd8','#b17661','#768c6d','#ebe7de','#86a4b1']:
    ['#8b3831','#bb863f','#344355','#b7a688','#435b3d','#c2c5bb','#753c32','#424549']
  const tone=()=>palette[Math.floor(roll()*palette.length)]
  function light(x:number,y:number,w:number){
    const halo=g.createRadialGradient(x,y,1,x,y,w)
    halo.addColorStop(0,wood?'#ffd8928c':'#f2f8fc86');halo.addColorStop(1,'#fff0')
    rect(x-w,y-w,w*2,w*2,halo)
    rect(x-w*.54,y,w*1.08,3,wood?'#fff3cb':'#fdffff')
  }
  function rack(x:number,y:number,w:number,n:number,pitch:number){
    rect(x-3,y+1,w+7,256-y,wood?'#372721':'#434749')
    for(let i=1;i<=n;i++){
      const bottom=y+i*pitch
      rect(x,bottom-pitch+4,w,pitch-4,wood?'#745039':medical?'#adb4ac':'#6b6059')
      for(let a=x+3;a<x+w-9;){
        const bw=5+roll()*8,h=pitch*(.44+roll()*.44),c=tone()
        if(kind==='bake'){
          ellipse(a,bottom-5,bw,5+roll()*3,roll()<.4?'#dba560':'#b6793b')
          ellipse(a-2,bottom-7,bw*.55,2,'#f6cb84')
        }else{
          rect(a,bottom-h,bw,h,c)
          rect(a,bottom-h,bw*.23,h,'#0003')
          rect(a,bottom-h*.7,bw,3,roll()<.5?'#eee9d6':'#4c605d')
          if(kind==='market')rect(a+bw*.3,bottom-h-5,bw*.44,6,c)
        }
        a+=bw+2+roll()*3
      }
      rect(x-3,bottom,w+6,4,wood?'#ba966b':'#cccbc2')
      rect(x-3,bottom+4,w+6,2,'#0007')
      for(let a=x+9;a<x+w-12;a+=27)rect(a,bottom,9,4,'#fff2cf')
    }
  }
  function rail(x:number,y:number,w:number){
    for(const a of [x+3,x+w-5])rect(a,y,3,252-y,'#3a3935')
    rect(x,y,w,4,'#2e2b28')
    for(let a=x+16;a<x+w-14;a+=21){
      rect(a,y,2,13,'#92877a')
      const len=50+roll()*42
      g.fillStyle=tone();g.beginPath();g.moveTo(a,y+9)
      for(const [dx,dy] of [[16,17],[20,46],[11,47],[10,len],[-12,len],[-10,49],[-18,47],[-14,15]])g.lineTo(a+dx,y+dy)
      g.fill()
      rect(a+3,y+19,5,len-20,'#140f102c')
      rect(a-6,y+23,2,len-30,'#fff2')
    }
  }
  const strip=(x:number,y:number,w:number,h:number,upper:string,lower:string)=>{
    const grad=g.createLinearGradient(0,y,0,y+h)
    grad.addColorStop(0,upper);grad.addColorStop(1,lower);rect(x,y,w,h,grad)
  }
  function cabinet(x:number){
    rect(x,49,178,180,'#39312a')
    for(let i=0;i<3;i++){
      const y=55+53*i
      strip(x+5,y,168,49,'#f0cf95','#5a4634')
      rect(x+5,y,168,2,'#fff2c2')
      for(let j=0;j<4;j++){
        const u=x+29+j*39
        ellipse(u,y+43,15,3,'#36271ba8')
        if(roll()<.33){
          rect(u-13,y+35,26,7,'#422927')
          ellipse(u,y+30,9,6,'#d8ad6f')
          ellipse(u,y+29,7,4,'#5b4d3d')
          continue
        }
        ellipse(u,y+27,12,16,roll()<.45?'#493d36':'#ede4d4')
        g.strokeStyle='#e5b459';g.lineWidth=2
        g.beginPath();g.ellipse(u,y+17,9,14,0,0,Math.PI);g.stroke()
        ellipse(u,y+32,2,3,'#fff1a4')
      }
    }
  }
  function electronics(x:number){
    strip(x,53,178,153,'#39434a','#232727')
    for(let row=0;row<3;row++){
      const y=60+row*47
      for(let i=0;i<7;i++){
        const a=x+8+i*24
        rect(a,y+3,18,32,'#0e1012')
        strip(a+1,y+5,16,27,roll()<.5?'#406580':'#ab7457','#202630')
        rect(a+5,y+36,9,4,'#dedbd1')
      }
      rect(x,y+41,178,3,'#818d93')
      rect(x+4,y,170,1,'#e1f6ff')
    }
  }
  function dining(x:number){
    strip(x,47,179,162,'#422f26','#866044')
    for(let i=0;i<14;i++)rect(x+i*13,47,2,155,'#2a180f70')
    rect(x+23,59,130,59,'#c79a69')
    strip(x+26,62,124,53,'#504238','#29231c')
    if(x>200){
      strip(x+29,65,118,47,'#8f8375','#ccaf86')
      for(let i=0;i<22;i++){
        const h=10+roll()*23
        rect(x+30+5*i,112-h,6,h,tone())
      }
    }else for(let i=0;i<7;i++){
      rect(x+38,70+i*6,38+roll()*36,1.5,'#ebe1c09c')
      rect(x+123,70+i*6,12,1.5,'#ebe1c09c')
    }
    strip(x+3,133,173,67,'#6c3f2a','#321e1b')
    for(let i=1;i<9;i++)rect(x+19*i,134,2,51,'#231a169e')
    rect(x+3,184,173,10,'#966340')
    rect(x+3,194,173,23,'#432e27')
    for(const u of [x+41,x+126]){
      rect(u,167,5,62,'#282325');rect(u-30,166,65,5,'#e7bc84')
      rect(u-15,156,9,10,'#ddd2c3');rect(u+16,149,5,17,'#365045')
    }
  }
  function desk(x:number){
    rect(x,54,177,96,'#e9e6da')
    strip(x+6,60,165,84,x>200?'#89493a':'#4f8296','#c4d2c9')
    ellipse(x+114,81,10,10,'#f0ddba')
    rect(x+6,104,165,40,x>200?'#505746':'#3b767e')
    for(let i=0;i<12;i++)rect(x+15+roll()*121,106+i*3,10+roll()*26,1,'#bdd8da66')
    for(let i=0;i<5;i++)rect(x+15,69+i*5,51-i*5,2,'#fff9')
    for(let i=0;i<18;i++)rect(x+i*10,170+roll()*8,9,47,tone())
    rect(x,212,180,6,'#564938')
  }
  function furniture(x:number){
    rect(x+12,48,153,174,'#41352b')
    for(let i=0;i<3;i++){
      const a=x+16+i*49
      strip(a,52,46,163,i===1?'#bec7c1':'#ba9368',i===1?'#636e71':'#77533d')
      rect(a+39,105,2,30,'#312a23')
    }
  }
  const trade=goods[kind],brush={g,roll,rect,ellipse,strip}
  if(!front){
    const wall=g.createLinearGradient(0,0,0,256)
    wall.addColorStop(0,wood?'#514239':trade?.wall[1]??'#908f85')
    wall.addColorStop(.27,wood?'#aa7952':medical?'#e6ece4':trade?.wall[0]??'#dad3c8')
    wall.addColorStop(1,'#453d38')
    rect(0,0,512,256,wall)
    for(let x=15;x<512;x+=84)rect(x,0,2,256,'#271d171a')
    rect(205,32,89,218,'#343637')
    rect(210,37,79,212,'#534941')
    strip(213,39,68,120,'#373939','#615a4d')
    rect(216,41,2,116,'#ded2b537')
    rect(277,162,4,15,'#30271e')
    rect(266,165,14,3,'#bcac91')
    for(const x of [13,316]){
      if(trade)trade.back(brush,x)
      else if(kind==='cafe')dining(x)
      else if(kind==='office')desk(x)
      else if(kind==='devices')electronics(x)
      else if(kind==='jewelry')cabinet(x)
      else if(kind==='showroom')furniture(x)
      else if(kind==='clothes')rail(x,74,181)
      else if(kind==='bank'||kind==='studio'){
        rect(x,54,177,96,'#e9e6da')
        rect(x+6,60,165,84,kind==='bank'?'#396456':'#72535b')
        for(let j=0;j<4;j++)rect(x+16,78+j*11,104-j*14,4,'#fff9')
      }else rack(x,53,179,5,31)
    }
    if(kind==='pharmacy')greenCross(brush,249,78,22)
    for(const x of [81,252,432])light(x,21,78)
    rect(0,233,512,23,'#392e27')
    for(let i=0;i<4600;i++)rect(512*roll(),256*roll(),1.6,1.3,roll()<.5?'#0001':'#fff1')
    return
  }
  if(trade)trade.front(brush)
  else if(kind==='devices'||kind==='jewelry'){
    const gold=kind==='jewelry'
    for(const x of [161,333]){
      const y=x===161?157:144
      strip(x,y,153,88,'#cbcabf77','#bcdcdc22')
      rect(x+5,y+91,143,256-y-91,'#302c28')
      strip(x,y+46,153,53,gold?'#7c5341':'#cecfcc',gold?'#39271e':'#737c82')
      rect(x,y,153,3,'#ceccba')
      for(const k of [x,x+150])rect(k,y,3,47,'#575854')
      for(let j=0;j<4;j++){
        const a=x+10+34*j
        if(gold){
          rect(a,y+35,28,8,'#4c3333')
          ellipse(a+14,y+32,11,4,'#ddc385')
          ellipse(a+14,y+30,8,3,'#694835')
        }else{
          rect(a,y+11,24,17,'#141c22')
          strip(a+1,y+12,22,15,'#768995','#1d3246')
          rect(a-2,y+28,28,3,'#bcbdbd')
        }
        rect(a+5,y+39,15,4,'#ffffec')
      }
    }
  }else if(kind==='showroom'){
    for(const x of [173,329]){
      ellipse(x+63,236,78,9,'#0004')
      strip(x,138,131,71,'#9e9a84','#585343')
      for(const a of [x+5,x+68])strip(a,144,57,47,'#b4ad98','#766a5c')
      strip(x,188,131,36,'#b9ae9c','#504a43')
      for(const a of [x+6,x+117])rect(a,224,7,13,'#322318')
    }
  }else if(kind==='clothes'){
    rail(228,118,92)
    for(const [i,x] of [192,356,408,462].entries())
      mannequin(brush,x,240-i%2*5,138+i%3*7,['#8a2333','#2c3f5c','#c7a46a','#3f5a48'][i],i%2===0)
  }else if(wood){
    for(const x of [87,258,418]){
      rect(x,0,2,54,'#242121')
      ellipse(x,54,16,13,'#4e3a2d')
      ellipse(x,59,16,4,'#ffe2a1')
      light(x,58,20)
    }
    if(kind==='bake')rack(197,141,267,3,26)
    else for(const x of [194,341,441]){
      rect(x,167,5,89,'#322623');rect(x-38,166,77,6,'#c9a078')
      rect(x-27,152,12,14,'#eee9dc')
      rect(x+14,147,34,86,'#583925');rect(x+17,151,28,28,'#bb815c')
    }
  }else if(kind==='bank'||kind==='studio'||kind==='office'){
    // Recessed kick plate, fascia joints and the shadow of the overhang.
    rect(188,233,295,23,'#38332e')
    strip(182,155,307,80,medical?'#b49578':'#b5c2bf',medical?'#745742':'#698587')
    for(let i=1;i<4;i++){
      const x=182+i*77
      rect(x,159,2,76,'#272523aa')
      rect(x+2,159,1,76,'#ffffff55')
    }
    strip(182,159,307,15,'#211c16a8','#211c1600')
    rect(174,152,318,7,'#eeeadd')
    if(kind==='office'){
      rect(300,150,48,2,'#eeeece');rect(294,146,47,4,'#dbccb0')
      rect(450,131,18,21,'#7a4a37')
      for(let i=0;i<13;i++)ellipse(440+roll()*40,103+roll()*30,5,10,roll()<.5?'#536749':'#344b36')
    }
    for(const x of [225,383]){
      rect(x,132,6,20,'#363a3b');rect(x-28,110,56,34,'#272c30')
      rect(x-25,113,50,27,'#465357')
    }
  }else {
    if(kind==='market'){
      // Bread over fruit crates by the door, bottles and jars further in.
      rect(178,150,136,4,'#a97f4d');rect(178,176,136,4,'#a97f4d')
      for(const x of [178,311])rect(x,146,3,96,'#6d4d2a')
      bread(brush,181,150,130);bread(brush,181,176,130)
      crates(brush,180,240,3);crates(brush,190,214,3)
    }else rack(181,132,130,3,29)
    rack(358,105,130,4,29)
    if(kind==='pharmacy')greenCross(brush,424,84,15)
  }
}
