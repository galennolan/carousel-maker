# IMPLEMENTATION INSTRUCTION
## Campus Content Studio — Template-Based Editor

### PROJECT OBJECTIVE

Bangun Campus Content Studio, aplikasi web lokal untuk membuat desain Instagram carousel dengan template yang telah ditentukan.

Aplikasi harus ringan, sederhana, mudah dikembangkan, dan dapat berjalan pada laptop Windows dengan RAM 8 GB dan Intel Core i3 tanpa GPU dedicated.

Aplikasi bukan Canva versi lengkap. Gunakan pendekatan template-based editor, bukan freeform canvas editor.

### 1. DEVELOPMENT RULES

- Gunakan React + TypeScript + Vite.
- Gunakan Tailwind CSS dan shadcn/ui.
- Gunakan IndexedDB untuk project storage.
- Gunakan local asset management.
- Tidak menggunakan Supabase.
- Tidak menggunakan database cloud.
- Tidak membutuhkan backend server untuk editor inti.
- Tidak membutuhkan login.
- Harus dapat bekerja offline setelah aplikasi terpasang.
- Pertahankan struktur kode modular.
- Hindari dependency yang tidak diperlukan.

Sebelum menginstal dependency baru, periksa package.json dan manfaatkan library yang sudah tersedia.

### 2. EDITOR CONCEPT

Implementasikan template-based editor.

Pengguna hanya boleh mengedit slot yang disediakan template.

Contoh editable slots:
- Headline.
- Subtitle.
- Body text.
- Image.
- Background preset.
- CTA.
- Numbering.

Locked elements:
- Logo.
- Footer.
- Identitas kampus.
- Komponen brand yang ditentukan admin.

Jangan membangun freeform editor dengan drag-and-drop bebas, arbitrary layers, atau manipulasi koordinat.

### 3. APPLICATION PAGES

Buat halaman berikut:

A. Dashboard
- New Project.
- Recent Projects.
- Template Gallery.
- Search Projects.
- Duplicate Project.
- Delete Project.
- Import Project.

B. Template Gallery
- Kategori template.
- Preview template.
- Jumlah slide.
- Rasio desain.
- Tombol Use Template.

C. Carousel Editor
- Slide Navigator.
- Main Preview.
- Content Editor.
- Template Information.
- Brand Configuration.
- Export Panel.

D. Brand Settings
- Logo.
- Primary Color.
- Secondary Color.
- Accent Color.
- Font Heading.
- Font Body.
- Website.
- Instagram.
- TikTok.
- WhatsApp.

### 4. TEMPLATE ENGINE

Buat template renderer berbasis konfigurasi JSON.

Setiap template harus mempunyai:
- ID.
- Name.
- Category.
- Version.
- Canvas dimensions.
- Slide layouts.
- Editable slots.
- Locked components.
- Typography settings.
- Background settings.

Gunakan reusable React layout components.

Template tidak boleh di-hardcode ke dalam halaman editor.

Menambahkan template baru harus cukup dengan menambahkan konfigurasi dan aset yang diperlukan, selama menggunakan layout components yang sudah tersedia.

Buat validasi schema sebelum template dimuat.

### 5. CAROUSEL EDITOR

Implementasikan:

- Create project.
- Add slide.
- Delete slide.
- Duplicate slide.
- Reorder slide.
- Select slide.
- Edit text slots.
- Replace image.
- Select background preset.
- Preview slide.
- Preview all slides.
- Undo.
- Redo.
- Autosave.

Default:
- 1080 × 1350 px.
- 5 slides.
- Minimum 1 slide.
- Maximum 15 slides.

Editor harus menggunakan form-based content editing.

Perubahan form harus langsung memperbarui preview.

Teks harus memiliki batas karakter dan validasi overflow.

### 6. BRAND SYSTEM

Implementasikan brand configuration terpisah dari template.

Logo dan footer harus menggunakan global brand configuration.

Template tidak boleh menyimpan salinan identitas brand yang sulit diperbarui.

Locked components tidak boleh dapat dihapus atau diganti oleh content creator.

Sediakan preview perubahan brand.

### 7. LOCAL STORAGE

Gunakan IndexedDB.

Simpan:
- Project metadata.
- Slide content.
- Template ID dan version.
- Brand configuration.
- Asset metadata.
- Autosave state.

Jangan menyimpan gambar besar dalam bentuk Base64 berulang kali.

Gunakan Blob dan IndexedDB untuk penyimpanan aset.

Sediakan:
- Save Project.
- Open Project.
- Duplicate Project.
- Delete Project.
- Export Project ZIP.
- Import Project ZIP.

