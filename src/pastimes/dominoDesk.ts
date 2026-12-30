import {tr} from '../i18n.ts'
import {Domino,limit,type Side,type Tile} from './domino.ts'

// The table seen from above. Loaded when somebody first sits down to play.
const style=`
#dominoDesk{width:min(720px,96vw);max-height:94dvh;border-radius:16px}
#dominoDesk[open]{display:flex;flex-direction:column}
#dominoDesk>header{display:flex;align-items:center;gap:14px;padding:12px 12px 12px 20px;border-bottom:1px solid var(--line)}
#dominoDesk h2{font-size:1.2rem;margin:0}
#dominoDesk header p{margin:2px 0 0;color:var(--muted);font-size:.86rem;font-variant-numeric:tabular-nums}
#dominoDesk header button{margin-left:auto}
#dominoDesk .top{display:flex;justify-content:center;gap:4px;padding:10px 12px 0;min-height:44px}
#dominoDesk .table{display:flex;flex-wrap:wrap;justify-content:center;align-content:center;align-items:center;gap:3px;min-height:172px;margin:10px 14px;padding:14px;border-radius:10px;
  background:repeating-linear-gradient(0deg,#6b5139 0 34px,#4c3826 34px 36px);overflow:auto;touch-action:pan-y}
#dominoDesk .own{display:flex;flex-wrap:wrap;justify-content:center;gap:7px;padding:4px 14px 6px}
#dominoDesk .tile{display:flex;flex:none;width:30px;height:58px;padding:0;flex-direction:column;border:1px solid #8b7f64;border-radius:5px;background:#ece1c6;box-shadow:0 2px 0 #a8997a;color:#26221b}
#dominoDesk .tile.flat{width:52px;height:27px;flex-direction:row}
#dominoDesk .tile.cross{width:27px;height:52px}
#dominoDesk .tile.back{width:20px;height:34px;background:#cfc3a4}
#dominoDesk .tile svg{flex:1;min-width:0;min-height:0}
#dominoDesk .tile svg+svg{border-top:1.5px solid #26221b}
#dominoDesk .flat svg+svg{border-top:0;border-left:1.5px solid #26221b}
#dominoDesk .last{outline:2px solid var(--accent);outline-offset:1px}
#dominoDesk .own .tile{width:42px;height:80px}
#dominoDesk .own .tile:disabled{opacity:.5}
#dominoDesk .own .chosen{transform:translateY(-8px);outline:2px solid var(--accent)}
#dominoDesk .say{min-height:1.5em;margin:0;padding:0 16px;text-align:center}
#dominoDesk footer{display:flex;flex-wrap:wrap;justify-content:center;gap:10px;padding:8px 14px 16px;min-height:60px}
#dominoDesk footer button{padding:0 16px;border:1px solid var(--line);border-radius:9px;min-height:44px}
#dominoDesk footer .main{background:var(--accent);color:var(--bg);font-weight:600}
@media (max-height:480px){#dominoDesk .table{min-height:96px;margin:6px 12px;padding:8px}#dominoDesk .own .tile{width:34px;height:64px}#dominoDesk .top{display:none}#dominoDesk>header{padding:6px 10px 6px 16px}}
`
const spots:{[n:number]:[number,number][]}={
  0:[],1:[[0,0]],2:[[-1,-1],[1,1]],3:[[-1,-1],[0,0],[1,1]],4:[[-1,-1],[1,1],[-1,1],[1,-1]],
  5:[[-1,-1],[1,1],[-1,1],[1,-1],[0,0]],6:[[-1,-1],[1,1],[-1,1],[1,-1],[-1,0],[1,0]]
}
const half=(n:number)=>'<svg viewBox="-10 -10 20 20" aria-hidden="true">'+spots[n].map(([x,y])=>`<circle cx="${x*5.2}" cy="${y*5.2}" r="1.95" fill="currentColor"/>`).join('')+'</svg>'
const face=([a,b]:Tile)=>half(a)+half(b)
const name=([a,b]:Tile)=>a+':'+b

