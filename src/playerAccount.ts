import {manualMove,canRecover,skipAutomatic} from './siteBridge.ts'
import {recover,loginMessage} from './loginRecovery.ts'
import {tr,locale} from './i18n.ts'
import {icon} from './controlIcons.ts'
import {listPhotos} from './photoStore.ts'
import {markRole} from './cityHud.ts'
import {badgeRenew,own,type Role} from './roleBadge.ts'
import {telemetry} from './telemetry.ts'
import {mergeProgress,readProgress,storeProgress,type AccountProgress} from './accountProgress.ts'
import {avatarKey} from './accountAvatar.ts'
import {seedProfile,type Defaults} from './googleProfile.ts'
import {pauseSync,RefusedSave,startSync,pendingKeys} from './accountSync.ts'
import {nickname} from './playerProfile.ts'
import {signInTerms} from './playerTerms.ts'
import {flushPlayerStats} from './playerStats.ts'
import {showCard} from './accountCard.ts'
import {deletionSection,showDeletion} from './accountDeletion.ts'
import {countPlay,guestId,referral} from './referral.ts'
import {vipIntro,referralSection,showReferrals,type Referrals} from './referralCard.ts'
import {restoreSpawnChoice} from './spawnChoice.ts'
import {restoreHome,takeOpeningSession} from './homeSave.ts'
import {restoreLook} from './carLook.ts'
import {carryGuest} from './guestCarry.ts'
import {keepLogin} from './keepLogin.ts'
import {restoreVisit} from './lastVisit.ts'
import {restoreChanges} from './myChanges.ts'
import {mayReload,reopen} from './autoReload.ts'
import {accountPath,titleKey,hostedAccounts,chosenCarKey,forgetMember,loginEnded,nextSaveScope,readSave,rememberMember,saveScope,writeSave} from './playerSave.ts'
import {creditResult,loginRetention,referralStep} from './referralFunnel.ts'
import {insideDesktopApp} from './appShell.ts'
import {startLogin,playing,mountProfileSpawn,googleLoginKey,rememberProvider,accountEntryKey as entryKey,pendingProfileKey as pendingProfile,wixReturnTo,wixSocialUrl,type AccountEntry,type AccountProfile} from './accountEntry.ts'

type Backup={id:string;date:number}
type WixCredentialReply={loginState?:string;redirectUrl?:string;error?:string;errorCode?:string}
export type Session={member:null}|{member:string;defaults?:Defaults;profile?:AccountProfile;progress?:AccountProgress;role?:Role;owner?:true;timed?:true;retry?:true;remaining?:number;badge?:string;deletable?:true;deleting?:true}
type SessionProfile=Pick<Extract<Session,{member:string}>,'profile'|'progress'>

const dateFormat=new Intl.DateTimeFormat(locale,{dateStyle:'short',timeStyle:'short'})
let flush:(()=>Promise<void>)|undefined
let dialog:HTMLDialogElement|undefined
let previewUrls:string[]=[]
let shown=0

export async function request<T>(endpoint:string,options?:RequestInit):Promise<T>{
  const headers=new Headers(options?.headers)
  // Cookies are shared across tabs. Bind requests to the account shown in this tab.
  if(saveScope&&!headers.has('X-ZP-Member'))headers.set('X-ZP-Member',saveScope)
  const res=await fetch(accountPath+endpoint,{...options,headers})
  // A busy site may answer with a page of HTML.
  const body=await res.json().catch(error=>{if(res.ok)throw error})
  if(!res.ok)throw new RefusedSave(res.status,body?.error??'HTTP '+res.status)
  return body as T
}

// Sign-in leaves the page, so the chosen way waits in the tab until the return.
const wayKey='zp-account-way'
function signInWay(way?:string){
  try{
    if(way)sessionStorage.setItem(wayKey,way)
    const saved=way??sessionStorage.getItem(wayKey)??''
    return /^(google|facebook|email|wix)$/.test(saved)?saved:'wix'
  }catch{return 'wix'}
}
// Why an account request failed: the HTTP status, or the kind of error, never its text.
const failReason=(error:unknown)=>error instanceof RefusedSave?String(error.status):
  error instanceof Error?(error.name==='TimeoutError'?'timeout':error.name.match(/^[a-zA-Z]{1,32}$/)?.[0]??'Error'):'unknown'

const post=<T>(endpoint:string,body:unknown)=>request<T>(endpoint,{
  method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body),
})

// The garage opens its VIP cars when the pass arrives, see vipCars.ts.
function setBadge(badge:string,seconds=0){
  if(own.badge===badge&&own.remaining===seconds)return
  own.remaining=seconds
  own.badge=badge
  window.dispatchEvent(new Event('zp-badge'))
}

