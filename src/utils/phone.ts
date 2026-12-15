import { z } from "zod";

/**
 * Format baku nomor WhatsApp: hanya angka, diawali "08", total 10–13 digit.
 * Aturan yang sama diterapkan di web pasien, dashboard, dan aplikasi mobile.
 */
const WHATSAPP_PATTERN = /^08\d{8,11}$/;

// Pemisah yang lazim saat orang menulis/menempel nomor. Huruf tidak dibuang, melainkan ditolak.
const SEPARATORS = /[\s\-().]/g;

export const WHATSAPP_MESSAGE = "Nomor WhatsApp harus diawali 08 dan terdiri dari 10–13 digit angka";

/** "0899-5555-4444", "+62 899 5555 4444", dan "89955554444" menjadi bentuk "08…". */
export function normalizeWhatsappNumber(input: string) {
  const compact = input.replace(SEPARATORS, "");

  return compact.replace(/^\+?62/, "0").replace(/^8/, "08");
}

export const whatsappNumberSchema = z
  .string()
  .transform(normalizeWhatsappNumber)
  .refine((value) => WHATSAPP_PATTERN.test(value), { message: WHATSAPP_MESSAGE });

/**
 * Bila kata kunci pencarian tampak seperti nomor telepon, kembalikan bentuk angkanya agar
 * "0812-0000" tetap menemukan nomor yang tersimpan sebagai "08120000…". Selain itu `null`.
 */
export function toPhoneSearchTerm(search: string) {
  if (!/^\+?[\d\s\-().]+$/.test(search)) return null;

  const digits = search.replace(/\D/g, "").replace(/^62/, "0");

  return digits || null;
}
