# Campus Content Studio — Template-Based Carousel Editor

Aplikasi web lokal yang ringan untuk membuat desain **Instagram Carousel** (`1080 × 1350 px`) berbasis template terstandarisasi kampus. Dirancang agar berjalan lancar pada laptop Windows (Intel Core i3, RAM 8 GB, tanpa GPU dedicated) dan bekerja **100% offline** tanpa cloud database maupun backend server.

## Fitur Utama
- **Dashboard**: New Project, Recent Projects, Search, Duplicate, Delete, Import Project ZIP.
- **Template Gallery**: 10 template resmi berbasis konfigurasi JSON tervalidasi schema (Tips & Education, Technology & AI, Campus Announcement, PMB Promotion, Program Study Introduction, Alumni Story, Student Achievement, Event & Workshop, Lecturer Profile, Career & Job Opportunity).
- **Template-Based Carousel Editor**:
  - Form-based editing untuk editable slots (headline, subtitle, body/list, image, background preset, CTA, numbering) dengan batas karakter & validasi overflow.
  - Elemen brand (logo, identitas kampus, footer) **terkunci** dan dikelola terpusat di **Brand Settings**.
  - Default 5 slide (minimal 1, maksimal 15): tambah, hapus, duplikasi, ubah urutan, preview slide aktif & semua slide.
  - **Undo / Redo** (`Ctrl+Z` / `Ctrl+Y`) dan **Autosave** dengan debounce ke IndexedDB.
- **Penyimpanan Lokal (IndexedDB)**: menyimpan metadata proyek, konfigurasi brand, serta aset gambar sebagai `Blob` (+ thumbnail terkompresi) dengan cache Object URL berbatas agar bebas memory leak.
- **Export Engine (PNG / JPG / ZIP)**:
  - Render native `1080 × 1350 px` satu slide per satu memakai gambar original.
  - Export Single Slide, All Slides, ZIP All Slides, serta Backup/Restore Project ZIP.
- **Offline Ready**: PWA Manifest + Service Worker untuk akses offline.

## Cara Menjalankan

```powershell
cd "C:\Users\Galih Setiawan\Documents\remotion"

# Mode development (langsung buka di browser)
npm run dev

# Build production & jalankan lokal (dengan dukungan Service Worker offline)
npm run build
npm run preview
```

Buka alamat yang muncul di terminal (default `http://localhost:5173` untuk `dev`, atau `http://localhost:4173` untuk `preview`).
