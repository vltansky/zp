import {tr} from '../i18n.ts'
import {buy,left,owns,wear,worn} from '../pastimes/wallet.ts'
import {coffee,paints,rims,rod,type Paint,type Rim,type Ware} from '../pastimes/wares.ts'
import {esc,money} from './text.ts'
export const shopStyle=`
#gameDesk .shop h3{margin:14px 10px 2px;font-size:.86rem;font-weight:600;color:var(--muted)}
#gameDesk .shop li{display:grid;grid-template-columns:34px 1fr auto;gap:12px;align-items:center;padding:6px 10px}
#gameDesk .shop i{width:30px;height:30px;border-radius:50%;border:1px solid var(--line);background:var(--paint,none)}
#gameDesk .shop li button{display:inline-flex;width:auto;min-height:44px;min-width:112px;justify-content:center;text-align:center;padding:0 14px;border:1px solid var(--line);border-radius:9px}
#gameDesk .shop li button:disabled{color:var(--muted);cursor:default}
#gameDesk .shop .on{border-color:var(--gold);color:var(--gold)}
`
/** The shelves as HTML and one listener for every button on them. */
export function shelves(){
  const purse=left()
  const row=(w:Ware,what?:'paint'|'wheels')=>{
    const had=owns(w.id),on=!!what&&worn(what)===w.id,dear=!had&&w.price>purse
    const label=on?tr('Зняти'):had?what?tr('Поставити'):tr('Куплено'):money(w.price)
    return '<li><i aria-hidden="true"'+('hex' in w?' style="--paint:#'+(w as Paint).hex.toString(16).padStart(6,'0')+'"':'')+'></i><span><b>'+esc(w.name)+'</b><small>'+
      esc(dear?tr('Бракує ')+money(w.price-purse):w.note)+'</small></span><button type="button" data-ware="'+w.id+'"'+(what?' data-on="'+what+'"':'')+
      (on?' class="on"':'')+(dear||had&&!what?' disabled':'')+' aria-label="'+esc(w.name+' · '+label)+'">'+label+'</button></li>'
  }
  return '<div class="jar"><b>'+money(purse)+'</b><span></span><small>'+tr('у гаманці')+'</small></div><div class="shop">'+
    '<ol>'+row(rod)+'</ol><h3>'+tr('Фарба для машини')+'</h3><ol>'+paints.map((p:Paint)=>row(p,'paint')).join('')+'</ol>'+
    '<h3>'+tr('Колеса')+'</h3><ol>'+rims.map((r:Rim)=>row(r,'wheels')).join('')+'</ol>'+
    '<p class="help">'+tr('Гроші дають завдання: перше проходження і кращий результат. Каву за ')+money(coffee.price)+tr(' продають кіоски в місті: підійдіть і натисніть кнопку дії.')+'</p></div>'
}
export function shopping(root:HTMLElement,redraw:(id:string)=>void){
  for(const b of root.querySelectorAll<HTMLButtonElement>('[data-ware]'))b.onclick=()=>{
    const id=b.dataset.ware!,what=b.dataset.on as 'paint'|'wheels'|undefined,ware=[rod,...paints,...rims].find(w=>w.id===id)!
    if(!owns(id)){if(buy(id,ware.price)&&what)wear(what,id)}
    else if(what)wear(what,worn(what)===id?undefined:id)
    redraw(id)
  }
}
