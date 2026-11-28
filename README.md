# Basket Scoreboard Live

Aplikasi broadcast scoreboard bola basket real-time yang dirancang khusus sebagai overlay transparan di OBS Studio dan dikontrol secara nirkabel oleh operator dari ponsel atau laptop lain dalam satu jaringan lokal.

---

## Daftar Isi
1. [Fitur Utama](#fitur-utama)
2. [Kebutuhan Sistem](#kebutuhan-sistem)
3. [Penyiapan Database PostgreSQL](#penyiapan-database-postgresql)
   - [Opsi A: Menggunakan Docker Compose (Sangat Disarankan)](#opsi-a-menggunakan-docker-compose-sangat-disarankan)
   - [Opsi B: Menggunakan PostgreSQL yang Terpasang Langsung di Komputer](#opsi-b-menggunakan-postgresql-yang-terpasang-langsung-di-komputer)
4. [Instalasi dan Konfigurasi Aplikasi](#instalasi-dan-konfigurasi-aplikasi)
5. [Menjalankan Aplikasi](#menjalankan-aplikasi)
6. [Topologi Jaringan dan Akses dari Ponsel Operator](#topologi-jaringan-dan-akses-dari-ponsel-operator)
7. [Panduan Pemasangan di OBS Studio](#panduan-pemasangan-di-obs-studio)
   - [Mode A: Pemasangan Manual Browser Source (Jalur Utama & Direkomendasikan)](#mode-a-pemasangan-manual-browser-source-jalur-utama--direkomendasikan)
   - [Mode B: Integrasi Otomatis via Browser (OBS WebSocket v5)](#mode-b-integrasi-otomatis-via-browser-obs-websocket-v5)
8. [Daftar Hotkey Keyboard Operator](#daftar-hotkey-keyboard-operator)
9. [Tips Jaringan dan Kelancaran Siaran Hari-H](#tips-jaringan-dan-kelancaran-siaran-hari-h)
10. [Panduan Firewall Windows (Membuka Port 3000)](#panduan-firewall-windows-membuka-port-3000)
11. [Troubleshooting (Pemecahan Masalah)](#troubleshooting-pemecahan-masalah)

---

## Fitur Utama

- **Overlay OBS Transparan Penuh**: Berjalan murni di resolusi 1920x1080 tanpa scrollbar dan tanpa memerlukan Custom CSS tambahan.
- **Kontrol Nirkabel Real-Time**: Skor, foul, timer, dan timeout terupdate dalam latensi kurang dari 300 ms melalui Socket.IO.
- **3 Tema Siaran Bawaan**:
  - *Classic TV*: Tampilan horizontal siaran televisi profesional dengan warna aksen tim.
  - *Modern Dark*: Tampilan matte gelap dengan kontras tajam.
  - *Minimal Bar*: Tampilan bilah ramping yang tidak menutupi visual lapangan kamera siaran.
- **Game Clock Presisi Tinggi**: Perhitungan waktu berbasis selisih timestamp (server running, started_at, remaining_ms) dan requestAnimationFrame di browser sehingga tidak mengalami drift atau lompatan saat jeda/lanjut. Format berubah otomatis menjadi SS.d saat waktu di bawah 1 menit.
- **Shot Clock**: Pilihan 24 detik dan 14 detik dengan visual peringatan merah saat sisa waktu 5 detik terakhir.
- **Foul Tim & Bonus Otomatis**: Indikator BONUS menyala otomatis saat foul tim mencapai 5 atau lebih sesuai aturan FIBA/NBA.
- **Sistem Undo & Audit Trail Lengkap**: Menyimpan 20 aksi terakhir di database untuk membatalkan kesalahan operator dalam sekali klik.
- **Manajemen Multi-Pertandingan**: Room Socket.IO terisolasi per pertandingan sehingga banyak pertandingan dapat berjalan tanpa saling mengganggu.
- **Keamanan & Ketahanan Sesi**: Dilindungi autentikasi operator dengan hash bcrypt, session tersimpan di PostgreSQL (connect-pg-simple) sehingga login dan state tidak hilang saat server restart.
- **Transaksi Atomik (SELECT ... FOR UPDATE)**: Mencegah race condition ketika dua operator menekan tombol di saat yang bersamaan.

---

## Kebutuhan Sistem

- **Node.js**: Versi LTS (Node.js 18, 20, 22, atau 24).
- **Database**: PostgreSQL 14 ke atas (bisa via Docker atau instalasi langsung).
- **OBS Studio**: Versi 28 ke atas (untuk dukungan Browser Source dan OBS WebSocket v5 bawaan).

---

## Penyiapan Database PostgreSQL

Pilih salah satu dari dua cara di bawah ini untuk menyediakan database PostgreSQL:

### Opsi A: Menggunakan Docker Compose (Sangat Disarankan)

Jika komputer Anda sudah terpasang Docker Desktop:

1. Buka terminal di folder proyek ini.
2. Jalankan perintah:
   ```bash
   docker compose up -d db
   ```
3. PostgreSQL langsung aktif di port 5432 dengan database `basket_scoreboard`, pengguna `postgres`, dan kata sandi `postgres`. Data tersimpan aman pada volume persisten `pgdata`.

### Opsi B: Menggunakan PostgreSQL yang Terpasang Langsung di Komputer

Jika Anda memasang PostgreSQL langsung di Windows tanpa Docker:

1. Buka aplikasi **pgAdmin** atau buka terminal **SQL Shell (psql)**.
2. Masuk sebagai pengguna `postgres`:
   ```sql
   psql -U postgres
   ```
3. Buat database untuk aplikasi utama dan database untuk unit test:
   ```sql
   CREATE DATABASE basket_scoreboard;
   CREATE DATABASE basket_scoreboard_test;
   ```
4. Pastikan layanan PostgreSQL berjalan di latar belakang (dapat diperiksa melalui menu `services.msc` di Windows).

---

## Instalasi dan Konfigurasi Aplikasi

1. Gandakan repositori atau letakkan berkas proyek di komputer OBS.
2. Buka terminal di folder proyek dan pasang seluruh dependensi:
   ```bash
   npm install
   ```
3. Salin berkas lingkungan dari `.env.example` menjadi `.env`:
   ```bash
   cp .env.example .env
   ```
4. Buka berkas `.env` dan sesuaikan nilainya:
   ```env
   PORT=3000
   DATABASE_URL=postgresql://postgres:postgres@localhost:5432/basket_scoreboard
   DATABASE_URL_TEST=postgresql://postgres:postgres@localhost:5432/basket_scoreboard_test
   SESSION_SECRET=kunci-rahasia-sesi-scoreboard-basket-2026
   ADMIN_USER=admin
   ADMIN_PASS=basket123
   NODE_ENV=development
   ```

> **Catatan**: Migrasi skema database dijalankan secara otomatis saat aplikasi pertama kali dijalankan. Anda tidak perlu membuat tabel secara manual.

---

## Menjalankan Aplikasi

Jalankan perintah berikut:
```bash
npm start
```

Terminal akan menampilkan informasi lengkap, meliputi:
- Alamat URL Overlay untuk OBS Studio (`http://localhost:3000/overlay/:matchId`)
- Alamat URL Setup OBS (`http://localhost:3000/setup`)
- Alamat URL Panel Kontrol Operator di jaringan lokal (`http://[IP-KOMPUTER]:3000/matches`)
- Kode QR terminal yang bisa langsung dipindai menggunakan kamera ponsel operator.

---

## Topologi Jaringan dan Akses dari Ponsel Operator

```
+-------------------------------------------------------------------------+
| Jaringan Wi-Fi / Router Venue (Tanpa Client Isolation)                   |
|                                                                         |
|  +-----------------------------+       +-----------------------------+  |
|  | Komputer OBS (Server Host)  |       | Ponsel / Laptop Operator    |  |
|  | - Menjalankan Node.js server| <---> | - Membuka browser:          |  |
|  | - Database PostgreSQL       |       |   http://192.168.1.X:3000   |  |
|  | - OBS Studio Browser Source |       | - Mengontrol skor & timer   |  |
|  +-----------------------------+       +-----------------------------+  |
+-------------------------------------------------------------------------+
```

1. Pastikan ponsel operator dan komputer OBS terhubung ke router atau hotspot Wi-Fi yang sama.
2. Pindai kode QR yang tercetak di terminal komputer OBS, atau ketik alamat IP yang ditampilkan di terminal (misal: `http://192.168.1.5:3000/matches`).
3. Masuk menggunakan akun admin:
   - Nama Pengguna: `admin`
   - Kata Sandi: `basket123`
4. Pilih pertandingan dan tekan **Buka Panel Kontrol**.

---

## Panduan Pemasangan di OBS Studio

### Mode A: Pemasangan Manual Browser Source (Jalur Utama & Direkomendasikan)

Mode ini bekerja di seluruh versi OBS Studio tanpa bergantung pada plugin atau konfigurasi tambahan:

1. Buka halaman `/matches` di browser atau buka `/setup` untuk menyalin URL overlay pertandingan yang aktif.
2. Buka OBS Studio di komputer Anda.
3. Pada panel **Sources**, klik tombol tambah (**+**) dan pilih **Browser**.
4. Beri nama sumber, contoh: `Basket Scoreboard`.
5. Pada jendela pengaturan:
   - **URL**: Tempel URL overlay yang sudah disalin (contoh: `http://localhost:3000/overlay/ID-PERTANDINGAN`).
   - **Width (Lebar)**: `1920`
   - **Height (Tinggi)**: `1080`
   - **Custom CSS**: Kosongkan (hapus teks default `body { background-color: rgba(0, 0, 0, 0); margin: 0px auto; overflow: hidden; }` jika mau, atau biarkan kosong).
   - Centang opsi *Shutdown source when not visible* jika diinginkan.
6. Klik **OK**. Scoreboard akan tampil di layar OBS.

Parameter query URL opsional yang bisa ditambahkan di akhir URL:
- `?pos=top` : Meletakkan scoreboard di bagian atas layar (default).
- `?pos=bottom` : Meletakkan scoreboard di bagian bawah layar.
- `?scale=0.8` : Mengubah skala tampilan (rentang: 0.5 hingga 2.0).
- `?theme=classic` : Memaksa tema tertentu (`classic`, `modern-dark`, atau `minimal`).
- `?debug=0` : Menyembunyikan indikator koneksi saat terputus.

### Mode B: Integrasi Otomatis via Browser (OBS WebSocket v5)

OBS Studio versi 28 ke atas sudah dilengkapi OBS WebSocket bawaan:

1. Di OBS Studio, buka menu **Tools** > **WebSocket Server Settings**.
2. Centang **Enable WebSocket server**.
3. Periksa port (standar: `4455`). Jika menggunakan kata sandi, catat kata sandinya.
4. Buka halaman `http://localhost:3000/setup` di browser komputer OBS.
5. Pada bagian **Mode B**, masukkan port dan kata sandi, lalu klik **Hubungkan ke OBS Studio**.
6. Pilih scene target dari menu dropdown, lalu klik **Pasang / Perbarui ke OBS Otomatis**.
7. Browser Source `Basket Scoreboard` akan dibuat atau diperbarui secara instan tanpa duplikasi.

---

## Daftar Hotkey Keyboard Operator

Operator di laptop dapat mengontrol pertandingan secara cepat menggunakan tombol pintas:

| Tombol Pintas | Fungsi |
| :--- | :--- |
| **Spasi** | Memulai atau Menjeda Game Clock |
| **1** | Tambah skor +1 untuk Tim Tuan Rumah (Tim A) |
| **2** | Tambah skor +2 untuk Tim Tuan Rumah (Tim A) |
| **3** | Tambah skor +3 untuk Tim Tuan Rumah (Tim A) |
| **Shift + 1** | Tambah skor +1 untuk Tim Tamu (Tim B) |
| **Shift + 2** | Tambah skor +2 untuk Tim Tamu (Tim B) |
| **Shift + 3** | Tambah skor +3 untuk Tim Tamu (Tim B) |
| **Z** | Membatalkan aksi terakhir (Undo) |

> **Catatan**: Hotkey dinonaktifkan secara otomatis ketika operator sedang mengetik di dalam formulir input (seperti saat mengganti nama tim atau mengatur waktu manual).

---

## Tips Jaringan dan Kelancaran Siaran Hari-H

1. **Gunakan Router / Hotspot Mandiri**: Hindari menggunakan Wi-Fi umum sekolah atau venue. Jaringan publik umumnya mengaktifkan fitur *Client Isolation* (Access Point Isolation) yang sengaja memblokir komunikasi antar perangkat, sehingga ponsel operator tidak dapat membuka IP komputer OBS.
2. **Kabel LAN untuk Komputer OBS**: Hubungkan komputer OBS ke router menggunakan kabel Ethernet (LAN) agar siaran streaming dan komunikasi WebSocket server tidak terganggu interferensi nirkabel.
3. **Atur IP Statis atau DHCP Reservation**: Tetapkan IP statis pada komputer OBS di router (misalnya `192.168.1.100`) agar alamat tidak berubah saat router di-restart di tengah turnamen.
4. **Matikan Mode Hemat Daya di Ponsel Operator**: Pastikan layar ponsel operator tetap menyala (Auto-lock disetel ke Never) agar koneksi WebSocket tidak masuk mode tidur saat kuarter sedang berlangsung.

---

## Panduan Firewall Windows (Membuka Port 3000)

Agar perangkat operator di jaringan yang sama dapat mengakses komputer OBS melalui port 3000, izinkan port 3000 pada Windows Defender Firewall:

### Cara 1: Menggunakan PowerShell (Sebagai Administrator)
Buka PowerShell dengan hak administrator, lalu jalankan:
```powershell
New-NetFirewallRule -DisplayName "Basket Scoreboard Live (Port 3000)" -Direction Inbound -LocalPort 3000 -Protocol TCP -Action Allow
```

### Cara 2: Melalui Antarmuka Windows
1. Buka **Control Panel** > **Windows Defender Firewall** > **Advanced settings**.
2. Klik **Inbound Rules** di panel kiri, lalu pilih **New Rule...** di panel kanan.
3. Pilih **Port**, lalu klik **Next**.
4. Pilih **TCP** dan pada kolom *Specific local ports* masukkan `3000`.
5. Pilih **Allow the connection**, klik **Next**.
6. Centang opsi **Domain**, **Private**, dan **Public**, lalu klik **Next**.
7. Beri nama aturan: `Basket Scoreboard Live`, lalu klik **Finish**.

---

## Troubleshooting (Pemecahan Masalah)

### 1. Database tidak dapat terhubung ("Tidak dapat terhubung ke database PostgreSQL")
- Periksa apakah PostgreSQL aktif:
  - Jika memakai Docker: jalankan `docker compose ps` dan pastikan kontainer `basket_scoreboard_db` berjalan.
  - Jika memakai Windows Service: buka `services.msc`, cari `postgresql-x64-...`, pastikan statusnya `Running`.
- Periksa format `DATABASE_URL` di berkas `.env` (pastikan pengguna, kata sandi, port, dan nama database sudah sesuai).

### 2. Ponsel operator tidak bisa membuka halaman kontrol
- Pastikan ponsel dan komputer OBS terhubung ke jaringan Wi-Fi yang sama.
- Periksa apakah Windows Firewall sudah mengizinkan port 3000 (lihat panduan firewall di atas).
- Coba ganti koneksi ke Hotspot seluler pribadi dari ponsel untuk memastikan masalah bukan disebabkan oleh isolasi Wi-Fi venue.

### 3. Port 3000 sedang digunakan (EADDRINUSE)
- Buka berkas `.env` dan ubah port ke angka lain, misalnya `PORT=3001`.
- Simpan berkas lalu jalankan kembali `npm start`.

### 4. Overlay tidak muncul di OBS
- Pastikan URL pada Browser Source sesuai dengan format: `http://localhost:3000/overlay/ID_PERTANDINGAN`.
- Uji URL tersebut terlebih dahulu di browser biasa seperti Chrome atau Edge untuk memastikan overlay tampil dengan normal.

---

## Menjalankan Pengujian (Testing)

Proyek ini dilengkapi dengan rangkaian pengujian unit dan integrasi otomatis:

```bash
npm test
```

Pengujian mencakup:
- Validasi state scoreboard default.
- Pencegahan skor negatif dan perhitungan skor (+1, +2, +3).
- Akurasi penomoran periode (Q1 hingga OT3).
- Logika aktivasi otomatis foul bonus FIBA.
- Presisi clock berbasis timestamp tanpa pergeseran waktu saat jeda/lanjut.
- Mutasi database atomik (transaksi PostgreSQL dengan penguncian SELECT ... FOR UPDATE).
- Verifikasi Undo dan riwayat aksi.
- Simulasi konkurensi (dua operator menekan tombol di millisecond yang sama).
- Isolasi multi-pertandingan.
- Uji latensi broadcast real-time ke overlay (< 300 ms).
