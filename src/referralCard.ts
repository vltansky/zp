import {tr} from './i18n.ts'

type Counts={joined:number;played:number}
export type Referrals=Counts&{code:string;people?:(Counts&{nickname:string})[]}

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
          <table><thead><tr><th>${tr('Гравець')}</th><th>${tr('Зареєструвалися')}</th><th>${tr('Від години')}</th></tr></thead><tbody></tbody></table>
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
  people.hidden=!data.people?.length
  people.querySelector('tbody')!.replaceChildren(...(data.people??[]).map(({nickname,joined,played})=>{
    const row=document.createElement('tr')
    row.append(...[nickname||tr('Гість'),joined,played].map(value=>{
      const cell=document.createElement('td')
      cell.textContent=String(value)
      return cell
    }))
    return row
  }))
  section.hidden=false
}
