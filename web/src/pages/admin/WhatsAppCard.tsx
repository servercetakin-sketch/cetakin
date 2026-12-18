import { QRCodeSVG } from 'qrcode.react';
import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { Badge, Button, Card, Field, Input, useToast } from '../../components/ui';
import { api } from '../../lib/api';

interface WaStatus {
  status: 'disconnected' | 'connecting' | 'qr' | 'connected';
  qr: string | null;
  number: string | null;
  target: string | null;
  paperAlertAt: number;
}

const LABEL: Record<WaStatus['status'], { text: string; tone: 'slate' | 'amber' | 'green' }> = {
  disconnected: { text: 'Tidak terhubung', tone: 'slate' },
  connecting: { text: 'Menghubungkan…', tone: 'amber' },
  qr: { text: 'Menunggu scan QR', tone: 'amber' },
  connected: { text: 'Terhubung', tone: 'green' },
};

/** WhatsApp untuk alert petugas: tautkan seperti WhatsApp Web, atur nomor tujuan & batas kertas. */
export function WhatsAppCard() {
  const [wa, setWa] = useState<WaStatus | null>(null);
  const [busy, setBusy] = useState(false);
  const toast = useToast();
  const load = useCallback(() => api.get<WaStatus>('/admin/whatsapp').then(setWa).catch(() => {}), []);

  // Poll cepat saat menautkan supaya QR ikut berganti dan langsung berubah "Terhubung" setelah scan
  const linking = wa?.status === 'connecting' || wa?.status === 'qr';
  useEffect(() => {
    void load();
    const t = setInterval(load, linking ? 2000 : 15000);
    return () => clearInterval(t);
  }, [load, linking]);

  const act = async (path: string, msg?: string) => {
    setBusy(true);
    try {
      setWa(await api.post<WaStatus>(`/admin/whatsapp/${path}`));
      if (msg) toast(msg);
    } catch (e) {
      toast((e as Error).message, 'err');
    } finally {
      setBusy(false);
    }
  };

  return (
    <Card className="p-6">
      <div className="flex items-start justify-between gap-4">
        <div>
          <h2 className="font-bold">WhatsApp alert</h2>
          <p className="mt-1 text-sm text-muted">Kirim peringatan ke petugas saat kertas kiosk hampir habis atau habis.</p>
        </div>
        <span aria-live="polite">
          <Badge tone={wa ? LABEL[wa.status].tone : 'slate'}>{wa ? LABEL[wa.status].text : 'Memuat…'}</Badge>
        </span>
      </div>

      <div className="mt-4 flex flex-wrap items-start gap-6">
        <div className="flex flex-col items-start gap-3">
          {wa?.status === 'connected' && wa.number && <p className="text-sm">Terhubung sebagai <b>+{wa.number}</b></p>}
          {wa?.status === 'qr' && wa.qr && (
            <div className="flex flex-col gap-2">
              <div className="rounded-xl border border-line bg-white p-3">
                <QRCodeSVG value={wa.qr} size={208} level="M" aria-label="QR code untuk menautkan WhatsApp" />
              </div>
              <p className="max-w-[240px] text-xs text-muted">Di HP: WhatsApp → Perangkat tertaut → Tautkan perangkat, lalu scan QR ini.</p>
            </div>
          )}
          <div className="flex flex-wrap gap-2">
            {wa?.status === 'disconnected' && (
              <Button disabled={busy} onClick={() => act('connect')}>
                Hubungkan WhatsApp
              </Button>
            )}
            {wa && wa.status !== 'disconnected' && (
              <Button variant="outline" disabled={busy} onClick={() => act('logout', wa.status === 'connected' ? 'WhatsApp diputus' : undefined)}>
                {wa.status === 'connected' ? 'Putuskan' : 'Batal'}
              </Button>
            )}
            {wa?.status === 'connected' && wa.target && (
              <Button variant="subtle" disabled={busy} onClick={() => act('test', 'Pesan tes terkirim')}>
                Kirim tes
              </Button>
            )}
          </div>
        </div>

        {wa && <AlertSettings key={`${wa.target}-${wa.paperAlertAt}`} wa={wa} onSaved={setWa} />}
      </div>
    </Card>
  );
}

function AlertSettings({ wa, onSaved }: { wa: WaStatus; onSaved: (w: WaStatus) => void }) {
  const [target, setTarget] = useState(wa.target ?? '');
  const [alertAt, setAlertAt] = useState(String(wa.paperAlertAt));
  const [busy, setBusy] = useState(false);
  const toast = useToast();
  const valid = target.trim() !== '' && /^\d+$/.test(alertAt) && +alertAt >= 1 && +alertAt <= 10000;

  const save = async (e: FormEvent) => {
    e.preventDefault();
    if (!valid) return;
    setBusy(true);
    try {
      onSaved(await api.put<WaStatus>('/admin/whatsapp/settings', { target: target.trim(), paperAlertAt: +alertAt }));
      toast('Pengaturan alert disimpan');
    } catch (err) {
      toast((err as Error).message, 'err');
    } finally {
      setBusy(false);
    }
  };

  return (
    <form onSubmit={save} className="flex flex-1 flex-wrap items-end gap-3">
      <Field label="Nomor WhatsApp tujuan alert" className="min-w-[220px] flex-1">
        <Input inputMode="tel" placeholder="0812 3456 7890" value={target} onChange={(e) => setTarget(e.target.value)} />
      </Field>
      <Field label="Kirim alert saat sisa kertas" hint="lembar atau kurang" className="w-[180px]">
        <Input type="number" min={1} max={10000} value={alertAt} onChange={(e) => setAlertAt(e.target.value)} />
      </Field>
      <Button type="submit" disabled={busy || !valid}>
        Simpan
      </Button>
    </form>
  );
}
