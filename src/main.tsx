import React from 'react'
import ReactDOM from 'react-dom/client'
import App from './App'
import { installNativeAppBridge } from './lib/native-app-bridge'
import { installNativeDragGuard } from './lib/native-drag-guard'
import './index.css'
import './skylent-public.css'
import './styles/native-drag.css'
import './styles/public-consistency.css'
import './styles/editorial-workspace.css'
import './styles/visual-comfort.css'
import './styles/brand-system.css'
import './styles/flagship.css'

installNativeAppBridge()
const removeNativeDragGuard = installNativeDragGuard()
import.meta.hot?.dispose(removeNativeDragGuard)

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>,
)


// Keep the archived visual regression fixtures isolated from the live palette.
if (import.meta.env.DEV && (import.meta.env.VITE_SKYLENT_LEGACY_HOME_TEST==="1" || import.meta.env.VITE_SKYLENT_TEAL_HOME_TEST==="1")) {
  void import("./styles/legacy-preview.css")
}
