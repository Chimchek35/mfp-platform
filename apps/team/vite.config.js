import { fileURLToPath } from 'node:url'
import { moduleAppConfig } from '../module-app.config.js'

export default moduleAppConfig('team', fileURLToPath(new URL('.', import.meta.url)))
