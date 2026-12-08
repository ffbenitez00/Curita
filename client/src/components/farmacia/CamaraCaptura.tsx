import { Button, Spinner } from '@heroui/react';
import { Camera } from 'lucide-react';
import { useCallback, useEffect, useRef, useState } from 'react';

type Props = {
  onCapturar: (archivo: File) => void;
  onCancelar: () => void;
};

type EstadoCamara = 'solicitando' | 'lista' | 'error';

/** Suficiente para leer un remito sin mandar una foto enorme al modelo. */
const MAX_LADO = 1600;

function mensajeDeErrorCamara(causa: unknown): string {
  const nombre = (causa as { name?: string } | null)?.name;
  switch (nombre) {
    case 'NotAllowedError':
    case 'PermissionDeniedError':
    case 'SecurityError':
      return 'No se autorizó el uso de la cámara. Revisá el permiso del navegador o adjuntá una imagen.';
    case 'NotFoundError':
    case 'DevicesNotFoundError':
      return 'No se encontró una cámara disponible. Adjuntá una imagen.';
    case 'NotReadableError':
    case 'TrackStartError':
      return 'La cámara está siendo usada por otra aplicación. Cerrala y reintentá.';
    default:
      return 'No se pudo acceder a la cámara. Adjuntá una imagen.';
  }
}

/**
 * Vista previa de la cámara para sacar una foto del remito. `getUserMedia`
 * dispara el pedido de permiso del navegador; si se rechaza, el formulario
 * sigue funcionando con el archivo adjunto.
 */
export function CamaraCaptura({ onCapturar, onCancelar }: Props) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const [estado, setEstado] = useState<EstadoCamara>('solicitando');
  const [error, setError] = useState<string | null>(null);
  const [capturando, setCapturando] = useState(false);
  const [intento, setIntento] = useState(0);

  const detener = useCallback(() => {
    for (const track of streamRef.current?.getTracks() ?? []) {
      track.stop();
    }
    streamRef.current = null;
    if (videoRef.current) videoRef.current.srcObject = null;
  }, []);

  useEffect(() => {
    let cancelado = false;

    async function iniciar() {
      if (!navigator.mediaDevices?.getUserMedia) {
        setError('Tu navegador no permite usar la cámara. Adjuntá una imagen.');
        setEstado('error');
        return;
      }

      try {
        const stream = await navigator.mediaDevices.getUserMedia({
          audio: false,
          video: {
            facingMode: { ideal: 'environment' },
            width: { ideal: 1920 },
            height: { ideal: 1080 },
          },
        });
        if (cancelado) {
          for (const track of stream.getTracks()) track.stop();
          return;
        }
        streamRef.current = stream;
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          await videoRef.current.play().catch(() => undefined);
        }
        setEstado('lista');
      } catch (causa) {
        if (cancelado) return;
        detener();
        setError(mensajeDeErrorCamara(causa));
        setEstado('error');
      }
    }

    void iniciar();

    return () => {
      cancelado = true;
      detener();
    };
  }, [detener, intento]);

  function reintentar() {
    setError(null);
    setEstado('solicitando');
    setIntento((valor) => valor + 1);
  }

  async function capturar() {
    const video = videoRef.current;
    if (!video || video.videoWidth === 0 || video.videoHeight === 0) {
      setError(
        'La cámara todavía no está lista. Esperá un instante y reintentá.',
      );
      return;
    }

    setCapturando(true);
    setError(null);
    try {
      const escala = Math.min(
        1,
        MAX_LADO / Math.max(video.videoWidth, video.videoHeight),
      );
      const canvas = document.createElement('canvas');
      canvas.width = Math.max(1, Math.round(video.videoWidth * escala));
      canvas.height = Math.max(1, Math.round(video.videoHeight * escala));
      const contexto = canvas.getContext('2d');
      if (!contexto) throw new Error('No se pudo preparar la imagen.');

      contexto.drawImage(video, 0, 0, canvas.width, canvas.height);
      const blob = await new Promise<Blob | null>((resolver) =>
        canvas.toBlob(resolver, 'image/jpeg', 0.9),
      );
      if (!blob) throw new Error('No se pudo generar la foto.');

      detener();
      onCapturar(
        new File([blob], `remito-camara-${Date.now()}.jpg`, {
          type: 'image/jpeg',
        }),
      );
    } catch {
      setError('No se pudo tomar la foto. Reintentá o adjuntá una imagen.');
    } finally {
      setCapturando(false);
    }
  }

  function cancelar() {
    detener();
    onCancelar();
  }

  return (
    <div className="space-y-2 rounded-lg border border-border bg-pure-white p-3">
      {estado === 'error' ? (
        <p role="alert" className="text-sm text-red-600">
          {error}
        </p>
      ) : (
        <div className="relative aspect-video overflow-hidden rounded-lg bg-black">
          <video
            ref={videoRef}
            className="size-full object-cover"
            muted
            playsInline
            aria-label="Vista previa de la cámara"
          />
          {estado === 'solicitando' ? (
            <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 bg-black/70 text-sm text-pure-white">
              <Spinner />
              <span>Esperando permiso para usar la cámara…</span>
            </div>
          ) : null}
        </div>
      )}

      {error && estado !== 'error' ? (
        <p role="alert" className="text-sm text-red-600">
          {error}
        </p>
      ) : null}

      <div className="flex flex-wrap gap-2">
        {estado === 'error' ? (
          <Button
            type="button"
            size="sm"
            variant="secondary"
            onPress={reintentar}
          >
            Reintentar
          </Button>
        ) : (
          <Button
            type="button"
            size="sm"
            isDisabled={estado !== 'lista' || capturando}
            onPress={() => void capturar()}
          >
            <Camera className="size-4" aria-hidden="true" />
            {capturando ? 'Tomando foto…' : 'Tomar foto'}
          </Button>
        )}
        <Button type="button" size="sm" variant="secondary" onPress={cancelar}>
          Cancelar cámara
        </Button>
      </div>

      <p className="text-xs text-primary-dark/60">
        El navegador te va a pedir permiso para usar la cámara. La foto no se
        envía hasta que toques «Leer imagen».
      </p>
    </div>
  );
}
