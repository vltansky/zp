import parkViews from '../qa/parkViews.json'
import monumentViews from '../qa/monumentViews.json'
import prospectViews from '../qa/prospectViews.json'
import beachViews from '../qa/beachViews.json'
import reveals from '../qa/revealViews.json'
import shoreViews from '../qa/shoreViews.json'
import platformViews from '../qa/platformViews.json'
import municipalViews from '../qa/municipalViews.json'
import playViews from '../qa/playViews.json'
import frontGardenViews from '../qa/frontGardenViews.json'
import entryViews from '../qa/entryViews.json'
import stalevarivViews from '../qa/stalevarivCafeViews.json'
import wingViews from '../qa/wingViews.json'
import surveyViews from '../qa/archSurveyViews.json'
import archViews from '../qa/archViews.json'
import avenueViews from '../qa/sobornyiViews.json'
import layerViews from '../qa/layerViews.json'
import quarterViews from '../qa/quarterViews.json'
import type {MapDetail} from './mapDetail.ts'

export function findQaView(key:string,details?:MapDetail[]){
  const prospect=prospectViews.find(v=>'city-'+v.id===key)
  const layer=layerViews.find(v=>v.id===key&&details?.some(d=>d.id===v.ref))
    ??surveyViews.find(v=>'arch-'+v.id===key)
    ??archViews.find(v=>'arch-'+v.id===key)
    ??parkViews.find(v=>'park-'+v.id===key)
    ??monumentViews.find(v=>'monument-'+v.id===key)
    ??prospect
    ??avenueViews.find(v=>'sobornyi-'+v.id===key)
    ??beachViews.find(v=>'beach-'+v.id===key)
    ??reveals.find(v=>'facade-'+v.id===key)
    ??shoreViews.find(v=>'river-'+v.id===key)
    ??platformViews.find(v=>'stop-'+v.id===key)
    ??municipalViews.find(v=>'court-'+v.id===key)
    ??playViews.find(v=>'play-'+v.id===key)
    ??frontGardenViews.find(v=>'garden-'+v.id===key)
    ??entryViews.find(v=>'porch-'+v.id===key)
    ??stalevarivViews.find(v=>'stalevariv-'+v.id===key)
    ??wingViews.find(v=>'yard-'+v.id===key)
  const view=quarterViews.find(v=>v.id===key)??layer
  return {prospect,layer,view}
}
