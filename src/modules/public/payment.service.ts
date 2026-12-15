import { InvoiceStatus, PharmacyStatus } from "@prisma/client";
import { env } from "../../config/env";
import { prisma } from "../../config/prisma";
import { emitPharmacyChanged } from "../../socket";
import { AppError } from "../../utils/AppError";

export type MidtransStatus = {
  status_code?: string;
  gross_amount?: string;
  transaction_status?: string;
  fraud_status?: string;
  payment_type?: string;
};

const failedStatuses = ["deny", "cancel", "expire", "failure"];

function isPaid({ transaction_status, fraud_status }: MidtransStatus) {
  if (transaction_status === "settlement") return true;
  // Transaksi kartu yang masih ditinjau fraud belum boleh dianggap lunas.
  return transaction_status === "capture" && (!fraud_status || fraud_status === "accept");
}

/**
 * Satu-satunya jalur yang mengubah tagihan dari status Midtrans (webhook maupun pengecekan langsung).
 * Aman dipanggil berulang: tagihan yang sudah lunas tidak diubah lagi.
 */
export async function applyMidtransStatus(invoiceId: string, status: MidtransStatus) {
  const details = {
    midtransTransactionStatus: status.transaction_status,
    midtransPaymentType: status.payment_type
  };

  if (status.transaction_status && failedStatuses.includes(status.transaction_status)) {
    await prisma.invoice.updateMany({
      where: { id: invoiceId, status: InvoiceStatus.UNPAID },
      data: details
    });
    return;
  }

  if (!isPaid(status)) return;

  const preparedOrder = await prisma.$transaction(async (tx) => {
    const { count } = await tx.invoice.updateMany({
      where: { id: invoiceId, status: InvoiceStatus.UNPAID },
      data: { status: InvoiceStatus.PAID, paidAt: new Date(), ...details }
    });
    if (count === 0) return null;

    const invoice = await tx.invoice.findUniqueOrThrow({
      where: { id: invoiceId },
      include: { visit: { include: { pharmacyOrder: true } } }
    });
    const order = invoice.visit.pharmacyOrder;
    if (order?.status !== PharmacyStatus.WAITING_PAYMENT) return null;

    const now = new Date();
    const queueDate = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    // Cegah dua pembayaran bersamaan mendapat nomor antrean obat yang sama.
    const queueKey = `pharmacy:${queueDate.toISOString()}`;
    await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${queueKey}))`;
    const latestOrder = await tx.pharmacyOrder.findFirst({
      where: { queueDate },
      orderBy: { queueNumber: "desc" },
      select: { queueNumber: true }
    });

    await tx.pharmacyOrder.update({
      where: { id: order.id },
      data: {
        status: PharmacyStatus.PREPARING,
        queueDate,
        queueNumber: (latestOrder?.queueNumber ?? 0) + 1,
        preparedAt: now
      }
    });

    return { patientId: invoice.visit.patientId, visitId: invoice.visitId, orderId: order.id };
  });

  if (preparedOrder) {
    emitPharmacyChanged({ ...preparedOrder, status: PharmacyStatus.PREPARING });
  }
}

/** Tanya status langsung ke Midtrans. Dibutuhkan bila webhook tidak sampai (mis. backend di localhost). */
export async function fetchMidtransStatus(orderId: string): Promise<MidtransStatus> {
  if (!env.MIDTRANS_SERVER_KEY) {
    throw new AppError("Konfigurasi Midtrans sandbox belum tersedia", 500);
  }

  const host = env.MIDTRANS_IS_PRODUCTION ? "api.midtrans.com" : "api.sandbox.midtrans.com";
  const authorization = `Basic ${Buffer.from(`${env.MIDTRANS_SERVER_KEY}:`).toString("base64")}`;
  const unavailable = () => new AppError("Status pembayaran belum dapat diperiksa. Silakan coba lagi.", 502);

  let body: MidtransStatus;
  try {
    const response = await fetch(`https://${host}/v2/${encodeURIComponent(orderId)}/status`, {
      headers: { Authorization: authorization, Accept: "application/json" },
      signal: AbortSignal.timeout(8000)
    });
    body = (await response.json()) as MidtransStatus;
  } catch {
    // Jangan teruskan detail error: bisa memuat kredensial.
    throw unavailable();
  }

  // 404 = pasien belum memilih metode bayar, jadi transaksinya belum ada.
  if (!body.transaction_status && body.status_code !== "404") throw unavailable();

  return body;
}

export async function syncInvoicePayment(invoice: {
  id: string;
  status: InvoiceStatus;
  total: number;
  midtransOrderId: string | null;
}) {
  if (invoice.status === InvoiceStatus.PAID || !invoice.midtransOrderId) return invoice.status;

  const status = await fetchMidtransStatus(invoice.midtransOrderId);

  if (isPaid(status) && Number(status.gross_amount) !== invoice.total) {
    throw new AppError("Nominal pembayaran tidak sesuai tagihan. Hubungi petugas.", 409);
  }

  await applyMidtransStatus(invoice.id, status);

  return isPaid(status) ? InvoiceStatus.PAID : InvoiceStatus.UNPAID;
}
