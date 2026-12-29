import {World} from './geography.ts'
import {festivalPlan} from './streetProfile.ts'
import {decodeSurvey} from './streamSurvey.ts'
import {hotelId,podiumId} from './outlines.ts'
import {progress} from './startup.ts'
import type {Point} from './types.ts'

export async function openSurvey(bytes?:Uint8Array<ArrayBuffer>){
  window.zpArrival?.dispose()
  window.zpArrival=undefined
  const data=document.getElementById('data')!
  bytes??=Uint8Array.from(atob(data.textContent!),c=>c.charCodeAt(0))
  const world=await World.background(await decodeSurvey(bytes))
  const plan=festivalPlan(world)
  const {project,at,roads,buildings,areas,walks,fountain}=plan
  const points=(p:Point[])=>p.map(q=>project(q).map(n=>n.toFixed(2)).join(',')).join(' ')
  const names={walk:'Пішохідна смуга',plaza:'Площа',flowerbed:'Клумба',unknown:'Без даних'}
  const colours={walk:'#a5cdf2',plaza:'#80d4d8',flowerbed:'#b9ca80',unknown:'#45565e'}
  const root=document.createElement('main')
  root.id='survey'
  root.innerHTML=`<style>
  body{touch-action:auto}
  #survey{position:fixed;inset:0;overflow:auto;background:#10191e;color:#eef5f5;font:15px/1.45 system-ui;touch-action:pan-y;user-select:text}
  #survey article{max-width:1240px;margin:auto;padding:24px}
  #survey header,#survey label{padding:0;display:flex;align-items:center;justify-content:space-between;gap:12px}
  #survey h1{font-size:clamp(22px,3vw,34px);letter-spacing:-.04em;margin:3px 0 16px}
  #survey h2{font-size:19px;margin:0 0 12px}
  #survey small{color:#a9bec6;font-size:13px}
  #survey a{color:#94d5ff;text-underline-offset:4px}
  #survey section{align-items:start;display:grid;grid-template-columns:1.55fr 1fr;gap:24px}
  #survey aside{align-self:start;padding:20px;background:#19262d;border-radius:14px}
  #survey svg{display:block;width:100%;height:auto;stroke:none;fill:none;stroke-width:1;stroke-linecap:round}
  #survey .map{background:#1a292f;border-radius:12px;cursor:crosshair;--osm:#72bfff;--model:#efb462;--photo:#56ecae}
  #survey .plain{--osm:#83959f;--model:#607783;--photo:#83959f}
  #survey .row{border-left:3px solid var(--surface);display:flex;justify-content:space-between;border-bottom:1px solid #37474e;padding:4px 0 4px 9px;font-variant-numeric:tabular-nums}
  #survey input[type=range]{display:block;width:100%;max-width:none;height:32px;touch-action:pan-y;margin:6px 0;accent-color:#72e8da}
  #survey input[type=checkbox]{width:19px;height:19px;accent-color:#72e8da}
  #survey output{color:#72e8da;font:600 18px monospace}
  #survey p{margin:12px 0}
  #survey footer{margin-top:18px;color:#a9bec6;font-size:13px}
  @media(max-width:760px){#survey section{grid-template-columns:1fr;gap:12px}#survey article,#survey aside{padding:14px}}
  </style>
  <article><header><small>ЗАПОРІЖЖЯ　 /　 ОБМІР ВУЛИЦІ</small><a href="?season=summer#festival">У 3D ↗</a></header>
  <h1>Соборний · площа Фестивальна</h1>
  <section><div>
  <svg class="map" viewBox="-125 -147 400 312" aria-label="План площі, оберіть місце розрізу на проспекті">
  <defs><pattern id="grid" width="20" height="20" patternUnits="userSpaceOnUse"><path d="M0 20V0H20" stroke="#344248" stroke-width=".45"/></pattern></defs>
  <rect x="-125" y="-147" width="400" height="312" fill="url(#grid)"/>
  <g stroke="var(--osm)" stroke-width=".45" fill-rule="evenodd">
  ${areas.map(a=>`<path d="${[a.p,...(a.holes??[])].map(p=>'M'+points(p)+'Z').join(' ')}" fill="${a.type==='pedestrian'?'#30434a':a.type==='grass'?'#304c40':'#586440'}"/>`).join('')}
  </g>
  <g stroke="var(--model)" opacity=".37">${walks.map(b=>`<polyline points="${points([b.a,b.b])}" stroke-width="${b.width}"/>`).join('')}</g>
  <g stroke="var(--model)" opacity=".66">${roads.map(r=>`<polyline points="${points(r.p)}" stroke-width="${r.w}"/>`).join('')}</g>
  <g stroke="var(--osm)" stroke-width=".75">
  ${roads.map(r=>`<polyline points="${points(r.p)}" stroke-dasharray="3 2"/>`).join('')}
  ${buildings.map(b=>{
    const model=b.id===podiumId
    const label=model?'Стилобат «Інтуриста» · модель':(b.id===hotelId?'Частина будівлі · ':'')+'OSM '+b.id
    return `<polygon points="${points(b.p)}" stroke="var(--${model?'model':'osm'})" fill="${model?'#55422e':'#284457'}"><title>${label}</title></polygon>`
  }).join('')}
  ${fountain?.basin?`<polygon points="${points(fountain.basin.ring)}" fill="#23596d"/><circle cx="${project(fountain.p)[0]}" cy="${project(fountain.p)[1]}" r="6" stroke="var(--photo)" stroke-width="2"/>`:''}
  </g>
  <!-- Only the north wall (edge 1, places/postOffice.ts) is documented. -->
  <g stroke="var(--photo)" stroke-width="2.2">
  ${buildings.filter(b=>b.id===60908530).map(b=>`<polyline points="${points(b.p.slice(1,3))}"><title>Північний фасад · серпень 2016</title></polyline>`).join('')}
  </g>
  <g font-size="9" fill="white" text-anchor="middle" stroke="#17242c" stroke-width="2" paint-order="stroke">
  <text x="75" y="-113">Соборний, 164</text><text x="239" y="46">Поштамт</text><text x="75" y="89">пл. Фестивальна</text>
  <text x="-63" y="9">просп. Соборний</text>
  <text x="-87" y="145">20 м</text></g>
  <path d="M-97 150v3h20v-3" stroke="white"/>
  <path d="M0 -40H${Math.floor(plan.len)} M0 52H${Math.floor(plan.len)}" stroke="#abfff2" opacity=".5" stroke-dasharray="2 3" stroke-width=".6"/>
  <g id="cut" stroke="#abfff2"><path d="M0 -40V52" stroke-width="2.8"/><g id="segments" stroke-linecap="butt"></g><circle cy="-40" r="3" fill="#abfff2"/><circle cy="52" r="3" fill="#abfff2"/></g>
  </svg>
  <label for="station">Позиція вздовж проспекту <output></output></label>
  <input id="station" type="range" min="0" max="${Math.floor(plan.len)}" value="76">
  <small>Натисніть на план або пересуньте повзунок. Початок відліку — західний кінець відрізка OSM 163094772 біля площі.</small>
  </div><aside><h2>Поперечний розріз</h2>
  <small>У бік фонтана · довжина 92 м</small>
  <div id="readout"></div>
  <p><small>Поруч з OSM — ширина в моделі. Праворуч — довжина на розрізі з кроком 0,1 м. Сірі ділянки не класифіковано.</small></p>
  <label><strong>Джерела на плані</strong><input type="checkbox" checked></label>
  <div id="key">
  <p><b style="color:#72bfff">Карта OSM</b> · осі доріг, контури будівель, площі, газонів, клумб і чаші фонтана.</p>
  <p><b style="color:#efb462">Модель</b> · стилобат «Інтуриста», смуги доріг і пішохідних шляхів. Фактичну ширину не підтверджено.</p>
  <p><b style="color:#56ecae">Фото</b> · на <a target="_blank" rel="noreferrer" href="https://zabor.zp.ua/www/content/v-zaporozhe-na-festivalnoi-zarabotal-fontan-foto">знімку зі статті 2016 року</a> видно борт і струмені фонтана. Дата зйомки невідома. На панорамі серпня 2016 року видно мозаїку й зелені панелі поштамту.</p>
  </div></aside></section><footer>© <a href="https://www.openstreetmap.org/copyright">OpenStreetMap contributors</a> · Розміри в метрах за даними гри</footer></article>`
  const map=root.querySelector<SVGSVGElement>('.map')!
  const slider=root.querySelector<HTMLInputElement>('#station')!
  const toggle=root.querySelector<HTMLInputElement>('[type=checkbox]')!
  toggle.onchange=()=>{
    map.classList.toggle('plain',!toggle.checked)
    root.querySelector<HTMLElement>('#key')!.hidden=!toggle.checked
  }
  function draw(){
    const s=slider.valueAsNumber,runs=plan.section(s)
    root.querySelector('output')!.value=s+' м'
    map.querySelector('#cut')!.setAttribute('transform','translate('+s+' 0)')
    const spans=runs.map(r=>({...r,colour:typeof r.kind==='number'?'#efb462':colours[r.kind]}))
    map.querySelector('#segments')!.innerHTML=spans.map(r=>
      `<path d="M0 ${r.from}V${r.to}" stroke="${r.colour}" stroke-width="1.6"/>`).join('')
    const heights=Array.from({length:93},(_,i)=>world.height(...at(s,i-40)))
    const low=Math.min(...heights),rise=Math.max(...heights)-low
    const profile=heights.map((h,i)=>[i*4,44-36*(h-low)/Math.max(1,rise)].join(',')).join(' ')
    root.querySelector('#readout')!.innerHTML=`
      <svg viewBox="0 0 368 72" aria-label="Рельєф і покриття вздовж розрізу">
      <polyline points="${profile}" stroke="#72e8da" stroke-width="2"/>
      ${spans.map(r=>`<rect x="${(r.from+40)*4}" y="51" width="${(r.to-r.from)*4}" height="14" fill="${r.colour}"/>`).join('')}</svg>
      <small>Перепад рельєфу ${rise.toFixed(2)} м · вертикаль збільшено</small>
      ${spans.filter(r=>r.kind!=='unknown').map(r=>{
        const road=roads.find(a=>a.id===r.kind)
        return `<div class="row" style="--surface:${r.colour}"><span>${typeof r.kind==='number'?`Проїзд <small>OSM ${r.kind} · ${road!.w} м</small>`:names[r.kind]}</span><b>${(r.to-r.from).toFixed(1)} м</b></div>`
      }).join('')}`
  }
  map.onclick=e=>{
    const matrix=map.getScreenCTM()
    if(!matrix)return
    slider.value=String(Math.round(new DOMPoint(e.clientX,e.clientY).matrixTransform(matrix.inverse()).x))
    draw()
  }
  slider.oninput=draw
  draw()
  progress(100)
  document.title='Обмір Соборного · Запоріжжя'
  document.body.replaceChildren(root)
}
