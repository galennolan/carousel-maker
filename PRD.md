# PRD — CAMPUS CONTENT STUDIO
## Enhancement: JSON-to-Motion Video Generator

**Versi:** 1.0  
**Jenis:** Existing Product Enhancement  
**Status:** Ready for Development  
**Platform:** Campus Content Studio  
**Rendering:** Local Rendering  
**Database:** Tidak menggunakan database

---

# 1. PROJECT OVERVIEW

Campus Content Studio merupakan aplikasi produksi konten yang telah memiliki fitur Instagram Carousel Maker berbasis Remotion.

Pengembangan ini bertujuan menambahkan modul baru bernama Motion Video Generator yang memungkinkan pengguna menghasilkan video motion graphics secara otomatis menggunakan file JSON sebagai sumber instruksi visual.

Pengembangan harus mempertahankan aplikasi, struktur proyek, dependensi, dan fitur carousel yang sudah berjalan.

Bukan membangun aplikasi baru dari nol.

### Konsep utama

JSON → Scene Compiler → Motion Graphics → Remotion → MP4

Pengguna cukup menyediakan JSON yang berisi informasi scene, teks, elemen visual, animasi, durasi, dan transisi. Sistem kemudian menerjemahkannya menjadi video secara otomatis.

# 2. DEVELOPMENT PRINCIPLES

Seluruh pengembangan wajib mengikuti prinsip berikut:

1. Mengembangkan aplikasi Campus Content Studio yang sudah ada.
2. Mempertahankan Remotion yang sudah terinstal.
3. Mempertahankan fitur Instagram Carousel Maker tanpa perubahan fungsi.
4. Tidak membangun ulang aplikasi dari nol.
5. Tidak menggunakan database dalam bentuk apa pun.
6. Tidak menggunakan cloud rendering.
7. Tidak menggunakan API eksternal berbayar untuk proses rendering.
8. Seluruh proses rendering dilakukan secara lokal.
9. JSON menjadi sumber data utama video.
10. Mengutamakan penggunaan kembali komponen dan dependensi yang sudah tersedia.

### Batasan penyimpanan

- Project disimpan dalam file JSON.
- Media disimpan dalam folder lokal.
- Hasil rendering disimpan dalam folder lokal.
- Preferensi antarmuka boleh menggunakan localStorage existing.
- Tidak menggunakan MySQL, PostgreSQL, SQLite, MongoDB, Firebase, Supabase, atau database lainnya.

# 3. PRODUCT OBJECTIVES

Membangun fitur yang mampu:

1. Mengimpor JSON sebagai sumber konten video.
2. Memvalidasi struktur JSON secara otomatis.
3. Mengubah JSON menjadi rangkaian scene.
4. Menghasilkan motion graphics melalui komponen yang dapat digunakan kembali.
5. Mengatur animasi dan transisi berdasarkan konfigurasi JSON.
6. Menampilkan preview video sebelum rendering.
7. Melakukan rendering video secara lokal.
8. Mengekspor video dalam format MP4.
9. Mengekspor kembali file JSON untuk penggunaan berikutnya.

### Target konten

- Edukasi Artificial Intelligence.
- Machine Learning dan Deep Learning.
- Natural Language Processing.
- Data Science dan Data Analytics.
- Tutorial pemrograman.
- Edukasi teknologi.
- Informasi kegiatan kampus.
- Promosi dan komunikasi UBSI.

# 4. TARGET SPESIFIKASI VIDEO

Konfigurasi default:

| Parameter | Spesifikasi |
|---|---|
| Resolution | 1080 × 1920 |
| Aspect Ratio | 9:16 |
| FPS | 30 |
| Format | MP4 |
| Video Codec | H.264 |
| Audio Codec | AAC |
| Rendering | Local |
| Input | JSON |
| Output | MP4 |
| Default Duration | 30–60 detik |

Resolusi dan durasi harus dapat disesuaikan melalui konfigurasi JSON.

# 5. FEATURE REQUIREMENTS

## FR-01 — Motion Video Generator Module

Menambahkan menu baru pada navigasi Campus Content Studio:

**Motion Video Generator**

Modul harus terpisah secara logis dari Carousel Maker.

Tidak boleh menghapus, mengganti, atau merusak navigasi dan fitur carousel existing.

## FR-02 — JSON Import

Pengguna dapat:
- Mengunggah file JSON.
- Membuka contoh JSON.
- Mengganti JSON.
- Mengekspor JSON.
- Melihat isi JSON.

Sistem membaca JSON sebagai instruksi pembuatan video.

## FR-03 — JSON Validation

Menggunakan Zod atau mekanisme validasi yang sesuai dengan stack existing.

Validasi meliputi:
- Format JSON.
- Struktur metadata.
- Konfigurasi video.
- Scene ID.
- Layer ID.
- Durasi scene.
- Tipe layer.
- Konfigurasi animasi.
- Referensi aset lokal.

