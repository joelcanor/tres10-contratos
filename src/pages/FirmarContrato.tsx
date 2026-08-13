import { useEffect, useState, useRef } from 'react'
import { useParams } from 'react-router-dom'
import { supabase } from '../lib/supabase'
import FirmaCanvas from '../components/FirmaCanvas'
import type { FirmaCanvasHandle } from '../components/FirmaCanvas'
import { generarContratoPDF } from '../lib/generarPdf'

interface ContratoPendiente {
  id: string
  evento_id: string
  cliente_nombre: string
  lugar_evento: string | null
  fecha: string
  horario: string
  motivo_evento: string | null
  costo_total: number
  adelanto: number
  firma_data_url: string | null
  estatus: string
}

function FirmarContrato() {
  const { id } = useParams<{ id: string }>()
  const firmaRef = useRef<FirmaCanvasHandle>(null)
  const [contrato, setContrato] = useState<ContratoPendiente | null>(null)
  const [cargando, setCargando] = useState(true)
  const [firmando, setFirmando] = useState(false)
  const [mensaje, setMensaje] = useState<string | null>(null)

  useEffect(() => {
    const cargar = async () => {
      const { data, error } = await supabase.from('contratos_pendientes').select('*').eq('id', id).single()
      if (error || !data) setMensaje('No encontramos este contrato. Verifica el link.')
      else setContrato(data)
      setCargando(false)
    }
    if (id) cargar()
  }, [id])

  const construirPdfDesdeContrato = (contrato: ContratoPendiente, firmaDataUrl: string) =>
    generarContratoPDF({
      clienteNombre: contrato.cliente_nombre,
      lugarEvento: contrato.lugar_evento || '',
      fecha: contrato.fecha,
      horario: contrato.horario,
      motivoEvento: contrato.motivo_evento || '',
      costoTotal: contrato.costo_total,
      adelanto: contrato.adelanto,
      firmaDataUrl,
    })

  const handleFirmar = async () => {
    if (!contrato) return
    if (firmaRef.current?.estaVacio()) {
      setMensaje('Falta tu firma.')
      return
    }
    setFirmando(true)
    try {
      const firmaDataUrl = firmaRef.current!.obtenerFirma()!
      const doc = construirPdfDesdeContrato(contrato, firmaDataUrl)
      doc.save(`contrato-${contrato.fecha}.pdf`)

      await supabase
        .from('contratos_pendientes')
        .update({ firma_data_url: firmaDataUrl, estatus: 'firmado' })
        .eq('id', contrato.id)

      await supabase.from('eventos_agenda').update({ estatus: 'confirmado' }).eq('id', contrato.evento_id)

      setContrato({ ...contrato, estatus: 'firmado', firma_data_url: firmaDataUrl })
      setMensaje('¡Contrato firmado! Ya se descargó tu copia en PDF.')
    } finally {
      setFirmando(false)
    }
  }

  const handleDescargarFirmado = () => {
    if (!contrato || !contrato.firma_data_url) return
    construirPdfDesdeContrato(contrato, contrato.firma_data_url).save(`contrato-${contrato.fecha}.pdf`)
  }

  if (cargando) {
    return <div className="min-h-screen flex items-center justify-center text-negro/50">Cargando contrato...</div>
  }

  if (!contrato) {
    return (
      <div className="min-h-screen flex items-center justify-center px-6 text-center">
        <p className="text-negro/60">{mensaje || 'Contrato no encontrado.'}</p>
      </div>
    )
  }

  const restante = contrato.costo_total - contrato.adelanto

  return (
    <div className="min-h-screen px-6 py-12 md:px-16">
      <div className="max-w-2xl mx-auto">
        <p className="font-display text-oro text-xs tracking-[0.3em] uppercase mb-2">Los de la 3-10</p>
        <h1 className="font-display texto-oro text-3xl font-700 mb-1">Contrato de presentación</h1>
        <div className="divisor-ornamental"><span className="font-display text-lg">✦</span></div>

        <div className="borde-oro rounded-sm p-5 space-y-2 mb-6">
          <p><strong>Cliente:</strong> {contrato.cliente_nombre}</p>
          <p><strong>Fecha:</strong> {contrato.fecha}</p>
          <p><strong>Horario:</strong> {contrato.horario}</p>
          {contrato.lugar_evento && <p><strong>Lugar:</strong> {contrato.lugar_evento}</p>}
          {contrato.motivo_evento && <p><strong>Motivo:</strong> {contrato.motivo_evento}</p>}
          <p><strong>Costo total:</strong> ${contrato.costo_total.toLocaleString('es-MX')} MXN</p>
          <p><strong>Adelanto:</strong> ${contrato.adelanto.toLocaleString('es-MX')} MXN</p>
          <p><strong>Restante:</strong> ${restante.toLocaleString('es-MX')} MXN</p>
        </div>

        {contrato.estatus === 'firmado' ? (
          <div className="text-center">
            <p className="font-display texto-oro text-xl mb-4">✓ Este contrato ya fue firmado</p>
            <button onClick={handleDescargarFirmado} className="font-display bg-oro text-white px-5 py-3 rounded-sm hover:bg-oro-oscuro transition-colors">
              Descargar mi copia
            </button>
          </div>
        ) : (
          <div className="space-y-4">
            <div>
              <label className="block font-display text-sm text-negro/70 mb-2">Tu firma</label>
              <FirmaCanvas ref={firmaRef} />
              <button type="button" onClick={() => firmaRef.current?.limpiar()} className="text-xs text-oro-oscuro underline mt-1">
                Limpiar firma
              </button>
            </div>

            {mensaje && <p className="text-sm text-oro-oscuro">{mensaje}</p>}

            <button
              onClick={handleFirmar}
              disabled={firmando}
              className="w-full font-display bg-oro text-white px-5 py-3 rounded-sm hover:bg-oro-oscuro transition-colors disabled:opacity-50"
            >
              {firmando ? 'Guardando firma...' : 'Firmar y descargar contrato'}
            </button>
          </div>
        )}

        <p className="text-center text-xs text-negro/30 mt-8">Los de la 3-10 · Sierreño · Norteño</p>
      </div>
    </div>
  )
}

export default FirmarContrato