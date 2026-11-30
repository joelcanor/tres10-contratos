import { useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import FirmaCanvas from '../components/FirmaCanvas'
import type { FirmaCanvasHandle } from '../components/FirmaCanvas'
import { generarContratoPDF } from '../lib/generarPdf'
import { supabase } from '../lib/supabase'

const FORM_VACIO = {
  clienteNombre: '',
  lugarEvento: '',
  fecha: '',
  horaInicio: '',
  horaFin: '',
  motivoEvento: '',
  costoTotal: '',
  adelanto: '',
  pais: 'MX',
  telefonoCliente: '',
  correoCliente: '',
}

const CODIGOS_PAIS: Record<string, string> = { MX: '52', US: '1' }

function formatearHora(hhmm: string) {
  const [h, m] = hhmm.split(':').map(Number)
  const sufijo = h >= 12 ? 'PM' : 'AM'
  const h12 = h % 12 === 0 ? 12 : h % 12
  return `${h12}:${String(m).padStart(2, '0')} ${sufijo}`
}

function GenerarContrato() {
  const firmaRef = useRef<FirmaCanvasHandle>(null)
  const [form, setForm] = useState(FORM_VACIO)
  const [guardarEnAgenda, setGuardarEnAgenda] = useState(true)
  const [mensaje, setMensaje] = useState<string | null>(null)
  const [completado, setCompletado] = useState(false)

  const [verificando, setVerificando] = useState(false)
  const [procesandoDescarga, setProcesandoDescarga] = useState(false)
  const [procesandoWhatsapp, setProcesandoWhatsapp] = useState(false)
  const [procesandoCorreo, setProcesandoCorreo] = useState(false)
  const [procesandoLink, setProcesandoLink] = useState(false)

  const restante = (Number(form.costoTotal) || 0) - (Number(form.adelanto) || 0)
  const horario =
    form.horaInicio && form.horaFin ? `${formatearHora(form.horaInicio)} - ${formatearHora(form.horaFin)}` : ''

  const actualizar = (campo: string, valor: string) => setForm((f) => ({ ...f, [campo]: valor }))

  const reiniciarFormulario = () => {
    setForm(FORM_VACIO)
    firmaRef.current?.limpiar()
  }

  const fechaYaOcupada = async (fecha: string) => {
    const { data } = await supabase
      .from('eventos_agenda')
      .select('id, cliente, estatus')
      .eq('fecha', fecha)
      .neq('estatus', 'cancelado')
    return data && data.length > 0 ? data[0] : null
  }

  const validarConFirma = async () => {
    if (!form.clienteNombre || !form.fecha || !horario || !form.costoTotal) {
      setMensaje('Falta llenar campos obligatorios (cliente, fecha, horas de inicio y fin, costo total).')
      return false
    }
    if (firmaRef.current?.estaVacio()) {
      setMensaje('Falta la firma del cliente.')
      return false
    }
    setVerificando(true)
    const ocupado = await fechaYaOcupada(form.fecha)
    setVerificando(false)
    if (ocupado) {
      setMensaje(`Esa fecha ya está ocupada (${ocupado.cliente}). Verifica antes de continuar.`)
      return false
    }
    return true
  }

  const construirPdf = () => {
    const firmaDataUrl = firmaRef.current!.obtenerFirma()!
    return generarContratoPDF({
      clienteNombre: form.clienteNombre,
      lugarEvento: form.lugarEvento,
      fecha: form.fecha,
      horario,
      motivoEvento: form.motivoEvento,
      costoTotal: Number(form.costoTotal),
      adelanto: Number(form.adelanto) || 0,
      firmaDataUrl,
    })
  }

  const guardarEventoEnAgenda = async (estatus: 'confirmado' | 'apartado', forzar = false) => {
    if (!guardarEnAgenda && !forzar) return null
    const { data, error } = await supabase
      .from('eventos_agenda')
      .insert({
        fecha: form.fecha,
        cliente: form.clienteNombre,
        lugar: form.lugarEvento,
        motivo: form.motivoEvento,
        horario,
        costo_total: Number(form.costoTotal),
        adelanto: Number(form.adelanto) || 0,
        estatus,
      })
      .select('id')
      .single()
    if (error) {
      console.error('Error al guardar evento:', error)
      return null
    }
    return data?.id as string
  }

  // --- Flujo presencial: tú llenas todo y el cliente firma en tu pantalla ---

  const handleDescargar = async () => {
    setMensaje(null)
    setProcesandoDescarga(true)
    try {
      if (!(await validarConFirma())) return
      const doc = construirPdf()
      doc.save(`contrato-${form.clienteNombre.replace(/\s+/g, '-')}-${form.fecha}.pdf`)
      await guardarEventoEnAgenda('confirmado')
      setMensaje('Contrato descargado y fecha guardada en la agenda.')
      setCompletado(true)
    } finally {
      setProcesandoDescarga(false)
    }
  }

  const handleEnviarWhatsapp = async () => {
    setMensaje(null)
    if (form.telefonoCliente.length !== 10) {
      setMensaje('El teléfono debe tener exactamente 10 dígitos.')
      return
    }
    setProcesandoWhatsapp(true)
    try {
      if (!(await validarConFirma())) return
      const doc = construirPdf()
      const nombreArchivo = `contrato-${form.fecha}.pdf`
      const blob = doc.output('blob')
      const archivo = new File([blob], nombreArchivo, { type: 'application/pdf' })

      await guardarEventoEnAgenda('confirmado')

      if (navigator.canShare && navigator.canShare({ files: [archivo] })) {
        // Celular: abre el selector nativo con el PDF ya adjunto
        await navigator.share({
          files: [archivo],
          title: 'Contrato Los de la 3-10',
          text: `Contrato para el evento del ${form.fecha}`,
        })
        setMensaje('Listo, elige WhatsApp en el menú que se abrió — el PDF ya va adjunto.')
      } else {
        // Escritorio: no se puede adjuntar directo, se descarga y abrimos el chat
        doc.save(nombreArchivo)
        const numero = form.telefonoCliente.replace(/\D/g, '')
        window.open(
          `https://wa.me/${CODIGOS_PAIS[form.pais]}${numero}?text=${encodeURIComponent('¡Hola! Te comparto tu contrato con Los de la 3-10, adjunto el PDF que se acaba de descargar 🎶')}`,
          '_blank'
        )
        setMensaje('PDF descargado y WhatsApp abierto — adjunta el archivo desde el chat que se abrió.')
      }
      setCompletado(true)
    } finally {
      setProcesandoWhatsapp(false)
    }
  }

  const handleEnviarCorreo = async () => {
    setMensaje(null)
    if (!form.correoCliente) {
      setMensaje('Falta el correo del cliente para enviar por correo.')
      return
    }
    setProcesandoCorreo(true)
    try {
      if (!(await validarConFirma())) return
      const doc = construirPdf()
      doc.save(`contrato-${form.fecha}.pdf`)
      await guardarEventoEnAgenda('confirmado')
      const asunto = encodeURIComponent(`Contrato - Los de la 3-10 - ${form.fecha}`)
      const cuerpo = encodeURIComponent(
        `Hola ${form.clienteNombre},\n\nTe comparto tu contrato para el evento del ${form.fecha}. Adjunta el PDF que se acaba de descargar antes de enviar este correo.\n\nSaludos,\nLos de la 3-10`
      )
      window.open(`mailto:${form.correoCliente}?subject=${asunto}&body=${cuerpo}`, '_blank')
      setMensaje('PDF descargado y correo abierto — adjunta el archivo antes de mandarlo.')
      setCompletado(true)
    } finally {
      setProcesandoCorreo(false)
    }
  }

  // --- Flujo remoto: el cliente firma solo desde un link ---

  const handleCompartirLink = async () => {
    setMensaje(null)
    if (!form.clienteNombre || !form.fecha || !horario || !form.costoTotal) {
      setMensaje('Falta llenar campos obligatorios (cliente, fecha, horas de inicio y fin, costo total).')
      return
    }
    if (form.telefonoCliente.length !== 10) {
      setMensaje('El teléfono debe tener exactamente 10 dígitos.')
      return
    }
    setProcesandoLink(true)
    try {
      setVerificando(true)
      const ocupado = await fechaYaOcupada(form.fecha)
      setVerificando(false)
      if (ocupado) {
        setMensaje(`Esa fecha ya está ocupada (${ocupado.cliente}).`)
        return
      }

      const eventoId = await guardarEventoEnAgenda('apartado', true)
      if (!eventoId) {
        setMensaje('No se pudo reservar la fecha. Intenta de nuevo.')
        return
      }

      const { data: pendiente, error } = await supabase
        .from('contratos_pendientes')
        .insert({
          evento_id: eventoId,
          cliente_nombre: form.clienteNombre,
          lugar_evento: form.lugarEvento,
          fecha: form.fecha,
          horario,
          motivo_evento: form.motivoEvento,
          costo_total: Number(form.costoTotal),
          adelanto: Number(form.adelanto) || 0,
          telefono_cliente: form.telefonoCliente,
          correo_cliente: form.correoCliente,
        })
        .select('id')
        .single()

      if (error || !pendiente) {
        console.error(error)
        setMensaje('No se pudo generar el link. Intenta de nuevo.')
        return
      }

      const link = `${window.location.origin}/firmar/${pendiente.id}`
      const numero = form.telefonoCliente.replace(/\D/g, '')
      window.open(
        `https://wa.me/${CODIGOS_PAIS[form.pais]}${numero}?text=${encodeURIComponent(`¡Hola ${form.clienteNombre}! Aquí está tu contrato con Los de la 3-10, fírmalo directo desde tu celular: ${link}`)}`,
        '_blank'
      )
      setMensaje('Fecha reservada y link enviado. El cliente ya puede firmar desde su celular.')
      setCompletado(true)
    } finally {
      setProcesandoLink(false)
    }
  }

  if (completado) {
    return (
      <div className="min-h-screen px-6 py-12 md:px-16 flex items-center justify-center">
        <div className="max-w-md mx-auto text-center">
          <p className="font-display texto-oro text-3xl mb-3">✓ Listo</p>
          <p className="text-negro/70 mb-8">{mensaje}</p>
          <div className="flex flex-col gap-3">
            <button
              onClick={() => {
                reiniciarFormulario()
                setMensaje(null)
                setCompletado(false)
              }}
              className="font-display bg-oro text-white px-5 py-3 rounded-sm hover:bg-oro-oscuro transition-colors"
            >
              Generar otro contrato
            </button>
            <Link
              to="/"
              className="font-display borde-oro text-oro-oscuro px-5 py-3 rounded-sm hover:bg-pergamino-suave transition-colors"
            >
              Volver al inicio
            </Link>
          </div>
        </div>
      </div>
    )
  }

  return (
    <div className="min-h-screen px-6 py-12 md:px-16">
      <div className="max-w-2xl mx-auto">
        <Link to="/" className="text-oro text-sm hover:text-oro-oscuro">← Volver a la agenda</Link>
        <h1 className="font-display texto-oro text-4xl font-700 mt-4">Generar contrato</h1>
        <div className="divisor-ornamental"><span className="font-display text-lg">✦</span></div>

        <div className="space-y-4">
          <Campo label="Nombre del cliente *" value={form.clienteNombre} onChange={(v) => actualizar('clienteNombre', v)} />
          <Campo label="Lugar del evento" value={form.lugarEvento} onChange={(v) => actualizar('lugarEvento', v)} />
          <Campo label="Fecha *" type="date" value={form.fecha} onChange={(v) => actualizar('fecha', v)} />
          <div className="grid grid-cols-2 gap-4">
            <Campo label="Hora de inicio *" type="time" value={form.horaInicio} onChange={(v) => actualizar('horaInicio', v)} />
            <Campo label="Hora de fin *" type="time" value={form.horaFin} onChange={(v) => actualizar('horaFin', v)} />
          </div>
          <Campo label="Motivo del evento" placeholder="Boda, cumpleaños, baile..." value={form.motivoEvento} onChange={(v) => actualizar('motivoEvento', v)} />
          <div className="grid grid-cols-2 gap-4">
            <Campo label="Costo total *" type="number" value={form.costoTotal} onChange={(v) => actualizar('costoTotal', v)} />
            <Campo label="Adelanto" type="number" value={form.adelanto} onChange={(v) => actualizar('adelanto', v)} />
          </div>
          <div>
            <label className="block font-display text-sm text-negro/70 mb-1">País del teléfono</label>
            <select
              value={form.pais}
              onChange={(e) => actualizar('pais', e.target.value)}
              className="w-full borde-oro rounded-sm px-3 py-2 text-negro bg-white focus:outline-none focus:ring-1 focus:ring-oro"
            >
              <option value="MX">México (+52)</option>
              <option value="US">Estados Unidos (+1)</option>
            </select>
          </div>
          <div className="grid grid-cols-2 gap-4">
            <Campo label="Teléfono (10 dígitos)" placeholder="4271234567" inputMode="numeric" maxLength={10} value={form.telefonoCliente} onChange={(v) => actualizar('telefonoCliente', v.replace(/\D/g, '').slice(0, 10))} />
            <Campo label="Correo del cliente" type="email" value={form.correoCliente} onChange={(v) => actualizar('correoCliente', v)} />
          </div>

          <div className="borde-oro rounded-sm px-4 py-3 flex justify-between items-center">
            <span className="font-display text-sm text-negro/70">Restante</span>
            <span className="font-display text-oro-oscuro text-lg">${restante.toLocaleString('es-MX')} MXN</span>
          </div>

          <label className="flex items-center gap-2 text-sm text-negro/70">
            <input type="checkbox" checked={guardarEnAgenda} onChange={(e) => setGuardarEnAgenda(e.target.checked)} />
            Guardar esta fecha en la agenda (aplica solo al firmar presencial)
          </label>

          <div className="divisor-ornamental"><span className="font-display text-xs uppercase tracking-widest">Firma presencial</span></div>

          <div>
            <label className="block font-display text-sm text-negro/70 mb-2">Firma del cliente</label>
            <FirmaCanvas ref={firmaRef} />
            <button type="button" onClick={() => firmaRef.current?.limpiar()} className="text-xs text-oro-oscuro underline mt-1">
              Limpiar firma
            </button>
          </div>

          {mensaje && <p className="text-sm text-oro-oscuro">{mensaje}</p>}

          <div className="flex flex-col gap-3 pt-2">
            <button
              onClick={handleDescargar}
              disabled={procesandoDescarga}
              className="font-display bg-white borde-oro text-oro-oscuro px-5 py-3 rounded-sm hover:bg-pergamino-suave transition-colors disabled:opacity-50"
            >
              {procesandoDescarga ? (verificando ? 'Verificando fecha...' : 'Guardando...') : 'Descargar PDF'}
            </button>
            <div className="flex gap-3">
              <button
                onClick={handleEnviarWhatsapp}
                disabled={procesandoWhatsapp}
                className="flex-1 font-display bg-oro text-white px-5 py-3 rounded-sm hover:bg-oro-oscuro transition-colors disabled:opacity-50"
              >
                {procesandoWhatsapp ? 'Preparando...' : 'Enviar por WhatsApp'}
              </button>
              <button
                onClick={handleEnviarCorreo}
                disabled={procesandoCorreo}
                className="flex-1 font-display bg-negro text-white px-5 py-3 rounded-sm hover:bg-oro-oscuro transition-colors disabled:opacity-50"
              >
                {procesandoCorreo ? 'Preparando...' : 'Enviar por correo'}
              </button>
            </div>
          </div>

          <div className="divisor-ornamental"><span className="font-display text-xs uppercase tracking-widest">O el cliente firma solo</span></div>

          <button
            onClick={handleCompartirLink}
            disabled={procesandoLink}
            className="w-full font-display borde-oro bg-white text-oro-oscuro px-5 py-3 rounded-sm hover:bg-pergamino-suave transition-colors disabled:opacity-50"
          >
            {procesandoLink ? 'Generando link...' : 'Compartir link para que el cliente firme'}
          </button>
          <p className="text-xs text-negro/40 text-center">
            Esto reserva la fecha y le manda un link único por WhatsApp para que firme desde su celular.
          </p>
        </div>
      </div>
    </div>
  )
}

function Campo({ label, value, onChange, type = 'text', placeholder = '', inputMode, maxLength }: { label: string; value: string; onChange: (v: string) => void; type?: string; placeholder?: string; inputMode?: 'numeric' | 'text' | 'email'; maxLength?: number }) {
  return (
    <div>
      <label className="block font-display text-sm text-negro/70 mb-1">{label}</label>
      <input
        type={type}
        value={value}
        placeholder={placeholder}
        inputMode={inputMode}
        maxLength={maxLength}
        onChange={(e) => onChange(e.target.value)}
        className="w-full borde-oro rounded-sm px-3 py-2 text-negro focus:outline-none focus:ring-1 focus:ring-oro"
      />
    </div>
  )
}

export default GenerarContrato