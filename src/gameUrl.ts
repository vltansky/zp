export const gameUrl='https://mistoua.com/'

/** Names this game to the site a player leaves for, in that site's own statistics.
    Left off GitHub, Telegram and OpenStreetMap, where nobody can read the tag. */
export const outbound=(href:string)=>{
  const url=new URL(href)
  url.searchParams.set('utm_source','zp')
  return url.href
}
/** How to join with a coding agent: the guide opens with a text to paste into it. */
export const contributing='https://github.com/vltansky/zp/blob/main/CONTRIBUTING.md'
