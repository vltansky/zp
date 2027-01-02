import {markOldTown} from './oldTown.ts'
import {markTradeHalls} from './tradeHall.ts'
import {markSilicateBrick} from './silicateBrick.ts'
import {withTitan} from './places/scenery/titan.ts'
import {peremohyGrade} from './places/terrain/peremohyApron.ts'
import {victoryBanks,withVictoryStream} from './places/terrain/victoryStream.ts'
import {metalurhivCut,metalurhivWalk} from './places/terrain/metalurhivCut.ts'
import {panelAt} from './damagePanels.ts'
import {withIslandBanks} from './khortytsia/banks.ts'
import {lotBlocked} from './lotFence.ts'
import {climbs,type Climb} from './fenceClimb.ts'
import {barrierHeight} from './barrierStyle.ts'
import {withLine8} from './places/traffic/tram8.ts'
import {withoutWires} from './places/traffic/unwired.ts'
import {expandEnvelopes} from './districtBuildings.ts'
import {withSerednia} from './places/terrain/serednia.ts'
import {seatVelycharaDeck,velycharaBanks} from './places/terrain/velychara.ts'
import {railBlocked,railFloor} from './railCollision.ts'
import {finish,inSlices} from './startupWork.ts'
import {addKrutKiosk} from './krutPatriotychna.ts'
import {addSobornyiKiosks} from './sobornyiKiosks.ts'
import {addHospitalRow} from './hospitalRow.ts'
import {sobornyiRails} from './sobornyiMedian.ts'
import {dkGrade} from './dkCourt.ts'
import {shelterOutlines,spreadTracks} from './tramSpacing.ts'
import {withInstituteSite} from './institutePlan.ts'
import {withBiriuk} from './places/scenery/biriukPlan.ts'
import {withPavlokichkaska} from './places/scenery/pavlokichkaskaPlan.ts'
import {withSymchycha57} from './places/scenery/symchycha57.ts'
import {withZaitsevaAtb} from './places/scenery/zaitsevaAtb.ts'
import {withZaitsevaRow} from './places/scenery/zaitsevaRow.ts'
import {courtyardDoors} from './places/scenery/courtyardDoors.ts'
import {sorochynska13} from './places/scenery/sorochynska13.ts'
import {withAvanhardSquare} from './places/scenery/avanhard.ts'
import {withIstorychnaClinic} from './places/scenery/istorychnaClinic.ts'
import {withBaburkaCollege} from './places/scenery/baburkaCollege.ts'
import {withBaburkaHospital} from './places/scenery/baburkaHospital.ts'
import {withSilpoHalls} from './places/scenery/silpoHalls.ts'
import {withFortechnaKiosks} from './places/scenery/fortechnaKiosks.ts'
import {withKichkasStop} from './places/scenery/kichkasStop.ts'
import {withSingleStoreyServices} from './places/scenery/singleStoreyServices.ts'
import {withZalkSquare} from './places/scenery/zalkSquare.ts'
import {withTenisna} from './places/scenery/tenisnaPlan.ts'
import {withUkrndiogaz} from './places/scenery/ukrndiogazPlan.ts'
import {withMotorSich} from './places/scenery/motorSichPlan.ts'
import {withZaz} from './places/scenery/zazPlan.ts'
import {withHydroCollege} from './places/scenery/hydroCollegePlan.ts'
import {withTitanPalace} from './places/scenery/titanPalacePlan.ts'
import {withYouthTheatre} from './places/scenery/youthTheatrePlan.ts'
import {withZtr} from './places/scenery/ztrPlan.ts'
import {withAleksandr} from './places/scenery/aleksandrPlan.ts'
import {withDiagonalCafe} from './places/scenery/diagonalPlan.ts'
import {withShkilnaRow} from './places/scenery/shkilnaRowPlan.ts'
import {withShkilna} from './places/scenery/shkilnaPlan.ts'
import {withSobornyiWorks} from './places/scenery/sobornyiWorksPlan.ts'
import {withNorthernTram} from './places/scenery/northernTramPlan.ts'
import {withServiceLyceum} from './places/scenery/serviceLyceumPlan.ts'
import {withMetallurgyLyceum} from './places/scenery/metallurgyPlan.ts'
import {withRefractoryWorks} from './places/scenery/refractoryPlan.ts'
import {withPidporozhniankaStops} from './places/traffic/bus34.ts'
import {withGlassOffice} from './places/scenery/glassPlan.ts'
import {withFerroalloys} from './places/scenery/ferroPlan.ts'
import {withCulturalRoofs} from './places/scenery/culturalRoofs.ts'
import {withVodolikarnia} from './places/scenery/vodolikarniaPlan.ts'
import {withAnholenko} from './places/scenery/anholenkoPlan.ts'
import {withSerikova} from './places/scenery/serikovaPlan.ts'
import {withPanoramaCorners} from './places/scenery/panoramaCorners.ts'
import {withCentre} from './centre/plan.ts'
import {withOakGlade} from './oakGlade/plan.ts'
import {withCoast} from './places/scenery/coastPlan.ts'
import {withChumachenka} from './places/scenery/chumachenka.ts'
import {withCityMallParking} from './places/scenery/cityMallParking.ts'
import {withMyru} from './places/scenery/myruPlan.ts'
import {withPravdyYards} from './places/scenery/pravdyYards.ts'
import {withPravoberezhnyiMarket} from './places/scenery/pravoberezhnyiMarket.ts'
import {withVinter} from './places/scenery/vinterPlan.ts'
import {withMarketYard} from './places/scenery/marketYard.ts'
import {withEmbankment} from './places/shore/plan.ts'
import {withSportsSchool} from './places/scenery/sportsSchoolPlan.ts'
import {plazaGrade,plazaGround,withKyiashkaPlaza} from './kyiashkaPlaza.ts'
import {academy226,academyApronExcludesCar,addAcademyPaving} from './academy226Plan.ts'
import {lobanovKindergarten,lobanovPaving} from './lobanovCourtyardPlan.ts'
import {addGagarina129} from './gagarina129Plan.ts'
import {addZlataYard} from './zlataYardPlan.ts'
import {addQuarter08} from './quarter08.ts'
import {addQuarter07} from './quarter07.ts'
import {addQuarter12} from './quarter12.ts'
import {addQuarter24} from './quarter24.ts'
import {addMetalYardsCorners} from './metalYardsCorners.ts'
import {addQuarter18} from './quarter18.ts'
import {addQuarter03} from './quarter03.ts'
import {addMetalYards26sw} from './metalYards26sw.ts'
import {addMetalYards16sw} from './metalYards16sw.ts'
import {addQuarter21} from './quarter21.ts'
import {addMetalYards15sv} from './metalYards15sv.ts'
import {addQuarter20} from './quarter20.ts'
import {medvedevaRoads} from './metalYardsMedvedeva.ts'
import {addYard149} from './yard149Plan.ts'
import {withZavodskyiParks} from './places/scenery/zavodskyiParks.ts'
import {rememberedYards} from './places/scenery/rememberedYards.ts'
import {balkaGrade,labourParkRoad} from './labourParkPlan.ts'
import {withMappedPitches} from './mappedPitches.ts'
import {withSchoolPitches} from './edu/schoolPitches.ts'
import {addAlefPrimary} from './edu/alefPrimaryPlan.ts'
import {alefYardAreas} from './alefGrounds.ts'
import {alefFront} from './alefFront.ts'
import {collegeGate,collegePlanterAt,collegeRearBeds} from './collegeGrounds.ts'
import {guardBlocked,guardedShoulder} from './bridgeGuards.ts'
import {hasPoliakSpan,spanFloor,onPoliakSpan} from './poliakSpan.ts'
import {poolGrade} from './basinPlan.ts'
import {mayakGround} from './mayakPlan.ts'
import {islandFloor} from './khortytsia/plans.ts'
import {unityGrade} from './unityPlan.ts'
import {fortressGrade,withFortress} from './labourFortressPlan.ts'
import {withLabourParkMemory} from './labourParkMemory.ts'
import {barrowGrade} from './barrows.ts'
import {terraceCounters} from './avenueLayout.ts'
import {beachObstacle,edgeLamps,landingApron,apronHeight,marker,pierY,landingID,landingGap,moorings,type BeachSite,type Pier} from './quayPlan.ts'
import {palaceDoor,palaceId,palaceGrade} from './palacePlan.ts'
import {indexAlleyEnds} from './alleyPlan.ts'
import {rows} from './passageRows.ts'
import {courtArches,indexCourtArches,inCourtArch,steelBlocked,steelGround,steelId,type CourtArch} from './courtyardArchPlan.ts'
import {parkGround,rainbowGrade} from './parkPlan.ts'
import {arcadeGround} from './arcadePlan.ts'
import {resolvedOutlines} from './outlines.ts'
import {withFuelRoofs} from './places/scenery/fuelRoofs.ts'
import {avenueForecourts} from './fuelForecourtPlan.ts'
import {SignalNetwork} from './signalPlan.ts'
import {indexBulbs,placeBulb} from './lampField.ts'
import {restoreDoors,restoreWires,type SurveyGeometry} from './surveyGeometry.ts'
import {linkTrams,type TramTie} from './tramSupports.ts'
import {planSupports} from './trolleySupports.ts'
import {gardenRails} from './frontGardens.ts'
import type {GardenPatch,LowCover,TreeRow} from './treeSurvey.ts'
import {councilGround,planterBlocked} from './civicPlan.ts'
import {roundHouseId,inGallery,galleryRise} from './roundGallery.ts'
import {aristokratBlocked,aristokratId} from './aristokratPlan.ts'
import {casterMargin} from './groundShade.ts'
import {riverGranite} from './riverGranite.ts'
import {talus,type Boulder} from './talus.ts'
import {riverGrade} from './riverGrade.ts'
import {shoreline,waterPages} from './shoreline.ts'
import {planDoors,type Door,type DoorPlan} from './doorPlan.ts'
import {osnovaAreas,osnovaId} from './edu/osnovaPlan.ts'
import {courtRoads} from './islandCourt.ts'
import {sobornyiRoute} from './sobornyiRoutes.ts'
import {addSobornyiCourts} from './sobornyiCourts.ts'
import {lassaliaRoads} from './lassaliaCourt.ts'
import {pavedParking,parkingCandidates,carBlocked,type ParkedCar} from './parking.ts'
import {isReleased} from './looseCars.ts'
import {alignArchWalk,bridgeApproaches,indexBridges,joinCableBridgeDeck,modernBridgeIds,underDeck,type RiverBridge} from './bridgePlan.ts'
import {liftRoadOverpasses,loopCut,profileHeight,stairFloor,type DeckProfile} from './roadOverpasses.ts'
import {liftRailOverpasses,railElevation,type RailApproach} from './railOverpasses.ts'
import {guidePiers,lockBlocked,lockBridges,lockFloor,lockGrade} from './lockPlan.ts'
import {roundArterials} from './roadBends.ts'
import {curveDamRoads,damWalks,forebayPavement,forebayWay,hydroBanks,indexDamCrossings,spillwayWay,type DamCrossing} from './dniproHesPlan.ts'
import {connectWires,type WireSpan} from './trolley.ts'
import {railings} from './restaurantCourt.ts'
import {passages,platform,latticeStop} from './platforms.ts'
import {planStop} from './stopPlan.ts'
import {shelterRoofs} from './shelterRoofPlan.ts'
import {crossing,type Crossing} from './crossings.ts'
import {liftGates} from './liftGates.ts'
import {detailBlocked,frame,spans,type MapDetail} from './mapDetail.ts'
import {approachGrid,barrierBoxes} from './collisionIndex.ts'
import {stairGrade} from './culturePlan.ts'
import {metalYardBlocked,metalYardGround} from './metalYards.ts'
import {grounds} from './footballPlan.ts'
import {withLanes} from './roadLanes.ts'
import {arenaFloor,withArena} from './arenaPlan.ts'
import {damLevel,damGround,damName} from './damba.ts'
import {destination} from './blockLayout.ts'
import {schoolAlignment,courtDrive,alignNeighbour} from './courtPlan.ts'
import {shopSteps,transferFronts} from './storefronts.ts'
import {coffeeBooth,coffeePin} from './kioskTypes.ts'
import {eraItems} from './eraShops.ts'
import {cafeItems} from './cafes.ts'
import {interiors} from './places/entrances/registry.ts'
import type {Interior} from './places/place.ts'
import {entrances} from './entrances.ts'
import {planCampuses,publishCampus,institutions,bespoke,type CampusPlan,type Institution} from './institutionPlan.ts'
import {profiles} from './profiles.ts'
import {scenes} from './places/towns/scene.ts'
import {withTownSquares} from './places/towns/squares.ts'
import type {Area,Building,City,Elevation,Item,Point,Road} from './types.ts'
import {size,key} from './grid.ts'
export {size,key}
import {clamp,distance,random,nearest,distSegSq,within,inside,onDeck,inArea,waterRings,isRail,isDrive,kerbless,type Deck} from './planar.ts'
export {clamp,distance,random,nearest,distSegSq,within,inside,onDeck,inArea,isRail,isDrive,kerbless,type Deck}
// street.ts reaches the lime rule here, under its import ceiling.
export {limed} from './doorPlan.ts'
function segmentsCross([ax,az]:Point,[bx,bz]:Point,[cx,cz]:Point,[dx,dz]:Point){
  const side=(px:number,pz:number,qx:number,qz:number,rx:number,rz:number)=>Math.sign((qx-px)*(rz-pz)-(qz-pz)*(rx-px))
  return side(ax,az,bx,bz,cx,cz)!==side(ax,az,bx,bz,dx,dz)&&side(cx,cz,dx,dz,ax,az)!==side(cx,cz,dx,dz,bx,bz)
}
function bounds(ps:Point[]) {
  let l=Infinity,t=Infinity,r=-Infinity,b=-Infinity
  for(const [x,z] of ps){l=Math.min(l,x);t=Math.min(t,z);r=Math.max(r,x);b=Math.max(b,z)}
  return [l,t,r,b]
}
export interface Edge {wires?:WireSpan[];a:Point;b:Point;r:Road;start:number;len:number;total:number}
interface WallIndex {count:number;epoch:number;boxes:Float64Array;verts:Float64Array;offsets:Int32Array;special:Uint8Array|null}
interface SortedEdges {count:number;bridges:Edge[];drives:Edge[]}
// Private symbols keep Cell's enumerable shape identical for fingerprint/JSON
// checks while avoiding WeakMap hash lookups on every wall/ground query.
const wallIndexSym=Symbol('wallIndex')
const fenceBoxesSym=Symbol('fenceBoxes')
const sortedEdgesSym=Symbol('sortedEdges')
export type Cell={lots?:string;railEdges?:Edge[];guardEdges?:Edge[];pavedLots?:Area[];outerCrowns?:string;outerEdges?:Edge[];stone?:Uint8Array;rockShelves?:Point[][];rocks?:Boulder[];boulders?:Boulder[];piers?:Pier[];decks?:Pier[];beach?:BeachSite[];bulbs?:Point[];tramTies?:TramTie[];treeRows?:TreeRow[];low?:LowCover[];gardens?:GardenPatch[];casters:Building[];water:ReturnType<typeof shoreline>[];walks:Door[];parked:ParkedCar[];crossings:Crossing[];crowns?:string;woodland?:string;details:MapDetail[];covers:MapDetail[];solids:MapDetail[];buildings:Building[];walls:Building[];roads:Road[];edges:Edge[];areas:Area[];items:Item[];i:number;j:number;[wallIndexSym]?:WallIndex;[fenceBoxesSym]?:Float64Array;[sortedEdgesSym]?:SortedEdges}
// Few of a cell's edges are bridges, and movement asks about those at every
// step. Sort a list out once and again only after it has grown.
function sortEdges(cell:Cell){
  const edges=cell.edges
  let kinds=cell[sortedEdgesSym]
  if(!kinds||kinds.count!==edges.length){
    const bridges:Edge[]=[],drives:Edge[]=[]
    for(let i=0;i<edges.length;i++){
      const e=edges[i]
      if(e.r.bridge)bridges.push(e)
      if(isDrive(e.r))drives.push(e)
    }
    kinds={count:edges.length,bridges,drives}
    cell[sortedEdgesSym]=kinds
  }
  return kinds
}
const deferred=Symbol('deferred')
// References in the live plan are keyed by object identity. Only stable
// array ordinals and geometry cross the build/browser boundary.
export interface SurveyIndex {
  tracks:[number,Point[]][]
  campus:CampusPlan
  hosts:[number,number,Omit<Institution,'campus'>][]
  geometry?:SurveyGeometry
}
type SurveyCapture=Pick<SurveyIndex,'tracks'>&Pick<SurveyGeometry,'parked'|'gardens'|'counters'|'bulbs'>

