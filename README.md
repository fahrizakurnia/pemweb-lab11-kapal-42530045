- **Nama Permainan:** Game pertempuran kapal laut (naval combat) vs bot
- **Repositori:** https://github.com/fahrizakurnia/pemweb-lab11-kapal-42530045.git
- **Nama:** Fahriza Kurnia Pratama Putra
- **NIM:** 42530045
- **Mata Kuliah:** Pemrograman web
- **Program Studi:** Teknologi Informasi
- **Semester:** 3
  
Kredit & Sumber URL aset gambar

Ship-player.png: https://www.flaticon.com/free-icon/battleship_6175144

explossion.png: https://www.flaticon.com/free-icon/explosion_8019724

splash.png: https://www.flaticon.com/free-icon/water-splash_12367258

## Deskripsi Game & Fitur Utama

**Tactical Naval Combat** adalah permainan pertempuran kapal laut berbasis peramban melawan Bot AI di atas dua peta lautan berukuran 8×8 petak (64 sel per papan).

1. **Pembangkitan Papan Dinamis (8×8):** Seluruh 128 elemen sel pada `#board-player` dan `#board-bot` dibangkitkan secara dinamis menggunakan `DocumentFragment` dan `replaceChildren()` (1× *layout reflow* per papan).
2. **Penempatan Armada Acak:** 4 unit kapal ditempatkan secara horizontal atau vertikal tanpa bertumpuk maupun keluar batas grid:
   - Kapal Induk (4 petak)
   - Kapal Penjelajah (3 petak)
   - Kapal Perusak (2 petak)
   - Kapal Selam (2 petak)
3. **Siklus Serangan Bergiliran (Event Delegation):** Hanya memasang 1 event listener `click` pada kontainer `#board-bot` dengan penelusuran `event.target.closest('.cell')` dan selektor `dataset`.
4. **Log Pertempuran Real-Time Anti-XSS:** Setiap catatan serangan dibuat dengan `document.createElement('li')`, `li.textContent`, dan `battleLogEl.prepend(li)` (bukan `innerHTML`).
5. **Custom Modal Hasil Akhir:** Dialog kemenangan/kekalahan menggunakan HTML/CSS dan `classList` tanpa memanggil `alert()` maupun `confirm()`.

## Fitur Pengembangan Mandiri (Lab Challenge)

1. **Panel Statistik Akurasi Real-Time:** Menampilkan jumlah total tembakan, tembakan tepat (`HIT`), persentase akurasi (`Math.round((hits / totalShots) * 100)`), serta indikator mode Bot AI secara dinamis.
2. **Bot AI Target Mode (Hunt & Target):** Setelah jeda 700 ms, Bot menyerang kembali. Jika tembakan sebelumnya mengenai kapal (`HIT`), fungsi `enqueueAdjacentTargets()` memprioritaskan koordinat tetangga (atas, bawah, kiri, kanan) sebelum kembali ke mode acak (*Hunt Mode*).
3. **Indikator Status Tenggelam per Kapal:** Daftar 4 kapal pemain dan musuh diperbarui menggunakan `querySelectorAll()`. Saat seluruh petak kapal terkena (`!coords.some(...)`), kelas CSS `.sunk` ditambahkan untuk mencoret nama kapal.

## Cara Bermain

1. Buka berkas `index.html` langsung di peramban modern atau jalankan melalui ekstensi **Live Server** di Visual Studio Code.
2. Klik salah satu petak pada panel **Radar Musuh (Bot AI)** untuk menembakkan torpedo.
3. Tembakan yang mengenai sasaran (`HIT`) menampilkan ikon ledakan merah, sedangkan tembakan meleset (`MISS`) menampilkan cipratan air.
4. Setelah giliran Anda, Bot AI akan menembak balik ke papan **Armada Anda** sekitar 700 ms kemudian.
5. Pihak yang terlebih dahulu menenggelamkan seluruh 11 petak kapal lawan menang. Klik **Mulai Ulang Permainan** atau **Main Lagi** untuk mengulang sesi baru.

## Struktur Direktori

```text
pemweb-lab11-kapal-42530045/
├── index.html
├── css/
│   └── style.css
├── js/
│   └── game.js
├── assets/
│   └── images/
│       ├── ship-player.png
│       ├── explosion.png
│       └── splash.png
└── README.md

