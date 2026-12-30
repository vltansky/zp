import {tr} from '../i18n.ts'

export const money=(n:number)=>String(n).replace(/\B(?=(\d{3})+$)/g,' ')+tr(' грн')
export const esc=(s:string)=>s.replace(/[&<>"]/g,c=>'&#'+c.charCodeAt(0)+';')
