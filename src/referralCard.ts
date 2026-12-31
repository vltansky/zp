import {tr} from './i18n.ts'

type Counts={joined:number;played:number}
type Summary=Counts&{opened:number;active:number;seconds:number}
export type Referrals=Counts&{code:string;report?:{total:Summary;people:(Summary&{nickname:string})[]}}

const time=(seconds:number)=>seconds<3600?Math.round(seconds/60)+' '+tr('хв'):(seconds/3600).toFixed(1)+' '+tr('год')

export const referralSection=()=>`
      <section data-referrals hidden>
        <h3>${tr('Запросіть друзів')}</h3>
        <p>${tr('Рахуємо тих, хто відкрив гру за вашим посиланням і створив обліковий запис.')}</p>
        <form data-referral-form>
          <label for="referralLink">${tr('Ваше посилання')}</label>
          <input id="referralLink" readonly>
          <button type="submit">${tr('Копіювати')}</button>
        </form>
        <dl>
          <div><dt>${tr('Зареєструвалися')}</dt><dd data-joined></dd></div>
          <div><dt>${tr('Грали щонайменше годину')}</dt><dd data-played></dd></div>
        </dl>
        <details data-inviters hidden><summary>${tr('Хто запросив гравців')}</summary>
          <p>${tr('Активні — ті, хто грав за останні 7 днів. Час рахуємо після входу в обліковий запис.')}</p>
          <div data-inviter-list></div>
        </details>
      </section>`

export function showReferrals(panel:HTMLElement,data:Referrals,status:(message:string,error?:boolean)=>void){
  const section=panel.querySelector<HTMLElement>('[data-referrals]')!
  const form=section.querySelector('form')!,link=form.querySelector('input')!
  link.value=location.origin+'/zp/?ref='+data.code
  link.onfocus=()=>link.select()
  section.querySelector('[data-joined]')!.textContent=String(data.joined)
  section.querySelector('[data-played]')!.textContent=String(data.played)
  form.onsubmit=async event=>{
    event.preventDefault()
    try{
      await navigator.clipboard.writeText(link.value)
      status(tr('Посилання скопійовано.'))
    }catch{
      link.focus()
      status(tr('Не вдалося скопіювати. Виділіть посилання й скопіюйте вручну.'),true)
    }
  }
  const people=section.querySelector<HTMLElement>('[data-inviters]')!
  people.hidden=!data.report?.people.length
  if(data.report){
    const block=(name:string,row:Summary)=>{
      const box=document.createElement('section'),title=document.createElement('h4'),list=document.createElement('dl')
      title.textContent=name
      for(const [label,value] of [[tr('Відкрили'),row.opened],[tr('Зареєструвалися'),row.joined],[tr('Активні'),row.active],
        [tr('Від години'),row.played],[tr('Час у грі'),time(row.seconds)]] as const){
        const cell=document.createElement('div'),term=document.createElement('dt'),number=document.createElement('dd')
        term.textContent=label
        number.textContent=String(value)
        cell.append(term,number)
        list.append(cell)
      }
      box.append(title,list)
      return box
    }
    people.querySelector('[data-inviter-list]')!.replaceChildren(block(tr('Усього'),data.report.total),
      ...data.report.people.map(row=>block(row.nickname||tr('Гість'),row)))
  }
  section.hidden=false
}
