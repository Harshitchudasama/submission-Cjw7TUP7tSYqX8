import { createRoot } from 'react-dom/client'
import './index.css'
import App from './App.jsx'

// StrictMode omitted intentionally: double-invoke effects break socket.io singleton
createRoot(document.getElementById('root')).render(<App />)
