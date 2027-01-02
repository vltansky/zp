// The site's login cookie ends with the browser. On mistoua.com its proxy makes it last
// (relay/misto.js). The Android app and old tabs still run on the first address, where the
// page does the same. Wix leaves this cookie readable, and logging out removes it as before.
const site='https://www.vltansky.com',days=180

export function keepLogin(page:{cookie:string}=document,origin=location.origin){
  if(origin!==site)return false
  const value=page.cookie.split('; ').find(part=>part.startsWith('wixSession='))?.slice(11)
  if(!value)return false
  try{if(JSON.parse(decodeURIComponent(value)).tokens?.refreshToken?.role!=='member')return false}catch{return false}
  page.cookie=`wixSession=${value}; Path=/; Secure; Max-Age=${days*86400}`
  return true
}
