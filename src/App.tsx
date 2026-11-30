import { BrowserRouter, Routes, Route, Link } from 'react-router-dom'
import Calendario from './pages/Calendario'
import GenerarContrato from './pages/GenerarContrato'
import FirmarContrato from './pages/FirmarContrato'

function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/" element={<Calendario />} />
        <Route path="/contrato" element={<GenerarContrato />} />
        <Route path="/firmar/:id" element={<FirmarContrato />} />
        <Route
          path="*"
          element={
            <div className="min-h-screen flex flex-col items-center justify-center gap-4 text-center px-6">
              <p className="font-display texto-oro text-3xl">Página no encontrada</p>
              <Link to="/" className="text-oro-oscuro underline">Ir a la agenda</Link>
            </div>
          }
        />
      </Routes>
    </BrowserRouter>
  )
}

export default App