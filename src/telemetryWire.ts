// What one analytics point means, in one place: the relay Worker writes points by this
// map, qa/telemetrySql.mjs reads them by it, and the page imports only its types.
// Analytics Engine has no column names, just blob1–blob20 and double1–double20.
// Append new fields to the end of an event and never reuse a slot: points already
// written keep their old meaning for three months.
export const path='/t'
export const dataset='zp_events'

export const commonBlobs=['run','distinct_id','build','device','os','webview','traffic'] as const
export const commonDoubles=['run_ms','dpr','weight'] as const

// From photo links and adverts: a bare domain and campaign labels, never a full address.
const referral=['referring_domain','utm_source','utm_medium','utm_campaign','utm_content','utm_term']
const company=['near','near_full','online']
const loading=['percent','starter','retry','shader_needed_ms','shader_other_ms','shader_draw_ms','shader_left','shader_redraws']
const steps=['files_ms','scene_ms','shaders_ms','arrivals_ms','reveal_ms','hidden_ms']

// Time by administrative district: never a coordinate, a street or a house.
export const districtCodes=['ole','zav','kom','dni','voz','kho','she','out'] as const
export type DistrictCode=typeof districtCodes[number]

type Slots={readonly blobs?:readonly string[],readonly doubles?:readonly string[]}
export const events={
  zp_open:{blobs:['nav','shown','framed','tab_seen','browser','id_storage','photo_source',...referral],doubles:['repeats']},
  zp_stage:{blobs:['stage']},
  zp_street:{blobs:['graphics'],doubles:['retry']},
  zp_ready:{blobs:['stage','graphics','app','account'],doubles:[...loading,...steps,'load_ms']},
  zp_leave:{blobs:['stage','graphics','lobby_step','lobby_go','lobby_ready','lobby_auto','lobby_who'],doubles:[...loading,...steps,'waited_ms']},
  zp_started:{blobs:[...referral,'photo_source','photo_visitor','app','site']},
  zp_active60:{},
  zp_first_move:{blobs:['stage','mode','photo_source','photo_visitor']},
  zp_first_drive:{blobs:['stage','mode']},
  zp_play:{blobs:[...referral,'vehicle','view','city','app','gpu','account','preset'],doubles:['seconds','walk_m','drive_m','ride_m','fps','slow_s','worst_ms',
    'script_ms','pixel_step','relief',...company,'render_ms','draws','tris_k','stutter_n']},
  zp_lag:{doubles:['pongs','gaps','late','expired','browser_stalls','stalled_pongs','network_pongs','browser_stall_max_ms','stalled_rtt_max_ms',
    'network_rtt_avg_ms','network_rtt_max_ms','rtt_avg_ms','rtt_max_ms','gap_avg_ms','gap_max_ms','peer_leaps','peer_placed']},
  // `districts`: " voz:0120:0030:0000 " is seconds on foot, driving and riding. SQL reads
  // them by position, so the widths are fixed. zp_play has no free column left.
  zp_use:{blobs:['used','shown','districts']},
  zp_fault:{blobs:['issue','detail','resource','stage','graphics','place','city','app','gpu','shown'],
    doubles:[...loading,...company,'peers_10s','programs_10s','peer_age_s']},
  zp_killed:{blobs:['stage','graphics'],doubles:['seconds','sure']},
  zp_asset_error:{blobs:['asset','reason','kind'],doubles:['status']},
  zp_connected:{doubles:['failed_attempts']},
  zp_reconnect:{blobs:['reason'],doubles:['code','attempts','duration_ms','room_changed']},
  zp_join_failed:{blobs:['reason'],doubles:['code']},
  zp_disconnect:{blobs:['reason'],doubles:['code','connected_ms']},
  zp_mission:{blobs:['id','outcome'],doubles:['stars','seconds']},
  zp_rally:{blobs:['kind','step','detail'],doubles:['people','mine','rank','lead','seconds']},
  // Five-a-side with other people, src/modes/lobby.ts. Every step of one player.
  zp_football:{blobs:['step','detail'],doubles:['people','queue','matches','seconds','goals','assists','passes','tackles','ours','theirs','idle_s','rtt_ms','gap_ms','fix_cm','cheers']},
  // The same steps for every later mode of src/modes. A mode adds its own numbers at the end.
  zp_mode:{blobs:['mode','step','detail'],doubles:['people','queue','matches','seconds','ours','theirs','idle_s','rtt_ms','gap_ms','fix_cm','cheers','hits','froze','thawed','flags','shots']},
  zp_photo_share:{blobs:['action','format','surface','link']},
  zp_idle:{blobs:['action']},
  zp_voice:{blobs:['entry','failure'],doubles:['checkpoint','seconds','near_s','shown','hint','listening','attempt','granted','ready',
    'sent','forwarded','received','played','exchange','mutes','reports','off']},
  // How the talk sounded, cumulative like zp_voice, whose columns are all taken.
  zp_voice_quality:{blobs:['lost'],doubles:['checkpoint','gaps','gap_ms','dropped','unsent','silent','losses','heard_max','unheard','cushion_ms']},
  zp_chat_confirmed:{doubles:['sequence']},
  zp_app_download:{blobs:['from']},
  zp_app_first_start:{},
  // Sign-up and sign-in: step start, ok or fail; way google, facebook, email or wix.
  zp_account:{blobs:['step','way','reason']},
  // One summary per player per hourly match at Slavutych Arena.
  zp_match:{blobs:['came','stand','flag','whistle','forced'],doubles:['kickoff','seconds','goals']},
  // Sampled (1-in-4, weight=4) frame-pacing, GPU/shadow/probe timing and memory
  // summary flushed alongside zp_play to catch performance regressions per build.
  zp_perf:{blobs:['preset','view','gpu','tier'],doubles:['seconds','fps','fps_p10','dt_p95_ms','gpu_ms','shadow_ms','probe_ms',
    'draws','tris_k','programs','geoms','textures','heap_mb','stutter_250','stutter_500']}
} as const satisfies Record<string,Slots>
export type EventName=keyof typeof events
export type Point={indexes:[string],blobs:string[],doubles:number[]}

