'use client';

import React, { useEffect, useRef, useState } from 'react';
import { Camera, CameraOff, Loader2, X } from 'lucide-react';
import { toast } from 'sonner';
import { api } from '@/lib/api';
import type { BarcodeLookupResult } from '@/types/api';

interface BarcodeScannerModalProps {
  open: boolean;
  onClose: () => void;
  warehouseId?: number;
  onItemScanned: (result: BarcodeLookupResult) => void;
}

const SCAN_COOLDOWN_MS = 1500;
const READER_ELEMENT_ID = 'pharmacare-qr-reader';

function playBeep() {
  try {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.value = 1046;
    gain.gain.value = 0.08;
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + 0.12);
    setTimeout(() => ctx.close().catch(() => {}), 250);
  } catch {
    // Ignore audio errors on restricted devices
  }
}

export function BarcodeScannerModal({
  open,
  onClose,
  warehouseId,
  onItemScanned,
}: BarcodeScannerModalProps) {
  const [status, setStatus] = useState<'starting' | 'active' | 'error'>('starting');
  const [errorMessage, setErrorMessage] = useState<string>('');
  const [lookingUp, setLookingUp] = useState(false);

  const scannerRef = useRef<{
    stop: () => Promise<void>;
    clear: () => void;
    isScanning: boolean;
  } | null>(null);
  const lastScanRef = useRef<{ code: string; time: number }>({ code: '', time: 0 });
  const busyRef = useRef(false);

  useEffect(() => {
    if (!open) return;

    let cancelled = false;
    setStatus('starting');
    setErrorMessage('');

    const startScanner = async () => {
      try {
        const { Html5Qrcode } = await import('html5-qrcode');
        if (cancelled) return;

        const html5Qrcode = new Html5Qrcode(READER_ELEMENT_ID);
        scannerRef.current = html5Qrcode;

        await html5Qrcode.start(
          { facingMode: 'environment' },
          {
            fps: 10,
            qrbox: { width: 240, height: 240 },
            aspectRatio: 1.0,
          },
          async (decodedText: string) => {
            const code = decodedText.trim();
            if (!code) return;

            const now = Date.now();
            if (
              lastScanRef.current.code === code &&
              now - lastScanRef.current.time < SCAN_COOLDOWN_MS
            ) {
              return;
            }
            if (busyRef.current) return;

            lastScanRef.current = { code, time: now };
            busyRef.current = true;
            setLookingUp(true);

            try {
              const res = await api.get<BarcodeLookupResult>(
                `/items/barcode/${encodeURIComponent(code)}`,
                {
                  query: warehouseId ? { warehouse_id: warehouseId } : undefined,
                  silentError: true,
                }
              );
              playBeep();
              toast.success(
                `Added ${res.data.item.name} (${res.data.item_unit.unit_name})`
              );
              onItemScanned(res.data);
            } catch (err) {
              const msg =
                err instanceof Error ? err.message : `Barcode "${code}" not found`;
              toast.error(msg);
            } finally {
              busyRef.current = false;
              if (!cancelled) setLookingUp(false);
            }
          },
          () => {
            // Ignore per-frame decode misses
          }
        );

        if (!cancelled) {
          setStatus('active');
        }
      } catch (err) {
        if (cancelled) return;
        const raw = err instanceof Error ? err.message : String(err);
        const isHttpsHint =
          typeof window !== 'undefined' &&
          window.location.protocol !== 'https:' &&
          window.location.hostname !== 'localhost';
        setStatus('error');
        setErrorMessage(
          isHttpsHint
            ? 'Camera blocked on HTTP. Android Chrome requires HTTPS (or localhost) for camera access. Use ngrok / next dev --experimental-https or the manual barcode input.'
            : raw || 'Unable to start camera. Please check camera permissions and use manual input as fallback.'
        );
      }
    };

    startScanner();

    return () => {
      cancelled = true;
      const inst = scannerRef.current;
      scannerRef.current = null;
      if (inst) {
        if (inst.isScanning) {
          inst
            .stop()
            .then(() => inst.clear())
            .catch(() => {});
        } else {
          try {
            inst.clear();
          } catch {
            // ignore
          }
        }
      }
    };
  }, [open, warehouseId, onItemScanned]);

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/75 p-4">
      <div className="w-full max-w-md overflow-hidden rounded-2xl bg-white shadow-2xl">
        <div className="flex items-center justify-between border-b border-slate-200 px-4 py-3">
          <div className="flex items-center gap-2">
            <Camera className="h-5 w-5 text-brand-700" />
            <h2 className="text-sm font-bold text-slate-900">
              Scan QR / Barcode
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close scanner"
            className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 hover:text-slate-900"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="p-4 space-y-3">
          <div className="relative overflow-hidden rounded-xl bg-slate-950 min-h-[260px] flex items-center justify-center">
            <div id={READER_ELEMENT_ID} className="w-full" />

            {status === 'starting' && (
              <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 bg-slate-950/90 text-white text-xs">
                <Loader2 className="h-6 w-6 animate-spin text-brand-400" />
                <span>Starting rear camera…</span>
              </div>
            )}

            {status === 'error' && (
              <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 bg-slate-950 p-5 text-center text-white">
                <CameraOff className="h-8 w-8 text-rose-400" />
                <p className="text-xs text-slate-200 leading-relaxed">{errorMessage}</p>
              </div>
            )}

            {lookingUp && (
              <div className="absolute top-3 left-1/2 -translate-x-1/2 inline-flex items-center gap-1.5 rounded-full bg-brand-700/95 px-3 py-1 text-xs font-semibold text-white shadow">
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
                Looking up item…
              </div>
            )}
          </div>

          <p className="text-center text-xs text-slate-500">
            Point the rear camera at the medicine QR or barcode. Duplicate scans within{' '}
            <span className="font-semibold">1.5s</span> are automatically ignored.
          </p>

          <button
            type="button"
            onClick={onClose}
            className="w-full rounded-lg border border-slate-200 bg-white py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50"
          >
            Done Scanning
          </button>
        </div>
      </div>
    </div>
  );
}
