import { useRef, useEffect, useImperativeHandle, forwardRef } from 'react'
import SignaturePad from 'signature_pad'

export interface FirmaCanvasHandle {
  obtenerFirma: () => string | null
  limpiar: () => void
  estaVacio: () => boolean
}

const FirmaCanvas = forwardRef<FirmaCanvasHandle>((_, ref) => {
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const padRef = useRef<SignaturePad | null>(null)

  useEffect(() => {
    if (canvasRef.current) {
      padRef.current = new SignaturePad(canvasRef.current, {
        backgroundColor: 'rgb(255, 255, 255)',
        penColor: 'rgb(20, 20, 20)',
      })
    }
    return () => padRef.current?.off()
  }, [])

  useImperativeHandle(ref, () => ({
    obtenerFirma: () => (padRef.current && !padRef.current.isEmpty() ? padRef.current.toDataURL('image/png') : null),
    limpiar: () => padRef.current?.clear(),
    estaVacio: () => padRef.current?.isEmpty() ?? true,
  }))

  return (
    <div className="borde-oro rounded-sm overflow-hidden">
      <canvas ref={canvasRef} className="w-full h-40 touch-none" />
    </div>
  )
})

export default FirmaCanvas