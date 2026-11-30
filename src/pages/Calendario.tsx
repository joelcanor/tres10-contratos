import { useEffect, useState } from 'react'
import type { ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { supabase } from '../lib/supabase'
import { generarContratoPDF } from '../lib/generarPdf'

const CODIGO_ELIMINACION = '3102021'

interface Evento {
  id: string
  fecha: string
  cliente: string
  lugar: string | null
  motivo: string | null
  horario: string | null
  costo_total: number | null
  adelanto: number | null
  estatus: string
}

const estatusEstilo: Record<string, string> = {
  confirmado: 'bg-oro text-white',
  apartado: 'bg-white text-oro-oscuro border border-oro',
  cancelado: 'bg-white text-negro/30 border border-negro/10',
}

function formatearFecha(fecha: string) {
  const [year, month, day] = fecha.split('-')
  const meses = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic']
  return `${day} ${meses[parseInt(month) - 1]} ${year}`
}

function solicitarCodigo(accion: string) {
  const intento = window.prompt(`Código de ${accion}:`)
  if (intento === null) return false
  if (intento !== CODIGO_ELIMINACION) {
    window.alert('Código incorrecto.')
    return false
  }
  return true
}

function Calendario() {
  const [eventos, setEventos] = useState<Evento[]>([])
  const [firmadosPorEvento, setFirmadosPorEvento] = useState<Record<string, string>>({})
  const [descargandoId, setDescargandoId] = useState<string | null>(null)
  const [cargando, setCargando] = useState(true)
  const [editandoId, setEditandoId] = useState<string | null>(null)
  const [formEdicion, setFormEdicion] = useState<Partial<Evento>>({})

  const cargarEventos = async () => {
    const { data, error } = await supabase
      .from('eventos_agenda')
      .select('id, fecha, cliente, lugar, motivo, horario, costo_total, adelanto, estatus')
      .order('fecha', { ascending: true })

    if (error) console.error('Error al cargar eventos:', error)
    else setEventos(data || [])

    // Solo traemos los ids de los contratos firmados (ligero); el PDF se arma al dar clic
    const { data: firmados } = await supabase
      .from('contratos_pendientes')
      .select('id, evento_id')
      .eq('estatus', 'firmado')

    const mapa: Record<string, string> = {}
    for (const c of firmados || []) {
      if (c.evento_id) mapa[c.evento_id] = c.id
    }
    setFirmadosPorEvento(mapa)
    setCargando(false)
  }

  useEffect(() => {
    cargarEventos()
  }, [])

  const descargarContratoFirmado = async (contratoId: string) => {
    setDescargandoId(contratoId)
    try {
      const { data, error } = await supabase
        .from('contratos_pendientes')
        .select('*')
        .eq('id', contratoId)
        .single()

      if (error || !data || !data.firma_data_url) {
        console.error(error)
        window.alert('No se pudo cargar el contrato firmado.')
        return
      }

      const doc = generarContratoPDF({
        clienteNombre: data.cliente_nombre,
        lugarEvento: data.lugar_evento || '',
        fecha: data.fecha,
        horario: data.horario || '',
        motivoEvento: data.motivo_evento || '',
        costoTotal: data.costo_total,
        adelanto: data.adelanto || 0,
        firmaDataUrl: data.firma_data_url,
      })
      doc.save(`contrato-${String(data.cliente_nombre).replace(/\s+/g, '-')}-${data.fecha}.pdf`)
    } finally {
      setDescargandoId(null)
    }
  }

  const iniciarEdicion = (evento: Evento) => {
    setEditandoId(evento.id)
    setFormEdicion({ ...evento })
  }

  const cancelarEdicion = () => {
    setEditandoId(null)
    setFormEdicion({})
  }

  const guardarEdicion = async () => {
    if (!editandoId) return
    if (!solicitarCodigo('edición')) return

    const { error } = await supabase
      .from('eventos_agenda')
      .update({
        cliente: formEdicion.cliente,
        lugar: formEdicion.lugar,
        motivo: formEdicion.motivo,
        fecha: formEdicion.fecha,
        horario: formEdicion.horario,
        costo_total: formEdicion.costo_total,
        adelanto: formEdicion.adelanto,
      })
      .eq('id', editandoId)

    if (error) {
      window.alert('No se pudo guardar el cambio.')
      console.error(error)
      return
    }
    setEditandoId(null)
    setFormEdicion({})
    cargarEventos()
  }

  const cancelarEvento = async (id: string) => {
    if (!solicitarCodigo('cancelación')) return
    const { error } = await supabase.from('eventos_agenda').update({ estatus: 'cancelado' }).eq('id', id)
    if (error) {
      console.error(error)
      window.alert('No se pudo cancelar el evento.')
    } else cargarEventos()
  }

  const eliminarEvento = async (id: string) => {
    if (!window.confirm('¿Seguro que quieres eliminar este evento por completo? No se puede deshacer.')) return
    if (!solicitarCodigo('eliminación')) return
    const { error } = await supabase.from('eventos_agenda').delete().eq('id', id)
    if (error) {
      console.error(error)
      window.alert('No se pudo eliminar el evento.')
    } else cargarEventos()
  }

  return (
    <div className="min-h-screen px-6 py-12 md:px-16">
      <div className="max-w-3xl mx-auto">
        <p className="font-display text-oro text-xs tracking-[0.3em] uppercase mb-2">Los de la 3-10</p>
        <h1 className="font-display texto-oro text-4xl md:text-5xl font-700 mb-1">Agenda de fechas</h1>
        <p className="text-negro/60 text-sm">Disponibilidad de la agrupación</p>

        <div className="divisor-ornamental"><span className="font-display text-lg">✦</span></div>

        <Link
          to="/contrato"
          className="inline-block mb-8 font-display text-sm tracking-wide bg-oro text-white px-5 py-2.5 rounded-sm hover:bg-oro-oscuro transition-colors"
        >
          + Generar nuevo contrato
        </Link>

        {cargando ? (
          <p className="text-negro/50">Cargando fechas...</p>
        ) : eventos.length === 0 ? (
          <p className="text-negro/50 italic">No hay fechas ocupadas todavía.</p>
        ) : (
          <ul className="space-y-3">
            {eventos.map((evento) =>
              editandoId === evento.id ? (
                <li key={evento.id} className="borde-oro rounded-sm px-5 py-4 space-y-3">
                  <div className="grid grid-cols-2 gap-3">
                    <InputEdicion label="Cliente" value={formEdicion.cliente || ''} onChange={(v) => setFormEdicion((f) => ({ ...f, cliente: v }))} />
                    <InputEdicion label="Lugar" value={formEdicion.lugar || ''} onChange={(v) => setFormEdicion((f) => ({ ...f, lugar: v }))} />
                    <InputEdicion label="Fecha" type="date" value={formEdicion.fecha || ''} onChange={(v) => setFormEdicion((f) => ({ ...f, fecha: v }))} />
                    <InputEdicion label="Horario" value={formEdicion.horario || ''} onChange={(v) => setFormEdicion((f) => ({ ...f, horario: v }))} />
                    <InputEdicion label="Motivo" value={formEdicion.motivo || ''} onChange={(v) => setFormEdicion((f) => ({ ...f, motivo: v }))} />
                    <InputEdicion label="Costo total" type="number" value={String(formEdicion.costo_total ?? '')} onChange={(v) => setFormEdicion((f) => ({ ...f, costo_total: Number(v) }))} />
                    <InputEdicion label="Adelanto" type="number" value={String(formEdicion.adelanto ?? '')} onChange={(v) => setFormEdicion((f) => ({ ...f, adelanto: Number(v) }))} />
                  </div>
                  <div className="flex gap-2">
                    <button onClick={guardarEdicion} className="font-display text-sm bg-oro text-white px-4 py-2 rounded-sm hover:bg-oro-oscuro transition-colors">
                      Guardar cambios
                    </button>
                    <button onClick={cancelarEdicion} className="font-display text-sm borde-oro text-oro-oscuro px-4 py-2 rounded-sm hover:bg-pergamino-suave transition-colors">
                      Cancelar edición
                    </button>
                  </div>
                </li>
              ) : (
                <li key={evento.id} className="borde-oro rounded-sm px-5 py-4 flex items-center justify-between gap-4">
                  <div>
                    <p className="font-display text-oro-oscuro text-lg">
                      {formatearFecha(evento.fecha)}
                      {evento.horario && <span className="text-negro/50 text-sm font-body ml-2">· {evento.horario}</span>}
                    </p>
                    <p className="text-negro text-sm mt-0.5">{evento.motivo || evento.cliente}</p>
                    {evento.lugar && <p className="text-negro/40 text-xs mt-0.5">{evento.lugar}</p>}
                    {evento.costo_total != null && (
                      <p className="text-oro-oscuro text-xs mt-1 font-display">
                        Total: ${evento.costo_total.toLocaleString('es-MX')} · Adelanto: ${(evento.adelanto || 0).toLocaleString('es-MX')} · Restante: ${(evento.costo_total - (evento.adelanto || 0)).toLocaleString('es-MX')}
                      </p>
                    )}
                  </div>
                  <div className="flex flex-col items-end gap-2 shrink-0">
                    <span className={`text-xs font-display uppercase tracking-wide px-3 py-1 rounded-sm ${estatusEstilo[evento.estatus] || estatusEstilo.apartado}`}>
                      {evento.estatus}
                    </span>
                    <div className="flex gap-1">
                      {firmadosPorEvento[evento.id] && (
                        <button
                          onClick={() => descargarContratoFirmado(firmadosPorEvento[evento.id])}
                          disabled={descargandoId === firmadosPorEvento[evento.id]}
                          title="Descargar contrato firmado"
                          className="p-2 rounded-sm text-emerald-700 hover:bg-emerald-50 transition-colors disabled:opacity-40"
                        >
                          <IconoDescargar />
                        </button>
                      )}
                      <button onClick={() => iniciarEdicion(evento)} title="Editar" className="p-2 rounded-sm text-sky-700 hover:bg-sky-50 transition-colors">
                        <IconoEditar />
                      </button>
                      {evento.estatus !== 'cancelado' && (
                        <button onClick={() => cancelarEvento(evento.id)} title="Cancelar evento" className="p-2 rounded-sm text-orange-600 hover:bg-orange-50 transition-colors">
                          <IconoCancelar />
                        </button>
                      )}
                      <button onClick={() => eliminarEvento(evento.id)} title="Eliminar evento" className="p-2 rounded-sm text-red-700 hover:bg-red-50 transition-colors">
                        <IconoBasura />
                      </button>
                    </div>
                  </div>
                </li>
              )
            )}
          </ul>
        )}
      </div>
    </div>
  )
}

function Icono({ children }: { children: ReactNode }) {
  return (
    <svg xmlns="http://www.w3.org/2000/svg" width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      {children}
    </svg>
  )
}

function IconoDescargar() {
  return (
    <Icono>
      <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
      <polyline points="7 10 12 15 17 10" />
      <line x1="12" y1="15" x2="12" y2="3" />
    </Icono>
  )
}

function IconoEditar() {
  return (
    <Icono>
      <path d="M12 20h9" />
      <path d="M16.5 3.5a2.121 2.121 0 0 1 3 3L7 19l-4 1 1-4Z" />
    </Icono>
  )
}

function IconoCancelar() {
  return (
    <Icono>
      <circle cx="12" cy="12" r="10" />
      <line x1="4.93" y1="4.93" x2="19.07" y2="19.07" />
    </Icono>
  )
}

function IconoBasura() {
  return (
    <Icono>
      <polyline points="3 6 5 6 21 6" />
      <path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6" />
      <path d="M10 11v6" />
      <path d="M14 11v6" />
      <path d="M9 6V4a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v2" />
    </Icono>
  )
}

function InputEdicion({ label, value, onChange, type = 'text' }: { label: string; value: string; onChange: (v: string) => void; type?: string }) {
  return (
    <div>
      <label className="block font-display text-xs text-negro/60 mb-1">{label}</label>
      <input
        type={type}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className="w-full borde-oro rounded-sm px-2 py-1.5 text-sm text-negro focus:outline-none focus:ring-1 focus:ring-oro"
      />
    </div>
  )
}

export default Calendario