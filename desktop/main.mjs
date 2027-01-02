import {app,BrowserWindow,Menu,screen,session,shell,systemPreferences} from 'electron'
import updater from 'electron-updater'
import {mkdirSync,readFileSync,writeFileSync} from 'node:fs'
import {join} from 'node:path'
import {browserLogin} from './login.mjs'

// Shows the live game in a window of its own. The game itself is not inside the app, so
// players get site updates without installing anything again.
const site='https://www.vltansky.com'
const game=site+'/zp/'
const allowed=new Set(['media','fullscreen','pointerLock','keyboardLock','clipboard-sanitized-write','screen-wake-lock','display-capture'])

// The release check opens the city itself, waits until it draws, saves a picture and leaves.
// `?qa` keeps it out of the shared city and the statistics.
const check=process.argv.find(a=>a.startsWith('--check='))?.slice(8)
const start=check?game+'?qa&telemetry=automation#festival':game

// A laptop with two graphics chips would otherwise give the city to the weak one.
app.commandLine.appendSwitch('force_high_performance_gpu')
if(check)app.commandLine.appendSwitch('enable-unsafe-swiftshader')

// Until 1.4 the app was called Zaporizhzhia. The progress of its players stays in that folder.
app.setPath('userData',join(app.getPath('appData'),'Zaporizhzhia'))

const ours=url=>{try{return new URL(url).origin===site}catch{return false}}
const inGame=url=>ours(url)&&new URL(url).pathname.startsWith('/zp/')
// The sign-in buttons of the game lead here. Signing out is a page of the site too.
const signIn=url=>ours(url)&&new URL(url).pathname==='/api/auth/login'
const signOut=url=>ours(url)&&new URL(url).pathname==='/api/auth/logout'
const outside=url=>{if(/^(https|mailto):/.test(url))void shell.openExternal(url)}

const boundsFile=()=>join(app.getPath('userData'),'window.json')
function savedWindow(){
  try{
    const {bounds,maximized}=JSON.parse(readFileSync(boundsFile(),'utf8'))
    // The second screen it stood on may be gone.
    const on=screen.getAllDisplays().some(({workArea:a})=>bounds.x<a.x+a.width-80&&bounds.x+bounds.width>a.x+80&&bounds.y>=a.y-20&&bounds.y<a.y+a.height-80)
    return {bounds:on?bounds:{width:bounds.width,height:bounds.height},maximized}
  }catch{return {bounds:{width:1280,height:800},maximized:true}}
}

// src/videoRecorder.ts films the city itself and asks here for the sound of the game. The page
// gets only itself, never the screen or another program.
function films(from){
  from.setDisplayMediaRequestHandler((request,answer)=>{
    const page=window?.webContents.mainFrame
    if(!page||request.frame!==page||!ours(request.securityOrigin)||!request.userGesture)return answer(null)
    answer({video:page,audio:page,enableLocalEcho:true})
  })
  // A save dialog would throw the player out of the game.
  from.on('will-download',(_event,item)=>{
    const name=item.getFilename()
    if(!item.getURL().startsWith('blob:'+site)||!/^Misto UA [\d -]+\.(?:mp4|webm)$/.test(name))return
    const folder=join(app.getPath('videos'),'Misto UA')
    try{mkdirSync(folder,{recursive:true})}catch{return/* The usual dialog asks for a place. */}
    item.setSavePath(join(folder,name))
    item.once('done',(_done,state)=>{
      void window?.webContents.executeJavaScript(`dispatchEvent(new CustomEvent('zp-video',{detail:${state==='completed'}}))`).catch(()=>{/* The page is gone. */})
    })
  })
}

// The game comes from the site, the window around it does not. A new one is fetched while the
// player plays and replaces this one after the game is closed. tools/desktopRelease.mjs writes the
// list of versions. Windows compares the checksum from it, the Mac also the signature.
function update(){
  const {autoUpdater}=updater
  autoUpdater.logger=null
  autoUpdater.disableDifferentialDownload=true
  autoUpdater.on('error',()=>{/* No connection or no list yet: the next start asks again. */})
  // The city loads first. A game closed before that asks at the next start.
  setTimeout(()=>void autoUpdater.checkForUpdates().catch(()=>{/* Told above. */}),60_000)
}

