import * as T from 'three'
import {kinds,type Display} from './retail.ts'

// One 512 × 256 back wall and one transparent close display per use.
// All cells face the same way so a moving camera sees a coherent shop
// behind independent panes of the same storefront.
export function shopAtlas(){
  const atlas=document.createElement('canvas')
  atlas.width=1024
  atlas.height=2048
  const g=atlas.getContext('2d')!
  for(const [i,kind] of kinds.entries()){
    for(const front of [false,true]){
      g.save()
      g.translate(i%2*512,(Math.floor(i/2)+(front?4:0))*256)
      g.beginPath();g.rect(0,0,512,256);g.clip()
      display(g,kind,front,277+i*67)
      g.restore()
    }
  }
  const map=new T.CanvasTexture(atlas)
  map.colorSpace=T.SRGBColorSpace
  map.anisotropy=4
  return map
}

function display(g:CanvasRenderingContext2D,kind:Display,front:boolean,seed:number){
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
  if(!front){
    const wall=g.createLinearGradient(0,0,0,256)
    wall.addColorStop(0,wood?'#514239':'#908f85')
    wall.addColorStop(.27,wood?'#aa7952':medical?'#e6ece4':'#dad3c8')
    wall.addColorStop(1,'#453d38')
    rect(0,0,512,256,wall)
    for(let x=15;x<512;x+=84)rect(x,0,2,256,'#271d171a')
    rect(205,32,89,218,'#343637')
    rect(210,37,79,212,'#534941')
    rect(213,39,68,120,'#433f39')
    for(const x of [13,316]){
      if(kind==='clothes')rail(x,74,181)
      else if(kind==='bank'||kind==='studio'){
        rect(x,54,177,96,'#e9e6da')
        rect(x+6,60,165,84,kind==='bank'?'#396456':'#72535b')
        for(let j=0;j<4;j++)rect(x+16,78+j*11,104-j*14,4,'#fff9')
      }else rack(x,53,179,5,31)
    }
    for(const x of [81,252,432])light(x,21,78)
    rect(0,233,512,23,'#392e27')
    for(let i=0;i<4600;i++)rect(512*roll(),256*roll(),1.6,1.3,roll()<.5?'#0001':'#fff1')
    return
  }
  if(kind==='clothes'){
    rail(162,90,126);rail(333,115,161)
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
  }else if(kind==='bank'||kind==='studio'){
    rect(182,155,307,80,medical?'#a09385':'#abbbb1')
    rect(174,152,318,7,'#eeeadd')
    for(const x of [231,386]){
      rect(x,132,6,20,'#363a3b');rect(x-28,110,56,34,'#272c30')
      rect(x-25,113,50,27,'#465357')
    }
  }else {
    rack(181,132,130,3,29);rack(358,105,130,4,29)
  }
}
