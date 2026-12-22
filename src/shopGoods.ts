import type {Interior} from './retail.ts'

// Goods drawn for one trade each, in the 512 x 256 cells of src/shopAtlas.ts.
// Lengths are texels of a window about five metres wide, so a shoe is ten
// texels long. Labels are blank colour fields: no brand is depicted.
export interface Brush {
  g:CanvasRenderingContext2D
  roll:()=>number
  rect:(x:number,y:number,w:number,h:number,c:string|CanvasGradient)=>void
  ellipse:(x:number,y:number,w:number,h:number,c:string)=>void
  strip:(x:number,y:number,w:number,h:number,upper:string,lower:string)=>void
}
type Goods={wall:[string,string];back:(b:Brush,x:number)=>void;front:(b:Brush)=>void}

const pick=<V>(b:Brush,list:readonly V[])=>list[Math.floor(b.roll()*list.length)]
function shape(b:Brush,c:string,points:readonly (readonly [number,number])[]){
  b.g.fillStyle=c;b.g.beginPath()
  points.forEach(([x,y],i)=>i?b.g.lineTo(x,y):b.g.moveTo(x,y))
  b.g.closePath();b.g.fill()
}
function ring(b:Brush,x:number,y:number,r:number,width:number,c:string){
  b.g.strokeStyle=c;b.g.lineWidth=width;b.g.beginPath();b.g.arc(x,y,r,0,Math.PI*2);b.g.stroke()
}
function line(b:Brush,x:number,y:number,u:number,v:number,width:number,c:string){
  b.g.strokeStyle=c;b.g.lineWidth=width;b.g.beginPath();b.g.moveTo(x,y);b.g.lineTo(u,v);b.g.stroke()
}
// Shelves between y and the floor, with one callback per row of goods.
function shelves(b:Brush,x:number,y:number,w:number,n:number,pitch:number,back:string,edge:string,row:(base:number,i:number)=>void){
  b.rect(x-3,y,w+6,n*pitch+6,'#2f2c29')
  for(let i=1;i<=n;i++){
    const base=y+i*pitch
    b.strip(x,base-pitch+4,w,pitch-4,back,'#8a857b')
    row(base,i-1)
    b.rect(x-3,base,w+6,3,edge);b.rect(x-3,base+3,w+6,2,'#0006')
  }
}
function fill(x:number,w:number,step:()=>number,draw:(x:number,w:number)=>void){
  for(let a=x+2;;){
    const s=step()
    if(a+s>x+w-2)return
    draw(a,s);a+=s+1.5
  }
}
function bottle(b:Brush,x:number,base:number,h:number,c:string,label='#ece4cf'){
  b.rect(x,base-h*.66,7,h*.66,c);b.rect(x+2,base-h,3,h*.4,c)
  b.rect(x+2,base-h,3,3,'#c9a24a');b.rect(x,base-h*.44,7,h*.24,label);b.rect(x+1,base-h*.62,1,h*.58,'#fff5')
}
function shoe(b:Brush,x:number,base:number,c:string,heel=false){
  const {g}=b
  g.fillStyle=c;g.beginPath();g.moveTo(x,base-9);g.quadraticCurveTo(x+5,base-6,x+9,base-6)
  g.quadraticCurveTo(x+17,base-5,x+17,base-1);g.lineTo(x,base-1);g.closePath();g.fill()
  b.rect(x,base-1,17,1.6,heel?c:'#e9e4d8');if(heel)b.rect(x,base-4,2,5,c)
  b.rect(x+4,base-7,3,1,'#fff8')
}
function box(b:Brush,x:number,base:number,w:number,h:number,c:string){
  b.rect(x,base-h,w,h,c);b.rect(x,base-h,w,2,'#fff4');b.rect(x+w-2,base-h,2,h,'#0003')
}
function sack(b:Brush,x:number,base:number,w:number,h:number,c:string){
  const {g}=b
  g.fillStyle=c;g.beginPath();g.moveTo(x+2,base-h);g.quadraticCurveTo(x+w/2,base-h+4,x+w-2,base-h)
  g.quadraticCurveTo(x+w+3,base-h/2,x+w,base);g.lineTo(x,base);g.quadraticCurveTo(x-3,base-h/2,x+2,base-h);g.fill()
  b.rect(x+3,base-h*.66,w-6,h*.36,'#fff9')
}
function plinth(b:Brush,x:number,y:number,w:number,c='#d8d3c6'){
  b.strip(x,y,w,244-y,c,'#77726a');b.rect(x,y,w,3,'#fbf8ee')
}
function tag(b:Brush,x:number,y:number){b.rect(x,y,9,5,'#fff3b0');b.rect(x+2,y+2,5,1,'#8d1f22')}

