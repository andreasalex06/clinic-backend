// Jalankan: node --import tsx --test tests/payment-sync.test.cjs
const assert = require("node:assert/strict");
const { test, after } = require("node:test");

// Konfigurasi khusus tes; database dan Midtrans dipalsukan di bawah.
process.env.DATABASE_URL = "postgresql://test:test@127.0.0.1:1/test";
process.env.JWT_SECRET = "payment-sync-test-secret";
process.env.MIDTRANS_SERVER_KEY = "payment-sync-test-key";
process.env.MIDTRANS_IS_PRODUCTION = "false";

const { prisma } = require("../src/config/prisma.ts");
const { syncInvoicePayment } = require("../src/modules/public/payment.service.ts");

const originalFetch = global.fetch;
const originalTransaction = prisma.$transaction;
let writes = 0;
let calls = 0;
prisma.$transaction = async () => { writes += 1; return null; };

function reply(body) {
  global.fetch = async () => { calls += 1; return { json: async () => body }; };
}

after(async () => {
  global.fetch = originalFetch;
  prisma.$transaction = originalTransaction;
  await prisma.$disconnect();
});

const invoice = { id: "invoice", status: "UNPAID", total: 79500, midtransOrderId: "CLINIC-unit" };

test("tidak memanggil Midtrans bila sudah lunas atau belum ada transaksi", async () => {
  reply({});
  assert.equal(await syncInvoicePayment({ ...invoice, status: "PAID" }), "PAID");
  assert.equal(await syncInvoicePayment({ ...invoice, midtransOrderId: null }), "UNPAID");
  assert.equal(calls, 0);
});

test("tetap belum lunas saat transaksi belum ada, pending, atau ditahan fraud", async () => {
  writes = 0;
  for (const body of [
    { status_code: "404" },
    { transaction_status: "pending", gross_amount: "79500.00" },
    { transaction_status: "capture", fraud_status: "challenge", gross_amount: "79500.00" }
  ]) {
    reply(body);
    assert.equal(await syncInvoicePayment(invoice), "UNPAID");
  }
  assert.equal(writes, 0);
});

test("melunasi saat Midtrans menyatakan settlement dengan nominal sama", async () => {
  writes = 0;
  reply({ transaction_status: "settlement", gross_amount: "79500.00" });
  assert.equal(await syncInvoicePayment(invoice), "PAID");
  assert.equal(writes, 1);
});

test("menolak nominal berbeda dan respons tidak dikenal", async () => {
  writes = 0;
  reply({ transaction_status: "settlement", gross_amount: "1000.00" });
  await assert.rejects(syncInvoicePayment(invoice), { statusCode: 409 });
  reply({ status_code: "401" });
  await assert.rejects(syncInvoicePayment(invoice), { statusCode: 502 });
  assert.equal(writes, 0);
});
