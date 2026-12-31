// A worker has its own location. Only pass the optional building study,
// never the page URL (which can also contain an invitation).
const facadeStudy=new URLSearchParams(globalThis.location?.search).get('mcd')==='2019'?'mcd2019':undefined
export let activeStudy:typeof facadeStudy=facadeStudy
export function setFacadeStudy(study:typeof facadeStudy){
  activeStudy=study
}
