import { ArrowRight, Check, ChevronDown } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { PageThumb } from '../../components/PageThumb';
import { api } from '../../lib/api';
import { rupiah } from '../../lib/format';
import type { DocumentInfo, KioskInfo, PrintMode, Quote, Session } from '../../types';
import { KButton, Spinner } from './ui';

export interface PageItem {
  docId: string;
  page: number;
  mode: PrintMode;
  /** mode terakhir sebelum di-skip, untuk dipulihkan saat diketuk lagi */
  lastMode: 'bw' | 'color';
}

type GlobalMode = 'bw' | 'color' | 'per_page';

interface Props {
  info: KioskInfo;
  session: Session;
  pages: PageItem[];
  setPages: (p: PageItem[]) => void;
  busy: boolean;
  onBack: () => void;
  onSubmit: () => void;
}

export function initialPages(docs: DocumentInfo[], prev: PageItem[], info: KioskInfo): PageItem[] {
  const def: 'bw' | 'color' = info.tariff.bw.active ? 'bw' : 'color';
  const map = new Map(prev.map((p) => [`${p.docId}:${p.page}`, p]));
  return docs.flatMap((d) =>
    Array.from({ length: d.pages }, (_, i) => map.get(`${d.id}:${i + 1}`) ?? { docId: d.id, page: i + 1, mode: def, lastMode: def }),
  );
}

