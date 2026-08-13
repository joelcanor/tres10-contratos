import { BrowserRouter, Routes, Route } from 'react-router-dom'
import Calendario from './pages/Calendario'
import GenerarContrato from './pages/GenerarContrato'

function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/" element={<Calendario />} />
        <Route path="/contrato" element={<GenerarContrato />} />
      </Routes>
    </BrowserRouter>
  )
}

export default App