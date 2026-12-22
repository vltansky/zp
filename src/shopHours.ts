// Opening hours are artistic: the map snapshot carries none. One row per kind
// of trade keeps the door plate, the door sign and the lit window in agreement.
// Row 0 leaves hand-modelled fronts lit all night, as they were.
export const schedules:readonly (readonly [opens:number,closes:number])[]=[
  [0,24],[0,24],[8,22],[8,21],[9,18],[9,19],[10,20],[9,20],[9,23],[10,23],[8,19],[10,18]
]
export const allDay=1
const rows=new Map<string,number>()
const group=(row:number,...tags:string[])=>{for(const tag of tags)rows.set(tag,row)}
group(1,'hotel','fuel')
group(2,'supermarket','convenience','deli','greengrocer','butcher','seafood','cheese','frozen_food','farm','mall','department_store','variety_store','general','marketplace','health_food')
group(3,'pharmacy')
group(4,'bank')
group(6,'clothes','shoes','bag','boutique','second_hand','sports','outdoor','jewelry','mobile_phone','mobile_phone_accessories','electronics','toys','cosmetics','chemist','video_games','erotic')
group(7,'hairdresser','beauty','bakery','pastry','confectionery','massage','tattoo','dentist')
group(8,'cafe','restaurant','fast_food','coffee','ice_cream','pub','bar','cinema')
group(9,'alcohol','wine','beverages','lottery')
group(10,'post_office','outpost')
group(11,'books','art','craft','copyshop','travel_agency','optician','photo','curtain','carpet','tailor')

// Chains and dated facades keep the ordinary hours of their trade.
const overnight=new Map([['pawnbroker',.5],['pharmacy',.14],['convenience',.12]])
export function schedule(tag:string,roll:number,plain:boolean){
  return plain&&roll<(overnight.get(tag)??0)?allDay:rows.get(tag)??5
}

export function openAt(row:number,hour:number){
  const [opens,closes]=schedules[row]
  return hour>=opens&&hour<closes
}

export const shopHour={value:14}

// The byte packs the row and one of four habits. Staff stay behind for up to
// twenty minutes, so a street does not go dark in the same second.
const lateHabits=4
export const packHours=(row:number,habit:number)=>row+16*(habit%lateHabits)
const list=(k:0|1)=>schedules.map(s=>s[k].toFixed(1)).join(',')
export const hoursShader=`
  uniform float shopHour;
  const float shopOpens[${schedules.length}]=float[](${list(0)});
  const float shopCloses[${schedules.length}]=float[](${list(1)});
  float shopLit(float code){
    int row=int(mod(code,16.)+.5);
    return step(shopOpens[row],shopHour)*step(shopHour,shopCloses[row]-.0001+floor(code/16.)*.11);
  }
`
