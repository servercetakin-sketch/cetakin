import { z } from 'zod';
import { createRouter } from '../../lib/router.js';
import { audit } from '../../lib/security.js';
import { HttpError, normalizePhone } from '../../lib/util.js';
import { connectWhatsApp, logoutWhatsApp, notifyWhatsApp, saveWhatsAppSettings, whatsAppStatus } from '../../services/whatsapp.js';

/** WhatsApp untuk alert petugas (kertas hampir habis). Hanya super admin (dipasang dengan requireSuperAdmin). */
export const whatsappRouter = createRouter();

whatsappRouter.get('/', async (_req, res) => {
  res.json(await whatsAppStatus());
});

whatsappRouter.post('/connect', async (req, res) => {
  await connectWhatsApp();
  await audit(req, 'whatsapp_connect');
  res.json(await whatsAppStatus());
});

whatsappRouter.post('/logout', async (req, res) => {
  await logoutWhatsApp();
  await audit(req, 'whatsapp_logout');
  res.json(await whatsAppStatus());
});

whatsappRouter.put('/settings', async (req, res) => {
  const body = z.object({ target: z.string(), paperAlertAt: z.number().int().min(1).max(10000) }).parse(req.body);
  const target = normalizePhone(body.target);
  if (!target) throw new HttpError(400, 'Nomor WhatsApp tidak valid. Contoh: 0812 3456 7890');
  await saveWhatsAppSettings(target, body.paperAlertAt);
  await audit(req, 'whatsapp_settings', target, { paperAlertAt: body.paperAlertAt });
  res.json(await whatsAppStatus());
});

whatsappRouter.post('/test', async (_req, res) => {
  const ok = await notifyWhatsApp('*Tes alert Cetakin* ✅\nNomor ini akan menerima peringatan saat kertas kiosk hampir habis.');
  if (!ok) throw new HttpError(400, 'Gagal kirim. Pastikan WhatsApp terhubung dan nomor tujuan sudah disimpan.');
  res.json({ ok: true });
});