/** Pilih cetak (frame "QR Upload" ke-2): atur B/W, warna, atau tidak dicetak per halaman. */
export function SelectScreen({ info, session, pages, setPages, busy, onBack, onSubmit }: Props) {
  const docs = session.documents;
  const docMap = useMemo(() => new Map(docs.map((d) => [d.id, d])), [docs]);
  const [globalMode, setGlobalMode] = useState<GlobalMode>(() => {
    const printed = pages.filter((p) => p.mode !== 'skip');
    if (printed.length && printed.every((p) => p.mode === 'bw')) return 'bw';
    if (printed.length && printed.every((p) => p.mode === 'color')) return 'color';
    return 'per_page';
  });
  const [quote, setQuote] = useState<Quote | null>(null);

  const bw = pages.filter((p) => p.mode === 'bw').length;
  const color = pages.filter((p) => p.mode === 'color').length;
  const skipped = pages.length - bw - color;

  // Hitung tagihan di server (termasuk promo, minimum, pembulatan)
  useEffect(() => {
    const t = setTimeout(() => {
      api.post<Quote>(`/kiosks/${info.kiosk.code}/quote`, { bwPages: bw, colorPages: color }).then(setQuote).catch(() => {});
    }, 120);
    return () => clearTimeout(t);
  }, [bw, color, info.kiosk.code]);

  const update = (fn: (p: PageItem) => PageItem) => setPages(pages.map(fn));
  const applyGlobal = (m: GlobalMode) => {
    setGlobalMode(m);
    if (m !== 'per_page') update((p) => (p.mode === 'skip' ? p : { ...p, mode: m, lastMode: m }));
  };
  const togglePage = (idx: number) =>
    setPages(pages.map((p, i) => (i !== idx ? p : p.mode === 'skip' ? { ...p, mode: p.lastMode } : { ...p, mode: 'skip' })));
  const setPageMode = (idx: number, m: 'bw' | 'color') => {
    setPages(pages.map((p, i) => (i === idx ? { ...p, mode: m, lastMode: m } : p)));
    if (globalMode !== 'per_page' && m !== globalMode) setGlobalMode('per_page');
  };

  const shown = Math.min(12, pages.length);
  const docSummary = `${docs.map((d) => `${d.name} (${d.shortCode}) ${d.pages} hal`).join(' · ')}${pages.length > 12 ? ` · tampil ${shown} dari ${pages.length}` : ''}`;
  const bwOk = info.tariff.bw.active;
  const colorOk = info.tariff.color.active;

  return (
    <div className="mx-auto flex w-full max-w-5xl flex-col gap-6 px-5 py-6 kiosk:contents">
      <div className="flex flex-col kiosk:absolute kiosk:left-[70px] kiosk:top-[156px] kiosk:h-[624px] kiosk:w-[860px]">
        <h2 className="text-2xl font-bold tracking-tight kiosk:text-[32px]">{pages.length} halaman terbaca</h2>
        <p className="mt-2 max-w-full truncate text-sm text-[#3c3e48] kiosk:max-w-[640px] kiosk:text-[16px]" title={docSummary}>
          {docSummary}
        </p>
        <p className="mt-2.5 text-sm text-sky-600 kiosk:text-[16px]">Ketuk halaman untuk batal/cetak. Ketuk B/W atau Warna di bawah tiap halaman.</p>
        <div className="mt-4 flex flex-wrap gap-3 kiosk:mt-6">
          <button
            className="h-11 rounded-xl border border-line bg-white px-4 text-sm font-semibold active:bg-slate-50 kiosk:h-[51px] kiosk:px-6 kiosk:text-[15px]"
            onClick={() => update((p) => ({ ...p, mode: p.mode === 'skip' ? p.lastMode : p.mode }))}
          >
            Pilih semua
          </button>
          <button className="h-11 rounded-xl border border-line bg-white px-4 text-sm font-semibold active:bg-slate-50 kiosk:h-[51px] kiosk:px-6 kiosk:text-[15px]" onClick={() => update((p) => ({ ...p, mode: 'skip' }))}>
            Batal pilih semua
          </button>
        </div>

        <div className="scrollbar-thin -ml-2 mt-6 pl-2 pr-1 pt-2 kiosk:min-h-0 kiosk:flex-1 kiosk:overflow-y-auto">
          <div className="grid grid-cols-[repeat(auto-fill,minmax(128px,1fr))] gap-[18px] kiosk:grid-cols-6">
            {pages.map((p, i) => {
              const doc = docMap.get(p.docId);
              if (!doc) return null;
              return (
                <PageCard
                  key={`${p.docId}:${p.page}`}
                  doc={doc}
                  item={p}
                  bwOk={bwOk}
                  colorOk={colorOk}
                  onToggle={() => togglePage(i)}
                  onMode={(m) => setPageMode(i, m)}
                />
              );
            })}
          </div>
        </div>
        {pages.length > 12 && (
          <p className="mt-3 hidden items-center gap-1 text-[14px] text-ink kiosk:flex">
            Geser ke bawah untuk halaman lainnya <ChevronDown className="h-4 w-4" />
          </p>
        )}
      </div>

      {/* Frame 64: panel ringkasan */}
      <aside className="flex flex-col rounded-[24px] border border-[#c9ccd6] bg-white p-4 pt-6 kiosk:absolute kiosk:left-[947px] kiosk:top-[160px] kiosk:h-[614px] kiosk:w-[423px] kiosk:p-[17px] kiosk:pt-[30px]">
        <h3 className="text-xl font-bold kiosk:text-[24px]">Mode cetak</h3>
        <div className="mt-4 grid grid-cols-3 gap-2">
          <ModeButton active={globalMode === 'bw'} disabled={!bwOk} onClick={() => applyGlobal('bw')} label="Semua B/W" />
          <ModeButton active={globalMode === 'color'} disabled={!colorOk} onClick={() => applyGlobal('color')} label="Semua Warna" />
          <ModeButton active={globalMode === 'per_page'} onClick={() => applyGlobal('per_page')} label="Pilih Per Halaman" />
        </div>

        <div className="mt-4 rounded-2xl border border-line p-4 text-sm kiosk:p-[17px] kiosk:text-[16px]">
          <Row label="Dicetak" value={`${bw + color} dari ${pages.length} hal`} strong />
          <Row label="Tidak dicetak" value={`${skipped} hal`} />
          <div className="my-3 border-t border-line" />
          {bw > 0 && <Row label={`Hitam-putih · ${bw} × ${rupiah(info.tariff.bw.price)}`} value={rupiah(bw * info.tariff.bw.price)} />}
          {color > 0 && <Row label={`Berwarna · ${color} × ${rupiah(info.tariff.color.price)}`} value={rupiah(color * info.tariff.color.price)} accent />}
          {quote && quote.discount > 0 && <Row label={`Promo ${quote.promoName ?? ''}`} value={`- ${rupiah(quote.discount)}`} />}
          <Row label="Biaya layanan" value={rupiah(bw + color > 0 ? info.tariff.serviceFee : 0)} />
          <div className="mt-3 flex items-center justify-between border-t border-line pt-4">
            <span className="font-semibold">Total</span>
            <span className="text-2xl font-semibold kiosk:text-[28px]">{rupiah(quote?.total ?? 0)}</span>
          </div>
        </div>

        <div className="mt-6 space-y-3 kiosk:mt-auto">
          <KButton className="w-full" disabled={bw + color === 0 || busy} onClick={onSubmit}>
            {busy ? <Spinner /> : <>Lihat Tagihan <ArrowRight className="h-5 w-5" /></>}
          </KButton>
          <KButton variant="outline" className="w-full border-line" onClick={onBack} disabled={busy}>
            Kembali
          </KButton>
        </div>
      </aside>
    </div>
  );
}