// A headless shop dummy on a chrome stand, dressed as a coat, dress or suit.
export function mannequin(b:Brush,x:number,base:number,h:number,c:string,dress:boolean){
  const u=h/100,skin='#d9cdbb'
  b.ellipse(x,base,13*u,3*u,'#8d8f8c');b.rect(x-1,base-32*u,2,32*u,'#c9cac6')
  if(!dress)for(const s of [-1,1])shape(b,'#2d3038',[[x+s*1*u,base-52*u],[x+s*11*u,base-52*u],[x+s*9*u,base-6*u],[x+s*3*u,base-6*u]])
  shape(b,skin,[[x-3*u,base-100*u],[x+3*u,base-100*u],[x+4*u,base-87*u],[x-4*u,base-87*u]])
  shape(b,c,[[x-14*u,base-87*u],[x+14*u,base-87*u],[x+10*u,base-62*u],[x+(dress?19:13)*u,base-(dress?26:44)*u],[x-(dress?19:13)*u,base-(dress?26:44)*u],[x-10*u,base-62*u]])
  for(const s of [-1,1])shape(b,c,[[x+s*13*u,base-87*u],[x+s*19*u,base-80*u],[x+s*18*u,base-52*u],[x+s*14*u,base-52*u]])
  shape(b,'#0000002e',[[x+3*u,base-86*u],[x+14*u,base-87*u],[x+(dress?18:12)*u,base-(dress?27:45)*u],[x+4*u,base-(dress?27:45)*u]])
  if(dress)b.rect(x-10*u,base-63*u,20*u,2.4*u,'#0006')
  else shape(b,'#efeae0',[[x-4*u,base-87*u],[x+4*u,base-87*u],[x,base-70*u]])
}
export function crates(b:Brush,x:number,base:number,n:number){
  const fruit=['#d9391e','#f0a01e','#7ea834','#e8c62c','#8d2338','#c96b2c']
  for(let i=0;i<n;i++){
    const u=x+i*39,c=fruit[i%fruit.length]
    shape(b,'#7b5a34',[[u,base-20],[u+36,base-20],[u+34,base],[u+2,base]])
    for(let k=0;k<3;k++)b.rect(u+1,base-17+k*6,34,3.6,'#a98050')
    for(let k=0;k<22;k++)b.ellipse(u+4+b.roll()*28,base-21-b.roll()*7,3.4,3.2,k%5?c:'#fff3')
  }
}
export function bread(b:Brush,x:number,base:number,w:number){
  fill(x,w,()=>15+b.roll()*5,(a,s)=>{b.ellipse(a+s/2,base-5,s/2,6,pick(b,['#a5642b','#c98a45','#8a4d22']));for(let k=0;k<3;k++)line(b,a+4+k*4,base-9,a+6+k*4,base-3,1,'#f0c98a')})
}
export function greenCross(b:Brush,x:number,y:number,r:number){
  b.rect(x-r/3,y-r,r*2/3,r*2,'#1fa257');b.rect(x-r,y-r/3,r*2,r*2/3,'#1fa257')
  b.rect(x-r/3+2,y-r+2,r*2/3-4,r*2-4,'#39c878');b.rect(x-r+2,y-r/3+2,r*2-4,r*2/3-4,'#39c878')
}