// Extracted outside World.build() so the long-lived height and forebayFloor
// closures do not retain World.build()'s FunctionContext (input/baked/buildings).
function buildHeight(city:City,banks:Elevation,damCrossings:Map<number,DamCrossing>){
  const surface=rainbowGrade(city.river?riverGrade(city.river,banks):banks)
  // Use a single grade for walking, the mesh and the stone bases.
  const unity=unityGrade(surface,city.roads),mound=fortressGrade(surface),balka=balkaGrade(surface),silpo=plazaGrade(surface)
  const apron=peremohyGrade(city,surface)
  const hill=(x:number,z:number)=>unity(x,z)+mound(x,z)+balka(x,z)+silpo(x,z)+apron(x,z)
  return hydroBanks(damCrossings,poolGrade(city,lockGrade(city,(x,z)=>surface(x,z)+barrowGrade(x,z)+hill(x,z))))
}

function buildForebayFloor(damCrossings:Map<number,DamCrossing>):((x:number,z:number)=>number|undefined)|undefined{
  const spillway=damCrossings.get(spillwayWay),forebay=damCrossings.get(forebayWay)
  if(!spillway||!forebay)return undefined
  const triangles=[-1,1].flatMap(side=>{
    const [a,b,c,d]=forebayPavement(spillway,forebay,side).map(([x,,z]):Point=>[x,z])
    return [[a,b,c],[a,c,d]]
  })
  const [left,top,right,bottom]=bounds(triangles.flat())
  const level=forebay.top(0)+.145
  // Span projections overlap at the angled caps. Keep the visible
  // pavement above the carriageway floor inside the shared wedge.
  return (x,z)=>{
    if(x<left||x>right||z<top||z>bottom)return undefined
    for(let i=0;i<triangles.length;i++)if(inside(x,z,triangles[i]))return level
    return undefined
  }
}