let renewal=0,expiry=0,remaining=0,passVersion=0
let clock:ReturnType<typeof countPlay>|undefined
function applyPass(session:Session){
  // The site could not check the role. Keep the pass at hand, it runs out by itself.
  if(session.member&&session.member===saveScope&&session.retry){
    telemetry?.used('pass','unchecked')
    askAgain(120000)
    return
  }
  const version=++passVersion
  const member=session.member&&session.member===saveScope?session:undefined
  remaining=member?.remaining??0
  clearTimeout(renewal)
  clearTimeout(expiry)
  setBadge(member?.badge??'',remaining)
  if(!member?.timed){
    clock?.stop()
    clock=undefined
  }else clock??=countPlay(async seconds=>{
    const metered=remaining>0
    const result=await request<{done:boolean;remaining?:number;referral?:string}>('/play',{
      method:'POST',keepalive:true,headers:{'Content-Type':'application/json'},
      body:JSON.stringify({seconds}),signal:AbortSignal.timeout(10000),
    })
    if(result.referral==='active'||result.referral==='qualified')referralStep('play',result.referral)
    if(metered&&result.remaining!==undefined){
      remaining=result.remaining
      if(remaining)setBadge(own.badge,remaining)
      if(!remaining){
        ++passVersion
        clearTimeout(renewal)
        clearTimeout(expiry)
        setBadge('')
        telemetry?.used('referral','spent')
      }
    }
    if(result.done){clock?.stop();clock=undefined}
  },()=>playing()&&(!remaining||!!own.badge),()=>remaining||120)
  if(!own.badge)return
  const refresh=async()=>{
    try{
      await clock?.flush()
      if(version!==passVersion)return
      const next=await request<Session>('/session',{signal:AbortSignal.timeout(10000)})
      if(version===passVersion)applyPass(next)
    }catch(error){
      console.warn('Wix account role:',error)
      if(version===passVersion)renewal=window.setTimeout(refresh,15000)
    }
  }
  if(remaining){
    telemetry?.used('referral','timed')
    expiry=window.setTimeout(()=>{if(version===passVersion)setBadge('')},Math.min(remaining,180)*1000)
  }
  renewal=window.setTimeout(refresh,remaining?Math.min(120000,Math.max(5000,remaining*800)):badgeRenew)
}

async function loadSession(options?:RequestInit){
  await clock?.flush()
  const opening=takeOpeningSession()
  const session=(options?.headers?undefined:await opening)??await request<Session>('/session',options)
  // A second device may have discovered places since this tab last signed in.
  // Merge only the active account and refresh its open diary without a reload.
  if(session.member&&session.member===saveScope&&session.profile){
    rememberMember(session.member)
    if(hostedAccounts)keepLogin()
    const restyled=restoreLook(session.member,session.profile?.look)
    restoreHome(session.member,session.profile?.home)
    restoreSpawnChoice(session.member,session.profile?.spawn)
    restoreVisit(session.member,session.profile?.last)
    restoreChanges(session.member,session.profile?.changes)
    const local=readProgress(session.member)
    const merged=mergeProgress(local,session.progress)
    const gained=JSON.stringify(merged)!==JSON.stringify(local)
    if(gained)storeProgress(session.member,merged)
    if(gained||restyled){
      window.dispatchEvent(new Event('zp-progress-restored'))
    }
    if(!pendingKeys(session.member).has(titleKey))writeSave(titleKey,session.profile?.title??'',session.member)
  }
  applyPass(session)
  return session
}

function accountURL(state?:string){
  const url=new URL(location.href)
  if(state)url.searchParams.set('account',state)
  else url.searchParams.delete('account')
  return url
}

function switchAccount(member:string,state:SessionProfile,restore=false,manual=false,fresh=false){
  // The account's own cars win over what a guest tuned on this device.
  restoreLook(member,state.profile?.look)
  carryGuest(member,fresh)
  const merged=mergeProgress(readProgress(member),state.progress)
  storeProgress(member,merged)
  if(state.profile){
    restoreHome(member,state.profile.home)
    restoreSpawnChoice(member,state.profile.spawn)
    restoreVisit(member,state.profile.last)
    restoreChanges(member,state.profile.changes)
  }
  const pending=pendingKeys(member)
  for(const [key,value] of [['zp-nick',state.profile?.nickname],[chosenCarKey,state.profile?.car],[avatarKey,state.profile?.avatar],[titleKey,state.profile?.title]] as const){
    if(state.profile&&!pending.has(key)&&(!restore||!readSave(key,member)))writeSave(key,value??'',member)
  }
  nextSaveScope(member)
  // A restore opens the page by itself, so it is marked and counted as such.
  if(manual)location.replace(accountURL().href)
  else if(restore)reopen(accountURL().href)
  else location.replace(accountURL('ready'))
}

// One slow answer at the start must not cost a VIP or an administrator the whole visit.
function askAgain(wait=15000){
  const version=passVersion
  window.setTimeout(()=>{
    if(version!==passVersion)return
    loadSession({signal:AbortSignal.timeout(10000)}).then(()=>telemetry?.used('pass','late'),()=>{if(wait<240000)askAgain(wait*2)})
  },wait)
}

