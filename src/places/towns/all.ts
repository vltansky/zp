import {register} from '../registry.ts'
import type {Place} from '../place.ts'
import * as dnipro from './dnipro/index.ts'
import * as kharkiv from './kharkiv/index.ts'
import * as kherson from './kherson/index.ts'
import * as mariupol from './mariupol/index.ts'
import * as mykolaiv from './mykolaiv/index.ts'

for(const index of [dnipro,kharkiv,kherson,mariupol,mykolaiv])register(Object.values(index) as Place[])
