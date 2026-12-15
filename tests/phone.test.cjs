// Jalankan: node --import tsx --test tests/phone.test.cjs
const test = require("node:test");
const assert = require("node:assert/strict");
const { normalizeWhatsappNumber, toPhoneSearchTerm, whatsappNumberSchema } = require("../src/utils/phone.ts");

test("menyamakan berbagai penulisan ke format 08", () => {
  for (const input of ["0899-5555-4444", "0899 5555 4444", "(0899) 5555.4444", "+62 899-5555-4444", "6289955554444", "89955554444", " 089955554444 "]) {
    assert.equal(whatsappNumberSchema.parse(input), "089955554444", input);
  }
});

test("menolak nomor tidak valid", () => {
  for (const input of ["", "08", "0899555", "08995555444412", "021555012345", "0899abc54444", "0899+55554444", "+1 202 555 0100"]) {
    assert.equal(whatsappNumberSchema.safeParse(input).success, false, input);
  }
});

test("batas panjang 10 sampai 13 digit", () => {
  assert.equal(whatsappNumberSchema.safeParse("0812345678").success, true);
  assert.equal(whatsappNumberSchema.safeParse("0812345678901").success, true);
  assert.equal(normalizeWhatsappNumber("0812-3456-78"), "0812345678");
});

test("kata kunci mirip nomor dinormalisasi, teks lain tidak", () => {
  assert.equal(toPhoneSearchTerm("0812-0000"), "08120000");
  assert.equal(toPhoneSearchTerm("+62 812"), "0812");
  assert.equal(toPhoneSearchTerm("BUDI 08"), null);
  assert.equal(toPhoneSearchTerm("INV-20261113"), null);
});
