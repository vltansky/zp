// The city downloads about 30 MB. Decide who gets it before any input.
export type Visit={search:string;hash:string;returning:boolean;webdriver:boolean;agent:string}

// Link previews and indexers run scripts on the page but never play.
// A false match only waits for the first gesture, so keep the list broad.
// CUBOT is a phone brand.
const robots=/(?:^|[^u])bot(?:\b|[/_-])|crawl|spider|slurp|headless|lighthouse|pagespeed|prerender|facebookexternalhit|meta-external|facebookcatalog|whatsapp\/|skypeuripreview|bingpreview|vkshare|embedly|quora link preview|google-inspectiontool|mediapartners/i
export const robot=(agent:string)=>robots.test(agent)

export function loadsAtOnce({search,hash,returning,webdriver,agent}:Visit){
  const params=new URLSearchParams(search)
  if(search.includes('qa'))return true
  if(webdriver||robot(agent))return false
  // Low graphics is only linked from the button that restarts a lost context.
  // Whoever steps out of another town's portal has already asked to come in.
  return returning||hash.length>1||params.get('portal')==='1'||params.get('graphics')==='low'
}
