import {flatten,load} from './cityFacts.mjs'

// Both the city data check and the browser selector must match the same independent observations.
const batches=new Set(['block-walls','banana','soho','florist-rows','lakhtynska','duplet','aurora','poshtova-43','poshtova-119','budivelnykiv-atb','sobornyi-111','sanctuary','krakivska','amatorska-50','istorychna-arcade','istorychna-40','istorychna-clinic-tram','istorychna-38','patriotychna-82','fire-hall','maiborody-shop','maiborody','kichkas-heights','kichkas-north','kichkas-pidkova','tbiliska-25','charivna-44','charivna-52','charivna-52a','charivna-64','charivna-129','charivna-145v','chervona-22','floors-disagreement','kosmichna-98','nasosna-shop','kozacha','pavlokichkaska-31','perspektyvna-houses','pryvokzalna-7','radiatorna','renesans-27','respublikanska-88','school18','shkilna','shkilna-towers','sobornyi-depth','centralnyi-towers','muravchenka-7','kosmos-housing','kosmos-residential','varus-samsona-row','retail-pavilions','retail-pavilion-survey','market-buildings','borodynskyi-480a','baburka-panels','baburka-panel-colours','baburka-panel-ends','baburka-tower','baburka-brick-towers','motorobudivnykiv-64','pisky-heights','pisky-21','civic-heights','svitla-church'])
// Workshop panoramas verify finishes only. The roof is outside the frame,
// so there is no storey reading or tree occlusion to show on the card.
export const surveyObservations=flatten(load().filter(b=>batches.has(b.batch)||b.batch==='workshop-glazing'))
  // Unreadable market rows are behind other halls or fences. The card only supports tree occlusion.
  .filter(o=>o.batch!=='market-buildings'||o.value!==null)
  .filter(o=>o.batch!=='workshop-glazing'||o.fact==='wall')
  .filter(o=>o.fact==='levels'||o.fact==='wall'&&o.value!==null)
