// Hand-painted boards share the kiosk atlas. Do not import a later
// operator's logo, price list or photographs into the period scene.
export function grillMenu(g:CanvasRenderingContext2D,x:number,y:number,kind:string){
  g.translate(x,y)
  const green=kind==='green-menu',wrap=kind==='wrap'
  const ink=green?'#fff7ce':'#8a1a11'
  const gradient=g.createLinearGradient(0,0,90,256)
  gradient.addColorStop(0,green?'#548428':'#ffe660')
  gradient.addColorStop(1,green?'#1b552f':'#efa522')
  g.fillStyle=gradient
  g.fillRect(0,0,256,256)
  g.textAlign='left'
  g.textBaseline='middle'
  const text=(label:string,u:number,v:number,size:number,width:number)=>{
    g.font='bold '+size+'px Arial'
    g.fillStyle=green?'#1e4328':'#ffed8b'
    g.fillText(label,u+2,v+2,width)
    g.fillStyle=ink
    g.fillText(label,u,v,width)
  }
  const oval=(u:number,v:number,a:number,b:number,tint:string)=>{
    g.fillStyle=tint
    g.beginPath();g.ellipse(u,v,a,b,-.32,0,Math.PI*2);g.fill()
  }
  function roll(u:number,v:number,k:number){
    g.save();g.translate(u,v);g.scale(k,k);g.rotate(-.38)
    oval(0,7,74,33,'#492d2199')
    g.fillStyle='#e6b267';g.fillRect(-54,-29,101,58)
    oval(-54,0,19,29,'#d39951')
    for(let i=-3;i<4;i++){
      g.fillStyle=i%2?'#efc679':'#b47737'
      g.fillRect(i*12-7,-22,4,44)
    }
    oval(48,0,24,33,'#ffdc96')
    oval(50,0,19,29,'#804125')
    for(let i=0;i<17;i++){
      const a=i*2.4,r=4+i*.74
      oval(50+Math.sin(a)*r,Math.cos(a)*r*1.36,7,5,['#c73b19','#84a526','#efdeac','#693921'][i%4])
    }
    g.restore()
  }
  if(wrap){
    text('ШАУРМА',19,38,53,216)
    roll(122,140,1.44)
    text('НА МАНГАЛЕ',38,228,28,180)
    return
  }
  text(green?'Восточная':'МЕНЮ',11,26,38,225)
  const items=['ШАУРМА','ДЕНЕР','ЛЮЛЯ-КЕБАБ','ХОТ-ДОГ','ФАЛАФЕЛЬ','БУРГЕР','ШАШЛЫК']
  for(const [i,item] of items.entries()){
    text(item,11,64+28*i,21,145)
    const cy=67+28*i
    if(i===0)roll(205,cy,.56)
    if(i===2||i===4||i===6){
      oval(205,cy,46,21,'#e3d4b3')
      oval(205,cy,41,17,'#709338')
      for(let k=0;k<5;k++){
        oval(178+k*13,cy+9-k*4,8,i===4?9:13,i===4?'#915c27':k%2?'#81351d':'#c9642e')
        oval(178+k*13,cy+6-k*4,5,3,'#e29e56')
      }
    }
  }
}