let window
const login=browserLogin({page:site+'/zp/app-login/',open:url=>void shell.openExternal(url),async take(value){
  await saveSignIn(session.defaultSession.cookies,value)
  // The game finishes the sign-in itself, as after a return from Google in a browser.
  void window?.loadURL(game+'?account=connected').catch(()=>{/* did-fail-load shows the offline page. */})
  if(window?.isMinimized())window.restore()
  window?.show()
  app.focus({steal:true})
}})

// The site keeps the sign-in only until the browser closes. The app keeps it for the next start,
// and writes it at once: a computer that is switched off gives no time for it.
const sessionCookie='wixSession'
async function saveSignIn(cookies,value){
  await cookies.set({url:site,name:sessionCookie,value,path:'/',secure:true,expirationDate:Math.round(Date.now()/1000)+180*86400})
  await cookies.flushStore()
}
function keepSignIn({cookies}){
  cookies.on('changed',(_event,{name,value,session:brief,domain},_cause,removed)=>{
    if(removed||!brief||name!==sessionCookie||domain!==new URL(site).hostname)return
    void saveSignIn(cookies,value).catch(()=>{/* The player signs in again next time. */})
  })
}

// The button and the U key in the game ask for the browser's own full screen, which knows nothing
// of a window that is full already and ends on Esc, the pause key. So the request only switches
// the window, and the page's own mode ends as soon as it starts.
const fill={
  leave:false,
  asked(answer){
    this.leave=window.isFullScreen()
    if(this.leave)return answer(true)
    window.once('enter-full-screen',()=>answer(true))
    window.setFullScreen(true)
  },
  async entered(page){
    // The window hears of it first, and the page cannot leave a mode it has not entered yet.
    await page.executeJavaScript(`new Promise(done=>{
      const end=()=>{if(document.fullscreenElement)document.exitFullscreen().then(done,done)}
      document.addEventListener('fullscreenchange',end,{once:true})
      end()
      // A weak computer may draw this step for seconds. Cut short, the two modes get mixed up.
      setTimeout(done,15000)
    })`).catch(()=>{/* The page is gone. */})
    if(this.leave)window?.setFullScreen(false)
  }
}

function open(){
  const {bounds,maximized}=check?{bounds:{width:960,height:540}}:savedWindow()
  window=new BrowserWindow({...bounds,minWidth:640,minHeight:400,show:false,backgroundColor:'#101418',title:'Misto UA',
    webPreferences:{contextIsolation:true,sandbox:true,nodeIntegration:false,spellcheck:false}})
  const page=window.webContents
  // src/appShell.ts reads this name: no sign-in and no install offer inside the app.
  page.setUserAgent(page.getUserAgent()+' ZaporizhzhiaDesktop/'+app.getVersion())
  if(maximized)window.maximize()
  window.show()
  // A game fills the screen, at every start. Leaving that mode lasts until the game is closed.
  window.setFullScreen(true)
  // The place of the small window, for a player who leaves full screen. The Exit button of the
  // game closes the page, and then there is no `close` event to ask the window in.
  let small
  const moved=()=>{if(window&&!window.isFullScreen()&&!window.isMinimized())small={bounds:window.getNormalBounds(),maximized:window.isMaximized()}}
  window.on('resize',moved)
  window.on('move',moved)
  // A page asks to finish its last picture before it goes. On a slow computer that can take minutes,
  // and a waiting update is put in place only after the end.
  window.on('close',()=>{
    const closing=window
    setTimeout(()=>{if(!closing.isDestroyed())closing.destroy()},5000)
  })
  window.on('closed',()=>{
    window=undefined
    login.stop()
    if(check||!small)return
    try{writeFileSync(boundsFile(),JSON.stringify(small))}catch{/* The next start uses the usual size. */}
  })

  page.setWindowOpenHandler(({url})=>{outside(url);return {action:'deny'}})
  page.on('will-navigate',event=>{
    if(inGame(event.url)||signOut(event.url))return
    event.preventDefault()
    if(signIn(event.url)){
      void login.start(new URL(event.url).searchParams.get('idp')).catch(()=>outside(site+'/zp/'))
      return
    }
    outside(event.url)
  })
  page.on('did-fail-load',(_event,code,_text,_url,main)=>{
    // -3 is a load the page itself replaced with another.
    if(main&&code!==-3)void window?.loadFile('offline.html',{query:{game}})
  })
  page.on('enter-html-full-screen',()=>void fill.entered(page))
  page.on('before-input-event',(event,input)=>{
    if(input.type!=='keyDown'||input.key!=='F11')return
    event.preventDefault()
    window.setFullScreen(!window.isFullScreen())
  })
  void window.loadURL(start).catch(()=>{/* did-fail-load shows the offline page. */})
  if(check)void prove(page)
}

