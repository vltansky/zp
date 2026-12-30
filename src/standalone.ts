import './standaloneWords.ts'
import {startGame} from './main.ts'
import {failed} from './startup.ts'

if(new URLSearchParams(location.search).has('survey')){
  import('./streetSurvey.ts').then(m=>m.openSurvey()).catch(error=>failed(error))
}else startGame()