export interface Table{
  who:string
  record(won:boolean):number
  knock(power:number):void
  close():void
}
export function dominoDesk(table:Table){
  const dlg=document.createElement('dialog')
  dlg.id='dominoDesk'
  dlg.setAttribute('aria-labelledby','dominoName')
  dlg.innerHTML='<style>'+style+'</style><header><div><h2 id="dominoName"></h2><p class="score"></p></div><button class="leave"></button></header>'+
    '<div class="top" aria-hidden="true"></div><div class="table"></div><p class="say" aria-live="polite"></p><div class="own"></div><footer></footer>'
  const at=<E extends HTMLElement=HTMLElement>(q:string)=>dlg.querySelector<E>(q)!
  at('h2').textContent=tr('Доміно у дворі')
  const leave=at<HTMLButtonElement>('.leave')
  leave.textContent=tr('Встати');leave.onclick=()=>dlg.close()
  const game=new Domino()
  let line='',timer=0,chosen:Tile|undefined,last:Tile|undefined,wins:number|undefined
  const button=(text:string,act:()=>void,main=false)=>{
    const b=document.createElement('button')
    b.textContent=text;b.onclick=act;if(main)b.className='main'
    at('footer').append(b)
    return b
  }
  const lay=(tile:Tile,side:Side)=>{
    const own=game.turn===0
    if(!game.play(tile,side))return
    last=side==='left'?game.chain[0]:game.chain.at(-1)
    chosen=undefined
    table.knock(tile[0]===tile[1]?1:.65)
    line=own?'':table.who+': '+name(tile)
    next()
  }
  const next=()=>{
    clearTimeout(timer)
    if(game.over&&game.goat!==undefined&&wins===undefined)wins=table.record(game.goat===1)
    else if(!game.over&&game.turn===1)timer=window.setTimeout(reply,850)
    draw()
  }
  const reply=()=>{
    const move=game.think()
    if(move){lay(move.tile,move.side);return}
    game.draw();table.knock(.3)
    line=table.who+tr(' бере з базару')
    next()
  }
  const result=()=>{
    const {winner,fish,points}=game.over!
    const how=fish?tr('Риба! '):''
    if(winner===undefined)return how+tr('Порівну, нікому не пишемо.')
    if(game.goat!==undefined)return game.goat===1?table.who+tr(' — козел! Перемог у дворі: ')+wins:tr('Ви козел. Буває з кожним.')
    return how+(winner===0?tr('Ваша взяла. Сусідові пишемо '):tr('Сусід вийшов. Вам пишемо '))+points
  }
  const draw=()=>{
    const {score,bazaar,hands,chain,over}=game,mine=!over&&game.turn===0
    at('.score').textContent=tr('Вам ')+score[0]+' · '+table.who+' '+score[1]+tr(' · козел з ')+limit+tr(' · базар ')+bazaar.length
    at('.top').innerHTML=over?hands[1].map(t=>'<span class="tile cross">'+face(t)+'</span>').join(''):hands[1].map(()=>'<span class="tile back"></span>').join('')
    at('.table').innerHTML=chain.map(t=>`<span class="tile ${t[0]===t[1]?'cross':'flat'}${t===last?' last':''}" role="img" aria-label="${name(t)}">${face(t)}</span>`).join('')
    const own=at('.own'),focus=own.contains(document.activeElement)||at('footer').contains(document.activeElement)
    own.replaceChildren(...hands[0].map(t=>{
      const b=document.createElement('button'),ways=mine?game.fits(t):[]
      b.className='tile'+(t===chosen?' chosen':'')
      b.innerHTML=face(t);b.setAttribute('aria-label',name(t));b.disabled=!ways.length
      b.onclick=()=>{
        if(ways.length===1)lay(t,ways[0])
        else{chosen=chosen===t?undefined:t;draw()}
      }
      return b
    }))
    at('footer').replaceChildren()
    if(over){
      button(game.goat===undefined?tr('Наступний кін'):tr('Ще партію'),()=>{
        if(game.goat!==undefined){game.score=[0,0];wins=undefined}
        game.deal();line='';last=undefined;next()
      },true)
      line=result()
    }else if(mine&&chosen){
      const t=chosen
      button(tr('Зліва'),()=>lay(t,'left'));button(tr('Справа'),()=>lay(t,'right'))
    }else if(mine&&!game.moves().length)button(tr('Взяти з базару'),()=>{game.draw();table.knock(.3);line='';next()},true)
    at('.say').textContent=line||(mine?game.opening?tr('Ваш хід: починає ')+name(game.opening):game.moves().length?tr('Ваш хід'):tr('Ходити нічим'):table.who+tr(' думає…'))
    // Every move rebuilds the buttons, so a keyboard player keeps their place.
    if(focus)(dlg.querySelector<HTMLElement>('.own button:enabled')??dlg.querySelector<HTMLElement>('footer button')??leave).focus()
  }
  dlg.onclose=()=>{clearTimeout(timer);dlg.remove();table.close()}
  // The keys of the street stay outside.
  dlg.onkeydown=e=>{if(e.code!=='Escape')e.stopPropagation()}
  document.getElementById('ui')!.append(dlg)
  dlg.showModal();next()
  return {game,dlg}
}