async function prove(page){
  const until=Date.now()+240_000
  let state
  while(Date.now()<until){
    await new Promise(r=>setTimeout(r,2000))
    state=await page.executeJavaScript(`({offline:location.protocol==='file:',address:location.href,frames:window.sim?.stats?.frames??0,lost:!!document.getElementById('lost'),agent:navigator.userAgent})`).catch(e=>({error:String(e)}))
    console.log(JSON.stringify(state))
    if(state.frames>5||state.lost||state.offline)break
  }
  const filled=state?.frames>5?await proveFullScreen(page):[]
  writeFileSync(check+'.png',(await page.capturePage()).toPNG())
  writeFileSync(check+'.json',JSON.stringify({...state,name:app.name,profile:session.defaultSession.storagePath,filled,graphics:app.getGPUFeatureStatus()},null,1))
  app.exit(state?.frames>5&&!state.lost&&filled.join()==='true false,false false,true false'?0:1)
}

// The start as players get it, then the game's button: to a small window and back. Each step is the
// window's state and the page's own, which must never stay on.
async function proveFullScreen(page){
  const steps=[]
  // The test computers draw a frame for seconds, so each step gets time to come to rest.
  const settled=async wanted=>{
    const from=Date.now(),seen=[]
    let state,calm=0
    while(calm<3&&Date.now()-from<30_000){
      await new Promise(r=>setTimeout(r,1000))
      state=window.isFullScreen()+' '+await page.executeJavaScript('!!document.fullscreenElement')
      seen.push(state)
      calm=state===wanted?calm+1:0
    }
    console.log('full screen step',Date.now()-from,seen.join(', '))
    steps.push(state)
  }
  await settled('true false')
  for(let i=0;i<2;i++){
    console.log('asked',await page.executeJavaScript('document.documentElement.requestFullscreen().then(()=>1,String)',true))
    await settled(i?'true false':'false false')
  }
  console.log('full screen',steps)
  return steps
}

if(!app.requestSingleInstanceLock())app.quit()
else{
  app.on('second-instance',()=>{
    if(!window)return
    if(window.isMinimized())window.restore()
    window.focus()
  })
  app.on('window-all-closed',()=>app.quit())
  // No `await` here: Electron is ready only after this file has finished.
  void app.whenReady().then(ready)
}

function ready(){
  const {defaultSession}=session
  keepSignIn(defaultSession)
  films(defaultSession)
  defaultSession.setPermissionCheckHandler((_page,permission,origin)=>ours(origin)&&allowed.has(permission))
  defaultSession.setPermissionRequestHandler(async(_page,permission,answer,details)=>{
    if(!ours(details.requestingUrl)||!allowed.has(permission))return answer(false)
    if(permission==='fullscreen')return fill.asked(answer)
    if(permission!=='media')return answer(true)
    // The game uses the microphone only.
    if(details.mediaTypes?.includes('video'))return answer(false)
    answer(process.platform!=='darwin'||await systemPreferences.askForMediaAccess('microphone'))
  })
  // Windows needs no menu, and without it Ctrl+W cannot close the game while the player walks.
  Menu.setApplicationMenu(process.platform==='darwin'?Menu.buildFromTemplate([
    {role:'appMenu'},{role:'editMenu'},{label:'Вигляд',submenu:[{role:'reload'},{role:'togglefullscreen'}]},{role:'windowMenu'}]):null)
  open()
  if(app.isPackaged&&!check)update()
}
