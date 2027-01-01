// Address and project matches, with individual records in qa/seen/kosmos-housing.json.
// Keep the mapped storeys, doors and slab geometry. No speculative infill at 78-А.
export const kosmosWalls=[
  // 1-480А on Sytova and Yevropeiska, five-storey panel blocks on Chumachenka.
  [195056862,'panel'],[195056737,'panel'],[195056746,'panel'],
  [109442854,'panel'],[109442862,'panel'],[109442849,'panel'],[109442856,'panel'],
  [195056832,'panel'],[195056855,'panel'],
  // Brick towers of project 124-87-107.
  [195056856,'brick'],[195056853,'brick'],[195056692,'brick'],[195056748,'brick'],
  [195056705,'brick'],[195056808,'brick'],[195056812,'brick'],
  // Kosmichna 102 and Pivnichno-Kiltseva 26 have only the material recorded.
  [195056699,'brick'],[118705982,'brick']
] as const

// Visible panel joints on 16 August 2016. See qa/seen/kosmos-residential.json.
export const kosmosPanoramaWalls=[
  [109442848,'panel'],[109442851,'panel'],[109442877,'panel'],[118710345,'panel'],
  [118710346,'panel'],[118710349,'panel'],[118710350,'panel'],[184470570,'panel'],
  [195056772,'panel'],[195056781,'panel'],[195056796,'panel'],[195056841,'panel'],
  [195056920,'panel'],
] as const
