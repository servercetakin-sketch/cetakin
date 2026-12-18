import { AlertTriangle, Lock } from 'lucide-react';
import { useEffect, useState } from 'react';
import { SuccessBadge } from '../../components/Logo';
import type { Order } from '../../types';
import { KButton } from './ui';

const RETURN_SECONDS = 15;

/** Lunas 1–3: progres cetak, lalu kembali ke layar awal dalam 15 detik. */
export function PrintScreen({ order, printed, onDone }: { order: Order; printed: number; onDone: () => void }) {
  const total = order.totalPages;
  const done = order.status === 'printed';
  const failed = order.status === 'print_failed' || order.status === 'print_paused';
  const pct = total ? Math.min(100, Math.round((printed / total) * 100)) : 0;
  const [left, setLeft] = useState(RETURN_SECONDS);

  useEffect(() => {
    if (!done) return;
    setLeft(RETURN_SECONDS);
    const t = setInterval(() => setLeft((s) => s - 1), 1000);
    return () => clearInterval(t);
  }, [done]);
  useEffect(() => {
    if (done && left <= 0) onDone();
  }, [done, left, onDone]);

  return (
    <div className="mx-auto flex w-full max-w-xl flex-col items-center px-5 py-8 text-center kiosk:absolute kiosk:left-[290px] kiosk:top-[210px] kiosk:w-[860px] kiosk:max-w-none kiosk:p-0">
      {failed ? (
        <div className="flex h-[62px] w-[62px] items-center justify-center rounded-full bg-amber-100 text-amber-600">
          <AlertTriangle className="h-8 w-8" />
        </div>
      ) : (
        <SuccessBadge />
      )}
      <h2 className="mt-4 text-2xl font-bold tracking-tight kiosk:text-[32px]">
        {failed ? 'Pembayaran berhasil, cetak tertunda' : 'Pembayaran berhasil, sedang mencetak'}
      </h2>
      <p className="mt-3 text-sm text-[#3c3e48] kiosk:text-[16px]">
        Order <b className="text-ink">#{order.id}</b> •{' '}
        {failed ? `${order.failureReason ?? 'Printer bermasalah'}. Petugas sudah dinotifikasi.` : 'Jangan tinggalkan kiosk hingga seluruh halaman selesai.'}
      </p>

      <div className="mt-6 w-full rounded-2xl border border-[#c9ccd6] bg-white px-4 py-6 text-left kiosk:px-[17px] kiosk:py-[30px] shadow-[0_24px_48px_-32px_rgba(19,20,28,.35)]">
        <div className="flex items-baseline justify-between">
          <span className="text-[16px] font-semibold">Mencetak Halaman</span>
          <span className="text-[16px] font-semibold">
            {printed} / {total}
          </span>
        </div>
        <div className="mt-4 h-4 overflow-hidden rounded-full bg-[#ececec]">
          <div
            className={`h-full rounded-full transition-[width] duration-500 ${failed ? 'bg-amber-500' : 'bg-cmy'}`}
            style={{ width: `${Math.max(pct, 4)}%` }}
          />
        </div>
      </div>

      <p className="mt-8 text-sm text-[#3c3e48] kiosk:text-[16px]">Ambil hasil di slot output bawah. Struk dikirim ke WhatsApp Anda.</p>
      <p className="mt-3 flex items-center justify-center gap-1.5 text-sm text-[#a4a6b0] kiosk:text-[15px]">
        <Lock className="h-4 w-4 shrink-0 text-sun-600" /> File dihapus otomatis setelah selesai · kembali ke layar awal dalam {done ? left : RETURN_SECONDS} detik
      </p>
      <KButton variant={done ? 'primary' : 'outline'} className="mt-6 w-full border-line sm:w-[194px]" disabled={!done && !failed} onClick={onDone}>
        Selesai
      </KButton>
    </div>
  );
}
