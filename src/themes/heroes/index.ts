import type { ThemeKit } from '../kit'
import { Arcade } from './Arcade'
import { Backdrop } from './Backdrop'
import { Cover } from './Cover'
import { Home } from './Home'
import { Logo } from './Logo'
import { Result } from './Result'
import { Room } from './Room'
import { Setup } from './Setup'
import { Together } from './Together'
import { Token } from './Token'
import './heroes.css'
import './pages.css'
import './flows.css'
import './frame.css'

const kit: ThemeKit = { Logo, Home, Arcade, Together, Cover, Backdrop, Setup, Room, Result, Token }
export default kit
