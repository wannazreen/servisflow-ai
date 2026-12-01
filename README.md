# ServisFlow AI — MVP (Team NexaTech)

Sistem pengurusan pertanyaan pelanggan untuk kedai baiki komputer & telefon.
Frontend statik (HTML/CSS/JS) + backend n8n (Webhook → Respond to Webhook) + n8n Data Tables + DeepSeek + e-mel SMTP.

**Demo langsung:** https://servisflow-ai.vercel.app
**Repo:** https://github.com/wannazreen/servisflow-ai

## Struktur fail

```
index.html   struktur papan pemuka (BM) + sprite ikon SVG
styles.css   tema kaca (glassmorphism), kad/pill/jadual, responsif
app.js       logik API, carian, penapis, modal status
vercel.json  tetapan deploy Vercel (cleanUrls)
```

## Reka bentuk UI (v4 — glassmorphism)

- Panel kaca separa lutsinar (`backdrop-filter: blur(18px) saturate(165%)`), sempadan lembut dan
  bayang berlapis di atas latar mesh biru dengan tiga blob yang bergerak perlahan.
- Komposisi bento 12-kolum: hero bergradien (3 metrik + garis aliran 7 hari), cincin penyelesaian,
  empat jubin status, kad kategori / keutamaan / susulan, kemudian jadual.
- Sidebar kaca gelap terapung (14px inset) dengan pill aktif bergradien, lencana rekod, kad "Enjin AI
  aktif" dan meter kadar selesai.
- Animasi: reveal berperingkat, pengiraan angka, lukisan sparkline, cincin & bar beranimasi, hover
  kad/butang, toast, skeleton shimmer, sorotan baris baharu — semuanya dimatikan di bawah
  `prefers-reduced-motion`.
- Jadual: avatar bergradien, pill status bertitik, penanda kategori, baris boleh klik; mudah alih
  guna skrol mendatar dengan scrollbar halus.
- Borang: grid dua kolum + panel panduan + jalur maklumat (storan, model, kawalan) dalam kaca.

Jalankan secara tempatan (pilih salah satu):

**A. VS Code Live Server**
1. Unzip folder ini, buka folder `ServisFlowAI` dalam VS Code (fail laman berada di akar repo).
2. Pasang sambungan **Live Server** (Ritwick Dey).
3. Klik kanan `index.html` → **Open with Live Server** (lalai `http://127.0.0.1:5500`).
4. Masukkan kunci akses pada skrin masuk. CORS sudah dibenarkan oleh webhook n8n untuk mana-mana origin.

**B. Python**
```bash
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