function bikeWheel(b:Brush,x:number,y:number,r:number){
  ring(b,x,y,r,r*.42,'#191a1b');ring(b,x,y,r*.62,2,'#c6cacb');b.ellipse(x,y,r*.5,r*.5,'#7e868a')
  for(let i=0;i<5;i++)line(b,x,y,x+Math.cos(i*1.257)*r*.6,y+Math.sin(i*1.257)*r*.6,2,'#dfe2e2')
  b.ellipse(x,y,r*.14,r*.14,'#33383a')
}

export const goods:Partial<Record<Interior,Goods>>={
  post:{wall:['#e9e7e0','#cfd2cf'],back(b,x){
    shelves(b,x,48,180,4,42,'#b9bab2','#8f9490',(base)=>fill(x,180,()=>18+b.roll()*24,(a,s)=>{
      const h=14+b.roll()*20
      box(b,a,base,s,h,pick(b,['#b98a55','#c79b66','#a97a48','#d8d9d2']))
      b.rect(a+s/2-2,base-h,4,h,'#e0c48f');b.rect(a+3,base-h*.55,8,5,'#f7f5ec')
    }))
  },front(b){
    b.strip(178,160,300,78,'#e8e6df','#a4a8a6');b.rect(172,155,312,7,'#585e60')
    b.rect(200,137,46,18,'#c4c9c9');b.rect(204,133,38,5,'#7f888a');b.rect(214,143,18,7,'#1c2a22')
    b.rect(308,118,40,27,'#25292c');b.rect(311,121,34,21,'#4d7390');b.rect(325,145,6,10,'#25292c')
    for(const [x,w,h,c] of [[384,52,34,'#b98a55'],[394,34,20,'#c79b66'],[444,30,42,'#d3a870']] as const)
      {const base=x===394?121:155;box(b,x,base,w,h,c);b.rect(x+w/2-2,base-h,4,h,'#ecd6a4')}
    for(let i=0;i<7;i++)b.rect(258+i*6,146-i%3*2,5,9,pick(b,['#f5f2e8','#d5dfe8']))
  }},
  auto:{wall:['#c9ccca','#8f9391'],back(b,x){
    for(let i=0;i<4;i++)for(let j=0;j<2;j++)bikeWheel(b,x+24+i*44,76+j*46,20)
    shelves(b,x,148,180,2,40,'#989d9d','#c33a24',(base,i)=>fill(x,180,()=>i?22:13,(a,s)=>{
      const c=pick(b,['#c8261f','#1c4f97','#e2ae20','#2a2d30','#2f7d3f'])
      if(i){box(b,a,base,s,20,'#23272b');b.rect(a+3,base-17,s-6,7,c);b.rect(a+3,base-23,4,3,'#b9341f');b.rect(a+s-7,base-23,4,3,'#2f5fa8')}
      else{b.rect(a,base-24,s,24,c);b.rect(a+s-5,base-29,4,5,'#e8e6de');b.rect(a+2,base-17,s-4,9,'#f3efdf')}
    }))
  },front(b){
    for(const [x,y] of [[206,218],[206,190],[206,162]] as const){b.ellipse(x,y,38,9,'#17181a');b.rect(x-38,y,76,15,'#202224');b.ellipse(x,y+15,38,9,'#17181a');b.ellipse(x,y,20,5,'#5b6062');for(let k=0;k<12;k++)b.rect(x-36+k*6.3,y+5,2,14,'#0b0b0c')}
    bikeWheel(b,318,206,33)
    plinth(b,372,196,112,'#b8bdbd')
    fill(374,108,()=>16,(a)=>{const c=pick(b,['#c8261f','#1c4f97','#e2ae20','#2f7d3f']);b.rect(a,166,15,30,c);b.rect(a+9,160,5,7,'#e8e6de');b.rect(a+2,174,11,11,'#f3efdf')})
  }},
  tools:{wall:['#d9d5c8','#a29c8d'],back(b,x){
    b.rect(x,46,180,100,'#c8a56c')
    for(let i=0;i<20;i++)for(let j=0;j<10;j++)b.rect(x+5+i*9,51+j*10,1.6,1.6,'#6b532f')
    for(let i=0;i<7;i++){
      const u=x+14+i*25,c=['#c9281f','#e2a81c','#2459a0'][i%3]
      if(i%3===0){b.rect(u-1,62,4,40,'#8b5a2c');b.rect(u-9,56,20,9,'#5b6164')}
      else if(i%3===1){b.rect(u-3,58,8,18,c);b.rect(u,76,2.5,34,'#c9cdcd')}
      else{shape(b,'#ccd1d1',[[u-8,60],[u+12,64],[u-4,104]]);b.rect(u-10,54,14,11,c)}
      b.rect(u-6,120,15,17,pick(b,['#f1ede0','#d9432c','#efc52b']))
    }
    shelves(b,x,146,180,2,42,'#9f9788','#d06a22',(base)=>fill(x,180,()=>20,(a,s)=>{
      const c=pick(b,['#e6e4da','#d8dcdc','#3d6f9e','#c94b2a','#e3b22c'])
      b.rect(a,base-24,s,24,'#c3c6c4');b.rect(a,base-19,s,13,c);b.ellipse(a+s/2,base-24,s/2,2.5,'#eff0ec')
    }))
  },front(b){
    plinth(b,176,190,142,'#d17b2c')
    for(const [x,c] of [[188,'#1f6f74'],[232,'#d5a51e'],[276,'#c33021']] as const){
      b.rect(x,160,30,12,c);b.rect(x+30,163,8,6,'#33383a');b.rect(x+38,165,9,2,'#c9cdcd')
      shape(b,c,[[x+4,172],[x+13,172],[x+10,190],[x+1,190]]);b.rect(x-1,186,15,4,'#23272a')
    }
    for(let i=0;i<5;i++)ring(b,352,232-i*9,20,6,['#d9d9d2','#2d5fa3','#d9d9d2','#b93a24','#2b2d2f'][i])
    for(let i=0;i<4;i++){b.rect(396+i*22,214,20,28,'#c3c6c4');b.rect(396+i*22,219,20,15,['#c94b2a','#e6e4da','#3d6f9e','#e3b22c'][i])}
    for(let i=0;i<3;i++){b.rect(407+i*22,186,20,28,'#c3c6c4');b.rect(407+i*22,191,20,15,['#e3b22c','#3d6f9e','#e6e4da'][i])}
    line(b,492,240,484,120,4,'#a5753c');shape(b,'#6f7678',[[474,100],[494,98],[492,126],[480,126]])
  }},
  cosmetics:{wall:['#fbf4f2','#e3d3d1'],back(b,x){
    shelves(b,x,46,180,5,33,'#fdf6f3','#e77ba5',(base)=>fill(x,180,()=>5+b.roll()*6,(a,s)=>{
      const h=11+b.roll()*15,c=pick(b,['#f3f1ec','#e58fb2','#7fb8cf','#b99ad0','#e9c178','#8fc3a0','#cf3d5e'])
      b.rect(a,base-h,s,h,c);b.rect(a+s*.25,base-h-4,s*.5,4,pick(b,['#f4f4f0','#d4b05e','#3b3b40']));b.rect(a+1,base-h*.6,s-2,3,'#fffb')
    }))
  },front(b){
    for(const [x,w] of [[176,142],[340,146]] as const){
      plinth(b,x,184,w,'#fbeef0');b.rect(x,194,w,4,'#e77ba5')
      for(let i=0;i<7;i++){
        const u=x+8+i*(w-14)/7,h=16+b.roll()*18,c=pick(b,['#e7b65a','#df86ac','#86b9cd','#a488c4','#f2ede4'])
        b.rect(u,184-h,12,h,c);b.rect(u+3,178-h,6,6,'#d9c078');b.rect(u+1,184-h,2,h,'#fff8')
      }
    }
    // A blank portrait card in place of a brand poster.
    b.strip(398,86,56,74,'#f4c9d6','#b9718f');b.ellipse(426,116,12,16,'#edc9b0');b.rect(414,98,24,9,'#5a3428');b.rect(410,146,32,3,'#fff')
  }},
  optics:{wall:['#f2f5f4','#cbd5d6'],back(b,x){
    b.rect(x,46,180,120,'#fafbf8')
    for(let j=0;j<6;j++){
      const y=60+j*18
      b.rect(x+4,y+6,172,1.6,'#b8c8ce')
      for(let i=0;i<9;i++){
        const u=x+8+i*19,c=pick(b,['#1d1f22','#6b3f22','#8d1f33','#38506e','#b9892f'])
        for(const k of [0,8])ring(b,u+k+3,y,3.2,1.3,c)
        line(b,u+6,y-1,u+8,y-1,1.2,c)
      }
    }
    b.strip(x,172,180,50,'#dfe7e7','#96a4a8');b.rect(x,168,180,5,'#3f6b86')
  },front(b){
    for(const [x,y] of [[180,178],[338,168]] as const){
      plinth(b,x,y,142,'#eef3f3')
      for(let i=0;i<4;i++){
        const u=x+13+i*33,dark=i%2===1,c=['#17191b','#6b3f22','#912338','#2f4967'][i]
        b.rect(u+5,y-16,3,16,'#d5d9d8')
        for(const k of [0,14]){b.ellipse(u+k,y-19,6,5,dark?'#1a1c1ee8':'#cfe4e96a');ring(b,u+k,y-19,5.6,2,c)}
        line(b,u+5,y-20,u+9,y-20,2,c);tag(b,u+2,y+7)
      }
    }
    // The test chart every optician hangs in the window.
    b.rect(424,58,48,74,'#fdfdf8')
    for(let j=0;j<5;j++)for(let i=0;i<=j+1;i++){const s=9-j*1.6;b.rect(448-(j+2)*s*.75+i*s*1.5,64+j*12,s,s,'#1c1e20')}
  }},
  books:{wall:['#d8c7a8','#9c7f56'],back(b,x){
    shelves(b,x,46,180,5,35,'#7c5733','#b0814e',(base)=>fill(x,180,()=>4+b.roll()*5,(a,s)=>{
      const h=20+b.roll()*9,c=pick(b,['#7e2328','#24466f','#2f6141','#c9a13b','#e6ddc6','#4c3454','#b5532a','#27292c'])
      b.rect(a,base-h,s,h,c);b.rect(a,base-h+4,s,2,'#e8d59a');b.rect(a,base-7,s,1.4,'#0004')
    }))
  },front(b){
    for(const [x,y] of [[172,186],[334,176]] as const){
      plinth(b,x,y,150,'#a5784a')
      for(let i=0;i<5;i++){
        const u=x+7+i*29,c=pick(b,['#8f2a2d','#2a568a','#35704a','#d5ab3b','#5c4166','#c55a2c'])
        shape(b,'#efe8d6',[[u+22,y-31],[u+25,y-29],[u+25,y],[u+22,y]]);b.rect(u,y-32,22,32,c)
        b.rect(u+3,y-27,16,5,'#f3e6bd');b.rect(u+5,y-17,12,10,'#fff5')
      }
    }
    for(let i=0;i<6;i++)b.rect(184+(i%2)*3,238-i*7,46,6,pick(b,['#8f2a2d','#2a568a','#35704a','#d5ab3b']))
    // Pens, a globe and exercise books: most bookshops sold school supplies.
    b.ellipse(456,150,17,17,'#4a86b4');shape(b,'#7da05a',[[446,142],[458,138],[462,150],[450,158]]);b.rect(453,167,6,9,'#6d4a2a')
    b.rect(400,163,10,13,'#33383c');for(let i=0;i<4;i++)line(b,402+i*2,164,399+i*4,148,1.8,['#d23b2b','#2a63ad','#e3b02a','#2f8a4d'][i])
  }},
  toys:{wall:['#fdf1c9','#e9c98a'],back(b,x){
    shelves(b,x,46,180,4,43,'#fff4d6','#e2562f',(base)=>fill(x,180,()=>22+b.roll()*10,(a,s)=>{
      const kind=b.roll(),c=pick(b,['#e2402c','#2f77c4','#f2be26','#43a24b','#ea6fa6','#8a55b0'])
      if(kind<.55){box(b,a,base,s,28,c);b.rect(a+4,base-23,s-8,14,'#fff8d8');b.ellipse(a+s/2,base-16,5,5,'#e0803a')}
      else if(kind<.8){b.ellipse(a+s/2,base-11,11,11,c);b.ellipse(a+s/2-3,base-15,4,4,'#fff7')}
      else bear(b,a+s/2,base,.62,'#b5793f')
    }))
  },front(b){
    bear(b,206,240,1.75,'#b87b42');bear(b,474,240,1.3,'#e9dcc6')
    // A pushchair-sized toy lorry, building bricks and a ball.
    b.rect(262,206,46,22,'#f2be26');b.rect(308,196,24,32,'#d93b2a');b.rect(313,200,15,12,'#bfe0ea')
    for(const x of [276,318]){b.ellipse(x,232,10,10,'#1d1f21');b.ellipse(x,232,4,4,'#d9dbd8')}
    for(const [i,[x,y]] of [[352,224],[370,224],[388,224],[361,206],[379,206],[370,188]].entries()){b.rect(x,y,17,17,['#d93b2a','#2f77c4','#43a24b','#f2be26','#ea6fa6','#2f77c4'][i]);b.rect(x+2,y+2,13,2,'#fff6')}
    b.ellipse(428,224,18,18,'#e2402c');shape(b,'#fff',[[413,216],[443,216],[445,226],[411,226]])
    for(const [x,c] of [[250,'#e2402c'],[268,'#2f77c4'],[286,'#f2be26']] as const){line(b,268,190,x,122,1,'#ddd');b.ellipse(x,108,11,14,c);b.ellipse(x-4,103,3,4,'#fff7')}
  }},
  shoes:{wall:['#efe9de','#c5b9a6'],back(b,x){
    shelves(b,x,46,180,6,29,'#f6f1e6','#c8a26a',(base,i)=>fill(x,180,()=>20,(a)=>
      shoe(b,a+1,base,pick(b,['#1f1d1c','#5b3420','#8a2430','#2a3f63','#b98a55','#e4ddcf']),i%3===0)))
  },front(b){
    for(const [x,y,w] of [[174,204,70],[250,180,74],[336,196,70],[412,168,74]] as const){
      plinth(b,x,y,w,'#f3ede1')
      for(let i=0;i<2;i++){
        const c=pick(b,['#1f1d1c','#5b3420','#a02433','#2a3f63','#b98a55'])
        b.g.save();b.g.translate(x+6+i*33,y);b.g.scale(1.7,1.7);shoe(b,0,0,c,(i+w)%3===0);b.g.restore();tag(b,x+14+i*33,y+6)
      }
    }
    // Two pairs of winter boots on the window floor.
    for(const [x,c] of [[262,'#3a2417'],[350,'#1d1d1f']] as const)for(const k of [0,24]){
      shape(b,c,[[x+k,204],[x+k+12,204],[x+k+12,227],[x+k+21,234],[x+k+21,242],[x+k,242]]);b.rect(x+k-1,201,14,5,'#cbb79a')
    }
  }},
  deli:{wall:['#f4f3ee','#c9d0cf'],back(b,x){
    b.rect(x,44,180,8,'#7c1f26');b.rect(x,58,180,3,'#c9cdcd')
    for(let i=0;i<13;i++){
      const u=x+8+i*13.4,h=26+b.roll()*34,c=pick(b,['#8f3026','#a9482f','#6d2320','#c2634a'])
      line(b,u,60,u,68,1.2,'#d8d3c4');b.ellipse(u,68+h/2,4.6,h/2,c);b.rect(u-2,68+h*.2,1.4,h*.6,'#fff4')
    }
    b.strip(x,150,180,30,'#fbfaf4','#d5dada');b.rect(x,146,180,5,'#a9b2b4')
    fill(x,180,()=>19,(a)=>{b.ellipse(a+9,176,10,6,pick(b,['#b8453c','#d98a72','#e8c667','#c95a48']))})
    b.strip(x,182,180,42,'#7c1f26','#48151a')
  },front(b){
    // A refrigerated counter with a curved glass front.
    b.strip(172,190,316,52,'#8a2229','#4f161a');b.rect(172,186,316,6,'#d9dcda')
    b.strip(172,146,316,42,'#f4f7f6','#cfdadb')
    fill(176,308,()=>27,(a)=>{
      const c=pick(b,['#b23a34','#d98a72','#e9c766','#7a2a26','#e3b9a5'])
      b.rect(a,180,26,6,'#fafaf6');b.ellipse(a+13,176,11,7,c);b.ellipse(a+9,173,5,2.4,'#fff5');tag(b,a+9,181)
    })
    b.rect(172,143,316,3,'#eef6f7');for(let i=0;i<4;i++)b.rect(172+i*105,146,2,40,'#ffffff90')
    b.rect(410,112,40,26,'#d6dad9');b.rect(416,117,28,9,'#16251c');b.rect(406,136,48,6,'#8f9696')
  }},
  drinks:{wall:['#6b4a2f','#3b281a'],back(b,x){
    shelves(b,x,46,180,5,35,'#55371f','#a97c48',(base,i)=>fill(x,180,()=>7,(a)=>
      bottle(b,a,base,25+b.roll()*4,i<2?pick(b,['#26402a','#3a1f1c','#511d24']):i<4?pick(b,['#c98a2c','#dfe5e4','#8f5a20']):pick(b,['#6d3a16','#2f5a34']),pick(b,['#efe6cf','#d9b75c','#b83329']))))
  },front(b){
    for(const [x,c] of [[204,'#7a4c26'],[448,'#6c4220']] as const){
      b.strip(x-27,188,54,54,c,'#3b2413');b.ellipse(x,188,27,7,'#94643a')
      for(const y of [198,214,230])b.rect(x-28,y,56,3.4,'#33363a')
      for(let i=-1;i<2;i++)bottle(b,x-4+i*13,187,42,pick(b,['#26402a','#511d24','#3a1f1c']),'#eadfc2')
    }
    for(let j=0;j<3;j++)for(let i=0;i<2;i++){
      const u=258+i*62,y=242-j*24
      b.rect(u,y-22,58,22,['#a33227','#2d5f38','#c08a2a'][j]);b.rect(u,y-22,58,3,'#fff4');b.rect(u+20,y-15,18,6,'#0005')
      if(j===2)for(let k=0;k<7;k++)b.rect(u+4+k*7.6,y-28,4,7,'#6d3a16')
    }
  }},
  flowers:{wall:['#dfe8d4','#a9ba98'],back(b,x){
    shelves(b,x,46,180,3,40,'#d7e0c9','#7f9a63',(base)=>fill(x,180,()=>11,(a,s)=>{
      // Seed packets hang on the racks of the florists in the snapshot.
      const c=pick(b,['#d8402e','#e9b52a','#d670a0','#7a4a9d','#5f9a3e'])
      b.rect(a,base-24,s,22,'#f6f3e6');b.ellipse(a+s/2,base-14,4,5,c);b.rect(a+1,base-23,s-2,4,'#3f7a3b')
    }))
    for(let i=0;i<5;i++)plant(b,x+20+i*36,226,20,i)
  },front(b){
    for(const [i,x] of [192,234,276,360,402,444,482].entries()){
      const step=i%2?208:240
      b.rect(x-20,step,40,244-step,'#8a6a44')
      shape(b,['#3c5876','#8f9698','#5b3b2a'][i%3],[[x-16,step-24],[x+16,step-24],[x+12,step],[x-12,step]])
      for(let k=0;k<13;k++)line(b,x,step-22,x-19+b.roll()*38,step-32-b.roll()*22,1.6,'#4a7a35')
      const c=['#cf2036','#f3efe2','#f0bd26','#e473a6','#e2682b','#a63a8d','#d8344a'][i]
      for(let k=0;k<17;k++){const u=x-20+b.roll()*40,v=step-34-b.roll()*24;b.ellipse(u,v,4.4,4,c);b.ellipse(u-1,v-1,1.5,1.4,'#fff7')}
    }
  }},
  salon:{wall:['#f1e6e8','#c9b3ba'],back(b,x){
    for(let i=0;i<2;i++){
      const u=x+8+i*88
      b.rect(u,52,76,92,'#4a3a40');b.strip(u+4,56,68,84,'#dfeaf0','#8ea1ab')
      shape(b,'#ffffff55',[[u+14,56],[u+34,56],[u+18,140],[u+4,140],[u+4,104]])
      for(let k=0;k<5;k++)b.ellipse(u+6+k*16,49,3,3,'#fff6d2')
      b.rect(u-3,148,82,5,'#e9dfd6');for(let k=0;k<6;k++)b.rect(u+6+k*11,138-k%3*3,6,10+k%3*3,pick(b,['#d9527f','#efece4','#3d3f45','#b98ad0']))
      b.rect(u+22,176,34,26,'#2a2527');b.rect(u+18,160,6,34,'#2a2527');b.rect(u+36,202,6,22,'#b7bbbb');b.rect(u+24,222,30,4,'#b7bbbb')
    }
  },front(b){
    // Styling chair seen from behind, dryer hood and a rack of towels.
    b.rect(196,150,46,50,'#8e2347');b.rect(200,140,38,14,'#a12c54');b.rect(188,184,62,14,'#5e1730');b.rect(214,198,10,36,'#b7bbbb');b.ellipse(219,238,27,5,'#8f9696')
    b.ellipse(310,132,24,20,'#d9dcdc');b.rect(286,132,48,10,'#b3b9ba');b.rect(307,150,5,86,'#9fa5a6');b.ellipse(310,238,20,4,'#7f8687')
    plinth(b,372,184,108,'#efe4e2');for(let i=0;i<4;i++)b.rect(380,176-i*8,42,7,['#d9527f','#f4efe8','#d9527f','#f4efe8'][i])
    for(let i=0;i<4;i++){b.rect(432+i*11,160,8,24,['#3d3f45','#e4b04c','#b98ad0','#efece4'][i]);b.rect(434+i*11,154,4,7,'#2a2b2e')}
  }}
}