Pastikan project tetap dapat dibuka kembali setelah browser ditutup.

Jangan menjadikan browser localStorage sebagai penyimpanan utama.

### 8. EXPORT ENGINE

Implementasikan export PNG dan JPG.

Gunakan renderer yang mampu menghasilkan output sesuai ukuran desain sebenarnya.

Preview harus konsisten dengan hasil export.

Export harus:
- Memproses slide satu per satu.
- Menggunakan gambar original.
- Menjaga font.
- Menjaga rasio desain.
- Mempertahankan posisi elemen.
- Menggunakan penamaan file berurutan.

Sediakan export:
- Single Slide.
- All Slides.
- ZIP All Slides.

Jangan menjalankan rendering video Remotion pada proses editing atau export gambar statis.

### 9. PERFORMANCE REQUIREMENTS

Target perangkat:
- Windows.
- Intel Core i3.
- RAM 8 GB.
- Integrated Graphics.

Aturan optimasi:
- Render slide aktif saja.
- Gunakan thumbnail untuk slide lain.
- Lazy load assets.
- Debounce autosave.
- Hindari unnecessary React re-render.
- Gunakan memoization pada komponen yang sesuai.
- Hindari gambar resolusi tinggi dalam preview.
- Lepaskan object URL yang tidak dipakai.
- Batasi cache gambar.
- Gunakan Web Worker jika pemrosesan berat memang membutuhkannya.
- Jangan menjalankan AI secara otomatis.
- Jangan menjalankan rendering background yang tidak diperlukan.

Target utama adalah stabilitas, bukan banyaknya efek visual.

### 10. INITIAL TEMPLATE SET

Siapkan minimal template berikut:

1. Tips & Education.
2. Technology & AI.
3. Campus Announcement.
4. PMB Promotion.
5. Program Study Introduction.
6. Alumni Story.
7. Student Achievement.
8. Event & Workshop.
9. Lecturer Profile.
10. Career & Job Opportunity.

Mulai dengan 3 template yang benar-benar selesai dan teruji sebelum memperbanyak template.

### 11. UI/UX RULES

Gunakan interface modern, minimal, dan profesional.

- Background editor putih atau abu-abu sangat muda.
- Sidebar sederhana.
- Navigasi jelas.
- Tombol utama mudah ditemukan.
- Hindari dekorasi berlebihan.
- Preview desain menjadi fokus utama.
- Form editing mudah dipahami pengguna non-desainer.
- Gunakan warna biru UBSI sebagai aksen aplikasi.
- Jangan menggunakan gradient berlebihan.
- Jangan membuat dashboard penuh statistik yang tidak diperlukan.

### 12. DEVELOPMENT ORDER

Implementasikan secara bertahap:

Phase 1:
- Project initialization.
- Dashboard.
- Template gallery.
- Template schema.
- Basic renderer.

Phase 2:
- Carousel editor.
- Slide navigation.
- Text editing.
- Image replacement.
- Background presets.

Phase 3:
- Brand management.
- Locked elements.
- IndexedDB.
- Autosave.
- Project management.

Phase 4:
- PNG/JPG export.
- ZIP export/import.
- Font and image consistency testing.

Phase 5:
- Initial template library.
- Performance optimization.
- Offline support.
- AI content assistant as optional extension.

Jangan mengimplementasikan seluruh fitur sekaligus.

Setiap fase harus dapat dijalankan dan diuji sebelum melanjutkan fase berikutnya.

### 13. ACCEPTANCE CRITERIA

- Aplikasi dapat berjalan secara lokal.
- Dashboard dapat membuat project.
- Template dapat dipilih.
- Konten dapat diedit melalui form.
- Preview berubah sesuai input.
- Slide dapat ditambah, dihapus, dan diduplikasi.
- Brand elements tetap terkunci.
- Project tersimpan secara lokal.
- Project dapat dibuka kembali.
- Export PNG/JPG menghasilkan desain yang sesuai.
- Import/export ZIP berfungsi.
- Aplikasi tetap dapat digunakan offline.
- Tidak membutuhkan cloud database.
- Tidak membutuhkan GPU dedicated.
- Tidak terjadi memory leak akibat object URL atau cache gambar yang tidak dikelola.

### 14. FINAL DEVELOPMENT PRINCIPLE

Build a lightweight template-driven carousel production tool, not a full graphic design application.

Prioritize:
1. Template consistency.
2. Editing simplicity.
3. Local data reliability.
4. Export accuracy.
5. Low memory consumption.
6. Extensible template architecture.

Jangan menambahkan fitur di luar scope tanpa persetujuan terlebih dahulu.