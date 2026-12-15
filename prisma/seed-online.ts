import "dotenv/config";
import { PrismaClient, Role } from "@prisma/client";
import { PrismaPg } from "@prisma/adapter-pg";
import bcrypt from "bcryptjs";

const url = process.env.ONLINE_DATABASE_URL;
const password = process.env.DEMO_ACCOUNT_PASSWORD;
const avatarsOnly = process.argv.includes("--avatars-only");
if (!url || !new URL(url).hostname.endsWith(".neon.tech") || (!avatarsOnly && (!password || password.length < 16))) {
  throw new Error("Explicit Neon URL and demo password (16+ characters) required.");
}
const prisma = new PrismaClient({ adapter: new PrismaPg({ connectionString: url }) });

const doctors = [
  ["Dr. Andri Yunus Sp.PD", "Spesialis Penyakit Dalam"],
  ["Dr. Rania Putri Sp.OG", "Spesialis Obstetri dan Ginekologi"],
  ["Dr. Bima Pratama Sp.A", "Spesialis Anak"],
  ["Dr. Nadira Salsabila Sp.JP", "Spesialis Jantung dan Pembuluh Darah"],
  ["Dr. Reza Mahendra Sp.B", "Spesialis Bedah Umum"],
  ["Dr. Sarah Amalia Sp.DV", "Spesialis Dermatologi dan Venereologi"],
  ["Dr. Fajar Nugroho Sp.THT-KL", "Spesialis Telinga Hidung Tenggorokan"],
  ["Dr. Citra Lestari Sp.M", "Spesialis Mata"],
  ["Dr. Kevin Hartono Sp.N", "Spesialis Saraf"],
  ["Dr. Maya Kirana Sp.KJ", "Spesialis Kedokteran Jiwa"]
];
const doctorPhotos = [
  "https://plus.unsplash.com/premium_photo-1677165481551-c91ed6e15f09?q=80&w=687&auto=format&fit=crop",
  "https://images.unsplash.com/photo-1559839734-2b71ea197ec2?q=80&w=687&auto=format&fit=crop",
  "https://images.unsplash.com/photo-1582750433449-648ed127bb54?q=80&w=687&auto=format&fit=crop",
  "https://images.unsplash.com/photo-1594824476967-48c8b964273f?q=80&w=687&auto=format&fit=crop",
  "https://images.unsplash.com/photo-1622253692010-333f2da6031d?q=80&w=687&auto=format&fit=crop",
  "https://images.unsplash.com/photo-1612349317150-e413f6a5b16d?q=80&w=687&auto=format&fit=crop",
  "https://images.unsplash.com/photo-1651008376811-b90baee60c1f?q=80&w=687&auto=format&fit=crop",
  "https://images.unsplash.com/photo-1527613426441-4da17471b66d?q=80&w=687&auto=format&fit=crop",
  "https://images.unsplash.com/photo-1537368910025-700350fe46c7?q=80&w=687&auto=format&fit=crop",
  "https://images.unsplash.com/photo-1638202993928-7267aad84c31?q=80&w=687&auto=format&fit=crop"
];
const diagnoses = [
  ["A09", "Diare dan gastroenteritis"], ["E11", "Diabetes melitus tipe 2"],
  ["I10", "Hipertensi esensial"], ["J00", "Common cold / nasofaringitis akut"],
  ["J02", "Faringitis akut"], ["J06", "Infeksi saluran napas atas akut"],
  ["J45", "Asma"], ["K21", "GERD"], ["K30", "Dispepsia"],
  ["L20", "Dermatitis atopik"], ["M54", "Nyeri punggung"],
  ["N39", "Infeksi saluran kemih"], ["R05", "Batuk"], ["R50", "Demam"], ["R51", "Sakit kepala"]
];
const treatments: [string, number][] = [
  ["Biaya konsultasi umum", 30000], ["Biaya konsultasi dokter spesialis", 75000],
  ["Nebulizer", 50000], ["Perawatan luka ringan", 45000], ["Perawatan luka sedang", 85000],
  ["Injeksi intramuskular", 35000], ["Pemeriksaan gula darah sewaktu", 25000],
  ["Pemeriksaan tekanan darah", 15000], ["Pemeriksaan kolesterol", 35000],
  ["Pemeriksaan asam urat", 30000], ["Tindakan irigasi telinga", 60000], ["Pemasangan infus", 95000]
];
const medicines: [string, number, number][] = [
  ["Paracetamol 500mg", 5000, 150], ["Ibuprofen 400mg", 6500, 120],
  ["Amoxicillin 500mg", 8000, 100], ["Cetirizine 10mg", 4500, 120],
  ["Loratadine 10mg", 5000, 100], ["Ambroxol 30mg", 4500, 110],
  ["OBH Sirup 100ml", 18000, 60], ["Antacid Tablet", 4000, 100],
  ["Omeprazole 20mg", 7000, 90], ["Ranitidine 150mg", 6000, 80],
  ["Oralit Sachet", 2500, 150], ["Loperamide 2mg", 5000, 70],
  ["Metformin 500mg", 5500, 100], ["Amlodipine 5mg", 6000, 100],
  ["Salbutamol 2mg", 4500, 90], ["Hydrocortisone Cream 1%", 15000, 50],
  ["Povidone Iodine 30ml", 12000, 70], ["Vitamin C 500mg", 3000, 150]
];

