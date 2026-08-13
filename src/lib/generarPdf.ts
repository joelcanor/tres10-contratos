import jsPDF from 'jspdf'
import logo from '../assets/icon512.png'
import sello from '../assets/sello.png'

export interface DatosContrato {
  clienteNombre: string
  lugarEvento: string
  fecha: string
  horario: string
  motivoEvento: string
  costoTotal: number
  adelanto: number
  firmaDataUrl: string
}

const MARGEN = 20
const ALTO_PAGINA = 297

export function generarContratoPDF(datos: DatosContrato): jsPDF {
  const restante = datos.costoTotal - datos.adelanto
  const doc = new jsPDF({ unit: 'mm', format: 'a4' })
  const anchoPagina = doc.internal.pageSize.getWidth()
  const anchoTexto = anchoPagina - MARGEN * 2

  let y = 15

  const saltoDePaginaSiHaceFalta = (espacioNecesario: number) => {
    if (y + espacioNecesario > ALTO_PAGINA - 20) {
      doc.addPage()
      y = 20
    }
  }

  const escribirParrafo = (texto: string, opciones: { negrita?: boolean; tamano?: number; espacioDespues?: number } = {}) => {
    const { negrita = false, tamano = 10, espacioDespues = 6 } = opciones
    doc.setFont('helvetica', negrita ? 'bold' : 'normal')
    doc.setFontSize(tamano)
    const lineas = doc.splitTextToSize(texto, anchoTexto)
    saltoDePaginaSiHaceFalta(lineas.length * 5)
    doc.text(lineas, MARGEN, y)
    y += lineas.length * 5 + espacioDespues
  }

  const escribirSubtitulo = (texto: string) => {
    saltoDePaginaSiHaceFalta(10)
    doc.setFont('helvetica', 'bold')
    doc.setFontSize(11)
    doc.text(texto, MARGEN, y)
    y += 6
  }

  doc.addImage(logo, 'PNG', anchoPagina / 2 - 15, y, 30, 30)
  y += 36
  doc.setFont('times', 'bold')
  doc.setFontSize(16)
  doc.text('CONTRATO DE PRESENTACIÓN MUSICAL', anchoPagina / 2, y, { align: 'center' })
  y += 10

  escribirParrafo(
    `Entre las partes involucradas, el suscrito contrato tiene como objeto la presentación del grupo musical "Los De La 3-10" en el evento del ciudadano(a) ${datos.clienteNombre}. La presentación se llevará a cabo durante el horario de ${datos.horario}, el día ${datos.fecha}. El costo total del servicio ascenderá a $${datos.costoTotal.toLocaleString('es-MX')} MXN.`,
    { espacioDespues: 8 }
  )

  escribirParrafo(`Lugar del Evento: ${datos.lugarEvento}`, { negrita: true, espacioDespues: 2 })
  escribirParrafo(`Horario de Presentación: ${datos.horario}`, { negrita: true, espacioDespues: 2 })
  escribirParrafo(`Motivo del Evento: ${datos.motivoEvento}`, { negrita: true, espacioDespues: 8 })

  doc.setFont('helvetica', 'bold')
  doc.setFontSize(11)
  doc.text('-------------- TÉRMINOS Y CONDICIONES --------------', anchoPagina / 2, y, { align: 'center' })
  y += 10

  escribirSubtitulo('Pago Inicial:')
  escribirParrafo(
    'Al formalizar este contrato, el contratante se compromete a abonar un anticipo mínimo del equivalente al 40% del monto total acordado.'
  )
  escribirParrafo(`1.1 Anticipo: $${datos.adelanto.toLocaleString('es-MX')} MXN.`, { espacioDespues: 2 })
  escribirParrafo(`1.2 Restante a liquidar el día del evento: $${restante.toLocaleString('es-MX')} MXN.`, { espacioDespues: 8 })

  escribirSubtitulo('Responsabilidad Económica:')
  escribirParrafo(
    'El contratante asume la responsabilidad de cubrir cualquier costo derivado de daños a personas, vehículos o equipo causados por incidentes durante el evento.'
  )

  escribirSubtitulo('Condiciones del Lugar:')
  escribirParrafo(
    'Se requiere que el lugar de la actuación sea amplio y adecuado, preferiblemente cubierto para resguardar completamente el equipo. En caso de utilizar lona, esta deberá ser suficiente para cubrir todo el equipo.'
  )

  escribirSubtitulo('Suministro de Energía Eléctrica:')
  escribirParrafo(
    'El contratante se compromete a garantizar un suministro de energía eléctrica confiable del lugar del evento o en su defecto la renta de un generador.'
  )

  escribirSubtitulo('Puntualidad:')
  escribirParrafo(
    'El grupo musical se compromete a ser puntual en la llegada al lugar del evento, cumpliendo con el horario acordado.'
  )

  escribirSubtitulo('Reagendamiento por Cambio de Fecha:')
  escribirParrafo(
    'En caso de que el contratante decida cambiar la fecha del evento después de la firma de este contrato, el anticipo pagado no será reembolsable bajo ninguna circunstancia. El contratante acepta que el anticipo será considerado irrevocable en caso de cambio de fecha por su parte, independientemente de la causa del cambio de fecha.',
    { espacioDespues: 10 }
  )

  escribirParrafo(
    `Las partes involucradas manifiestan su conformidad con los términos y condiciones estipulados en este contrato, el cual se firma el día ${datos.fecha}.`,
    { negrita: true, espacioDespues: 14 }
  )

  saltoDePaginaSiHaceFalta(45)

  doc.addImage(datos.firmaDataUrl, 'PNG', MARGEN, y, 55, 22)
  doc.line(MARGEN, y + 24, MARGEN + 55, y + 24)
  doc.setFont('helvetica', 'normal')
  doc.setFontSize(9)
  doc.text('Firma del contratante', MARGEN, y + 29)

  const xSello = anchoPagina - MARGEN - 32
  doc.addImage(sello, 'PNG', xSello, y - 3, 28, 28)
  doc.line(xSello - 5, y + 24, xSello + 32, y + 24)
  doc.text('Firma de los integrantes y responsables del grupo', xSello - 5, y + 29, { maxWidth: 42 })

  return doc
}