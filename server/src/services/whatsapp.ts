import {
  BufferJSON,
  DisconnectReason,
  fetchLatestBaileysVersion,
  initAuthCreds,
  makeCacheableSignalKeyStore,
  makeWASocket,
  proto,
  type AuthenticationCreds,
  type SignalDataSet,
  type SignalDataTypeMap,
} from '@whiskeysockets/baileys';
import { config } from '../config.js';
import { all, getSetting, nowIso, run, setSetting } from '../db.js';
import { maskPhone, rupiah, toWhatsAppNumber } from '../lib/util.js';
import type { OrderRow } from '../types.js';

/** Kirim pesan WhatsApp. Provider: console (log saja) atau Fonnte (https://fonnte.com). */
export async function sendWhatsApp(phone: string, message: string): Promise<boolean> {
  let status = 'sent';
  try {
    if (config.whatsappProvider === 'fonnte' && config.fonnteToken) {
      const res = await fetch('https://api.fonnte.com/send', {
        method: 'POST',
        headers: { Authorization: config.fonnteToken, 'Content-Type': 'application/json' },
        body: JSON.stringify({ target: toWhatsAppNumber(phone), message }),
        signal: AbortSignal.timeout(15_000),
      });
      if (!res.ok) status = `failed:${res.status}`;
    } else {
      console.log(`\n[WhatsApp → ${maskPhone(phone)}]\n${message}\n`);
    }
  } catch (e) {
    status = `failed:${(e as Error).message}`;
  }
  // Log hanya menyimpan nomor tersamar, tidak menyimpan isi lengkap nomor
  await run('INSERT INTO message_log(phone, message, status, created_at) VALUES (?, ?, ?, ?)', maskPhone(phone), message, status, nowIso()).catch(
    () => {},
  );
  return status === 'sent';
}

export function receiptMessage(o: OrderRow, kioskName: string): string {
  const lines = [`*Struk Cetakin* — Order #${o.id}`, `Print Job ID: ${o.print_job_id}`, `Kiosk: ${kioskName}`, `Dokumen: ${o.file_names}`, ''];
  if (o.bw_pages) lines.push(`Hitam-putih  ${o.bw_pages} × ${rupiah(o.price_bw)} = ${rupiah(o.bw_pages * o.price_bw)}`);
  if (o.color_pages) lines.push(`Berwarna     ${o.color_pages} × ${rupiah(o.price_color)} = ${rupiah(o.color_pages * o.price_color)}`);
  if (o.discount) lines.push(`Promo ${o.promo_name ?? ''}: -${rupiah(o.discount)}`);
  lines.push(`Biaya layanan: ${rupiah(o.service_fee)}`);
  lines.push(`*Total: ${rupiah(o.total)}*`);
  lines.push(`Dibayar via ${o.payment_method ?? 'QRIS'}${o.payment_channel ? ' · ' + o.payment_channel : ''}`);
  lines.push('', 'Ambil hasil cetak di slot output kiosk. File dihapus otomatis setelah selesai.', config.companyName);
  return lines.join('\n');
}

/* ------------------------------------------------------------------ WhatsApp tertaut (alert petugas)
 * Satu akun WhatsApp ditautkan seperti WhatsApp Web: super admin scan QR di Admin → Pengaturan, lalu backend
 * mengirim alert (mis. kertas hampir habis) ke nomor tujuan. Sesi disimpan di tabel settings, bukan di disk,
 * karena disk Render paket gratis hilang setiap restart.
 * shortcut: socket hidup di memori satu proses, jadi backend harus 1 instance; untuk >1 instance perlu leader/lock.
 */
export type WaStatus = 'disconnected' | 'connecting' | 'qr' | 'connected';

const AUTH = 'wa:auth:';
const TARGET = 'wa:target';
const PAPER_ALERT_AT = 'wa:paper_alert_at';

let sock: ReturnType<typeof makeWASocket> | null = null;
let waStatus: WaStatus = 'disconnected';
let waQr: string | null = null;

const toJson = (v: unknown) => JSON.parse(JSON.stringify(v, BufferJSON.replacer)) as unknown;
const fromJson = <T>(v: unknown) => JSON.parse(JSON.stringify(v), BufferJSON.reviver) as T;

/** Sama seperti useMultiFileAuthState dari Baileys, tapi menyimpan ke tabel settings. */
async function dbAuthState() {
  const saved = await getSetting<unknown>(`${AUTH}creds`, null);
  const creds: AuthenticationCreds = saved ? fromJson(saved) : initAuthCreds();
  const keys = {
    async get<T extends keyof SignalDataTypeMap>(type: T, ids: string[]) {
      const names = ids.map((id) => `${AUTH}${type}:${id}`);
      const rows = await all<{ key: string; value: unknown }>(
        'SELECT key, value FROM settings WHERE key IN (SELECT jsonb_array_elements_text(?::jsonb))',
        JSON.stringify(names),
      );
      const found = new Map(rows.map((r) => [r.key, r.value]));
      const out: { [id: string]: SignalDataTypeMap[T] } = {};
      for (const id of ids) {
        const v = found.get(`${AUTH}${type}:${id}`);
        if (v === undefined) continue;
        const val = fromJson<SignalDataTypeMap[T]>(v);
        out[id] = type === 'app-state-sync-key' ? (proto.Message.AppStateSyncKeyData.fromObject(val as object) as unknown as SignalDataTypeMap[T]) : val;
      }
      return out;
    },
    async set(data: SignalDataSet) {
      const jobs: Promise<unknown>[] = [];
      for (const [type, entries] of Object.entries(data)) {
        for (const [id, v] of Object.entries(entries ?? {})) {
          const key = `${AUTH}${type}:${id}`;
          jobs.push(v ? setSetting(key, toJson(v)) : run('DELETE FROM settings WHERE key = ?', key));
        }
      }
      await Promise.all(jobs);
    },
  };
  return { creds, keys, saveCreds: () => setSetting(`${AUTH}creds`, toJson(creds)) };
}

