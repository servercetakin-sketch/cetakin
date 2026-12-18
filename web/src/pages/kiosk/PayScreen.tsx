import { QRCodeSVG } from 'qrcode.react';
import { rupiah, useCountdown } from '../../lib/format';
import type { Order } from '../../types';
import { KButton } from './ui';

interface Props {
  order: Order;
  busy: boolean;
  onCancel: () => void;
  nmid: string;
}

/** QR Bayar: rincian tagihan + QRIS. Cetak dimulai otomatis setelah lunas; waktu habis → KioskApp kembali ke layar awal. */
export function PayScreen({ order, busy, nmid, onCancel }: Props) {
  const { seconds, label } = useCountdown(order.expiresAt);
  const formula = [
    order.bwPages ? `${order.bwPages} × ${rupiah(order.priceBw)}` : null,
    order.colorPages ? `${order.colorPages} × ${rupiah(order.priceColor)}` : null,
  ]
    .filter(Boolean)
    .join(' + ');

  return (
    <div className="mx-auto flex w-full max-w-xl flex-col px-5 py-6 kiosk:absolute kiosk:left-[70px] kiosk:top-[160px] kiosk:h-[616px] kiosk:w-[1300px] kiosk:max-w-none kiosk:flex-row kiosk:justify-between kiosk:p-0">
      {/* HP: tagihan → QRIS → order & Batalkan (kolom kiri "contents" + order) */}
      <div className="contents kiosk:flex kiosk:w-[630px] kiosk:flex-col">
        <h2 className="text-2xl font-bold tracking-tight kiosk:text-[32px]">Tagihan</h2>
        <div className="mt-4 rounded-2xl border border-[#c9ccd6] bg-white px-4 py-5 text-sm kiosk:mt-6 kiosk:px-[17px] kiosk:py-6 kiosk:text-[16px] shadow-[0_24px_48px_-32px_rgba(19,20,28,.35)]">
          {order.bwPages > 0 && <Line dot="bg-ink" label="Hitam-putih" value={`${order.bwPages} hal`} />}
          {order.colorPages > 0 && <Line dot="bg-magenta" label="Berwarna" value={`${order.colorPages} hal`} />}
          <Line label={formula} value={rupiah(order.subtotal)} muted />
          {order.discount > 0 && <Line label={`Promo ${order.promoName ?? ''}`} value={`- ${rupiah(order.discount)}`} muted />}
          <Line label="Biaya layanan" value={rupiah(order.serviceFee)} muted />
          <div className="mt-4 flex items-center justify-between border-t border-line pt-6">
            <span className="font-semibold">Total Pembayaran</span>
            <span className="text-2xl font-semibold kiosk:text-[32px]">{rupiah(order.total)}</span>
          </div>
        </div>
        <p className="order-last mt-6 text-sm text-[#3c3e48] kiosk:order-none kiosk:text-[16px]">
          Order #{order.id} · {order.phoneMasked}
        </p>
        <KButton variant="outline" className="order-last mt-4 w-full border-line sm:w-[194px] kiosk:order-none kiosk:mt-auto" onClick={onCancel} disabled={busy}>
          Batalkan
        </KButton>
      </div>

      <div className="mt-6 flex w-full flex-col items-center rounded-[24px] border border-[#c9ccd6] bg-white px-5 py-6 kiosk:mt-0 kiosk:w-[638px] kiosk:px-10 kiosk:pb-0 kiosk:pt-[26px] shadow-[0_24px_48px_-32px_rgba(19,20,28,.35)]">
        <h3 className="w-full text-center text-xl font-bold kiosk:text-[24px]">Scan QRIS untuk bayar</h3>
        <div className="mt-6 flex w-full max-w-[304px] flex-col items-center rounded-2xl border border-sky-400 p-[17px] kiosk:mt-[26px]">
          <div className="relative flex aspect-square w-full max-w-[270px] items-center justify-center rounded-xl border-2 border-ink kiosk:h-[272px] kiosk:w-[270px]">
            {order.qrString && <QRCodeSVG value={order.qrString} size={232} level="M" fgColor="#13141c" />}
          </div>
          <p className="mt-4 text-base text-[#5b5e6a] kiosk:text-[18px]">QRIS · NMID {nmid}</p>
        </div>
        <p className="mt-6 text-center text-sm kiosk:mt-[38px] kiosk:text-[16px]">Semua e-wallet &amp; m-banking (GoPay, OVO, DANA, BCA, Mandiri)</p>
        <span className={`mt-4 flex h-12 items-center rounded-xl px-6 text-base font-semibold kiosk:text-[19px] ${seconds < 60 ? 'bg-red-50 text-red-600' : 'bg-sun-50 text-sun-600'}`}>
          Berlaku {label}
        </span>
        <p className="mt-4 text-[14px] text-[#5b5e6a]">Cetak dimulai otomatis setelah lunas.</p>
      </div>
    </div>
  );
}

function Line({ label, value, muted, dot }: { label: string; value: string; muted?: boolean; dot?: string }) {
  return (
    <div className="flex items-center justify-between py-1.5">
      <span className={`flex items-center gap-2.5 ${muted ? 'text-[#3c3e48]' : ''}`}>
        {dot && <span className={`h-4 w-4 rounded-full ${dot}`} />}
        {label}
      </span>
      <span className={muted ? '' : 'font-semibold'}>{value}</span>
    </div>
  );
}
