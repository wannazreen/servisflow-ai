# ServisFlow AI — MVP (Team NexaTech)

Sistem pengurusan pertanyaan pelanggan untuk kedai baiki komputer & telefon.
Frontend statik (HTML/CSS/JS) + backend n8n (Webhook → Respond to Webhook) + n8n Data Tables + DeepSeek + e-mel SMTP.

**Demo langsung:** https://servisflow-ai.vercel.app
**Repo:** https://github.com/wannazreen/servisflow-ai

## Struktur fail

```
frontend/
  index.html   struktur papan pemuka (BM) + sprite ikon SVG
  styles.css   tema SaaS biru moden, kad/pill/jadual, responsif
  app.js       logik API, carian, penapis, modal status
```

## Reka bentuk UI (v3)

- Papan pemuka gaya analitik: panel hero bergradien navy dengan 3 metrik utama, garis aliran 7 hari
  (SVG lengkung licin) dan cincin kadar penyelesaian.
- Tiga kad analitik: taburan kategori (bar), taburan keutamaan (bar bertindan), susulan tertunggak /
  akan datang.
- Animasi: reveal berperingkat, pengiraan angka (counter), bar progres, lukisan sparkline, hover kad,
  denyutan status AI, toast, skeleton loading, sorotan baris baharu — semuanya dihormati oleh
  `prefers-reduced-motion`.
- Sidebar premium dengan penanda aktif bergradien, lencana bilangan rekod dan kad status enjin AI.
- Jadual: avatar awal nama, pill status bertitik, penanda kategori, hover row, skrol mendatar halus.
- Borang: grid dua kolum + panel panduan 3 langkah + jalur maklumat (storan, model, kawalan).
- Responsif: hero 1 kolum ≤1320px, kad mini 2 kolum ≤1100px, laci sidebar ≤900px, jadual skrol ≤700px.

Jalankan secara tempatan (pilih salah satu):

**A. VS Code Live Server**
1. Unzip folder ini, buka folder `ServisFlowAI` dalam VS Code.
2. Pasang sambungan **Live Server** (Ritwick Dey).
3. Klik kanan `frontend/index.html` → **Open with Live Server** (lalai `http://127.0.0.1:5500`).
4. Masukkan kunci akses pada skrin masuk. CORS sudah dibenarkan oleh webhook n8n untuk mana-mana origin.

**B. Python**
```bash
cd frontend
python -m http.server 8000
# buka http://127.0.0.1:8000
```

Masukkan **kunci akses staf** pada skrin masuk. Kunci disimpan dalam `sessionStorage`
sesi pelayar sahaja — tiada kunci di dalam kod sumber.

## Endpoint webhook (aktif)

| Kaedah | URL | Fungsi |
|---|---|---|
| POST | `https://n8n.demoappchat.com/webhook/servisflow/enquiry` | Daftar pertanyaan + analisis AI + simpan |
| GET | `https://n8n.demoappchat.com/webhook/servisflow/enquiries` | Senarai pertanyaan + statistik |
| POST | `https://n8n.demoappchat.com/webhook/servisflow/update` | Kemas kini status / tarikh susulan |

Semua permintaan memerlukan header `x-api-key: <KUNCI>`.

### Contoh

```bash
curl -X POST https://n8n.demoappchat.com/webhook/servisflow/enquiry \
  -H "Content-Type: application/json" -H "x-api-key: $KUNCI" \
  -d '{"name":"Ahmad","phone":"0123456789","enquiry":"Berapa harga tukar skrin iPhone 11?","follow_up_date":"2026-12-05"}'
```

Respons (201):

```json
{"status":"berjaya","id":3,"mesej":"Pertanyaan berjaya disimpan dan dianalisis.",
 "data":{"name":"Nur Aisyah","category":"Aduan","priority":"High","reply":"...","status":"Baharu"}}
```

Kod ralat: `400` input tidak sah / kunci salah (endpoint pertanyaan), `401` kunci salah (endpoint senarai), `404` rekod tidak dijumpai.

## Data Table

`ServisFlow_Enquiries` (id `VkXyhbvcJIuuDip7`), 11 kolum string:
`timestamp, name, phone, email, enquiry, category, priority, reply, status, follow_up_date, reminder_sent`.

- `category`: Sebut Harga · Status Pembaikan · Aduan · Pertanyaan Umum
- `priority`: High · Normal
- `status`: Baharu · Dalam Proses · Menunggu Maklum Balas · Selesai
- `reminder_sent`: `tidak` / `ya` (kunci elak peringatan berganda)

## Tetapan manual yang tinggal

1. **E-mel peringatan (workflow 4).** Nod `Hantar E-mel Peringatan` masih **dimatikan** kerana tiada
   kredensial SMTP pada instance ini. Buat kredensial *SMTP* (Settings → Credentials), buka
   `ServisFlow AI - Automated Follow-up Reminder`, pilih kredensial itu pada nod e-mel, tetapkan
   alamat pengirim/penerima staf, kemudian hidupkan nod dan aktifkan workflow.
2. **Kunci akses.** Kunci semasa tertanam dalam nod Code (`Sahkan Input`, `Sahkan Kunci API`,
   `Sahkan Kemas Kini`) — tukar kepada nilai baharu bila perlu, dan beritahu staf kunci baharu itu.
   Untuk produksi, gunakan kredensial *Header Auth* pada nod Webhook dan simpan kunci di pelayan.
3. **Penerbitan.** Workflow 1–3 sudah diterbitkan (webhook produksi aktif). Workflow 4 sengaja
   dibiarkan tidak aktif sehingga SMTP dikonfigurasikan.

## Batasan MVP

- Draf balasan AI **tidak** dihantar secara automatik kepada pelanggan — semakan manusia diperlukan.
- Kunci API dihantar dari pelayar; untuk produksi letakkan papan pemuka di belakang proksi/pelayan.
- Tiada pengesahan pengguna individu; satu kunci dikongsi untuk semua staf.
