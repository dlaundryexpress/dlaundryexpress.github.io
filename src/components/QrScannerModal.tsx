import React, { useEffect, useId, useRef, useState } from 'react';
import { Html5Qrcode } from 'html5-qrcode';
import { Camera, Keyboard, RefreshCw, X } from 'lucide-react';
import { extractTrackingTokenFromScan } from '../types/laundry';

interface QrScannerModalProps {
  open: boolean;
  title?: string;
  subtitle?: string;
  onClose: () => void;
  onDetected: (code: string) => void;
}

export function QrScannerModal({
  open,
  title = 'Scan Order QR Code',
  subtitle = 'Point your camera at the QR code on your receipt or laundry tag.',
  onClose,
  onDetected,
}: QrScannerModalProps) {
  const scannerElementId = useId().replace(/:/g, '_');
  const scannerRef = useRef<Html5Qrcode | null>(null);
  const [cameraError, setCameraError] = useState<string | null>(null);
  const [starting, setStarting] = useState(false);
  const [manualCode, setManualCode] = useState('');
  const [retryCount, setRetryCount] = useState(0);

  useEffect(() => {
    if (!open) return;

    let cancelled = false;
    setCameraError(null);
    setStarting(true);

    const startScanner = async () => {
      try {
        await new Promise((resolve) => setTimeout(resolve, 150));
        if (cancelled) return;

        const scanner = new Html5Qrcode(scannerElementId);
        scannerRef.current = scanner;

        const onSuccess = (decodedText: string) => {
          if (cancelled) return;
          const token = extractTrackingTokenFromScan(decodedText);
          if (token) {
            cancelled = true;
            scanner
              .stop()
              .catch(() => undefined)
              .finally(() => {
                try {
                  scanner.clear();
                } catch {
                  // Ignore clear error
                }
                onDetected(token);
              });
          }
        };

        try {
          await scanner.start(
            { facingMode: 'environment' },
            { fps: 10, qrbox: { width: 230, height: 230 } },
            onSuccess,
            () => undefined
          );
        } catch {
          const cameras = await Html5Qrcode.getCameras();
          if (!cameras || cameras.length === 0) {
            throw new Error('No camera was found on this device.');
          }
          await scanner.start(
            cameras[0].id,
            { fps: 10, qrbox: { width: 230, height: 230 } },
            onSuccess,
            () => undefined
          );
        }

        if (!cancelled) {
          setStarting(false);
        }
      } catch (err) {
        if (!cancelled) {
          setStarting(false);
          const msg =
            err instanceof Error
              ? err.message
              : 'Unable to access the camera. Please check your browser camera permissions.';
          setCameraError(msg);
        }
      }
    };

    startScanner();

    return () => {
      cancelled = true;
      const active = scannerRef.current;
      scannerRef.current = null;
      if (active) {
        active
          .stop()
          .catch(() => undefined)
          .finally(() => {
            try {
              active.clear();
            } catch {
              // Ignore cleanup error
            }
          });
      }
    };
  }, [open, scannerElementId, retryCount, onDetected]);

  if (!open) return null;

  const handleManualSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const token = extractTrackingTokenFromScan(manualCode);
    if (!token) return;
    setManualCode('');
    onDetected(token);
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-950/75 backdrop-blur-sm flex items-center justify-center p-4">
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl w-full max-w-md overflow-hidden shadow-xl">
        <div className="flex items-center justify-between px-5 py-4 border-b border-slate-200 dark:border-slate-800">
          <div className="min-w-0">
            <h3 className="text-base font-semibold text-slate-900 dark:text-white truncate">
              {title}
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              {subtitle}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close QR scanner"
            className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-lg text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors shrink-0"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-5 space-y-4">
          <div className="relative rounded-xl overflow-hidden bg-slate-950 aspect-square max-h-[290px] w-full flex items-center justify-center">
            <div id={scannerElementId} className="w-full h-full" />
            {starting && !cameraError && (
              <div className="absolute inset-0 flex flex-col items-center justify-center text-white/90 bg-slate-900/90 gap-2 p-4 text-center">
                <Camera className="w-8 h-8 text-sky-400" />
                <p className="text-sm font-medium">Preparing camera...</p>
              </div>
            )}
            {cameraError && (
              <div className="absolute inset-0 flex flex-col items-center justify-center text-slate-200 bg-slate-900 p-6 text-center gap-3">
                <Camera className="w-8 h-8 text-amber-400" />
                <p className="text-sm font-medium text-white">
                  Camera Unavailable
                </p>
                <p className="text-xs text-slate-300 leading-relaxed">
                  {cameraError}
                </p>
                <button
                  type="button"
                  onClick={() => setRetryCount((c) => c + 1)}
                  className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium bg-sky-600 text-white rounded-lg hover:bg-sky-500 transition-colors"
                >
                  <RefreshCw className="w-3.5 h-3.5" />
                  Try Again
                </button>
              </div>
            )}
          </div>

          <form
            onSubmit={handleManualSubmit}
            className="space-y-2 pt-2 border-t border-slate-100 dark:border-slate-800"
          >
            <label className="flex items-center gap-1.5 text-xs font-medium text-slate-600 dark:text-slate-300">
              <Keyboard className="w-3.5 h-3.5 text-slate-400 dark:text-slate-500" />
              Or enter the tracking code / order number manually:
            </label>
            <div className="flex gap-2">
              <input
                type="text"
                value={manualCode}
                onChange={(e) => setManualCode(e.target.value)}
                placeholder="Example: DLX-8F3A9C2E or ORD-..."
                className="flex-1 min-h-[44px] px-3 py-2 text-sm font-mono bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-slate-100 border border-slate-200 dark:border-slate-700 rounded-lg placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-sky-500 focus:bg-white dark:focus:bg-slate-800"
              />
              <button
                type="submit"
                className="min-h-[44px] px-4 py-2 text-sm font-medium text-white bg-[#0F2547] dark:bg-sky-600 rounded-lg hover:bg-slate-800 dark:hover:bg-sky-500 transition-colors whitespace-nowrap shrink-0"
              >
                Search
              </button>
            </div>
          </form>
        </div>
      </div>
    </div>
  );
}