export async function resume(read:()=>AccountProfile,state:string|null,onReady?:(message:string)=>void){
  flush=startSync(change=>request('/save',{
    method:'POST',keepalive:true,signal:AbortSignal.timeout(20000),
    headers:{'Content-Type':'application/json'},body:JSON.stringify(change),
  }),error=>{
    console.error('Wix account save:',error)
    // The status tells an expired sign-in from a busy site.
    telemetry?.fault('wix_save',error instanceof RefusedSave?error.status:error)
    const message=tr(error instanceof RefusedSave&&error.status===401?'Вхід завершився. Увійдіть знову, щоб зберігати прогрес у хмарі.'
      :'Хмара не відповідає. Прогрес збережено на цьому пристрої.')
    if(dialog?.open)dialog.querySelector('[data-note]')?.replaceChildren(message)
    else onReady?.(message)
  })
  if(state==='deleted')onReady?.(tr('Обліковий запис видалено.'))
  if(state==='deleted'||state==='delete')history.replaceState(history.state,'',accountURL())
  // The public deletion page opens the game with this state.
  if(state==='delete'&&hostedAccounts){
    await open('delete',read)
    return
  }
  if(state!=='connected'&&state!=='ready'&&state!=='error'){
    if(!hostedAccounts)return
    try{
      const session=await loadSession({signal:AbortSignal.timeout(5000)})
      if(dialog?.open)return
      if(referral())referralStep('session',session.member?'signed_in':'guest')
      if(session.member&&session.deleting){
        await open('delete',read)
        return
      }
      // A reply without a member is a guest, like null. Comparing it with null reloaded forever.
      const member=session.member||null
      if(member===saveScope)return
      // The login ended by itself. The player goes on with the same save, and it is sent
      // once they sign in again. Falling back to the guest's save took the tuning off the car.
      if(!member&&loginEnded()){
        telemetry?.used('login','ended')
        return
      }
      // Wix cookies survive a new tab, but the game's save scope is tab-local.
      // Reload only when that scope changes so progress loads under the right member.
      // A tab whose storage forgets the scope would reload forever: it stays as it is,
      // and the player's own reload opens the account.
      if(!mayReload(2)){
        // The account needs another page. Only the player can open it now.
        document.getElementById('accountReload')?.remove()
        const note=document.createElement('div'),button=document.createElement('button')
        note.id='accountReload';note.setAttribute('role','alert')
        note.style.cssText='position:fixed;top:16px;left:50%;transform:translateX(-50%);z-index:2147483647;display:flex;flex-wrap:wrap;align-items:center;justify-content:center;gap:8px;width:max-content;max-width:calc(100vw - 32px);box-sizing:border-box;padding:12px 16px;border-radius:9px;background:#11191e;color:#fff;font:500 15px/1.4 system-ui'
        button.textContent=tr('Повторити')
        button.style.cssText='min-height:36px;padding:0 14px;border-radius:8px;cursor:pointer'
        button.onclick=()=>{
          telemetry?.navigating()
          if(member)switchAccount(member,session as SessionProfile,true,true)
          else{nextSaveScope(null);location.replace(accountURL().href)}
        }
        note.append(tr('Не вдалося відкрити обліковий запис. Натисніть, щоб перезавантажити сторінку. '),button)
        document.body.append(note)
        return
      }
      if(member)switchAccount(member,session as SessionProfile,true)
      else{
        nextSaveScope(null)
        reopen(accountURL().href)
      }
    }catch(error){
      if(referral())referralStep('session','failed')
      console.warn('Wix account restore:',error)
      if(saveScope){telemetry?.account('fail','window','restore '+failReason(error));askAgain()}
    }
    return
  }
  history.replaceState(history.state,'',accountURL())
  const storedEntry=sessionStorage.getItem(entryKey)
  const entry:AccountEntry=storedEntry==='vip'&&hostedAccounts?'vip':storedEntry==='album'?'album':storedEntry==='connect'?'connect':storedEntry==='delete'?'delete':'menu'
  if(hostedAccounts&&(state==='connected'||state==='error')){
    const retention=loginRetention(referral())
    if(retention!=='none'){
      referralStep('return',retention,signInWay())
      if(state==='error')referralStep('fail','callback',signInWay())
    }
  }
  if(hostedAccounts&&state==='error'){
    telemetry?.fault('wix_sign_in_return',undefined,'','no member')
    telemetry?.account('fail',signInWay(),'error')
  }
  // Returning from arrival sign-in with no guest progress to import drops straight into the car.
  if(state==='ready'&&entry==='connect'&&saveScope){
    const current=readProgress(saveScope)
    const withGuest=mergeProgress(current,readProgress(null))
    if(JSON.stringify(current)===JSON.stringify(withGuest)){
      onReady?.(tr('Ви увійшли · прогрес зберігається'))
      void loadSession().catch(error=>console.warn('Wix account role:',error))
      return
    }
  }
  await open(entry,read,state==='error'?tr('Не вдалося увійти через Wix.'):undefined,state==='connected')
}

function dropThumbnails(){
  for(const url of previewUrls)URL.revokeObjectURL(url)
  previewUrls=[]
}

function loginFailure(way:string,reason:string){
  if(referral())referralStep('fail',reason,way)
  telemetry?.account('fail',way,reason)
}

