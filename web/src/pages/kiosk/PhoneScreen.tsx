import { ArrowRight, Delete } from 'lucide-react';
import { useState } from 'react';
import { groupPhone } from '../../lib/format';
import { KButton, Spinner } from './ui';

interface Props {
  busy: boolean;
  error: string | null;
  onCancel: () => void;
  onSubmit: (phone: string) => void;
}

/** Masukan No HP dengan keypad layar sentuh. */
export function PhoneScreen({ busy, error, onCancel, onSubmit }: Props) {
  const [digits, setDigits] = useState('');
  const valid = /^08\d{8,11}$/.test(digits);

  const press = (k: string) => {
    if (k === 'C') return setDigits('');
    if (k === 'del') return setDigits((d) => d.slice(0, -1));
    setDigits((d) => (d.length >= 13 ? d : d + k));
  };

  return (
    <div className="mx-auto flex w-full max-w-md flex-col px-5 py-6 kiosk:absolute kiosk:left-[70px] kiosk:top-[240px] kiosk:h-[400px] kiosk:w-[1300px] kiosk:max-w-none kiosk:flex-row kiosk:items-start kiosk:justify-between kiosk:p-0">
      {/* HP: kolom kiri "contents" supaya keypad bisa disisipkan sebelum tombol */}
      <div className="contents kiosk:mt-[38px] kiosk:flex kiosk:w-[640px] kiosk:flex-col">
        <h2 className="text-2xl font-bold tracking-tight sm:text-3xl kiosk:text-[40px]">Masukkan nomor HP</h2>
        <p className="mt-3 text-sm text-[#3c3e48] kiosk:text-[17px]">Untuk kirim struk dan menghubungi bila ada kendala cetak.</p>
        <label className="mt-6 text-sm font-semibold kiosk:mt-12 kiosk:text-[16px]">Nomor WhatsApp</label>
        <div
          className={`mt-3 flex h-14 items-center rounded-[14px] border bg-white px-5 text-xl kiosk:h-[72px] kiosk:text-[26px] font-medium tracking-wide ${
            error ? 'border-red-400 bg-red-50' : 'border-magenta'
          }`}
        >
          {digits ? groupPhone(digits) : <span className="text-[#b3b5bd]">0812 3456 4471</span>}
          <span className="ml-0.5 h-8 w-[2px] animate-pulse bg-magenta" />
        </div>
        <p className={`mt-2 min-h-6 text-sm kiosk:h-6 kiosk:text-[15px] ${error ? 'text-red-600' : 'text-muted'}`}>
          {error ?? (digits && !valid ? 'Nomor diawali 08, 10–13 digit' : '')}
        </p>
        <div className="order-last mt-6 flex gap-4 kiosk:order-none kiosk:mt-2">
          <KButton variant="outline" className="w-[110px] px-0" onClick={onCancel} disabled={busy}>
            Batal
          </KButton>
          <KButton className="flex-1" disabled={!valid || busy} onClick={() => onSubmit(digits)}>
            {busy ? <Spinner /> : <>Mulai Cetak <ArrowRight className="h-5 w-5" /></>}
          </KButton>
        </div>
      </div>

      <div className="mt-2 grid w-full grid-cols-3 gap-3 kiosk:mt-0 kiosk:w-[530px] kiosk:gap-4">
        {['1', '2', '3', '4', '5', '6', '7', '8', '9', 'C', '0', 'del'].map((k) => (
          <button
            key={k}
            onClick={() => press(k)}
            className={`flex h-16 items-center justify-center kiosk:h-[88px] rounded-2xl border text-[22px] font-semibold shadow-[0_14px_28px_-18px_rgba(19,20,28,.35)] transition active:scale-95 ${
              k === 'C' ? 'border-brand-200 bg-[#fdecf2] active:bg-brand-100' : 'border-line bg-white active:bg-sky-50'
            }`}
            aria-label={k === 'del' ? 'Hapus' : k}
          >
            {k === 'del' ? <Delete className="h-7 w-7" /> : k}
          </button>
        ))}
      </div>
    </div>
  );
}