function bear(b:Brush,x:number,base:number,k:number,c:string){
  b.ellipse(x,base-13*k,11*k,13*k,c);b.ellipse(x,base-32*k,9*k,8.4*k,c)
  for(const s of [-1,1]){b.ellipse(x+s*8*k,base-39*k,3.6*k,3.6*k,c);b.ellipse(x+s*8*k,base-3*k,5*k,3.6*k,c);b.ellipse(x+s*12*k,base-18*k,3.6*k,7*k,c);b.ellipse(x+s*3.3*k,base-34*k,1.2*k,1.3*k,'#191512')}
  b.ellipse(x,base-12*k,6.4*k,8*k,'#f1ddb8');b.ellipse(x,base-29*k,4*k,3*k,'#f1ddb8');b.ellipse(x,base-30.4*k,1.5*k,1.1*k,'#191512')
}
function plant(b:Brush,x:number,base:number,h:number,i:number){
  shape(b,'#a8562e',[[x-10,base-13],[x+10,base-13],[x+7,base],[x-7,base]])
  for(let k=0;k<9;k++){
    const a=-2.6+k*.26+b.roll()*.1
    b.g.fillStyle=k%2?'#3f7a34':'#5c9a45'
    b.g.beginPath();b.g.ellipse(x+Math.cos(a)*h*.6,base-14+Math.sin(a)*h*.6,h*.6,3.2,a,0,7);b.g.fill()
  }
  if(i%2)for(let k=0;k<5;k++)b.ellipse(x-10+k*5,base-30-k%2*6,3,3,'#e36a9a')
}