function bindWixEmail(
  panel:HTMLDialogElement,
  remember:(provider:string)=>AccountProfile,
  currentView:()=>boolean,
  status:(message:string,error?:boolean)=>void,
){
  const email=panel.querySelector<HTMLFormElement>('[data-wix-email]')!
  const verification=panel.querySelector<HTMLFormElement>('[data-wix-verification]')!
  email.hidden=false
  verification.hidden=true

  for(const form of [email,verification]){
    form.reset()
    const submit=form.querySelector<HTMLButtonElement>('button')!
    submit.disabled=false
    form.onsubmit=async event=>{
      event.preventDefault()
      if(submit.disabled)return
      submit.disabled=true
      let leaving=false
      status(tr('Входимо…'))
      if(form===email)startLogin('email')
      try{
        remember('email')
        // Wix Astro exchanges the credentials and writes the member cookie through its own callback.
        const response=await fetch(form.action,{
          method:'POST',credentials:'same-origin',signal:AbortSignal.timeout(15000),
          headers:{Accept:'application/json','Content-Type':'application/json'},
          body:JSON.stringify(Object.fromEntries(new FormData(form))),
        })
        const result=await response.json().catch(()=>null) as WixCredentialReply|null
        if(!currentView())return
        if(result?.loginState==='SUCCESS'&&result.redirectUrl){
          const redirect=new URL(result.redirectUrl,location.origin)
          if(redirect.protocol!=='https:'&&redirect.origin!==location.origin)throw new Error('Invalid Wix sign-in redirect')
          form.reset()
          location.assign(redirect)
          leaving=true
        }else if(result?.error==='ALREADY_LOGGED_IN'){
          form.reset()
          location.replace(accountURL('connected'))
          leaving=true
        }else if(result?.loginState==='EMAIL_VERIFICATION_REQUIRED'&&form===email){
          email.reset()
          email.hidden=true
          verification.hidden=false
          verification.querySelector('input')?.focus()
          status('')
        }else if(result?.loginState==='OWNER_APPROVAL_REQUIRED'){
          loginFailure('email','approval')
          form.reset()
          status(tr('Обліковий запис очікує на підтвердження.'))
        }else if(result?.loginState?.includes('CAPTCHA')||result?.errorCode==='resetPassword'){
          loginFailure('email','captcha')
          status(tr('Скористайтеся іншим способом входу Wix.'),true)
        }else if(response.status>=500||!result){
          throw new Error('Wix sign-in service failed')
        }else{
          loginFailure('email',response.ok?'refused':String(response.status))
          status(tr(form===verification?'Перевірте код з електронної пошти.':'Перевірте електронну пошту й пароль.'),true)
        }
      }catch(error){
        loginFailure('email',failReason(error))
        telemetry?.fault('wix_sign_in_start',error)
        if(currentView())status(loginMessage(error,false),true)
      }finally{
        if(currentView()&&!leaving)submit.disabled=false
      }
    }
  }
}

function signOut(returnTo='/zp/'){
  skipAutomatic()
  nextSaveScope(null)
  const form=document.createElement('form')
  form.method='post'
  form.action='/api/auth/logout?returnToUrl='+encodeURIComponent(returnTo)
  document.body.append(form)
  form.submit()
}

async function deleteAccount(member:string){
  await flush?.()
  pauseSync(true)
  try{await post('/delete',{confirm:true})}
  catch(error){
    // The reply can get lost after the account is gone. Then there is no member to sign in as.
    const session=await request<Session>('/session').catch(()=>undefined)
    if(!session||session.member){
      pauseSync(false)
      telemetry?.account('fail','delete',failReason(error))
      throw error
    }
  }
  telemetry?.account('ok','delete')
  for(const key of [entryKey,pendingProfile,googleLoginKey])sessionStorage.removeItem(key)
  forgetMember(member)
  signOut('/zp/?account=deleted')
}