const blobs=(event:EventName):readonly string[]=>[...commonBlobs,...(events[event] as Slots).blobs??[]]
const doubles=(event:EventName):readonly string[]=>[...commonDoubles,...(events[event] as Slots).doubles??[]]

// Column of a field for SQL. A misspelt field must fail before the query runs.
export function slot(event:EventName,field:string){
  const b=blobs(event).indexOf(field),d=doubles(event).indexOf(field)
  if(b<0&&d<0)throw new Error(event+' has no field '+field)
  return b<0?'double'+(d+1):'blob'+(b+1)
}
export const slots=(event:EventName)=>[...blobs(event),...doubles(event)].map(field=>({field,column:slot(event,field)}))

// The endpoint is public, so a value has to look like what the game sends. Anything
// else is stored as "other": no sentence, address or foreign markup reaches the dataset.
const word=/^[\w .:-]{0,80}$/,id=/^[a-f\d-]{36}$/
const shapes:Record<string,RegExp>={
  entry:/^(listen|talk|hint|saved)?$/,failure:/^(denied|dismissed|blocked|system|missing|busy|audio|capture)?$/,
  site:/^(misto|legacy)$/,
  run:id,distinct_id:id,build:/^[\w-]{1,40}$/,device:/^(phone|desktop)$/,os:/^(ios|android|mac|win|linux|other)$/,webview:/^(yes|no)$/,app:/^(android|ios|desktop|standalone|none)$/,
  preset:/^(low|medium|high)?$/,tier:/^(standard|light|software)?$/,
  referring_domain:/^[\w.$:-]{0,100}$/,account:/^[a-f\d]{16}$/,used:/^[\w :-]{0,4500}$/,shown:/^[\w :-]{0,4500}$/,
  districts:new RegExp(`^(?: (?:${districtCodes.join('|')}):\\d{4}:\\d{4}:\\d{4}){1,${districtCodes.length}} $`)
}
function text(field:string,value:unknown){
  if(value===undefined||value===null)return ''
  // Campaign labels are written by whoever placed the link, in any language.
  if(field.startsWith('utm_'))return typeof value==='string'?[...value.replace(/\p{Cc}/gu,' ')].slice(0,100).join(''):'other'
  return typeof value==='string'&&(shapes[field]??word).test(value)?value:'other'
}
const number=(value:unknown)=>typeof value==='number'&&Number.isFinite(value)&&Math.abs(value)<=1e12?value:0
const record=(value:unknown):value is Record<string,unknown>=>typeof value==='object'&&value!==null&&!Array.isArray(value)

export const maxEvents=40
// Points for one request body, or nothing when it is not ours.
export function decode(body:unknown):Point[]|undefined{
  if(!record(body)||!record(body.common)||!Array.isArray(body.events)||body.events.length>maxEvents)return
  const {common}=body,points:Point[]=[]
  if(typeof common.run!=='string'||!id.test(common.run)||typeof common.distinct_id!=='string'||!id.test(common.distinct_id))return
  const traffic=common.automation==='yes'?'automation':common.probe==='yes'?'probe':'player'
  for(const item of body.events){
    if(!record(item)||typeof item.event!=='string'||!Object.hasOwn(events,item.event))continue
    const event=item.event as EventName,data=record(item.data)?item.data:{},weight=number(data.weight)
    const values:Record<string,unknown>={...data,...common,traffic,run_ms:item.run_ms,weight:weight>=1&&weight<=100?weight:1}
    points.push({indexes:[event],blobs:blobs(event).map(field=>text(field,values[field])),doubles:doubles(event).map(field=>number(values[field]))})
  }
  return points.length?points:undefined
}