Jika JSON tidak valid, tampilkan pesan kesalahan yang informatif.

JSON tidak boleh menjalankan kode JavaScript arbitrer.

## FR-04 — Scene Compiler

Membuat compiler yang menerjemahkan JSON menjadi timeline Remotion.

Fungsi:
- Menghitung total durasi video.
- Menghitung frame setiap scene.
- Menghitung posisi awal dan akhir scene.
- Mengatur durasi animasi.
- Mengatur transisi.
- Mengatur urutan layer.
- Memastikan sinkronisasi antarscene.

Gunakan frame-based timing agar animasi konsisten dengan FPS.

## FR-05 — Motion Graphics Library

Membangun komponen motion graphics reusable.

### Typography Animation
- Fade In.
- Fade Out.
- Slide Up.
- Slide Down.
- Slide Left.
- Slide Right.
- Typewriter.
- Kinetic Typography.
- Word Highlight.
- Scale In.

### Shape Animation
- Circle.
- Rectangle.
- Line.
- Arrow.
- Polygon.
- Shape Reveal.
- Animated Border.

### Diagram Animation
- Flowchart.
- Process Diagram.
- Node Diagram.
- Tree Diagram.
- Architecture Diagram.
- Sequence Diagram.

### Data Visualization
- Animated Bar Chart.
- Pie Chart.
- Line Chart.
- Number Counter.
- Progress Bar.

### Programming Visualization
- Code Editor.
- Syntax Highlighting.
- Terminal Simulation.
- Code Typing.
- Line Highlighting.

### Media Animation
- Image Reveal.
- Image Zoom.
- Icon Animation.
- Video Background.
- Subtitle.

Setiap komponen harus memiliki konfigurasi props yang terdefinisi dan dapat dipanggil melalui JSON.

## FR-06 — Scene Transition

Menyediakan transisi antarscene:

- Fade.
- Slide.
- Zoom.
- Wipe.

Transisi harus berjalan berdasarkan frame dan tidak menyebabkan overlap atau kesalahan durasi total.

## FR-07 — Video Preview

Menggunakan Remotion Player apabila kompatibel dengan implementasi existing.

Fitur:
- Preview keseluruhan video.
- Preview scene tertentu.
- Play dan Pause.
- Navigasi scene.
- Informasi durasi.
- Preview animasi.
- Preview perubahan konfigurasi.

Preview menggunakan komposisi dan data yang sama dengan rendering final.

## FR-08 — Local Rendering

Menggunakan Remotion Renderer melalui runtime Node.js lokal.

Proses:
1. Membaca JSON.
2. Memvalidasi JSON.
3. Mengompilasi timeline.
4. Menjalankan rendering.
5. Menghasilkan MP4.
6. Menyimpan file di folder output lokal.

Gunakan `renderMedia()` dari `@remotion/renderer` jika sesuai dengan versi Remotion existing.

Fitur rendering:
- Render MP4.
- Progress indicator.
- Status rendering.
- Error handling.
- Pengaturan output.
- Konfirmasi lokasi file.

Jangan mengasumsikan browser dapat menjalankan proses Node.js rendering secara langsung. Gunakan mekanisme lokal yang sesuai dengan arsitektur aplikasi existing.

## FR-09 — Audio dan Subtitle

Mendukung:
- Background music lokal.
- Voiceover lokal.
- Volume audio.
- Subtitle.
- Sinkronisasi audio dengan durasi video.

Audio dan subtitle menjadi fitur tambahan setelah core rendering berfungsi.

## FR-10 — Local Asset Management

Pengguna dapat menggunakan:
- Gambar lokal.
- Audio lokal.
- Video lokal.
- Font lokal.
- Icon dan SVG.

Sistem harus memeriksa keberadaan aset sebelum rendering.

File aset yang tidak ditemukan harus menghasilkan pesan kesalahan.

# 6. JSON VIDEO SCHEMA

Gunakan struktur JSON deklaratif.

Contoh:

```json
{
  "version": "1.0",
  "meta": {
    "title": "Mengenal Embedding",
    "category": "education"
  },
  "config": {
    "width": 1080,
    "height": 1920,
    "fps": 30,
    "background": "#FFFFFF"
  },
  "theme": {
    "font": "Inter",
    "primary": "#172554",
    "accent": "#2563EB",
    "text": "#1F2937"
  },
  "scenes": [
    {
      "id": "scene-01",
      "duration": 5,
      "background": "#172554",
      "layers": [
        {
          "id": "layer-01",
          "type": "text",
          "text": "APA ITU EMBEDDING?",
          "position": {
            "x": 540,
            "y": 850
          },
          "style": {
            "fontSize": 72,
            "fontWeight": 800,
            "color": "#FFFFFF",
            "align": "center"
          },
          "animation": {
            "in": "spring-up",
            "duration": 20
          }
        }
      ],
      "transition": {
        "type": "fade",
        "duration": 15
      }
    }
  ],
  "output": {
    "format": "mp4",
    "codec": "h264"
  }
}
```

