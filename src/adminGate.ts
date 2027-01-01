import {tr} from './i18n.ts'

// The sign-in in front of the admin pages. The site names the member's role; the
// services behind a page check the signed pass themselves, so this only hides the page.
type Gate={title:string,back:string,guest:string,denied:string}

export async function readSession(){
  const reply=await fetch('/api/zp/account/session',{credentials:'same-origin',cache:'no-store'})
  if(!reply.ok)throw new Error('session '+reply.status)
  return await reply.json() as {member?:string|null,role?:string,badge?:string}
}

export async function admitAdmin(app:HTMLElement,{title,back,guest,denied}:Gate,open:()=>void){
  const login=(provider:string)=>'/api/auth/login?'+new URLSearchParams({returnToUrl:back,idp:provider})
  const show=(kind:'wait'|'guest'|'member'|'error')=>{
    const signed=kind==='member'
    app.innerHTML=`<section id="gate">
    <b>${title}</b>
    <p>${kind==='wait'?tr('Перевіряємо вхід…'):signed?denied:kind==='error'?tr('Не вдалося перевірити вхід.'):guest}</p>
    ${kind==='guest'||kind==='error'?`<div class="gateActions">
      <a href="${login('google')}">${tr('Увійти через Google')}</a>
      <a href="${login('facebook')}">${tr('Увійти через Facebook')}</a>
      <form action="/api/auth/login" method="post">
        <input type="hidden" name="returnToUrl" value="${back}">
        <input name="email" type="email" autocomplete="username" required placeholder="${tr('Електронна пошта')}" aria-label="${tr('Електронна пошта')}">
        <input name="password" type="password" autocomplete="current-password" required placeholder="${tr('Пароль')}" aria-label="${tr('Пароль')}">
        <button type="submit">${tr('Увійти')}</button>
      </form>
    </div>`:''}
    ${signed?`<a class="gateOut" href="/api/auth/logout?returnToUrl=${encodeURIComponent(back)}">${tr('Вийти з облікового запису')}</a>`:''}
    <a class="gatePlay" href="/zp/">${tr('Грати')}</a>
  </section>`
  }
  show('wait')
  try{
    const session=await readSession()
    if(session.member&&session.role==='admin')open()
    else show(session.member?'member':'guest')
  }catch{show('error')}
}
