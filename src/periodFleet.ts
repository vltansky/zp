// Reference photos and the limits of the shared body meshes are in docs/traffic.md.
type Chassis='Sprinter'|'Ruta'|'Bogdan'
function model(name:string,body:Chassis,paint:number,band?:number){
  return {name,body,paint,band}
}
const white=0xf5f4ef,yellow=0xffc619
const sprinter=model('W903','Sprinter',white)
const lt=model('LT35','Sprinter',white)
const dolphin=model('BAZ-22154','Ruta',yellow)
const vehicles=new Map<string,ReturnType<typeof model>[]>()
function assign(refs:string,...fleet:ReturnType<typeof model>[]){
  for(const ref of refs.split(' '))vehicles.set(ref,fleet)
}
assign('1 4 9 14 37 40 63 63а 76 77 79 81 83',sprinter)
// No dated photo of the 34 was found. The white W903 is the city's most common.
assign('34',sprinter)
assign('46',sprinter,model('W903','Sprinter',white,0x253891))
assign('61',model('W903','Sprinter',0x2871bb))
assign('67',model('W903','Sprinter',0x00ae98))
assign('72 88',model('W904','Sprinter',white))
assign('77а',model('Kowex','Sprinter',0xffecc5))
assign('62 75 85 99',lt)
assign('80',lt,sprinter)
assign('74',model('LT46','Sprinter',white))
assign('3',model('Ruta 25D','Ruta',white))
assign('65',model('Ruta 25 PE','Ruta',yellow))
assign('68 68а',dolphin)
assign('93',model('BAZ-2215','Ruta',yellow),model('Ruta 20','Ruta',white))
assign('45',model('PAZ-32054','Bogdan',0xeae9df,0x54abcd))
assign('69',model('BAZ-A079','Bogdan',yellow,0x00a7d2))
assign('87',model('Ataman A09204','Bogdan',yellow))
assign('89',model('Bogdan A091','Bogdan',0xf3b922),sprinter)

export function periodVehicle(ref:string,alternate=false){
  const fleet=vehicles.get(ref)
  return fleet?.[alternate?1:0]??fleet?.[0]
}