Ketentuan:
- JSON harus valid.
- Setiap scene memiliki ID unik.
- Setiap layer memiliki ID unik dalam scene.
- Durasi menggunakan detik.
- Animasi menggunakan preset yang tersedia.
- Posisi menggunakan koordinat kanvas.
- Layer yang tidak dikenal harus ditolak melalui validasi.
- Format harus memiliki versioning.

# 7. USER INTERFACE

Mengikuti desain dan komponen UI Campus Content Studio existing.

### Layout

**Panel kiri:**
- Import JSON.
- Scene List.
- Layer List.
- Validation Status.

**Panel tengah:**
- Video Canvas Preview.
- Playback Controls.
- Scene Navigation.

**Panel kanan:**
- Scene Configuration.
- Layer Configuration.
- Animation Configuration.
- Typography Settings.
- Color Settings.

**Panel bawah:**
- Video Duration.
- Resolution.
- FPS.
- Rendering Status.
- Render Video.
- Export JSON.

Jangan membuat editor video kompleks seperti Premiere Pro.

JSON tetap menjadi sumber data utama. Perubahan melalui UI harus memperbarui data JSON yang sedang digunakan.

# 8. TECHNICAL STACK

Prioritaskan penggunaan dependensi existing.

| Teknologi | Kegunaan |
|---|---|
| React | UI |
| TypeScript | Logic |
| Remotion | Video composition |
| @remotion/player | Preview |
| @remotion/renderer | Local rendering |
| Zod | JSON validation |
| FFmpeg | Encoding dan audio |
| SVG | Vector graphics |
| Lucide | Icons |

Jangan menginstal ulang Remotion jika sudah tersedia.

Jangan melakukan upgrade dependency besar tanpa alasan teknis.

Pastikan versi paket Remotion kompatibel satu sama lain.

# 9. PROJECT STRUCTURE

Struktur berikut merupakan target organisasi modul, bukan instruksi untuk mengganti seluruh struktur repository.

```text
src/
├── existing-carousel/
│
├── modules/
│   └── video-generator/
│       ├── components/
│       │   ├── VideoDashboard.tsx
│       │   ├── JsonImporter.tsx
│       │   ├── SceneList.tsx
│       │   ├── VideoPreview.tsx
│       │   └── RenderPanel.tsx
│       │
│       ├── core/
│       │   ├── parser.ts
│       │   ├── validator.ts
│       │   ├── timeline.ts
│       │   └── compiler.ts
│       │
│       ├── animations/
│       │   ├── typography.ts
│       │   ├── shapes.ts
│       │   ├── transitions.ts
│       │   └── presets.ts
│       │
│       ├── layers/
│       │   ├── TextLayer.tsx
│       │   ├── ShapeLayer.tsx
│       │   ├── ImageLayer.tsx
│       │   ├── DiagramLayer.tsx
│       │   ├── ChartLayer.tsx
│       │   └── CodeLayer.tsx
│       │
│       ├── renderer/
│       │   ├── Composition.tsx
│       │   ├── SceneRenderer.tsx
│       │   └── render.ts
│       │
│       └── schemas/
│           └── video.schema.ts
│
public/
└── video-assets/

examples/
└── embedding-demo.json

output/
└── generated-videos/
```

Sesuaikan direktori dengan struktur aktual repository.

# 10. LOCAL DATA MANAGEMENT

Tidak menggunakan database.

Seluruh data proyek menggunakan file system lokal.

| Data | Penyimpanan |
|---|---|
| Project JSON | Local filesystem |
| Image | Local filesystem |
| Audio | Local filesystem |
| Video | Local filesystem |
| Font | Local filesystem |
| Output MP4 | Local filesystem |
| UI preferences | Existing localStorage |

Sediakan fungsi:
- Import JSON.
- Export JSON.
- Import media.
- Validasi aset.
- Export MP4.

Fitur ZIP project package dapat dikembangkan pada fase lanjutan.

# 11. PERFORMANCE REQUIREMENTS

Target perangkat adalah komputer Windows dengan spesifikasi terbatas, termasuk i3 dan RAM 8 GB.

Optimasi:
- Preview dapat menggunakan resolusi 540p atau 720p.
- Final render menggunakan resolusi sesuai konfigurasi.
- Default rendering concurrency satu.
- Hindari parallel rendering.
- Hindari memuat seluruh frame sekaligus ke memori.
- Gunakan aset lokal.
- Tampilkan status rendering.

