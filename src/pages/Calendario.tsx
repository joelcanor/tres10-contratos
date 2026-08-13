import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { supabase } from '../lib/supabase'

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

function Calendario() {
  const [eventos, setEventos] = useState<Evento[]>([])
  const [cargando, setCargando] = useState(true)

  useEffect(() => {
    const cargarEventos = async () => {
      const { data, error } = await supabase
        .from('eventos_agenda')
        .select('id, fecha, cliente, lugar, motivo, horario, costo_total, adelanto, estatus')
        .order('fecha', { ascending: true })

      if (error) console.error('Error al cargar eventos:', error)
      else setEventos(data || [])
      setCargando(false)
    }
    cargarEventos()
  }, [])

  return (
    <div className="min-h-screen px-6 py-12 md:px-16">
      <div className="max-w-3xl mx-auto">
        <p className="font-display text-oro text-xs tracking-[0.3em] uppercase mb-2">
          Los de la 3-10
        </p>
        <h1 className="font-display texto-oro text-4xl md:text-5xl font-700 mb-1">
          Agenda de fechas
        </h1>
        <p className="text-negro/60 text-sm">Disponibilidad de la agrupación</p>

        <div className="divisor-ornamental">
          <span className="font-display text-lg">✦</span>
        </div>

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
            {eventos.map((evento) => (
              <li
                key={evento.id}
                className="borde-oro rounded-sm px-5 py-4 flex items-center justify-between gap-4"
              >
                <div>
                  <p className="font-display text-oro-oscuro text-lg">
                    {formatearFecha(evento.fecha)}
                    {evento.horario && (
                      <span className="text-negro/50 text-sm font-body ml-2">
                        · {evento.horario}
                      </span>
                    )}
                  </p>
                  <p className="text-negro text-sm mt-0.5">{evento.motivo || evento.cliente}</p>
                  {evento.lugar && <p className="text-negro/40 text-xs mt-0.5">{evento.lugar}</p>}
                   <p className="text-negro text-sm mt-0.5">{evento.motivo || evento.cliente}</p>
                  {evento.lugar && <p className="text-negro/40 text-xs mt-0.5">{evento.lugar}</p>}
                  {evento.costo_total != null && (
                    <p className="text-oro-oscuro text-xs mt-1 font-display">
                      Total: ${evento.costo_total.toLocaleString('es-MX')} · Adelanto: ${(evento.adelanto || 0).toLocaleString('es-MX')} · Restante: ${(evento.costo_total - (evento.adelanto || 0)).toLocaleString('es-MX')}
                    </p>
                  )}
                </div>
                <span
                  className={`text-xs font-display uppercase tracking-wide px-3 py-1 rounded-sm ${
                    estatusEstilo[evento.estatus] || estatusEstilo.apartado
                  }`}
                >
                  {evento.estatus}
                </span>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  )
}

export default Calendario