function setup(){
  const panel=document.createElement('dialog')
  panel.id='playerAccount'
  panel.setAttribute('aria-labelledby','playerAccountTitle')
  panel.innerHTML=`
    <header>
      <h2 id="playerAccountTitle">${tr('Обліковий запис')}</h2>
      <button type="button" data-close aria-label="${tr('Закрити')}">${icon('close')}</button>
    </header>
    ${vipIntro()}
    <p id="playerAccountNote" data-note role="status"></p>
    ${hostedAccounts&&canRecover()?`<button type="button" data-restore-site>${tr('Відновити прогрес з іншого сайту')}</button>`:''}
    <div data-recovery hidden>
      <button type="button" data-account-retry>${tr('Спробувати ще раз')}</button>
      <button type="button" data-keep-playing>${tr('Продовжити гру')}</button>
    </div>
    <div data-guest hidden>
      <p data-sync-info>${tr('Синхронізуйте нікнейм, вибране авто й прогрес. Зберігайте в хмарі лише вибрані фото.')}</p>
      ${hostedAccounts?`
      <div data-wix-social>
        <a data-social-login="google" href="${wixSocialUrl('google').replaceAll('&','&amp;')}">${tr('Увійти через Google')}</a>
        <a data-social-login="facebook" href="${wixSocialUrl('facebook').replaceAll('&','&amp;')}">${tr('Увійти через Facebook')}</a>
      </div>
      ${insideDesktopApp()?`
      <button type="button" data-login data-wix-options>${tr('Увійти за електронною поштою')}</button>`:`
      <details data-email-options>
        <summary>${tr('Увійти за електронною поштою')}</summary>
      <form data-wix-email action="/api/auth/login" method="post" aria-describedby="playerAccountNote">
        <input type="hidden" name="returnToUrl" value="${wixReturnTo}">
        <label for="accountEmail">${tr('Електронна пошта')}</label>
        <input id="accountEmail" name="email" type="email" autocomplete="username" required>
        <label for="accountPassword">${tr('Пароль')}</label>
        <input id="accountPassword" name="password" type="password" autocomplete="current-password" required>
        <button type="submit" data-email-submit>${tr('Увійти')}</button>
      </form>
      <form data-wix-verification action="/api/auth/verify-email" method="post" aria-describedby="playerAccountNote" hidden>
        <label for="accountCode">${tr('Код з електронної пошти')}</label>
        <input id="accountCode" name="verificationCode" autocomplete="one-time-code" required>
        <button type="submit" data-email-submit>${tr('Підтвердити')}</button>
      </form>
        <button type="button" data-login data-wix-options>${tr('Створити обліковий запис або скинути пароль')}</button>
      </details>`}`:`
      <button type="button" data-login>${tr('Увійти через Wix')}</button>`}
      <small class="nickTerms">${signInTerms()}</small>
      <button type="button" data-continue-guest>${tr('Продовжити як гість')}</button>
      <button type="button" data-leave hidden>${tr('Вийти з облікового запису')}</button>
    </div>
    <section data-member hidden>
      <div data-card></div>
      <div data-profile-spawn></div>
      <dl data-profile>
        <div><dt>${tr('Рівень')}</dt><dd data-level></dd><progress max="100"></progress></div>
        <div><dt>${tr('Авто')}</dt><dd data-car></dd></div>
        <div><dt>${tr('Відкрито місць')}</dt><dd data-places></dd></div>
        <div><dt>${tr('Улюблене авто')}</dt><dd data-favourite></dd></div>
        <div><dt>${tr('Відстань')}</dt><dd data-distance></dd></div>
        <div><dt>${tr('Час у грі')}</dt><dd data-playtime></dd></div>
      </dl>
      <div data-reward></div>
      <details data-achievements>
        <summary>${tr('Досягнення')}<b data-earned></b></summary>
        <div data-awards></div>
      </details>
      <div data-account-actions>
        <button type="button" data-import hidden>${tr('Додати прогрес із пристрою')}</button>
        <button type="button" data-logout>${tr('Вийти з облікового запису')}</button>
      </div>
${hostedAccounts?referralSection():''}
      <section data-roles hidden>
        <h3>${tr('Адміни та VIP')}</h3>
        <p>${tr('Позначка з’явиться, коли людина увійде в гру з цією поштою. Адреси бачите лише ви.')}</p>
        <form data-role-form>
          <label for="roleEmail">${tr('Електронна пошта')}</label>
          <input id="roleEmail" type="email" autocomplete="off" maxlength="254" required>
          <select aria-label="${tr('Роль')}"><option value="vip">VIP</option><option value="admin">${tr('Адмін')}</option></select>
          <button type="submit">${tr('Додати')}</button>
        </form>
        <ul data-role-list></ul>
      </section>
      <fieldset data-local hidden><legend>${tr('Фото на цьому пристрої')}</legend><div data-choices></div>
        <button type="button" data-copy disabled>${tr('Копіювати вибрані фото')}</button>
      </fieldset>
      <section data-cloud hidden><h3>${tr('Фото в хмарі')}</h3><div data-downloads></div></section>
      <button type="button" data-delete-account hidden>${tr('Видалити обліковий запис')}</button>
    </section>
${hostedAccounts?deletionSection():''}`
  const transfer=panel.querySelector<HTMLButtonElement>('[data-restore-site]')
  if(transfer)transfer.onclick=()=>{flushPlayerStats();manualMove()}
  for(const button of panel.querySelectorAll<HTMLButtonElement>('[data-close],[data-continue-guest],[data-keep-playing]'))button.onclick=()=>panel.close()
  panel.addEventListener('close',()=>{
    if(panel.open)return
    dropThumbnails()
    for(const form of panel.querySelectorAll('form'))form.reset()
  })
  // The lobby opens it before the game fills #ui.
  document.body.append(panel)
  return panel
}

function roleList(panel:HTMLElement,currentView:()=>boolean,failure:(error:unknown,message:string)=>void){
  type Row={email:string;role:Role}
  const section=panel.querySelector<HTMLElement>('[data-roles]')!
  const form=section.querySelector('form')!,input=form.querySelector('input')!,choice=form.querySelector('select')!
  const add=form.querySelector('button')!,list=section.querySelector('ul')!
  section.hidden=false
  add.disabled=false
  list.replaceChildren()
  const draw=({roles}:{roles:Row[]})=>{
    if(!currentView())return
    list.replaceChildren(...roles.map(({email,role})=>{
      const row=document.createElement('li'),text=document.createElement('span'),remove=document.createElement('button')
      text.textContent=email
      markRole(text,role)
      remove.type='button'
      remove.textContent=tr('Прибрати')
      remove.setAttribute('aria-label',tr('Прибрати')+' '+email)
      remove.onclick=()=>void change(email,null,remove)
      row.append(text,remove)
      return row
    }))
  }
  async function change(email:string,role:string|null,button:HTMLButtonElement){
    button.disabled=true
    try{
      draw(await post<{roles:Row[]}>('/roles',{email,role}))
      return true
    }catch(error){if(currentView())failure(error,'Не вдалося змінити список ролей.')}
    finally{button.disabled=false}
    return false
  }
  form.onsubmit=async event=>{
    event.preventDefault()
    if(!add.disabled&&await change(input.value,choice.value,add))input.value=''
  }
  request<{roles:Row[]}>('/roles').then(draw,error=>{if(currentView())failure(error,'Не вдалося завантажити список ролей.')})
}

