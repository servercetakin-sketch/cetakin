import { ArrowRight } from 'lucide-react';
import { Logo } from '../../components/Logo';
import { rupiah } from '../../lib/format';
import type { KioskInfo } from '../../types';

/** Layar Awal (putih) — sesuai frame "Layar Awal Putih". */
export function WelcomeScreen({ info, onStart }: { info: KioskInfo; onStart: () => void }) {
  const online = info.kiosk.active && info.kiosk.printerStatus === 'online';
  const t = info.tariff;

  return (
    <div className="relative flex min-h-dvh w-full flex-col overflow-hidden bg-[#f6f6f8] px-5 py-6 text-ink sm:px-8 kiosk:block kiosk:h-full kiosk:min-h-0 kiosk:p-0">
      <DotArc />

      {/* Frame 13 */}
      <div className="flex items-center justify-between gap-3 kiosk:absolute kiosk:left-[70px] kiosk:top-[40px] kiosk:h-[72px] kiosk:w-[1300px]">
        <Logo className="h-10 kiosk:h-[68px]" />
        <div className="flex shrink-0 items-center gap-2 rounded-full bg-[#e6e7eb] px-3 py-1.5 text-xs font-medium kiosk:gap-2.5 kiosk:px-5 kiosk:py-2.5 kiosk:text-[17px]">
          <span className={`h-2.5 w-2.5 rounded-full ${online ? 'bg-sky-400' : 'bg-red-500'}`} />
          {online ? 'Printer Online' : 'Printer Offline'}
        </div>
      </div>

      {/* Frame 12 */}
      <div className="my-auto py-10 kiosk:absolute kiosk:left-[70px] kiosk:top-[248px] kiosk:my-0 kiosk:w-[695px] kiosk:py-0">
        <span className="inline-flex rounded-full bg-sun-50 px-4 py-1.5 text-[15px] font-medium text-sun-600">Self Printing</span>
        <h1 className="mt-5 text-4xl font-bold leading-[1.07] sm:text-5xl kiosk:text-[62px] tracking-tight">
          Print sendiri,
          <br />
          cetak tanpa antre.
        </h1>
        <p className="mt-6 text-base text-muted kiosk:text-[17px]">Upload dari HP, pilih warna, bayar, tercetak.</p>
        <button
          onClick={onStart}
          disabled={!online}
          className="mt-11 flex h-[56px] w-full items-center justify-center gap-3 sm:w-auto rounded-full bg-magenta px-8 text-[17px] font-semibold text-white ring-[5px] ring-brand-100 transition active:scale-[.98] disabled:bg-slate-400 disabled:ring-slate-200"
        >
          Mulai Cetak <ArrowRight className="h-5 w-5" />
        </button>
        {!online && (
          <p className="mt-5 text-sm text-red-600 kiosk:text-[16px]">
            Kiosk sedang dalam perawatan{info.kiosk.printerMessage ? `: ${info.kiosk.printerMessage}` : ''}. Silakan gunakan kiosk lain.
          </p>
        )}
      </div>

      {/* Vector 1 */}
      <div className="h-px w-full bg-[#dcdde2] kiosk:absolute kiosk:left-[68px] kiosk:top-[702px] kiosk:w-[1302px]" />

      {/* Frame 8: tarif */}
      <div className="mt-4 flex flex-wrap items-center gap-2 kiosk:absolute kiosk:left-[68px] kiosk:top-[726px] kiosk:mt-0 kiosk:h-[44px] kiosk:flex-nowrap kiosk:gap-4">
        {t.bw.active && (
          <PriceChip label="Hitam-putih" price={`${rupiah(t.bw.price)}/hal`}>
            <span className="h-2 w-2 rounded-full bg-ink" />
          </PriceChip>
        )}
        {t.color.active && (
          <PriceChip label="Berwarna" price={`${rupiah(t.color.price)}/hal`}>
            <span className="flex -space-x-0.5">
              <span className="h-2.5 w-2.5 rounded-full bg-sky-600" />
              <span className="h-2.5 w-2.5 rounded-full bg-magenta" />
              <span className="h-2.5 w-2.5 rounded-full bg-yellow" />
            </span>
          </PriceChip>
        )}
      </div>
      <p className="mt-3 text-sm text-muted kiosk:absolute kiosk:left-[930px] kiosk:top-[738px] kiosk:mt-0 kiosk:w-[444px] kiosk:text-right kiosk:text-[15px] kiosk:text-ink">
        Mendukung PDF, DOCX, JPG, PNG • Maks. {info.maxFileSizeMb} MB
      </p>
    </div>
  );
}

function PriceChip({ label, price, children }: { label: string; price: string; children: React.ReactNode }) {
  return (
    <div className="flex h-10 items-center gap-2.5 rounded-full bg-[#e6e7eb] px-4 text-sm kiosk:h-[44px] kiosk:px-5 kiosk:text-[16px]">
      {children}
      <span className="text-[#3c3e48]">{label}</span>
      <span className="font-bold">{price}</span>
    </div>
  );
}

/**
 * Ilustrasi kanan: tiga busur titik (biru, magenta, kuning) yang memudar ke bawah,
 * meniru simbol logo dalam ukuran besar.
 */
function DotArc() {
  // pusat busur & radius per cincin
  const cx = 1258;
  const cy = 622;
  const rings = [
    { r: 405, color: '#4AA1DB', n: 14, size: [32, 13], from: 222, to: 62 },
    { r: 300, color: '#D32F7D', n: 12, size: [27, 8], from: 235, to: 58 },
    { r: 212, color: '#F6C547', n: 11, size: [24, 8], from: 245, to: 55 },
  ];
  const dots: { x: number; y: number; s: number; c: string; o: number }[] = [];
  for (const ring of rings) {
    // dari kiri bawah, melewati kiri, lalu naik ke kanan atas (sudut matematis, berlawanan arah jarum jam → searah)
    for (let i = 0; i < ring.n; i++) {
      const t = i / (ring.n - 1);
      const deg = ring.from + (ring.to - ring.from) * t;
      const rad = (deg * Math.PI) / 180;
      const x = cx + ring.r * Math.cos(rad);
      const y = cy - ring.r * Math.sin(rad);
      // titik terbesar di sisi kiri (sekitar 180°), mengecil ke ujung kanan atas
      const s = ring.size[0] - (ring.size[0] - ring.size[1]) * Math.pow(Math.max(0, (180 - deg) / (180 - ring.to)), 1.3);
      // memudar di bagian bawah
      const o = y > 560 ? Math.max(0.12, 1 - (y - 560) / 230) : 1;
      dots.push({ x, y, s, c: ring.color, o });
    }
  }
  return (
    <svg className="pointer-events-none absolute inset-0 hidden kiosk:block" width={1440} height={810} aria-hidden>
      {dots.map((d, i) => (
        <circle key={i} cx={d.x} cy={d.y} r={d.s} fill={d.c} opacity={d.o} />
      ))}
    </svg>
  );
}