const clearAuth = () => run('DELETE FROM settings WHERE key LIKE ?', `${AUTH}%`);

// Baileys mencatat setiap frame di level info; cukup simpan peringatan & error
const noop = () => {};
const waLogger = {
  level: 'warn',
  child: () => waLogger,
  trace: noop,
  debug: noop,
  info: noop,
  warn: (o: unknown, m?: string) => console.warn('[whatsapp]', m ?? JSON.stringify(o)),
  error: (o: unknown, m?: string) => console.error('[whatsapp]', m ?? JSON.stringify(o)),
};

export async function connectWhatsApp() {
  if (waStatus !== 'disconnected') return;
  waStatus = 'connecting';
  try {
    const { creds, keys, saveCreds } = await dbAuthState();
    const { version } = await fetchLatestBaileysVersion();
    const s = makeWASocket({ auth: { creds, keys: makeCacheableSignalKeyStore(keys, waLogger) }, version, logger: waLogger });
    sock = s;
    s.ev.on('creds.update', () => void saveCreds().catch((e: Error) => console.error('[whatsapp] gagal simpan sesi:', e.message)));
    s.ev.on('connection.update', ({ connection, lastDisconnect, qr }) => {
      if (qr) {
        waStatus = 'qr';
        waQr = qr;
      }
      if (connection === 'open') {
        waStatus = 'connected';
        waQr = null;
        console.log(`[whatsapp] terhubung sebagai ${s.user?.id}`);
      }
      if (connection !== 'close' || sock !== s) return;
      const code = (lastDisconnect?.error as { output?: { statusCode?: number } } | undefined)?.output?.statusCode;
      sock = null;
      waStatus = 'disconnected';
      waQr = null;
      if (code === DisconnectReason.loggedOut) {
        console.warn('[whatsapp] logout dari HP, sesi dihapus');
        void clearAuth();
      } else if (creds.me) {
        // Sudah tertaut (termasuk restart yang diminta WhatsApp tepat setelah scan QR): sambung ulang
        setTimeout(() => void connectWhatsApp().catch(() => {}), 3000);
      }
      // Belum tertaut & QR kedaluwarsa: tetap terputus sampai admin klik "Hubungkan" lagi
    });
  } catch (e) {
    waStatus = 'disconnected';
    sock = null;
    throw e;
  }
}

/** Saat server start: sambung ulang bila WhatsApp sudah pernah ditautkan (tanpa QR baru). */
export async function resumeWhatsApp() {
  const saved = await getSetting<{ me?: unknown } | null>(`${AUTH}creds`, null);
  if (saved?.me) await connectWhatsApp();
}

export async function logoutWhatsApp() {
  const s = sock;
  sock = null;
  waStatus = 'disconnected';
  waQr = null;
  await s?.logout().catch(() => s.end(undefined));
  await clearAuth();
}

export const paperAlertAt = () => getSetting<number>(PAPER_ALERT_AT, 50);

export async function whatsAppStatus() {
  return {
    status: waStatus,
    /** isi QR mentah; web merendernya jadi gambar */
    qr: waQr,
    number: sock?.user?.id.split(/[:@]/)[0] ?? null,
    target: await getSetting<string | null>(TARGET, null),
    paperAlertAt: await paperAlertAt(),
  };
}

export async function saveWhatsAppSettings(target: string, alertAt: number) {
  await setSetting(TARGET, target);
  await setSetting(PAPER_ALERT_AT, alertAt);
}

/** Kirim ke nomor tujuan alert. Tidak pernah melempar error: alert tidak boleh mengganggu proses cetak. */
export async function notifyWhatsApp(text: string): Promise<boolean> {
  try {
    const target = await getSetting<string | null>(TARGET, null);
    if (!target || !sock || waStatus !== 'connected') {
      console.warn('[whatsapp] belum terhubung atau nomor tujuan kosong, alert dilewati');
      return false;
    }
    await sock.sendMessage(`${toWhatsAppNumber(target)}@s.whatsapp.net`, { text });
    await run('INSERT INTO message_log(phone, message, status, created_at) VALUES (?, ?, ?, ?)', maskPhone(target), text, 'sent', nowIso()).catch(() => {});
    return true;
  } catch (e) {
    console.error('[whatsapp] gagal kirim alert:', (e as Error).message);
    return false;
  }
}

/** Alert kertas dikirim sekali saat sisa melewati batas, dan sekali saat habis (bukan setiap halaman). */
export function paperAlert(before: number, after: number, threshold: number): 'low' | 'empty' | null {
  if (before > 0 && after <= 0) return 'empty';
  if (before > threshold && after <= threshold) return 'low';
  return null;
}
