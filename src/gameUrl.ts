export const gameUrl='https://www.vltansky.com/zp/'

/** Names this game to the site a player leaves for, in that site's own statistics.
    Left off GitHub, Telegram and OpenStreetMap, where nobody can read the tag. */
export const outbound=(href:string)=>{
  const url=new URL(href)
  url.searchParams.set('utm_source','zp')
  return url.href
}
