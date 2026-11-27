import { useEffect, useRef, useState } from 'react';
import jsQR from 'jsqr';
import { Camera, Check, X, AlertCircle } from 'lucide-react';

interface QrScannerModalProps {
  onScanSuccess: (scannedText: string) => void;
  onClose: () => void;
}

export function QrScannerModal({ onScanSuccess, onClose }: QrScannerModalProps) {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [scanning, setScanning] = useState(true);
  const streamRef = useRef<MediaStream | null>(null);

  useEffect(() => {
    let active = true;

    async function startCamera() {
      try {
        if (!navigator.mediaDevices?.getUserMedia) {
          throw new Error('Camera API is not supported in this browser.');
        }
        const stream = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: 'environment' },
        });
        if (!active) {
          stream.getTracks().forEach((t) => t.stop());
          return;
        }
        streamRef.current = stream;
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          await videoRef.current.play();
        }
        requestAnimationFrame(tick);
      } catch (err) {
        if (active) {
          setErrorMsg(
            err instanceof Error ? err.message : 'Could not access device camera for QR scanning.'
          );
          setScanning(false);
        }
      }
    }

    function tick() {
      if (!active || !scanning) return;
      const video = videoRef.current;
      const canvas = canvasRef.current;
      if (video && canvas && video.readyState === video.HAVE_ENOUGH_DATA) {
        const ctx = canvas.getContext('2d');
        if (ctx) {
          canvas.width = video.videoWidth;
          canvas.height = video.videoHeight;
          ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
          const imgData = ctx.getImageData(0, 0, canvas.width, canvas.height);
          const code = jsQR(imgData.data, imgData.width, imgData.height, {
            inversionAttempts: 'dontInvert',
          });
          if (code && code.data) {
            setScanning(false);
            if (streamRef.current) {
              streamRef.current.getTracks().forEach((t) => t.stop());
            }
            onScanSuccess(code.data);
            return;
          }
        }
      }
      requestAnimationFrame(tick);
    }

    void startCamera();

    return () => {
      active = false;
      setScanning(false);
      if (streamRef.current) {
        streamRef.current.getTracks().forEach((t) => t.stop());
      }
    };
  }, [onScanSuccess, scanning]);

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Scan QR Code"
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/80 backdrop-blur-xs animate-in fade-in duration-150"
    >
      <div className="w-full max-w-md rounded-2xl bg-white dark:bg-zinc-900 border border-slate-200 dark:border-zinc-800 shadow-2xl overflow-hidden flex flex-col">
        <div className="px-5 py-4 border-b border-slate-100 dark:border-zinc-800 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Camera className="w-4 h-4 text-blue-700 dark:text-blue-400" />
            <h2 className="font-display text-sm font-semibold text-slate-900 dark:text-zinc-100">
              Scan Contact QR Code
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-100 dark:hover:bg-zinc-800 text-slate-700 dark:text-zinc-300 transition-colors cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 flex flex-col items-center justify-center space-y-4">
          {errorMsg ? (
            <div className="w-full p-4 rounded-xl bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-900/60 flex items-start gap-3 text-red-700 dark:text-red-300 text-xs">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <p>{errorMsg}</p>
            </div>
          ) : (
            <div className="relative w-full aspect-square rounded-xl bg-slate-950 overflow-hidden flex items-center justify-center border border-slate-200 dark:border-zinc-800">
              <video
                ref={videoRef}
                playsInline
                muted
                className="w-full h-full object-cover"
              />
              <canvas ref={canvasRef} className="hidden" />
              <div className="absolute inset-0 border-2 border-blue-500/60 rounded-xl pointer-events-none m-10 flex items-center justify-center">
                <div className="w-full h-0.5 bg-blue-500/80 animate-pulse" />
              </div>
            </div>
          )}

          <p className="text-xs text-center text-slate-500 dark:text-zinc-400">
            Center the Ceyboard contact QR code within the camera frame to import automatically.
          </p>
        </div>
      </div>
    </div>
  );
}
