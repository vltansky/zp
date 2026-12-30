import {tr} from './i18n.ts'
// Fullscreen corner button: platform, shortcut hint and visibility.
// Kept free of the HUD so tests can pass plain objects for document
// and navigator.
export type Platform='mac'|'windows'|'linux'|'touch'
type Nav={platform?:string;userAgent?:string;userAgentData?:{platform?:string}}
type Doc={
  fullscreenEnabled?:boolean;webkitFullscreenEnabled?:boolean
  fullscreenElement?:Element|null;webkitFullscreenElement?:Element|null
  documentElement:{requestFullscreen?:unknown;webkitRequestFullscreen?:unknown}
}

// Touch devices get no key: they have no keyboard to hint at.
// iPadOS reports MacIntel, so touch wins over the OS string.
export function platform(nav:Nav,touch:boolean):Platform{
  if(touch)return 'touch'
  const os=[nav.userAgentData?.platform,nav.platform,nav.userAgent].find(Boolean)??''
  if(/mac|iphone|ipad|ipod/i.test(os))return 'mac'
  if(/win/i.test(os))return 'windows'
  return 'linux'
}

// The in-game key first, then the browser's own shortcut, which still
// works: ⌃⌘F on macOS, F11 elsewhere.
export function shortcutHint(p:Platform){
  return p==='touch'?'':p==='mac'?'U · ⌃⌘F':'U · F11'
}

export function fullscreenLabel(p:Platform){
  const hint=shortcutHint(p)
  return tr('На весь екран')+(hint?' ('+hint+')':'')
}

export const inFullscreen=(doc:Doc)=>!!(doc.fullscreenElement||doc.webkitFullscreenElement)

// iPhone Safari has neither flag nor request method for the page element.
export function fullscreenSupported(doc:Doc){
  const root=doc.documentElement
  return !!(doc.fullscreenEnabled||doc.webkitFullscreenEnabled)&&
    (typeof root.requestFullscreen==='function'||typeof root.webkitRequestFullscreen==='function')
}

export const showFullscreenButton=(doc:Doc)=>fullscreenSupported(doc)&&!inFullscreen(doc)

// Older Safari returns undefined from the prefixed call instead of a promise.
export async function toggleFullscreen(doc:Document=document){
  const d=doc as Document&{webkitFullscreenElement?:Element|null;webkitExitFullscreen?:()=>void}
  const root=doc.documentElement as HTMLElement&{webkitRequestFullscreen?:()=>void}
  if(inFullscreen(d))await (d.exitFullscreen?d.exitFullscreen():d.webkitExitFullscreen?.())
  else if(root.requestFullscreen)await root.requestFullscreen({navigationUI:'hide'})
  else if(root.webkitRequestFullscreen)await root.webkitRequestFullscreen()
  else throw new Error('Fullscreen unsupported')
}