async function counts() {
  const [users, doctors, diagnoses, treatments, medicines, patients, visits, invoices] = await Promise.all([
    prisma.user.count(), prisma.doctor.count(), prisma.diagnosis.count(),
    prisma.treatment.count(), prisma.medicine.count(), prisma.patient.count(),
    prisma.visit.count(), prisma.invoice.count()
  ]);
  return { users, doctors, diagnoses, treatments, medicines, patients, visits, invoices };
}

async function main() {
  console.log("Before:", JSON.stringify(await counts()));
  if (process.argv.includes("--check")) return;
  if (avatarsOnly) {
    const updated = await prisma.$transaction(async (tx) => {
      let count = 0;
      for (const [index, [name, specialization]] of doctors.entries()) {
        const result = await tx.doctor.updateMany({ where: { name, specialization }, data: { avatarUrl: doctorPhotos[index] } });
        count += result.count;
      }
      return count;
    }, { timeout: 60000 });
    console.log("Doctor avatars updated:", updated);
    console.log("After:", JSON.stringify(await counts()));
    return;
  }
  const hash = await bcrypt.hash(password!, 12);
  await prisma.$transaction(async (tx) => {
    // Serialize reruns because several master tables have no unique name constraint.
    await tx.$executeRaw`SELECT pg_advisory_xact_lock(706102007)`;
    for (const [email, name, role] of [
      ["admin@clinic.test", "Admin Klinik", Role.ADMIN],
      ["staff@clinic.test", "Siti Staff", Role.STAFF],
      ["doctor@clinic.test", "Dr. Andri", Role.DOCTOR]
    ] as const) {
      await tx.user.upsert({ where: { email }, update: {}, create: { email, name, role, password: hash } });
    }
    for (const [index, [name, specialization]] of doctors.entries()) {
      if (!await tx.doctor.findFirst({ where: { name, specialization } })) {
        await tx.doctor.create({ data: { name, specialization, phone: "", isActive: true, avatarUrl: doctorPhotos[index] } });
      }
    }
    for (const [code, name] of diagnoses) {
      await tx.diagnosis.upsert({ where: { code }, update: {}, create: { code, name } });
    }
    for (const [name, price] of treatments) {
      if (!await tx.treatment.findFirst({ where: { name } })) await tx.treatment.create({ data: { name, price } });
    }
    for (const [name, price, stock] of medicines) {
      if (!await tx.medicine.findFirst({ where: { name } })) await tx.medicine.create({ data: { name, price, stock } });
    }
  }, { timeout: 180000, maxWait: 15000 });
  console.log("After:", JSON.stringify(await counts()));
}

main().catch(() => {
  console.error("Online seed failed. No credentials logged; transaction rolled back if not committed.");
  process.exitCode = 1;
}).finally(() => prisma.$disconnect());