export async function open(entry:AccountEntry,read:()=>AccountProfile,initialMessage?:string,returningFromWix=false){
  const panel=dialog??=setup()
  if(panel.open)return
  const view=++shown
  const currentView=()=>panel.open&&view===shown
  dropThumbnails()
  const get=<T extends HTMLElement=HTMLElement>(s:string)=>panel.querySelector<T>(s)!
  const vip=entry==='vip'&&hostedAccounts
  panel.toggleAttribute('data-vip',vip)
  for(const details of panel.querySelectorAll<HTMLDetailsElement>('.vipRewards'))details.open=false
  get('#playerAccountTitle').textContent=vip?'VIP':tr('Обліковий запис')
  get('[data-vip-intro]').hidden=true
  get('[data-sync-info]').hidden=vip
  const note=get('[data-note]')
  const guest=get('[data-guest]')
  const member=get('[data-member]')
  const importProgress=get<HTMLButtonElement>('[data-import]')
  const logout=get<HTMLButtonElement>('[data-logout]')
  const leave=get<HTMLButtonElement>('[data-leave]')
  leave.onclick=()=>signOut()
  const login=get<HTMLButtonElement>('[data-login]')
  const local=get('[data-local]')
  const rows=get('[data-choices]')
  const cloud=get('[data-cloud]')
  const downloads=get('[data-downloads]')
  const copy=get<HTMLButtonElement>('[data-copy]')
  const status=(message:string,error=false)=>{
    if(view!==shown)return
    note.textContent=message
    note.toggleAttribute('data-error',error)
  }
  const failure=(error:unknown,message:string)=>{
    console.error('Wix account:',error)
    status(tr(message),true)
  }

  const recovery=get('[data-recovery]')
  recovery.hidden=true
  const retry=get<HTMLButtonElement>('[data-account-retry]')
  retry.onclick=()=>{
    if(!currentView())return
    panel.close()
    void open(entry,read,undefined,returningFromWix)
  }
  guest.hidden=true;member.hidden=true;cloud.hidden=true;local.hidden=true
  get('[data-roles]').hidden=true
  if(hostedAccounts)get('[data-referrals]').hidden=get('[data-deletion]').hidden=true
  const remove=get<HTMLButtonElement>('[data-delete-account]')
  remove.hidden=true
  importProgress.hidden=true
  login.disabled=false
  rows.replaceChildren();downloads.replaceChildren()
  status(initialMessage??tr('Завантаження…'),!!initialMessage)
  panel.showModal()
  const checkingSignIn=hostedAccounts&&returningFromWix
  const started=performance.now()
  let signedIn=false,retried=false,phase='session'
  const retrying=()=>{
    retried=true
    status(tr('Відновлюємо з’єднання…'))
  }
  try{
    const google=checkingSignIn&&sessionStorage.getItem(googleLoginKey)==='1'
    const headers=checkingSignIn?{'X-ZP-Login':'1',...(google&&{'X-ZP-Google':'1'})}:undefined
    const session=await recover(signal=>loadSession({signal,headers}),currentView,retrying)
    if(!currentView())return
    if(session.member&&session.deleting)entry='delete'
    if(!session.member){
      if(checkingSignIn)telemetry?.fault('wix_sign_in_return',undefined,'','no member')
      if(checkingSignIn)telemetry?.account('fail',signInWay(),'no member')
      if(hostedAccounts)rememberProvider()
      const ended=loginEnded()
      if(saveScope&&!ended){
        if(entry==='delete'||vip)sessionStorage.setItem(entryKey,entry)
        nextSaveScope(null)
        location.replace(accountURL('ready'))
        return
      }
      if(hostedAccounts&&referral())referralStep('guest',checkingSignIn?'no_member':'shown',entry)
      guest.hidden=false
      leave.hidden=!ended||!hostedAccounts
      get('[data-vip-intro]').hidden=!vip
      const loginError=initialMessage??(checkingSignIn||ended?tr('Сеанс завершився. Увійдіть знову.'):'')
      status(loginError||(vip?tr('Увійдіть, щоб отримати посилання для друзів.'):entry==='delete'?tr('Увійдіть, щоб видалити обліковий запис.'):''),!!loginError)
      const remember=(provider?:string)=>{
        rememberProvider(provider)
        signInWay(provider??'wix')
        sessionStorage.setItem(entryKey,entry)
        const current=read()
        if(hostedAccounts)sessionStorage.setItem(pendingProfile,JSON.stringify(current))
        return current
      }
      if(hostedAccounts){
        for(const link of panel.querySelectorAll<HTMLAnchorElement>('[data-social-login]')){
          link.onclick=()=>{
            remember(link.dataset.socialLogin);startLogin(signInWay())
            if(insideDesktopApp())status(tr('Завершіть вхід у браузері. Гра продовжиться сама.'))
          }
        }
        const email=panel.querySelector<HTMLDetailsElement>('[data-email-options]')
        if(email){
          email.open=false
          bindWixEmail(panel,remember,currentView,status)
        }
      }
      login.onclick=async()=>{
        login.disabled=true
        status(tr('Відкриваємо Wix…'))
        try{
          const {url}=await post<{url:string}>('/login',remember())
          startLogin('wix')
          if(currentView())location.assign(url)
          // The app opens the browser instead, and this page stays.
          if(insideDesktopApp()&&currentView()){
            login.disabled=false
            status(tr('Завершіть вхід у браузері. Гра продовжиться сама.'))
          }
        }catch(error){
          loginFailure('wix',failReason(error))
          if(hostedAccounts)telemetry?.fault('wix_sign_in_start',error)
          if(currentView()){
            login.disabled=false
            failure(error,'Не вдалося увійти через Wix.')
          }
        }
      }
      return
    }
    signedIn=true
    if(checkingSignIn)telemetry?.used('login','authenticated')
    if(checkingSignIn&&insideDesktopApp())telemetry?.used('login','desktop')
    const fresh=hostedAccounts&&!session.profile&&!session.deleting
    const ref=hostedAccounts?referral():undefined
    if(ref)referralStep('profile',session.deleting?'deleting':fresh?'new':'existing',checkingSignIn?signInWay():'window')
    if(fresh){
      phase='initialize'
      const body=JSON.stringify({...JSON.parse(sessionStorage.getItem(pendingProfile)??'null')??read(),ref,guest:guestId()})
      const way=checkingSignIn?signInWay():'window'
      if(ref)referralStep('initialize','sent',way)
      const result=await recover(signal=>request<{referral?:string}>('/initialize',{signal,method:'POST',headers:{'Content-Type':'application/json','X-ZP-Member':session.member},body}),currentView,retrying)
      if(ref)referralStep('credit',creditResult(result?.referral),way)
      phase='reload'
      const initialized=await recover(signal=>request<Session>('/session',{signal}),currentView,retrying)
      if(!currentView())return
      if(initialized.member!==session.member)throw new RefusedSave(409)
      if(!initialized.profile)throw new RefusedSave(503)
      session.profile=initialized.profile
    }
    if(hostedAccounts)rememberProvider()
    if(checkingSignIn&&!session.deleting)telemetry?.used('login','ready')
    if(checkingSignIn&&!session.deleting)telemetry?.account('ok',signInWay(),fresh?'new':'member')
    if(retried)telemetry?.used('login','recovered')
    phase='profile'
    if(hostedAccounts&&returningFromWix&&session.member!==saveScope&&!session.deleting){
      const pending=sessionStorage.getItem(pendingProfile)
      await seedProfile(session.member,session.profile,pending?nickname(JSON.parse(pending)?.nickname):'',session.defaults)
      if(!currentView())return
    }
    if(hostedAccounts)sessionStorage.removeItem(pendingProfile)
    if(session.member!==saveScope){
      sessionStorage.setItem(entryKey,entry)
      switchAccount(session.member,session,false,false,fresh)
      return
    }

    const account=session.member
    const askDeletion=()=>showDeletion(panel,!!session.deleting,()=>deleteAccount(account),status)
    if(session.deleting){
      panel.removeAttribute('data-vip')
      get('#playerAccountTitle').textContent=tr('Обліковий запис')
      askDeletion()
      return
    }
    if(hostedAccounts){
      const section=get('[data-referrals]')
      // The VIP shortcut shows just the rewards. Restore their usual place on account visits.
      if(vip)member.before(section)
      else get('[data-roles]').before(section)
      request<Referrals>('/referrals').then(data=>{
        if(!currentView())return
        if(!data?.code||!Number.isSafeInteger(data.played)||!Number.isSafeInteger(data.joined)){
          telemetry?.used('referral','invalid')
          if(vip)status(tr('Не вдалося завантажити нагороди VIP.'),true)
          return
        }
        if(vip)status('')
        telemetry?.used('referral',data.title??'card')
        showReferrals(panel,data,()=>request('/referrals/week'))
      },error=>{
        telemetry?.used('referral','error')
        if(vip)status(tr('Не вдалося завантажити нагороди VIP.'),true)
        console.warn('Referrals:',error)
      })
      if(vip)return
    }
    status(initialMessage??'')
    member.hidden=false
    if(hostedAccounts)telemetry?.used('login','panel')
    flushPlayerStats()
    const displayed=read()
    showCard(panel,displayed.nickname,session.member,currentView,status)
    mountProfileSpawn?.(get('[data-profile-spawn]'))
    get('[data-car]').textContent=displayed.car
    markRole(get('[data-nickname]'),session.role)
    if(session.owner)roleList(panel,currentView,failure)
    logout.onclick=async()=>{
      logout.disabled=true
      try{
        await flush?.()
        if(hostedAccounts){
          signOut()
          return
        }
        const {url}=await post<{url:string}>('/logout',{})
        nextSaveScope(null)
        location.assign(url)
      }catch(error){failure(error,'Не вдалося вийти з облікового запису.')}
      finally{logout.disabled=false}
    }
    remove.hidden=!session.deletable
    remove.onclick=askDeletion
    if(entry==='delete'){
      sessionStorage.removeItem(entryKey)
      if(session.deletable)askDeletion()
      else status(tr('Цей обліковий запис не можна видалити тут.'),true)
    }
    const guestProgress=readProgress(null)
    const current=readProgress(session.member)
    const merged=mergeProgress(mergeProgress(current,session.progress),guestProgress)
    importProgress.disabled=false
    logout.disabled=false
    importProgress.hidden=JSON.stringify(mergeProgress(current,session.progress))===JSON.stringify(merged)
    importProgress.onclick=async()=>{
      importProgress.disabled=true
      try{
        const result=mergeProgress(mergeProgress(readProgress(session.member),session.progress),readProgress(null))
        await flush?.()
        await post('/save',{progress:result})
        storeProgress(session.member,result)
        sessionStorage.setItem(entryKey,entry)
        location.replace(accountURL('ready'))
      }catch(error){failure(error,'Не вдалося синхронізувати прогрес.')}
      finally{importProgress.disabled=false}
    }

    phase='photos'
    const [{photos:backups,deletable},localPhotos]=await Promise.all([request<{photos:Backup[];deletable?:true}>('/photos'),listPhotos()])
    if(!currentView())return
    const saved=new Set(backups.map(photo=>photo.id))
    function addDownload(photo:Backup){
      if(!currentView())return
      const button=document.createElement('button')
      button.type='button'
      button.textContent=tr('Завантажити PNG')+' · '+dateFormat.format(photo.date)
      button.onclick=async()=>{
        button.disabled=true
        try{
          const {url}=await request<{url:string}>('/photos/'+encodeURIComponent(photo.id))
          const link=document.createElement('a')
          link.href=url
          link.download='Zaporizhzhia-'+photo.date+'.png'
          link.click()
        }catch(error){failure(error,'Не вдалося завантажити фото.')}
        finally{button.disabled=false}
      }
      const row=document.createElement('div')
      row.append(button)
      if(deletable){
        const drop=document.createElement('button')
        drop.type='button'
        drop.textContent=tr('Видалити')
        drop.setAttribute('aria-label',tr('Видалити фото з хмари')+' · '+dateFormat.format(photo.date))
        drop.onclick=async()=>{
          if(!window.confirm(tr('Видалити це фото з хмари? Публічне посилання теж перестане працювати.')))return
          drop.disabled=true
          try{
            await request('/photos/'+encodeURIComponent(photo.id),{method:'DELETE'})
            row.remove()
            cloud.hidden=!downloads.childElementCount
          }catch(error){
            drop.disabled=false
            failure(error,'Не вдалося видалити фото.')
          }
        }
        row.append(drop)
      }
      downloads.append(row)
      cloud.hidden=false
    }
    backups.forEach(addDownload)
    local.hidden=false
    const pending=localPhotos.filter(photo=>!saved.has(photo.id)).sort((a,b)=>b.date-a.date)
    const choices=pending.map(photo=>{
      const label=document.createElement('label')
      const check=document.createElement('input')
      check.type='checkbox'
      const image=document.createElement('img')
      image.alt=''
      image.loading='lazy'
      const url=URL.createObjectURL(photo.blob)
      previewUrls.push(url)
      image.src=url
      const text=document.createTextNode(dateFormat.format(photo.date))
      label.append(check,image,text)
      rows.append(label)
      check.onchange=()=>{copy.disabled=!choices.some(choice=>choice.check.checked)}
      return {label,check,photo}
    })
    copy.disabled=true
    if(!choices.length)rows.textContent=tr('Немає нових фото для копіювання.')
    copy.onclick=async()=>{
      const selected=choices.filter(choice=>choice.check.checked)
      if(!selected.length)return
      copy.disabled=true;logout.disabled=true
      for(const choice of choices)choice.check.disabled=true
      status(tr('Копіюємо вибрані фото…'))
      let failed=0
      for(const {photo,label,check} of selected){
        try{
          const backup=await request<Backup>('/photos/'+encodeURIComponent(photo.id)+'?date='+photo.date,{
            method:'PUT',headers:{'Content-Type':'image/png'},body:photo.blob,
          })
          check.checked=false
          label.remove()
          addDownload(backup)
        }catch(error){
          failed++
          if(hostedAccounts)telemetry?.fault('wix_photo_backup',error)
          console.error('Wix photo backup:',error)
        }
      }
      if(!currentView())return
      status(tr(failed?'Деякі фото не скопійовано. Спробуйте ще раз.':'Вибрані фото скопійовано.'))
      logout.disabled=false
      for(const choice of choices)choice.check.disabled=false
      copy.disabled=!choices.some(choice=>choice.check.checked)
    }
  }catch(error){
    if(!currentView())return
    const code=error instanceof RefusedSave?error.status:error
    // Count the failure even if the player closes the window afterwards.
    if(phase!=='photos'&&hostedAccounts&&referral())referralStep('fail',phase,checkingSignIn?signInWay():'window')
    if(phase!='photos')telemetry?.account('fail',checkingSignIn?signInWay():'window',(checkingSignIn?'return ':'load ')+failReason(error))
    const seconds=Math.round((performance.now()-started)/1000)
    if(phase==='photos'){
      if(hostedAccounts)telemetry?.fault('wix_photos',code)
      status(tr('Не вдалося завантажити фото.'),true)
      return
    }
    // Keep the active save scope and pending edits intact until the full profile is available.
    if(hostedAccounts&&phase==='session'&&!(error instanceof RefusedSave&&error.status===401)){
      const identity=await request<{member:string|null}>('/identity',{signal:AbortSignal.timeout(3000)}).catch(()=>null)
      if(!currentView())return
      signedIn=!!identity?.member
      if(signedIn&&checkingSignIn)telemetry?.used('login','authenticated')
    }
    if(error instanceof RefusedSave&&[401,409].includes(error.status))signedIn=false
    if(hostedAccounts)telemetry?.fault(signedIn?'wix_profile':checkingSignIn?'wix_sign_in_return':'wix_session',code,phase+'-'+seconds)
    status(loginMessage(error,signedIn),true)
    recovery.hidden=false
    retry.focus()
  }
}
