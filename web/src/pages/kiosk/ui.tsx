import { Check } from 'lucide-react';
import type { ButtonHTMLAttributes, ReactNode } from 'react';
import { useEffect, useState } from 'react';
import { CmyStripe, Logo } from '../../components/Logo';

/** Sama dengan varian `kiosk:` di index.css. */
const KIOSK_MQ = '(min-width: 1024px) and (orientation: landscape)';

/**
 * Layar kiosk landscape: kanvas 1440×810 (ukuran frame Figma) yang diskalakan memenuhi layar sentuh.
 * HP/tablet portrait: halaman biasa yang bisa di-scroll (layar memakai kelas dasar, kanvas memakai `kiosk:`).
 */
export function KioskStage({ children }: { children: ReactNode }) {
  const [scale, setScale] = useState(1);
  const [staged, setStaged] = useState(() => window.matchMedia(KIOSK_MQ).matches);
  useEffect(() => {
    const fit = () => {
      setScale(Math.min(window.innerWidth / 1440, window.innerHeight / 810));
      setStaged(window.matchMedia(KIOSK_MQ).matches);
    };
    fit();
    // Layar kiosk selalu fullscreen. Browser hanya mengizinkannya setelah sentuhan, jadi diminta lagi tiap sentuhan bila sempat keluar.
    const full = () => {
      if (window.matchMedia(KIOSK_MQ).matches && !document.fullscreenElement) document.documentElement.requestFullscreen?.().catch(() => {});
    };
    window.addEventListener('resize', fit);
    window.addEventListener('pointerdown', full);
    return () => {
      window.removeEventListener('resize', fit);
      window.removeEventListener('pointerdown', full);
    };
  }, []);
  if (!staged) return <div className="relative min-h-dvh bg-paper">{children}</div>;
  return (
    <div className="fixed inset-0 flex select-none items-center justify-center overflow-hidden bg-paper">
      <div className="relative shrink-0 overflow-hidden" style={{ width: 1440, height: 810, transform: `scale(${scale})` }}>
        {children}
      </div>
    </div>
  );
}

export const STEPS = ['No HP', 'Upload', 'Pilih cetak', 'Bayar', 'Cetak'] as const;

/** Header kiosk gelap (Frame 13, tinggi 120) + stepper + strip CMY (Frame 487). */
export function KioskHeader({ step }: { step: number }) {
  return (
    <>
      <header className="flex flex-wrap items-center justify-between gap-3 bg-night px-5 py-3 kiosk:h-[120px] kiosk:flex-nowrap kiosk:px-[70px] kiosk:py-0">
        <Logo tone="light" className="h-9 kiosk:h-[64px]" />
        <ol className="flex items-center gap-1.5 kiosk:gap-3">
          {STEPS.map((label, i) => {
            const done = i < step;
            const current = i === step;
            return (
              <li
                key={label}
                className={`flex h-8 items-center gap-1.5 rounded-full px-3 text-xs font-semibold kiosk:h-[38px] kiosk:gap-2.5 kiosk:px-[18px] kiosk:text-[17px] ${
                  done
                    ? 'border border-magenta bg-[#3a1a2c] text-white'
                    : current
                      ? 'border border-sky-400 bg-[#e8eef8] text-ink'
                      : 'bg-night-card text-white'
                }`}
              >
                {done && <Check className="h-3.5 w-3.5 kiosk:h-4 kiosk:w-4" strokeWidth={3} />}
                {current && <span className="h-2.5 w-2.5 rounded-full bg-yellow kiosk:h-3 kiosk:w-3" />}
                {/* HP: hanya langkah aktif yang berlabel */}
                <span className={current ? '' : 'hidden md:inline'}>{label}</span>
                {!done && !current && <span className="md:hidden">{i + 1}</span>}
              </li>
            );
          })}
        </ol>
      </header>
      <CmyStripe />
    </>
  );
}

type Variant = 'primary' | 'outline' | 'ghost' | 'danger';

/** Tombol bulat penuh (pill) seperti desain. */
export function KButton({
  variant = 'primary',
  className = '',
  children,
  ...rest
}: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: Variant }) {
  const styles: Record<Variant, string> = {
    primary: 'bg-magenta text-white shadow-[0_10px_24px_-12px_rgba(211,47,125,.8)] active:bg-brand-700 disabled:bg-[#e7b9cf] disabled:shadow-none',
    outline: 'border border-ink bg-white text-ink active:bg-slate-50 disabled:border-line disabled:text-slate-300',
    ghost: 'text-magenta active:bg-brand-50',
    danger: 'border border-brand-200 bg-white text-magenta active:bg-brand-50',
  };
  return (
    <button
      className={`flex h-14 items-center justify-center gap-2 rounded-full px-8 text-[17px] font-semibold transition active:scale-[.98] disabled:cursor-not-allowed ${styles[variant]} ${className}`}
      {...rest}
    >
      {children}
    </button>
  );
}

export function Spinner({ className = 'h-5 w-5' }: { className?: string }) {
  return <span className={`inline-block animate-spin rounded-full border-[3px] border-current border-r-transparent ${className}`} />;
}

/** Notifikasi singkat di bagian bawah layar kiosk */
export function KioskToast({ message, onClose }: { message: string | null; onClose: () => void }) {
  useEffect(() => {
    if (!message) return;
    const t = setTimeout(onClose, 4500);
    return () => clearTimeout(t);
  }, [message, onClose]);
  if (!message) return null;
  return (
    <div className="fixed bottom-8 left-1/2 z-50 w-max max-w-[calc(100%-2.5rem)] -translate-x-1/2 rounded-2xl bg-ink px-6 py-4 text-center text-base kiosk:absolute kiosk:text-[17px] font-semibold text-white shadow-2xl">
      {message}
    </div>
  );
}
