# Deploy demo Clinic App: Vercel + Render + Neon

Deployment ini untuk demo dengan data fiktif. Tiga aplikasi merupakan repository
Git terpisah. Commit/push konfigurasi dari masing-masing folder aplikasi.

## 1. Database Neon

Create project pada https://console.neon.tech dengan paket Free. Buat database
khusus demo. Simpan connection string PostgreSQL dari Connect, termasuk parameter
SSL yang diberikan Neon. Jangan memasukkan connection string ke Git atau VITE_*.

## 2. Dua frontend Vercel

Import repository dashboard dan pasien sebagai dua project pada
https://vercel.com/new. Pilih Hobby untuk demo personal. Root Directory adalah
root repository masing-masing, framework Vite, output dist. Gunakan Node.js 22.x
(minimal 22.12) atau 24.x.

Catat domain production kedua project. Pada deploy awal frontend dapat terbuka,
tetapi API belum bekerja sampai environment diisi dan redeploy.

## 3. Backend Render

Import repository backend melalui New > Blueprint pada https://dashboard.render.com.
File render.yaml berada pada root repository backend, bukan root folder induk.
Pastikan instance Free. Isi:

| Variable | Value |
| --- | --- |
| DATABASE_URL | Connection string database demo Neon, dengan SSL |
| FRONTEND_URL | https://YOUR-DASHBOARD.vercel.app |
| USER_FRONTEND_URL | https://YOUR-PATIENT.vercel.app |

Gunakan domain persis tanpa path dan tanpa slash penutup. JWT_SECRET dibuat
oleh Blueprint. Build memasang dev dependencies untuk Prisma/TypeScript lalu
membuat Prisma Client dan dist. Start menerapkan migrasi yang sudah ada lalu
menjalankan dist/src/server.js. PORT disediakan Render.

Health check /api/test hanya membuktikan HTTP server hidup, bukan database.
Jangan menambahkan seed ke build/start: seed lama menghapus data klinik.

Untuk memasukkan data demo, gunakan terminal lokal dengan DATABASE_URL sementara
yang menunjuk database Neon khusus demo. Pastikan database kosong/disposable
sebelum npm run prisma:seed. Jangan menjalankan seed terhadap database penting.
Seed bukan langkah otomatis dalam konfigurasi ini. Jangan mengunggah data pasien asli.

## 4. Hubungkan frontend

Set environment Production di Vercel lalu redeploy kedua project:

Dashboard:

```dotenv
VITE_API_URL=https://YOUR-API.onrender.com/api
VITE_PATIENT_FRONTEND_URL=https://YOUR-PATIENT.vercel.app
```

Pasien:

```dotenv
VITE_API_URL=https://YOUR-API.onrender.com/api
```

Socket.IO memakai origin backend yang diturunkan dari VITE_API_URL.
Variabel VITE_* ditanam saat build; mengubah nilainya membutuhkan redeploy.
Preview domain Vercel tidak otomatis diizinkan CORS: gunakan domain production.

## 5. Midtrans Sandbox

Tambahkan MIDTRANS_SERVER_KEY, MIDTRANS_CLIENT_KEY, dan MIDTRANS_SIGNATURE_SECRET_KEY
di environment Render dari akun Sandbox yang sama. Server Key digunakan untuk
permintaan API, sedangkan Signature Secret Key memverifikasi notifikasi pembayaran.
Pertahankan MIDTRANS_IS_PRODUCTION=false. Set Payment
Notification URL di Midtrans:

```text
https://YOUR-API.onrender.com/api/public/midtrans/notification
```

Finish URL otomatis memakai USER_FRONTEND_URL/history. Tes dengan invoice baru
dan simulator sandbox; popup sukses saja tidak membuktikan webhook berhasil.
Server Key tidak boleh ditaruh di frontend atau Git.

## 6. Ollama

Ollama tidak ikut terdeploy oleh konfigurasi ini. 127.0.0.1 pada Render menunjuk
ke server Render, bukan laptop. AI membutuhkan endpoint Ollama terpisah yang
dapat dijangkau backend atau adaptasi provider model. Jangan mengekspos port
Ollama laptop secara publik tanpa autentikasi. Fitur utama non-AI tetap perlu
diuji terpisah; jangan menyatakan semua fitur selesai sebelum AI diuji.

## 7. Verifikasi setelah deploy

- Buka /api/test pada domain Render; kemudian tes login untuk memeriksa database.
- Daftar/login pasien dan buat kunjungan; pastikan muncul di dashboard.
- Mulai/simpan konsultasi; periksa invoice dan resep.
- Tes pembayaran sandbox sampai webhook memperbarui invoice.
- Ubah status farmasi di dashboard dan periksa pembaruan pasien tanpa reload.
- Buka ulang URL halaman /history dan halaman dashboard langsung untuk tes SPA routing.
- Scan QR dashboard: harus menuju domain pasien, bukan localhost.

Render Free dapat tidur setelah 15 menit tanpa trafik sehingga akses pertama
dapat lambat. Buka backend sebelum demo. Ini bukan layanan klinik production.

Referensi:
- https://render.com/docs/free
- https://render.com/docs/infrastructure-as-code
- https://vercel.com/docs/frameworks/frontend/vite
- https://neon.com/docs/get-started-with-neon/connect-neon