export class World {
  formations:Boulder[]=[]
  cells=new Map<number,Cell>()
  // Flat 256x256 cell table for i,j in [-128, 127], avoiding Map hashing on
  // millions of near(x, z) lookups while keeping `cells` Map in sync.
  private cellGrid:(Cell|undefined)[]=new Array(65536)
  // Bumped when streamed district packs replace placeholder building envelopes
  // with real footprints so cached WallIndex vertex buffers rebuild.
  private wallEpoch=0
  invalidateWalls(){this.wallEpoch++}
  bridges=new Map<Road,[number,number]>()
  private railApproaches=new Map<Road,RailApproach>()
  // Road bridges raised over the streets they cross (issue #20). A way
  // without a profile keeps the straight deck between its abutments.
  deckProfiles=new Map<Road,DeckProfile>()
  private poliakSpan!:boolean
  riverBridges=new Map<number,RiverBridge>()
  private basins=new Map<ReturnType<typeof shoreline>,Area>()
  private rivers=new Map<ReturnType<typeof shoreline>,boolean>()
  damCrossings!:ReturnType<typeof indexDamCrossings>
  private damCrossingList:(ReturnType<typeof indexDamCrossings> extends Map<number,infer V>?V:never)[]=[]
  private forebayFloor?:(x:number,z:number)=>number|undefined
  private waterWalks=new Set<Road>()
  readonly recoveredTrees=new Set<string>()
  treeNodes=new Map<string,[string,number,number|null]>()
  readonly owners=new WeakMap<Building,number>()
  city!:City
  signals?:SignalNetwork
  doors!:DoorPlan
  walkPlans!:DoorPlan
  wiredEdges:Edge[]=[]
  steel?:CourtArch
  readonly rooms=new Map<Building,Interior>()
  private roomList:Interior[]=[]
  approaches!:ReturnType<typeof entrances>
  private approachesAt!:ReturnType<typeof approachGrid>
  campus!:CampusPlan
  // The opening district and the terrain worker need an immediately usable
  // world. Only the full survey behind a live drive can yield between batches.
  constructor(city:City,mode?:typeof deferred) {
    if(!mode)finish(this.build(city))
  }
  static async background(city:City){
    const world=new World(city,deferred)
    await inSlices(world.build(city),true)
    return world
  }
  static precompute(city:City){
    const world=new World(city,deferred)
    const capture:SurveyCapture={tracks:[],parked:[],gardens:[],counters:[],bulbs:[]}
    const wired=finish(world.build(city,capture))
    return {world,wired,rail:world.railApproaches,...capture}
  }
  static *prepare(city:City,changes?:SurveyIndex['tracks'],surveyOnly=false){
    if(city.town)return yield* World.prepareTown(city,surveyOnly)
    yield* expandEnvelopes(city)
    city=withoutWires(withLine8(city))
    const index=city.surveyIndex
    if(city.buildings.some(b=>b.id===164372305)&&!city.roads.some(r=>r.id===courtDrive.id)){
      city={...city,places:city.places.map(destination),buildings:city.buildings.map(alignNeighbour),roads:[...city.roads.map(schoolAlignment),courtDrive]}
    }
    // Mesh, collision, ambient shading and entrance planning must all
    // see the same exterior before any of the spatial indexes are built.
    // Shop points are filtered to the 2015–2016 era on the boulevard and square,
    // after the dated cafe catalogue has renamed, moved or added its venues.
    city=withFuelRoofs(city)
    const forecourts=avenueForecourts(city.buildings)
    city=withSerednia(withIslandBanks(withLanes(city)))
    city=withVictoryStream(city)
    city=withUkrndiogaz(city)
    city=withMotorSich(city)
    city=withZaz(city)
    city=withHydroCollege(city)
    city=withTitanPalace(city)
    city=withYouthTheatre(city)
    city=withZtr(city)
    city=withAleksandr(city)
    city=withDiagonalCafe(city)
    city=withShkilnaRow(withShkilna(city))
    city=withSobornyiWorks(city)
    city=withNorthernTram(city)
    city=withServiceLyceum(city)
    city=withMetallurgyLyceum(city)
    city=withRefractoryWorks(city)
    city=withPidporozhniankaStops(city)
    city=withGlassOffice(city)
    city=withFerroalloys(city)
    city=withCulturalRoofs(city)
    city=withVodolikarnia(city)
    city=withChumachenka(city)
    city=withCityMallParking(city)
    city=withOakGlade(withCentre(withEmbankment(withArena(withMyru(withVinter(withPravdyYards(withCoast(withMarketYard(withPanoramaCorners(withSportsSchool(withKyiashkaPlaza(withInstituteSite(withSerikova(withAnholenko(city)))))))))))))))
    city=withBiriuk(city)
    city=withTitan(city)
    city=withPavlokichkaska(city)
    city=withSingleStoreyServices(city)
    city=withZalkSquare(city)
    city=withTenisna(city)
    city=withSilpoHalls(city)
    city=withFortechnaKiosks(city)
    city=withKichkasStop(city)
    city=withIstorychnaClinic(city)
    city=withBaburkaCollege(city)
    city=withBaburkaHospital(city)
    city=withAvanhardSquare(city)
    city=withSymchycha57(city)
    city=withZaitsevaAtb(city)
    city=withPravoberezhnyiMarket(city)
    city=withZaitsevaRow(city)
    const buildings=resolvedOutlines(city.buildings).map(b=>courtyardDoors(lobanovKindergarten(sorochynska13(b))))
    for(const forecourt of forecourts){
      const index=buildings.findIndex(b=>b.id===forecourt.building.id)
      buildings[index]=forecourt.building
      if(forecourt.annex)buildings.push(forecourt.annex)
      city={...city,areas:[...city.areas,forecourt.paving]}
    }
    if(buildings.some(b=>b.id===5674898)){
      city={...city,details:collegeGate(city.details??[]),areas:[...city.areas,...collegeRearBeds.map(p=>({p,type:'flowerbed'}))]}
    }
    if(buildings.some(b=>b.id===osnovaId)){
      city={...city,areas:[...city.areas,...osnovaAreas]}
    }
    if(buildings.some(b=>b.id===alefFront.id)){
      city={...city,areas:[...city.areas,...alefYardAreas]}
    }
    // The July photo shows a detached coffee stand. Replace its later POI
    // before shop snapping so only the kiosk owns paving, collision and map.
    const coffee=city.items.find(i=>i.node===coffeePin&&i.type==='shop')
    if(coffee){
      const details=city.details??[]
      const booth:MapDetail={kind:'kiosk',id:coffeeBooth,p:[coffee.p],angle:-2.4573,area:5.1}
      city={...city,items:city.items.filter(i=>i!==coffee),details:details.some(d=>d.id===coffeeBooth)?details:[...details,booth]}
    }
    yield
    let roads=lassaliaRoads(city,courtRoads(city)).map(sobornyiRoute).map(r=>metalurhivWalk(labourParkRoad(r))).flatMap(medvedevaRoads)
    if(index){
      for(const [i,p] of index.tracks)roads[i]={...roads[i],p}
    }else{
      const original=roads
      roads=yield* spreadTracks(roads,[...city.areas.filter(a=>a.use==='platform').map(a=>a.p),...shelterOutlines(city.details)])
      if(changes)roads.forEach((r,i)=>{if(r!==original[i])changes.push([i,r.p])})
    }
    curveDamRoads(roads)
    alignArchWalk(roads)
    roundArterials(roads,city)
    city={...city,buildings,roads,items:eraItems(cafeItems(city.items,buildings),buildings)}
    city=addMetalYardsCorners(addMetalYards15sv(addYard149(city)))
    city=addZlataYard(addMetalYards26sw(addMetalYards16sw(city)))
    city=addQuarter12(addQuarter07(addQuarter08(addQuarter20(city))))
    city=addHospitalRow(addSobornyiKiosks(city))
    city=addKrutKiosk(city)
    city=addQuarter24(city)
    city=addSobornyiCourts(city)
    city=addQuarter03(addQuarter18(city))
    city=withZavodskyiParks(city)
    city=rememberedYards(withLabourParkMemory(withFortress(addGagarina129(addQuarter21(city)))))
    city=addAcademyPaving({...city,areas:[...city.areas,...lobanovPaving(city)]})
    city=addAlefPrimary(withSchoolPitches(withMappedPitches(city)))
    if(index){
      for(const [i,k,info] of index.hosts)institutions.set(city.buildings[i],{...info,campus:city.campuses?.[k]})
      return {city,buildings,forecourts,campus:publishCampus(index.campus)}
    }
    // Storeys of public buildings come from their purpose. Plan before the
    // first buildingStyle reader (entrances, doors, mesh and the audit).
    const ways=new Set(city.places.map(p=>p.way))
    yield
    const campus=yield* planCampuses(city,id=>bespoke.has(id)||profiles.has(id)||ways.has(id),surveyOnly)
    return {city,buildings,forecourts,campus}
  }
  // Another town takes the general rules only. Every correction in prepare()
  // belongs to one address in Запоріжжя, and some add objects unconditionally.
  private static *prepareTown(city:City,surveyOnly:boolean){
    yield* expandEnvelopes(city)
    city=withIslandBanks(withLanes(withFuelRoofs(withoutWires(city))))
    const buildings=resolvedOutlines(city.buildings)
    yield
    const roads=yield* spreadTracks(city.roads,shelterOutlines(city.details))
    roundArterials(roads,city)
    // Towns have no lamp survey. A wide two-way street was lit from both kerbs.
    for(const [i,r] of roads.entries())if(r.w>=8&&!r.oneway&&isDrive(r)&&r.type!=='service')roads[i]={...r,bothLit:true}
    city=withTownSquares({...city,buildings,roads})
    const ways=new Set(city.places.map(p=>p.way))
    const exempt=(id:number)=>bespoke.has(id)||profiles.has(id)||ways.has(id)
    markOldTown(city,buildings,exempt)
    markTradeHalls(city,buildings,exempt)
    markSilicateBrick(buildings)
    yield
    const campus=yield* planCampuses(city,exempt,surveyOnly)
    return {city,buildings,forecourts:[] as ReturnType<typeof avenueForecourts>,campus}
  }
  // The audit needs the same campus decisions and tenant matches as play.
  // Keep the partial spatial index private: it has no terrain or collision plan.
  static storefrontSurvey(input:City){
    const {city}=finish(World.prepare(input,undefined,true))
    const world=new World(city,deferred)
    for(const b of city.buildings)world.visitBox(bounds(b.p),c=>c.walls.push(b))
    finish(world.indexRoads(city))
    finish(world.indexStorefronts(city))
    return city
  }
  private indexStorefronts(city:City){
    return shopSteps(city,p=>this.near(...p).walls,p=>this.street(...p,false,true).d,(a,b)=>this.crossesRoad(a,b))
  }
  private visitBox([l,t,r,b]:number[],fn:(cell:Cell)=>void,margin=3){
    for(let i=Math.floor((l-margin)/size);i<=(r+margin)/size;i++)
      for(let j=Math.floor((t-margin)/size);j<=(b+margin)/size;j++)fn(this.at(i,j))
  }
  // The planar survey needs the same edge order and cell margins but has
  // no elevation data for bridge anchors or pedestrian spans over water.
  private *indexRoads(city:City,banks?:ReturnType<typeof velycharaBanks>){
    const wired:Edge[]=[],tracks:Edge[]=[],lit:Edge[]=[],rails:Edge[]=[]
    for(let ri=0;ri<city.roads.length;ri++) {
      const r=city.roads[ri]
      if((ri&127)===127)yield
      // Both OSM footways cover several bridges and the land between them.
      // The custom decks and road verges own the pavement and support floor.
      if(damWalks.has(r.id))continue
      const last=r.p[r.p.length-1]
      // Bridge grades were surveyed on the original approaches. Dropping a
      // single anchor to water level changes the entire span over the channel.
      if(banks&&r.bridge){
        // The two short island links ride on the corrected bank of the first
        // Preobrazhensky span. Subtract the deck lift added by both samplers.
        const height=r.id===57016211||r.id===782612212?(x:number,z:number)=>banks(x,z)-.15:
          lockBridges.has(r.id)?(x:number,z:number)=>(lockFloor(x,z)??this.height(x,z))-.15:this.originalHeight
        this.bridges.set(r,this.damCrossings.get(r.id)?.ends??[height(...r.p[0]),height(...last)])
      }
      let sum=0
      const total=r.p.reduce((s,p,i)=>i?s+distance(p,r.p[i-1]):0,0)
      const touched=new Set<Cell>()
      for(let i=1;i<r.p.length;i++){
        const a=r.p[i-1],b=r.p[i],len=distance(a,b)
        if(len<.01)continue
        // Tram slabs share the pavement on mixed road crossings. Support
        // feet on them as on footbridges. Heavy rail has its own floor.
        if(banks&&r.bridge&&!isDrive(r)&&r.type!=='rail'&&!this.waterWalks.has(r)){
          const n=Math.ceil(len/3)
          for(let k=0;k<n;k++){
            const t=(k+.5)/n,x=a[0]+(b[0]-a[0])*t,z=a[1]+(b[1]-a[1])*t
            if(this.near(x,z).water.some(hit=>hit(x,z))){this.waterWalks.add(r);break}
          }
        }
        const edge={a,b,r,start:sum,len,total}
        if(r.trolley||r.w>=5.5&&isDrive(r))lit.push(edge)
        if(r.trolley)wired.push(edge)
        if(r.type==='tram')tracks.push(edge)
        if(r.type==='rail')rails.push(edge)
        this.visitBox(bounds([a,b]),c=>{
          c.edges.push(edge);touched.add(c)
          if(r.bridge&&isDrive(r))(c.guardEdges??=[]).push(edge)
        },Math.max(20,r.w*.6+8));sum+=len
      }
      touched.forEach(c=>c.roads.push(r))
    }
    return {wired,tracks,lit,rails}
  }
  private *build(input:City,capture?:SurveyCapture){
    const {city,buildings,forecourts,campus}=yield* World.prepare(input,capture?.tracks)
    const baked=input.surveyIndex?.geometry
    this.city=city
    this.originalHeight=victoryBanks(city,this.originalHeight)
    this.campus=campus
    // Planning may visit otherwise empty cells. Keep their stable iteration
    // order even when decorative layers arrive later in separate packs.
    if(baked)for(const [i,j] of baked.cells)this.at(i,j)
    this.poliakSpan=hasPoliakSpan(city)
    // Entrances and all later consumers need the same bank elevation as the terrain mesh.
    yield
    const banks=loopCut(city.roads,velycharaBanks(city.roads,bridgeApproaches(city.roads,this.originalHeight)))
    this.damCrossings=indexDamCrossings(city.roads,this.originalHeight)
    this.damCrossingList=[...this.damCrossings.values()]
    this.height=buildHeight(city,metalurhivCut(city.roads,banks),this.damCrossings)
    // Doors, parking and movement must all see the same through routes.
    indexCourtArches(city)
    const steel=city.buildings.find(b=>b.id===steelId)
    if(steel)this.steel=courtArches.get(steel)
    yield
    this.approaches=entrances(baked?baked.entrances.map(i=>city.buildings[i]):city.buildings,this.height)
    this.approachesAt=approachGrid(this.approaches)
    const visit=(ps:Point[],fn:(cell:Cell)=>void,margin=3)=>this.visitBox(bounds(ps),fn,margin)
    // Keep collision data on both sides of seams after the render owner
    // streams out. The deck mesh itself has a single midpoint owner.
    for(const d of city.shore?.piers??[]){
      if(guidePiers.has(d.id))continue
      const [l,t,r,b]=bounds(d.p),owner=this.near((l+r)/2,(t+b)/2)
      ;(owner.decks??=[]).push(d)
      visit(d.p,c=>(c.piers??=[]).push(d))
    }
    for(const site of city.shore?.furniture??[])visit([site.p,...site.tiles??[]],c=>(c.beach??=[]).push(site),4)
    const indexDetail=(d:MapDetail)=>{
      const [l,t,r,b]=bounds(d.p)
      this.near((l+r)/2,(t+b)/2).details.push(d)
      // Include the full gallery and its paved apron on neighbouring pages.
      if(d.portal||platform(d.id)){
        visit(d.p,c=>{c.covers.push(d);c.solids.push(d)},22)
        return
      }
      // A waiting position can be 6 m off centre and the exit up to
      // 10 m longer. Include the footway and its texture gutter.
      if(['kiosk','playground','pitch','shelter','bus_stop','signal','gate','waste_disposal'].includes(d.kind))
        visit(d.p,c=>c.covers.push(d),d.kind==='bus_stop'?20:9)
      // Collision membership survives mesh eviction and crosses page seams.
      if(d.fuel)visit([...d.p,...d.fuel.fixtures.map(f=>f.p)],c=>c.solids.push(d))
      if(liftGates.has(d.id)||d.play||d.court||d.shelterRoof||['fence','wall','kiosk','shelter','bus_stop'].includes(d.kind))
        visit(d.p,c=>c.solids.push(d),d.kind==='kiosk'?7:4)
    }
    yield
    for(const forecourt of forecourts)indexDetail(forecourt.detail)
    // Collision only: the scene draws itself, so these never become kiosks.
    for(const scene of scenes)for(const d of scene.solids??[])visit(d.p,c=>c.solids.push(d),Math.hypot(d.size!.width,d.size!.depth)/2+4)
    for(const item of city.details??[])for(const d of spans(item))indexDetail(d)
    for(const item of this.campus.fences)for(const d of spans(item))indexDetail(d)
    for(let ai=0;ai<city.areas.length;ai++){
      const a=city.areas[ai]
      if((ai&127)===127)yield
      const water=a.type==='water'?shoreline(a):undefined
      if(water)this.basins.set(water,a)
      if(water)waterRings.set(a,water)
      const reached=water&&waterPages(a,water,size)
      visit(a.p,c=>{
        if(reached&&!reached(c.i,c.j))return
        c.areas.push(a)
        if(water)c.water.push(water)
      })
    }
    const corners=baked?.corners
    for(let i=0;i<city.buildings.length;i++){
      if((i&127)===127)yield
      const b=city.buildings[i]
      // Four vertex ordinals retain the exact footprint extrema without
      // duplicating coordinates for every wall in every collision cell.
      let l:number,t:number,r:number,h:number
      if(corners){
        const k=i*4
        l=b.p[corners[k]][0];t=b.p[corners[k+1]][1];r=b.p[corners[k+2]][0];h=b.p[corners[k+3]][1]
      }else{
        [l,t,r,h]=bounds(b.p)
      }
      const owner=this.near((l+r)/2,(t+h)/2)
      const room=interiors.get(b.id)?.(b,this.height)
      if(room){this.rooms.set(b,room);this.roomList.push(room)}
      owner.buildings.push(b)
      this.owners.set(b,key(owner.i,owner.j))
      for(let ci=Math.floor((l-3)/size);ci<=(r+3)/size;ci++)
        for(let cj=Math.floor((t-3)/size);cj<=(h+3)/size;cj++)
          this.at(ci,cj).walls.push(b)
      for(let ci=Math.floor((l-casterMargin)/size);ci<=(r+casterMargin)/size;ci++)
        for(let cj=Math.floor((t-casterMargin)/size);cj<=(h+casterMargin)/size;cj++)
          this.at(ci,cj).casters.push(b)
    }
    // Preserve OSM identity separately. Decode estimated crowns only when
    // their owning page streams, not during initial city deserialization.
    // A soil patch reaches up to 2.4 m beyond its centre. Include the
    // texture gutter as well. Plants themselves use one midpoint owner.
    yield
    for(const p of city.trees?.gardens??[])visit([[p[0],p[1]]],c=>(c.gardens??=[]).push(p),4)
    for(const p of city.trees?.low??[])(this.near(p[0],p[1]).low??=[]).push(p)
    for(const [i,j,encoded] of city.trees?.pages??[])this.at(i,j).crowns=encoded
    for(const [i,j,encoded] of city.lots??[])this.at(i,j).lots=encoded
    for(const [i,j,encoded] of city.trees?.woodland??[])this.at(i,j).woodland=encoded
    // A row may cross several cells. Index the line with a gutter, then
    // each page owns only the inferred stems inside its half-open bounds.
    for(const row of city.trees?.rows??[])visit(row.p,c=>(c.treeRows??=[]).push(row),5)
    for(const [x,z] of city.trees?.recovered??[])this.recoveredTrees.add(x+','+z)
    yield
    for(const [x,z,form,id,h] of city.trees?.nodes??[])this.treeNodes.set(x+','+z,[form,id,h])
    for(const o of city.items)this.near(...o.p).items.push(o)
    const {wired,tracks,lit,rails}=yield* this.indexRoads(city,banks)
    // Check access after indexing every road, then share grip across the lot's cell seams.
    yield
    for(const lot of pavedParking(this))visit(lot.p,c=>(c.pavedLots??=[]).push(lot))
    seatVelycharaDeck(this.bridges,this.height)
    joinCableBridgeDeck(this.bridges)
    this.riverBridges=indexBridges(this.bridges)
    // River, dam and the three modern spans own their decks and floors.
    if(baked){
      // Footway stairs and railway ramps can raise the original abutments.
      for(const [i,ends] of baked.bridges)this.bridges.set(city.roads[i],ends)
      for(const [i,deck] of baked.decks)this.deckProfiles.set(city.roads[i],deck)
      for(const [i,ramp] of baked.rail)this.railApproaches.set(city.roads[i],ramp)
    }else{
      this.deckProfiles=yield* liftRoadOverpasses(city.roads,this.bridges,this.height,r=>
        this.riverBridges.has(r.id)||this.damCrossings.has(r.id)||modernBridgeIds.has(r.id)||onPoliakSpan(r)||r.name===damName)
      yield
      this.railApproaches=liftRailOverpasses(city.roads,this.bridges,this.height,this.ground)
    }
    for(const e of rails)if(e.r.bridge||this.railApproaches.has(e.r))
      visit([e.a,e.b],c=>(c.railEdges??=[]).push(e),e.r.w/2+5)
    this.forebayFloor=buildForebayFloor(this.damCrossings)
    yield
    if(baked){
      if(baked.bulbRanks)this.wiredEdges=wired
      restoreWires(wired,baked.wires)
    }
    else connectWires(wired)
    // Project after all roads are indexed. Terrain textures have a one metre
    // gutter, and a single crossing can affect both sides of a tile boundary.
    for(const o of city.items)if(o.type==='crossing'){
      const {edge,d,q}=this.street(...o.p,false,true)
      if(!edge||edge.r.bridge||d>edge.r.w*.6)continue
      const c=crossing(o,q,edge,this.near(...o.p).edges)
      visit([q],cell=>cell.crossings.push(c),c.half*1.25+7)
    }
    // Reserve stop footprints after the road and crossing indices are complete.
    // Existing surveyed structures retain priority over inferred placements.
    if(city.buildings.some(b=>b.id===428980449))for(const rail of railings)indexDetail(rail)
    for(const rail of sobornyiRails(city))for(const r of spans(rail))indexDetail(r)
    for(const r of passages)indexDetail(r)
    const stops=city.items.filter(n=>n.type==='bus_stop')
    for(const node of stops){
      const stop=planStop(this,node,stops)
      if(!stop)continue
      indexDetail(stop)
      if(latticeStop(stop.id)){
        // Approximate the photographed rear fence but leave the mapped
        // path (way 1351216792) open where it crosses the line.
        const at=frame(stop)
        for(const [start,end] of [[-18,4],[8,21]])
          indexDetail({id:'lastivka/'+start,kind:'fence',fenceType:'corrugated',height:1.78,p:[at(start,-8),at(end,-8)]})
      }
    }
    // These roofs have their own measured footprint. Index them after stop
    // planning so their posts cannot relocate existing signs or aprons.
    for(const roof of shelterRoofs)indexDetail(roof)
    // Anchor the vehicle once, but retain its collider across seams and tile eviction.
    const academy=!baked&&buildings.find(b=>b.id===academy226)
    const plaza=academy&&academyApronExcludesCar(academy)
    yield
    let parkedIdx=0
    for(const car of baked?.parked??parkingCandidates(this)){
      if((parkedIdx++&127)===127)yield
      if(plaza&&plaza(car.x,car.z))continue
      capture?.parked.push(car)
      visit([[car.x,car.z]],c=>c.parked.push(car),5)
    }
    yield
    yield* this.indexStorefronts(city)
    // Shop spans and parked car collisions must already be known. A drawn
    // approach belongs to every page it crosses, even without its building.
    const {plans,walkPlans}=baked?restoreDoors(city.buildings,baked.doors):yield* planDoors(this)
    this.doors=plans
    this.walkPlans=walkPlans
    for(const doors of walkPlans.values())for(const d of doors){
      if(d.to)visit([d.p,d.to],cell=>cell.walks.push(d))
    }
    // Plot the short rails after all entrance routes are fixed. Only
    // their final segments belong in the spatial collision index.
    yield
    if(baked)for(let gi=0;gi<baked.gardens.length;gi++){
      if((gi&127)===127)yield
      indexDetail(baked.gardens[gi])
    }
    else yield* gardenRails(this,d=>{capture?.gardens.push(d);indexDetail(d)})
    // Mapped and inferred entrances both take priority over end-wall finishes.
    yield
    indexAlleyEnds(this)
    // Pole positions depend on finished entry walks and parked cars.
    yield
    if(baked){
      for(const [i,j,ties] of baked.trams)this.at(i,j).tramTies=ties
      for(let bi=0;bi<baked.bulbs.length;bi++){
        if((bi&127)===127)yield
        placeBulb(this,baked.bulbs[bi])
      }
    }else{
      yield* planSupports(this,wired)
      yield
      linkTrams(this,tracks)
      yield
      yield* indexBulbs(this,lit,capture?.bulbs)
    }
    // Sample after all paths and buildings are indexed. Nearby tiles keep
    // collision proxies when the owner of the visible boulder streams out.
    // The talus edge probe reaches four metres into the adjacent tile.
    for(const p of city.rockShelves??[])visit(p,c=>(c.rockShelves??=[]).push(p),4)
    const blocks:Boulder[]=[]
    for(let si=0;si<(city.river?.stone?.length??0);si++){
      if((si&7)===7)yield
      const [i,j,mask]=city.river!.stone![si]
      const cell=this.at(i,j)
      cell.stone=typeof mask==='number'?new Uint8Array(1089).fill(mask):Uint8Array.from(atob(mask),c=>c.charCodeAt(0))
      talus(this,cell,random(key(i,j)),stone=>{
        ;(cell.rocks??=[]).push(stone)
        if(stone.height>.44)blocks.push(stone)
      })
    }
    // Permanent rock silhouettes and collision share one plan beyond tile eviction.
    if(city.river?.stone?.length)riverGranite(this,s=>{
      this.formations.push(s)
      blocks.push(s)
    })
    for(const s of blocks)visit([[s.x,s.z]],cell=>(cell.boulders??=[]).push(s),s.r+2)
    // Additional posts must respect completed walks, parking and stop shelters.
    yield
    if(city.signals)this.signals=new SignalNetwork(this,indexDetail)
    // Counters have last choice of space after every fixed street obstacle.
    yield
    if(baked)baked.counters.forEach(indexDetail)
    else terraceCounters(this,d=>{capture?.counters.push(d);indexDetail(d)})
    // Only rendering pages see the external strip. Keep clipped collision
    // walls, door indexes, destinations and traffic on the playable side.
    yield
    if(city.scenery){
      const outlines=new Map(city.scenery.outlines)
      for(let bi=0;bi<city.buildings.length;bi++){
        if((bi&127)===127)yield
        const b=city.buildings[bi]
        const p=outlines.get(b.id)
        if(!p)continue
        const [l,t,r,h]=bounds(b.p)
        const owner=this.near((l+r)/2,(t+h)/2)
        const index=owner.buildings.indexOf(b)
        if(index<0)continue
        owner.buildings[index]={...b,p}
        transferFronts(b,owner.buildings[index])
      }
      for(let bi=0;bi<city.scenery.buildings.length;bi++){
        if((bi&127)===127)yield
        const b=city.scenery.buildings[bi]
        const [l,t,r,h]=bounds(b.p)
        this.near((l+r)/2,(t+h)/2).buildings.push(b)
      }
      // Ground paint reads roads. Edges would also advertise these segments
      // to route selection and allow a car to spawn outside the map.
      for(const [i,j,code] of city.scenery.crowns)this.at(i,j).outerCrowns=code
      for(let ri=0;ri<city.scenery.roads.length;ri++){
        if((ri&127)===127)yield
        const r=city.scenery.roads[ri]
        const total=r.p.reduce((s,p,i)=>i?s+distance(p,r.p[i-1]):0,0)
        const touched=new Set<Cell>()
        let start=0
        for(let i=1;i<r.p.length;i++){
          const a=r.p[i-1],b=r.p[i],len=distance(a,b)
          if(len<.01)continue
          const edge={a,b,r,len,total,start}
          visit([a,b],c=>{(c.outerEdges??=[]).push(edge);touched.add(c)},Math.max(20,r.w*.6+8))
          start+=len
        }
        for(const c of touched)c.roads.push(r)
      }
    }
    // Most cells only use a few entries per list. After the last insertion,
    // discard spare capacity from push without sharing mutable arrays.
    if(baked){
      let index=0
      for(const cell of this.cells.values()){
        if(++index%256===0)yield
        compactCell(cell)
      }
    }
    // On baked city payloads, shallow-copy this.city without mutating caller
    // input so dead one-shot payload sections can be garbage-collected after
    // World.build(). Unbaked surveys (tests rebuilding World from w.city) stay intact.
    if(baked)this.city={
      ...this.city,
      scenery:undefined,
      signals:undefined,
      lots:undefined,
      ...(this.city.river?{river:{levels:this.city.river.levels,pages:[],stone:[]}}:{}),
      ...(this.city.surveyIndex?{surveyIndex:{
        tracks:[],
        campus:this.city.surveyIndex.campus,
        hosts:[],
        geometry:{
          cells:[],corners:[],entrances:[],doors:[],parked:[],gardens:[],
          avenue:baked.avenue,counters:[],bridges:[],decks:[],rail:[],
          wires:{pairs:[],joints:baked.wires.joints,edges:[]},
          trams:[],
          bulbs:this.city.regions?baked.bulbs:[],
          bulbRanks:this.city.regions?baked.bulbRanks:undefined,
        }
      }}:{})
    }
    return wired
  }
  at(i:number,j:number):Cell {
    const ii=i+128,jj=j+128
    if(((ii|jj)&~255)===0){
      const slot=(ii<<8)|jj
      let c=this.cellGrid[slot]
      if(!c){
        c={i,j,casters:[],water:[],walks:[],parked:[],crossings:[],details:[],covers:[],solids:[],buildings:[],walls:[],roads:[],edges:[],areas:[],items:[]}
        this.cellGrid[slot]=c
        this.cells.set(key(i,j),c)
      }
      return c
    }
    const k=key(i,j)
    let c=this.cells.get(k)
    if(!c){c={i,j,casters:[],water:[],walks:[],parked:[],crossings:[],details:[],covers:[],solids:[],buildings:[],walls:[],roads:[],edges:[],areas:[],items:[]};this.cells.set(k,c)}
    return c
  }
  near(x:number,z:number){
    const i=Math.floor(x/size),j=Math.floor(z/size)
    const ii=i+128,jj=j+128
    if(((ii|jj)&~255)===0){
      const c=this.cellGrid[(ii<<8)|jj]
      if(c)return c
    }
    return this.at(i,j)
  }
  height!:(x:number,z:number)=>number
  private originalHeight=(x:number,z:number)=>{
    const {x:x0,z:z0,step,nx,nz,h}=this.city.terrain
    const u=clamp((x-x0)/step,0,nx-1.00001),v=clamp((z-z0)/step,0,nz-1.00001)
    const i=u|0,j=v|0,k=i+j*nx,fx=u-i,fz=v-j
    return grounds(x,z,damLevel(x,z,(h[k]*(1-fx)+h[k+1]*fx)*(1-fz)+(h[k+nx]*(1-fx)+h[k+nx+1]*fx)*fz))
  }
  // Water and yards beside the dam ask about its roads all the time. A 16 m
  // square whose centre is over 60 m from every run cannot touch a deck.
  private damSquares=new Map<number,boolean>()
  private farFromDam(x:number,z:number){
    const i=Math.floor(x/16),j=Math.floor(z/16),k=key(i,j)
    let far=this.damSquares.get(k)
    if(far===undefined){
      const p:Point=[i*16+8,j*16+8]
      far=this.damCrossingList.every(run=>run.road.p.every((a,n)=>!n||distance(p,nearest(...p,run.road.p[n-1],a))>60))
      this.damSquares.set(k,far)
    }
    return far
  }
  damCrossingAt(x:number,z:number,shoulder=2){
    const runs=this.damCrossingList
    if(!runs.length||x< -2130||x> -1370||z< -2460||z> -1320)return
    if(this.farFromDam(x,z))return
    let best:RiverBridge|undefined,dist=Infinity
    for(let i=0;i<runs.length;i++){
      const run=runs[i],{s,t}=run.locate(x,z),side=Math.abs(t)
      if(run.containsStation(s)&&side<run.profile.half+shoulder&&side<dist){best=run;dist=side}
    }
    return best
  }
  crossingAt(x:number,z:number,cell?:Cell){
    const dam=this.damCrossingAt(x,z)
    if(dam)return dam
    if(x> -1450)return
    const edges=sortEdges(cell??this.near(x,z)).bridges
    for(let i=0;i<edges.length;i++){
      const run=this.riverBridges.get(edges[i].r.id)
      if(run)return run
    }
  }
  deck(e:Edge,t:number){
    const profile=this.deckProfiles.get(e.r)
    if(profile)return profileHeight(profile,e.start+e.len*t)
    const [a,b]=this.bridges.get(e.r)!
    return a+(b-a)*(e.start+e.len*t)/e.total
  }
  railHeight(e:Edge,t:number){
    const x=e.a[0]+(e.b[0]-e.a[0])*t,z=e.a[1]+(e.b[1]-e.a[1])*t
    const span=this.riverBridges.get(e.r.id)
    if(span&&e.r.type==='rail'){
      const s=span.locate(x,z).s,top=span.railTop(s)
      const d=e.start+e.len*t
      for(const end of [0,1]){
        const point=end?e.r.p.at(-1)!:e.r.p[0]
        const station=span.locate(...point).s,tail=Math.max(-station,station-span.length)
        const fromBank=end?e.total-d:d
        if(tail>1.5&&fromBank<tail){
          const u=1-fromBank/tail
          return top+(this.height(...point)-top)*u*u*(3-2*u)
        }
      }
      return top
    }
    if(e.r.bridge)return Math.max(this.height(x,z),this.deck(e,t)+.14)
    return railElevation(this.railApproaches.get(e.r),this.height,e,t)
  }
  ground=(x:number,z:number,previous?:number,driving=false)=>{
    if(!driving){
      const rooms=this.roomList
      for(let i=0;i<rooms.length;i++){
        const floor=rooms[i].floor(x,z,previous)
        if(floor!==undefined)return floor
      }
    }
    let y=stairGrade(x,z,this.height(x,z),this.height)
    y=parkGround(x,z,y,this.height)
    y=plazaGround(x,z,y,this.height)
    y=dkGrade(x,z,this.height,y)
    y=palaceGrade(x,z,this.height,y)
    y=councilGround(x,z,y,this.height)
    y=arcadeGround(x,z,y,this.height)
    y=mayakGround(x,z,y,this.height)
    y=islandFloor(x,z,y,this.height)
    y=metalYardGround(x,z,y,this.height)
    if(!driving)y=arenaFloor(x,z,y,previous)
    if(this.steel)y=steelGround(this.steel,x,z,y,this.height)
    const apps=this.approachesAt(x,z,0)
    for(let i=0;i<apps.length;i++)y=apps[i].ground(x,z,y)
    // A nearest-point radius makes a rounded cap several metres beyond a deck.
    // Blend at the actual abutment, keeping the centre of the deck full height.
    if(x>2730&&x<3190&&z>1640&&z<2020)y=damGround(x,z,y,previous)
    if(this.poliakSpan){
      const bridge=spanFloor(x,z,y)
      if(bridge!==undefined)return bridge
    }
    const cell=this.near(x,z)
    if(x>0&&x<133&&z> -1006&&z< -868){
      for(const b of cell.walls)if(b.id===roundHouseId)y+=galleryRise(b.p,x,z)
    }
    const rails=cell.railEdges
    if(rails&&previous!==undefined)y=Math.max(y,railFloor(this,rails,x,z,previous))
    const crossing=this.crossingAt(x,z,cell)
    // Under the viaduct a walker keeps to the quay. From above the deck wins.
    const quay=lockFloor(x,z)
    if(quay!==undefined&&(!crossing||previous!==undefined&&previous<quay+underDeck))return quay
    const floor=crossing?.floor(x,z,previous),joint=this.forebayFloor?.(x,z)
    if(floor!==undefined||joint!==undefined)return Math.max(y,floor??-Infinity,joint??-Infinity)
    const base=y,edges=sortEdges(cell).bridges
    for(let i=0;i<edges.length;i++){
      const e=edges[i]
      if(onPoliakSpan(e.r)||(crossing&&this.riverBridges.has(e.r.id))||e.r.name===damName||e.len<=0)continue
      const stairs=this.deckProfiles.get(e.r)?.stairs
      if(stairs){
        if(driving)continue
        const flights=stairs.flights
        for(let fi=0;fi<flights.length;fi++){
          const step=stairFloor(flights[fi],x,z)
          if(step!==undefined&&(previous===undefined||previous>=step-underDeck))return Math.max(y,step)
        }
      }else if(!isDrive(e.r)&&!this.waterWalks.has(e.r))continue
      const dx=x-e.a[0],dz=z-e.a[1],u=(e.b[0]-e.a[0])/e.len,v=(e.b[1]-e.a[1])/e.len
      const along=dx*u+dz*v,side=Math.abs(dx*v-dz*u)
      const inset=stairs?.inset
      const outside=Math.max(0,-along+(inset?.[0]??0)-(stairs?.end===0&&e.start===0?1.8:0),
        along-e.len+(inset?.[1]??0)-((inset||stairs?.end===1)&&e.start+e.len===e.total?1.8:0),side-e.r.w/2-1.65)
      if(outside>=(stairs?.2:2.5))continue
      // A walking deck can cross a road far below it. Keep the footway
      // over open water when it is the only surface supporting the player.
      if(driving&&this.waterWalks.has(e.r)){
        const water=cell.water
        let inWater=false
        for(let k=0;k<water.length;k++)if(water[k](x,z)){inWater=true;break}
        if(!inWater)continue
        let onDriveBridge=false
        for(let k=0;k<edges.length;k++){
          const o=edges[k]
          if(isDrive(o.r)){
            const lim=o.r.w/2+1.5
            if(distSegSq(x,z,o.a,o.b)<lim*lim){onDriveBridge=true;break}
          }
        }
        if(onDriveBridge)continue
      }
      const t=outside/2.5,weight=1-t*t*(3-2*t)
      const deck=this.deck(e,clamp(along/e.len,0,1))+.15
      // An actor moving below a raised deck keeps the street level. Without
      // a previous height (placement, probes) the top surface still wins.
      if(previous!==undefined&&previous<deck-underDeck)continue
      // A dry bank outside the guard rail has no deck to support a car.
      // Keep the longitudinal ramp and every opening at a junction.
      if(driving&&previous!==undefined&&previous<=base+.6&&deck>base&&along>=0&&along<=e.len&&
        side>e.r.w/2+1.65&&isDrive(e.r)&&!modernBridgeIds.has(e.r.id)){
        const width=guardedShoulder(this,e,along,dz*u-dx*v)
        if(width&&side>e.r.w/2+width)continue
      }
      const surface=base+(deck-base)*weight
      // A steep bank can rise inside the under-deck margin in one stride.
      // Only step onto a road within walking reach, including its blended edge.
      if(!driving&&previous!==undefined&&surface>previous+.6&&isDrive(e.r))continue
      y=Math.max(y,surface)
    }
    const piers=cell.piers
    if(piers){
      for(let i=0;i<piers.length;i++)if(inside(x,z,piers[i].p))return pierY(piers[i],y)
      if(x>-825&&x< -816&&z>1381&&z<1389&&inside(x,z,landingApron)){
        for(let i=0;i<piers.length;i++)if(piers[i].id===landingID)return Math.max(y,apronHeight(x,z))
      }
    }
    return y
  }
  pierAt(x:number,z:number){
    const piers=this.near(x,z).piers
    if(!piers)return undefined
    for(let i=0;i<piers.length;i++)if(inside(x,z,piers[i].p))return piers[i]
    return undefined
  }
  // Does the segment a→b cross a carriageway or track (its centreline or
  // the paved half-width either side)?
  crossesRoad(a:Point,b:Point,drivableOnly=false){
    const edges=new Set([...this.near(a[0],a[1]).edges,...this.near(b[0],b[1]).edges])
    for(const e of edges){
      if(!isDrive(e.r)&&!isRail(e.r))continue
      if(drivableOnly&&(e.r.bridge||isRail(e.r)))continue
      const half=e.r.w/2
      if(segmentsCross(a,b,e.a,e.b)||distSegSq(b[0],b[1],e.a,e.b)<half*half)return true
    }
    return false
  }
  street(x:number,z:number,named=false,drive=false){
    let best:Edge|undefined,d2=Infinity,qx=x,qz=z
    const cell=this.near(x,z),edges=drive?sortEdges(cell).drives:cell.edges
    for(let i=0;i<edges.length;i++){
      const e=edges[i]
      if(named&&!e.r.name)continue
      const ax=e.a[0],az=e.a[1],dx=e.b[0]-ax,dz=e.b[1]-az
      const u=clamp(((x-ax)*dx+(z-az)*dz)/(dx*dx+dz*dz||1),0,1)
      const px=ax+dx*u,pz=az+dz*u,ox=px-x,oz=pz-z,dd2=ox*ox+oz*oz
      if(dd2<d2){best=e;d2=dd2;qx=px;qz=pz}
    }
    return {edge:best,d:d2<Infinity?Math.sqrt(d2):Infinity,q:[qx,qz] as Point,cell}
  }
  pierStep(x:number,z:number){
    const c=this.near(x,z),piers=c.piers
    if(!piers)return false
    for(let i=0;i<piers.length;i++)if(inside(x,z,piers[i].p))return true
    // Some surveyed ends touch land at only one corner. Permit the
    // pedestrian's foot to span a gap of at most 16 cm, and only when
    // there is actual land directly opposite the nearest deck edge.
    const water=c.water
    for(let pi=0;pi<piers.length;pi++){
      const d=piers[pi]
      if(d.id===landingID)continue
      const pts=d.p
      for(let i=0;i<pts.length;i++){
        const a0=pts[i],b0=pts[(i+1)%pts.length]
        const ax=a0[0],az=a0[1],ex=b0[0]-ax,ez=b0[1]-az
        const t=clamp(((x-ax)*ex+(z-az)*ez)/(ex*ex+ez*ez||1),0,1)
        const u=ax+ex*t,v=az+ez*t,dx=x-u,dz=z-v,r2=dx*dx+dz*dz
        if(r2>.0256||r2<1e-18)continue
        const r=Math.sqrt(r2),a=u+dx*.16/r,b=v+dz*.16/r
        let inWater=false
        for(let k=0;k<water.length;k++)if(water[k](a,b)){inWater=true;break}
        if(!inWater)return true
      }
    }
    return false
  }
  // `level` is the actor's own height: a deck far above keeps nobody dry.
  wet(x:number,z:number,level?:number) {
    const c=this.near(x,z),water=c.water
    let hit
    for(let i=0;i<water.length;i++)if(water[i](x,z)){hit=water[i];break}
    if(!hit||lockFloor(x,z)!==undefined)return false
    if(this.crossingAt(x,z,c)?.floor(x,z,level)!==undefined||this.forebayFloor?.(x,z)!==undefined)return false
    const edges=sortEdges(c).bridges
    // On the graded stream a deck ramp can reach beyond the slab. Do not
    // start a swim several metres up while the ramp still supports the feet.
    if(level!==undefined&&edges.length&&this.basins.get(hit)?.gradedChannel){
      const waterY=this.height(x,z)
      if(level>waterY&&this.ground(x,z,level)>waterY)return false
    }
    for(let i=0;i<edges.length;i++){
      const e=edges[i]
      if(!this.riverBridges.has(e.r.id)){
        const lim=e.r.w/2+1.5
        if(distSegSq(x,z,e.a,e.b)>=lim*lim)continue
        if(level===undefined)return false
        const t=((x-e.a[0])*(e.b[0]-e.a[0])+(z-e.a[1])*(e.b[1]-e.a[1]))/(e.len*e.len||1)
        if(level>=this.deck(e,clamp(t,0,1))+.15-underDeck)return false
      }
    }
    return true
  }
  // The survey lifts some river edges up to a few metres above the pool. They
  // still belong to the river when its outline meets the level elsewhere.
  // Fountains and yard pools are small and stay solid.
  riverside(x:number,z:number){
    const levels=this.city.river?.levels,y=this.height(x,z)
    // A surveyed tributary can rise above the lower pool along its course.
    const nearPool=levels?.some(l=>y>l-.45&&y<l+4)
    return this.near(x,z).water.some(hit=>{
      if(!hit(x,z))return false
      const basin=this.basins.get(hit)
      if(basin?.gradedChannel)return true
      if(!nearPool||!levels)return false
      let river=this.rivers.get(hit)
      if(river===undefined){
        const p=basin?.p??[]
        const wide=(i:0|1)=>p.reduce((m,q)=>Math.max(m,q[i]),-Infinity)-p.reduce((m,q)=>Math.min(m,q[i]),Infinity)
        river=Math.max(wide(0),wide(1))>80&&p.some(q=>levels.some(l=>Math.abs(this.height(q[0],q[1])-l)<=.45))
        this.rivers.set(hit,river)
      }
      return river
    })
  }
  // The viaduct passes above the old lock. Traffic there ignores its railings.
  private onDeckOver(x:number,z:number,level?:number){
    const run=this.damCrossingAt(x,z,0)
    return !!run&&(level===undefined||level>run.top(run.locate(x,z).s)-underDeck)
  }
  private wallIndex(cell:Cell){
    const walls=cell.walls,count=walls.length
    const cached=cell[wallIndexSym]
    if(cached&&cached.count===count&&cached.epoch===this.wallEpoch)return cached
    let totalVerts=0
    for(let n=0;n<count;n++)totalVerts+=walls[n].p.length
    const boxes=new Float64Array(count*4)
    const verts=new Float64Array(totalVerts*2)
    const offsets=new Int32Array(count+1)
    let special:Uint8Array|null=null
    let v=0
    for(let n=0,k=0;n<count;n++,k+=4){
      const w=walls[n],p=w.p
      let flag=0
      if(w.id===palaceId)flag|=1
      else if(w.id===aristokratId)flag|=2
      else if(w.id===roundHouseId)flag|=4
      if(courtArches.has(w))flag|=8
      if(this.rooms.has(w))flag|=16
      if(flag){
        if(!special)special=new Uint8Array(count)
        special[n]=flag
      }
      offsets[n]=v
      let a=Infinity,b=Infinity,c=-Infinity,d=-Infinity
      for(let i=0;i<p.length;i++){
        const x=p[i][0],z=p[i][1]
        verts[v++]=x;verts[v++]=z
        if(x<a)a=x;if(z<b)b=z;if(x>c)c=x;if(z>d)d=z
      }
      boxes[k]=a;boxes[k+1]=b;boxes[k+2]=c;boxes[k+3]=d
    }
    offsets[count]=v
    const idx:WallIndex={count,epoch:this.wallEpoch,boxes,verts,offsets,special}
    cell[wallIndexSym]=idx
    return idx
  }
  private fences(cell:Cell){
    let boxes=cell[fenceBoxesSym]
    if(!boxes||boxes.length!==cell.solids.length*4)cell[fenceBoxesSym]=boxes=barrierBoxes(cell.solids)
    return boxes
  }
  // `level` is the moving body's own height for deck rails, so a street
  // under a raised deck stays open. Camera rays pass it as cameraY.
  // Estimated yard fences stop bodies. A surveyed crown may hang over one.
  // With `climb`, fences a walker can get over do not count as walls.
  wall(x:number,z:number,radius:number,cameraY?:number,actor=false,level=cameraY,fences=true,climb?:Climb,lazyY?:number,lazyDrive=false) {
    const cityBounds=this.city.bounds
    if(x<cityBounds[0]+1||x>cityBounds[2]-1||z<cityBounds[1]+1||z>cityBounds[3]-1)return true
    if(planterBlocked(x,z,radius)||metalYardBlocked(x,z,radius))return true
    let lvl=level
    if((actor||cameraY!==undefined)&&lockBlocked(x,z,radius)){
      if(lvl===undefined&&lazyY!==undefined)lvl=this.ground(x,z,lazyY,lazyDrive)
      if(!this.onDeckOver(x,z,lvl))return true
    }
    if(actor||cameraY!==undefined){
      const bed=collegePlanterAt(x,z,radius)
      if(bed&&(cameraY===undefined||cameraY<this.height(bed.p[0],bed.p[1])+bed.height))return true
    }
    const apps=this.approachesAt(x,z,radius)
    for(let i=0;i<apps.length;i++)if(apps[i].blocked(x,z,radius))return true
    const cell=this.near(x,z)
    // Only moving bodies and camera rays use deck rails. Ground placement
    // buffers for trees and scenery can safely overlap an elevated shoulder.
    if(cell.railEdges&&(lvl!==undefined||lazyY!==undefined)&&railBlocked(this,cell.railEdges,x,z,radius,lvl,actor,lazyY,lazyDrive))return true
    if((actor||cameraY!==undefined)&&cell.guardEdges&&guardBlocked(this,cell.guardEdges,x,z,radius,lvl,lazyY,lazyDrive))return true
    const boulders=cell.boulders
    if(boulders)for(let i=0;i<boulders.length;i++){
      const s=boulders[i],dx=s.x-x,dz=s.z-z,lim=s.r*.76+radius
      if(lim>0&&dx*dx+dz*dz<lim*lim&&(cameraY??s.y)<s.y+s.height+.1)return true
    }
    const beach=cell.beach
    if(beach)for(let i=0;i<beach.length;i++)if(beachObstacle(beach[i],x,z,radius))return true
    const piers=cell.piers
    if(piers){
      let landing:Pier|undefined
      for(let i=0;i<piers.length;i++)if(piers[i].id===landingID){landing=piers[i];break}
      if(landing){
        const mLim=1.29+radius,mdx=x-marker[0],mdz=z-marker[1]
        if(mLim>0&&mdx*mdx+mdz*mdz<mLim*mLim)return true
        const lLim=.12+radius,lLim2=lLim>0?lLim*lLim:-1
        for(let i=0;i<edgeLamps.length;i++){
          const p=edgeLamps[i],dx=x-p[0],dz=z-p[1]
          if(dx*dx+dz*dz<lLim2)return true
        }
        const moLim=.24+radius,moLim2=moLim>0?moLim*moLim:-1
        for(let i=0;i<moorings.length;i++){
          const p=moorings[i],dx=x-p[0],dz=z-p[1]
          if(dx*dx+dz*dz<moLim2)return true
        }
        const points=landing.p,eLim=.29+radius,eLim2=eLim>0?eLim*eLim:-1
        for(let i=0;i<points.length;i++){
          const a=points[i],b=points[(i+1)%points.length]
          if(!landingGap(a,b)&&distSegSq(x,z,a,b)<eLim2)return true
        }
      }
    }
    // Supports share the approach halo. Collision must outlive its
    // visible facade and stay identical on both sides of a tile seam.
    const walks=cell.walks
    if(walks.length){
      const pLim=radius+.052,pLim2=pLim>0?pLim*pLim:-1
      const rLim=radius+.029,rLim2=rLim>0?rLim*rLim:-1
      for(let i=0;i<walks.length;i++){
        const d=walks[i],posts=d.posts
        if(posts)for(let j=0;j<posts.length;j++){
          const p=posts[j],dx=x-p[0],dz=z-p[1]
          if(dx*dx+dz*dz<pLim2)return true
        }
        const rails=d.rails
        if(rails)for(let j=0;j<rails.length;j++){
          const rail=rails[j]
          if(distSegSq(x,z,rail[0],rail[1])<rLim2)return true
        }
      }
    }
    const parked=cell.parked
    for(let i=0;i<parked.length;i++){
      const car=parked[i]
      if(carBlocked(car,x,z,radius)&&!isReleased(car.x,car.z))return true
    }
    const solids=cell.solids
    if(solids.length){
      const fences=this.fences(cell)
      for(let n=0,k=0;n<solids.length;n++,k+=4){
        if(x<fences[k]-radius||z<fences[k+1]-radius||x>fences[k+2]+radius||z>fences[k+3]+radius)continue
        if(detailBlocked(solids[n],x,z,radius,climb?.play)&&(!(actor||cameraY!==undefined)||panelAt(solids[n],x,z,radius)!==null)&&!(climb&&climbs(climb,barrierHeight(solids[n]))))return true
      }
    }
    if(fences&&cell.lots&&lotBlocked(cell,x,z,radius,climb))return true
    const walls=cell.walls
    if(walls.length){
      const {boxes,verts,offsets,special}=this.wallIndex(cell),r2=radius>0?radius*radius:-1
      for(let n=0,k=0;n<walls.length;n++,k+=4){
        const flag=special?special[n]:0
        if(flag){
          const w=walls[n]
          if((flag&1)&&palaceDoor(x,z,radius))return true
          // The pavilion's passage and open colonnade stay walkable.
          if(flag&2){if(aristokratBlocked(w.p,x,z,radius))return true;continue}
          if((flag&4)&&(cameraY===undefined||cameraY<this.height(x,z)+3)&&inGallery(w.p,x,z,radius))continue
          if(flag&8){
            const arch=courtArches.get(w)!
            if(arch.grand&&steelBlocked(arch,x,z,radius))return true
            if(inCourtArch(arch,x,z,radius,this.height,cameraY))continue
            const group=rows.get(w)
            if(group){
              let inRow=false
              for(let g=1;g<group.length;g++)if(inCourtArch(group[g],x,z,radius,this.height,cameraY)){inRow=true;break}
              if(inRow)continue
            }
          }
        }
        // Outside the grown footprint bounds neither the polygon nor an edge can hit.
        if(x<boxes[k]-radius||z<boxes[k+1]-radius||x>boxes[k+2]+radius||z>boxes[k+3]+radius)continue
        if((flag&16)&&(actor||cameraY!==undefined)){
          if(lvl===undefined&&lazyY!==undefined)lvl=this.ground(x,z,lazyY,lazyDrive)
          const blocked=this.rooms.get(walls[n])?.blocked(x,z,radius,lvl)
          if(blocked!==undefined){
            if(blocked)return true
            continue
          }
        }
        const start=offsets[n],end=offsets[n+1]
        let yes=false
        for(let vi=start,vj=end-2;vi<end;vj=vi,vi+=2){
          const ax=verts[vi],az=verts[vi+1],bx=verts[vj],bz=verts[vj+1]
          if((az>z)!==(bz>z)&&x<ax+(bx-ax)*(z-az)/(bz-az))yes=!yes
        }
        if(yes)return true
        if(r2>0){
          for(let vi=start,vj=end-2;vi<end;vj=vi,vi+=2){
            const ax=verts[vi],az=verts[vi+1],bx=verts[vj],bz=verts[vj+1]
            if(x<(ax<bx?ax:bx)-radius||x>(ax>bx?ax:bx)+radius||z<(az<bz?az:bz)-radius||z>(az>bz?az:bz)+radius)continue
            const dx=bx-ax,dz=bz-az
            let u=((x-ax)*dx+(z-az)*dz)/(dx*dx+dz*dz||1)
            if(u<0)u=0;else if(u>1)u=1
            const ox=x-ax-dx*u,oz=z-az-dz*u
            if(ox*ox+oz*oz<r2)return true
          }
        }
      }
    }
    return false
  }
}


// Preserve the original records and their order across overlapping cells.
function compactCell(c:Cell){
  if(c.casters.length)c.casters=c.casters.slice()
  if(c.water.length)c.water=c.water.slice()
  if(c.walks.length)c.walks=c.walks.slice()
  if(c.parked.length)c.parked=c.parked.slice()
  if(c.crossings.length)c.crossings=c.crossings.slice()
  if(c.details.length)c.details=c.details.slice()
  if(c.covers.length)c.covers=c.covers.slice()
  if(c.solids.length)c.solids=c.solids.slice()
  if(c.buildings.length)c.buildings=c.buildings.slice()
  if(c.walls.length)c.walls=c.walls.slice()
  if(c.roads.length)c.roads=c.roads.slice()
  if(c.edges.length)c.edges=c.edges.slice()
  if(c.areas.length)c.areas=c.areas.slice()
  if(c.items.length)c.items=c.items.slice()
}
