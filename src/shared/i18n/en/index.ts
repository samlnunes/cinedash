import { common } from './common'
import { browse } from './browse'
import { details } from './details'
import { requests } from './requests'
import { social } from './social'
import { server } from './server'
import { library } from './library'
import { adminServer } from './admin-server'

export const EN: Record<string, string> = { ...browse, ...details, ...requests, ...social, ...server, ...library, ...adminServer, ...common }