function Row({ label, value, strong, accent }: { label: string; value: string; strong?: boolean; accent?: boolean }) {
  return (
    <div className={`flex justify-between gap-3 py-1 ${accent ? 'text-magenta' : 'text-[#3c3e48]'}`}>
      <span>{label}</span>
      <span className={strong ? 'font-semibold text-ink' : accent ? '' : 'text-ink'}>{value}</span>
    </div>
  );
}

function ModeButton({ active, label, onClick, disabled }: { active: boolean; label: string; onClick: () => void; disabled?: boolean }) {
  return (
    <button
      onClick={onClick}
      disabled={disabled}
      className={`flex h-16 items-center justify-center rounded-xl border px-2 text-center text-sm kiosk:h-[84px] kiosk:px-4 kiosk:text-[15px] font-semibold leading-tight transition active:scale-95 disabled:opacity-40 ${
        active ? 'border-sky-500 bg-sky-50' : 'border-[#c9ccd6] bg-white'
      }`}
    >
      {label}
    </button>
  );
}

/** Komponen "Cetak File" (varian B/W, Warna, Tidak Cetak) — 128×162. */
function PageCard({
  doc,
  item,
  bwOk,
  colorOk,
  onToggle,
  onMode,
}: {
  doc: DocumentInfo;
  item: PageItem;
  bwOk: boolean;
  colorOk: boolean;
  onToggle: () => void;
  onMode: (m: 'bw' | 'color') => void;
}) {
  const skip = item.mode === 'skip';
  const border = skip ? 'border-dashed border-[#c9ccd6]' : item.mode === 'color' ? 'border-magenta' : 'border-sky-600';
  return (
    <div className={`relative flex h-[162px] w-full flex-col kiosk:w-[128px] rounded-xl border bg-white ${border}`}>
      {/* Lingkaran status di sudut kiri atas */}
      <span
        className={`absolute -left-2 -top-2 z-10 flex h-6 w-6 items-center justify-center rounded-full ${
          skip ? 'border border-dashed border-[#c9ccd6] bg-white' : 'bg-[#34c759] text-white'
        }`}
      >
        {!skip && <Check className="h-4 w-4" strokeWidth={3} />}
      </span>
      <button onClick={onToggle} className="relative mx-2 mt-2 h-[84px] overflow-hidden rounded-md bg-white" aria-label={`Halaman ${item.page}`}>
        <div className={`h-full w-full ${skip ? 'opacity-30' : ''}`}>
          <PageThumb doc={doc} page={item.page} grayscale={item.mode === 'bw'} />
        </div>
      </button>
      <button onClick={onToggle} className={`mt-1 text-center text-[14px] font-semibold ${skip ? 'text-[#b3b5bd]' : 'text-ink'}`}>
        {doc.shortCode} · hal {item.page}
      </button>
      <div className="mx-2 mb-2 mt-auto">
        {skip ? (
          <button onClick={onToggle} className="h-[34px] w-full rounded-md border border-line text-[12px] text-[#b3b5bd]">
            Tidak di cetak
          </button>
        ) : (
          <div className="flex h-[34px] overflow-hidden rounded-md border border-line text-[13px]">
            <button
              disabled={!bwOk}
              onClick={() => onMode('bw')}
              className={`flex-1 disabled:opacity-30 ${item.mode === 'bw' ? 'bg-ink font-semibold text-white' : 'bg-white text-ink'}`}
            >
              B/W
            </button>
            <button
              disabled={!colorOk}
              onClick={() => onMode('color')}
              className={`flex-1 disabled:opacity-30 ${item.mode === 'color' ? 'bg-magenta font-semibold text-white' : 'bg-white text-ink'}`}
            >
              Warna
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
