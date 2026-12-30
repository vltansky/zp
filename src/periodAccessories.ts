import * as T from 'three'
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js'

// Door-specific upper edges in millimetres, from the window meshes.
// The leading end follows the A pillar. Leave a gap at each door shut.
type Point=[number,number,number]
const doors:Record<string,Point[][]>={
  'VAZ-2107':[
    [[742,1020,-755],[666,1285,-570],[651,1330,-519],[645,1353,-430],[651,1364,-20]],
    [[651,1363,66],[646,1350,472],[644,1342,550],[649,1304,644],[658,1260,697]]],
  'ВАЗ-2109':[
    [[631,919,-636],[571,1171,-326],[551,1222,-258],[557,1231,245]],
    [[557,1231,296],[546,1234,876],[551,1220,914]]],
  'ЗАЗ-1102 Таврія':[
    [[701,960,-596],[607,1147,-253],[563,1248,-155],[553,1271,-120],[550,1284,249],[554,1277,566]]],
  'Daewoo Nexia':[
    [[697,973,-531],[625,1116,-365],[589,1196,-225],[579,1227,-145],[574,1254,188]],
    [[573,1251,224],[569,1250,590],[589,1215,870],[605,1188,919]]]
}
const smoke=new T.MeshStandardMaterial({color:0x16141d,roughness:.23,side:T.DoubleSide,transparent:true,opacity:.86})
const rubber=new T.MeshStandardMaterial({vertexColors:true,roughness:.86,side:T.DoubleSide})

// Fold a strip between cross sections, with a rolled edge catching the sun.
function strip(rows:Point[][]){
  const g=new T.BufferGeometry(),indices:number[]=[],n=rows[0].length
  for(let r=1;r<rows.length;r++)for(let j=1;j<n;j++){
    const i=(r-1)*n+j-1
    indices.push(i,i+n,i+1,i+1,i+n,i+n+1)
  }
  g.setAttribute('position',new T.Float32BufferAttribute(rows.flat(2),3))
  g.setIndex(indices)
  g.scale(.001,.001,.001)
  g.computeVertexNormals()
  return g
}
function visors(lines:Point[][]){
  const pieces:T.BufferGeometry[]=[]
  for(const sign of [-1,1])for(const line of lines){
    pieces.push(strip(line.map(([x,y,z],i)=>{
      const tip=i===0&&z<0
      const h=tip?14:i===line.length-1||i===0?54:70
      const reach=tip?10:Math.min(50,h*.8)
      const back=tip?12:i>0&&line[i-1][1]<y-45?36:0
      return [[sign*(x-7),y+4,z],[sign*(x+9),y,z],[sign*(x+reach),y-h+5,z+back],[sign*(x+reach-2),y-h,z+back]]
    })))
  }
  return mergeGeometries(pieces)
}
function bonnet(nine:boolean){
  // Width, height and longitudinal position along the bonnet's leading edge.
  const half:Point[]=nine?[[0,692,-1860],[285,692,-1860],[520,694,-1864],[616,700,-1860],[655,709,-1830]]:
    [[0,722,-1720],[255,724,-1710],[480,731,-1680],[591,735,-1652],[641,741,-1620]]
  const row:Point[]=[]
  for(const [x,y,z] of half.slice(1).reverse())row.push([-x,y,z])
  return strip(row.concat(half).map(([x,y,z],i)=>{
    const d=Math.min(i,row.length-1-i),h=d===0?15:d===1?72:108
    const lift=nine?.24:.46
    return [[x,y-19,z-17],[x,y+9,z-5],[x,y+17+lift*h,z+h],[x,y+30+lift*h,z+h+12]]
  }))
}
function rear(name:string){
  const pieces:T.BufferGeometry[]=[]
  function add(g:T.BufferGeometry,color=0x202023){
    const c=new T.Color(color),a=new Float32Array(g.attributes.position.count*3)
    for(let i=0;i<a.length;i+=3)c.toArray(a,i)
    pieces.push(g.setAttribute('color',new T.BufferAttribute(a,3)))
  }
  if(name==='ВАЗ-2109'||name==='VAZ-2107'||name==='Daewoo Nexia'){
    const nine=name==='ВАЗ-2109',classic=name==='VAZ-2107'
    const x=nine?.6:classic?.68:.706,z=nine?1.64:classic?1.565:1.47
    for(const s of [-1,1]){
      // The Samara already has the rubber sheet in coachwork.
      if(!nine)add(new T.BoxGeometry(.19,.26,.013).rotateX(-.1).translate(s*x,.195,z))
      for(const y of [.092,.105])add(new T.BoxGeometry(.148,.006,.002).rotateX(-.1).translate(s*x,y,z+.008+(.19-y)*.1),0xcac6ad)
    }
  }else if(name.startsWith('ЗАЗ-96')){
    // Conductive rubber strap clamped to the rear valance.
    const z=name.startsWith('ЗАЗ-965')?1.44:1.67
    add(new T.BoxGeometry(.029,.321,.006).rotateX(-.26).translate(.29,.17,z))
    add(new T.BoxGeometry(.034,.027,.009).rotateX(-.26).translate(.29,.051,z+.034),0x9e9984)
  }
  if(!pieces.length)return
  const geometry=mergeGeometries(pieces)
  // Traffic instances retain the geometry, but not the owner's source mesh.
  geometry.name=name.startsWith('ЗАЗ-96')?'Earth strap':'Mudflaps'
  return geometry
}

export function ownerParts(name:string){
  const parts:{mesh:T.Mesh<T.BufferGeometry,T.Material>;chance:number;player:boolean}[]=[]
  function part(g:T.BufferGeometry,m:T.Material,chance:number,player:boolean,label:string){
    const mesh=new T.Mesh(g,m)
    mesh.userData.ownerAccessory=true
    mesh.name=label
    mesh.receiveShadow=true
    if(m.transparent)mesh.renderOrder=2
    parts.push({mesh,chance,player})
  }
  const nine=name==='ВАЗ-2109',tavria=name==='ЗАЗ-1102 Таврія'
  if(doors[name])part(visors(doors[name]),smoke,.38,name!=='Daewoo Nexia','Window deflectors')
  if(nine||tavria)part(bonnet(nine),smoke,.23,nine,'Bonnet shield')
  const tail=rear(name)
  if(tail)part(tail,rubber,.46,!name.startsWith('ЗАЗ-965'),tail.name)
  return parts
}
