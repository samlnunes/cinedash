import { common } from './common'
import { browse } from './browse'
import { details } from './details'
import { requests } from './requests'
import { social } from './social'
import { server } from './server'

export const EN: Record<string, string> = { ...browse, ...details, ...requests, ...social, ...server, ...common }
