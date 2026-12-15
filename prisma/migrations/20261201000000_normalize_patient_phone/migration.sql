-- Samakan nomor WhatsApp pasien lama ke format baku (hanya angka, diawali 08).
-- Hanya baris yang hasilnya valid dan tidak bentrok dengan pasien lain yang diubah (kolom `phone` unik).
-- Baris yang dilewati tetap apa adanya dan bisa diperbaiki manual.
WITH normalized AS (
  SELECT
    "id",
    regexp_replace(
      regexp_replace(regexp_replace("phone", '[[:space:]().-]', '', 'g'), '^([+]62|62)', '0'),
      '^8', '08'
    ) AS new_phone
  FROM "Patient"
),
counted AS (
  SELECT "id", new_phone, count(*) OVER (PARTITION BY new_phone) AS total
  FROM normalized
)
UPDATE "Patient" AS p
SET "phone" = c.new_phone
FROM counted AS c
WHERE p."id" = c."id"
  AND c.total = 1
  AND c.new_phone ~ '^08[0-9]{8,11}$'
  AND p."phone" <> c.new_phone;