Performa harus diuji pada perangkat aktual. Jangan menjanjikan rendering real-time atau kecepatan tertentu sebelum benchmark.

# 12. ACCEPTANCE CRITERIA

MVP dianggap berhasil apabila:

1. Fitur carousel existing tetap berjalan.
2. Modul Motion Video Generator dapat dibuka.
3. Pengguna dapat mengimpor JSON.
4. Sistem dapat memvalidasi JSON.
5. JSON invalid menghasilkan pesan kesalahan.
6. Sistem dapat membaca minimal lima scene.
7. Text animation berfungsi.
8. Shape animation berfungsi.
9. Diagram animation berfungsi.
10. Scene transition berfungsi.
11. Preview dapat dijalankan.
12. Video dapat dirender secara lokal.
13. Output berupa MP4 yang dapat diputar.
14. Audio lokal dapat digunakan.
15. JSON dapat diekspor kembali.
16. Tidak ada database yang ditambahkan.
17. Tidak ada cloud rendering.
18. Tidak ada API rendering eksternal.

# 13. IMPLEMENTATION ROADMAP

### Sprint 1 — Core Engine

- Audit repository.
- Audit Remotion existing.
- Membuat JSON schema.
- Membuat parser.
- Membuat validator.
- Membuat timeline compiler.
- Membuat scene renderer.
- Membuat rendering MP4 sederhana.

Output: JSON dapat menghasilkan video sederhana.

### Sprint 2 — Motion Library

- Typography animation.
- Shape animation.
- Diagram animation.
- Transition presets.
- Animation configuration.

Output: Video motion graphics edukasi.

### Sprint 3 — Preview dan Export

- Integrasi Remotion Player.
- Scene navigation.
- Full video preview.
- Local MP4 rendering.
- Progress indicator.
- Error handling.

Output: Video generator dapat digunakan secara operasional.

### Sprint 4 — Integrasi dan Stabilitas

- Integrasi menu aplikasi.
- Pengelolaan media lokal.
- Audio.
- Subtitle.
- JSON import/export.
- Regression testing carousel.

Output: Modul terintegrasi dengan Campus Content Studio.

# 14. TESTING SCENARIO

Gunakan contoh konten:

**Mengenal Embedding dalam NLP**

Video terdiri dari lima scene:

1. Opening kinetic typography.
2. Penjelasan tokenisasi.
3. Transformasi token menjadi vektor.
4. Visualisasi hubungan antarvektor.
5. Closing dan kesimpulan.

Satu file JSON harus dapat menghasilkan seluruh video tanpa perlu mengedit setiap scene secara manual.

Lakukan pengujian:
- JSON valid.
- JSON invalid.
- Aset hilang.
- Animasi tidak dikenal.
- Durasi tidak valid.
- Rendering berhasil.
- Rendering gagal.
- Output MP4 dapat diputar.
- Carousel tetap berjalan.

# 15. DEVELOPMENT INSTRUCTIONS FOR CODING AGENT

Sebelum melakukan perubahan kode:

1. Audit seluruh struktur repository.
2. Periksa package.json.
3. Periksa versi Remotion.
4. Periksa cara carousel existing bekerja.
5. Identifikasi entry point aplikasi.
6. Identifikasi apakah rendering lokal sudah didukung.
7. Buat rencana integrasi berdasarkan struktur aktual.

Ketentuan implementasi:

- Jangan membangun ulang aplikasi.
- Jangan menghapus fitur carousel.
- Jangan mengganti framework.
- Jangan menambahkan database.
- Jangan menambahkan cloud service.
- Jangan menambahkan API berbayar.
- Gunakan dependensi existing jika memungkinkan.
- Implementasikan secara bertahap.
- Jangan mengubah banyak file sekaligus tanpa kebutuhan.
- Jalankan pengujian setelah setiap tahap.
- Pastikan export MP4 benar-benar berfungsi.
- Dokumentasikan JSON schema.

**PENTING:** Jangan langsung mengimplementasikan seluruh roadmap sekaligus. Mulai dengan audit repository dan implementasi Sprint 1. Setelah core engine berhasil menghasilkan MP4, lanjutkan ke sprint berikutnya.

# 16. DEFINITION OF DONE

Pengembangan dinyatakan berhasil apabila Campus Content Studio memiliki dua modul produksi konten:

**1. Instagram Carousel Maker**

Fitur existing yang tetap berfungsi seperti sebelumnya.

**2. Motion Video Generator**

Fitur baru yang mampu mengubah JSON menjadi video motion graphics secara otomatis menggunakan Remotion dan rendering lokal.

Target akhir:

JSON → Multiple Scenes → Motion Graphics → Local Rendering → MP4.

Semua proyek, aset, dan hasil video tetap berada di komputer pengguna tanpa database dan tanpa cloud rendering.

---

**END OF PRD**