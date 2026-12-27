import React, { useMemo, useRef, useState } from 'react';
import {
  Copy,
  FolderOpen,
  Layers,
  Plus,
  Search,
  Sparkles,
  Trash2,
  Upload,
} from 'lucide-react';
import { ScaledSlidePreview } from '@/components/canvas/ScaledSlidePreview';
import { Badge, Button, Card, Input } from '@/components/ui/primitives';
import { formatRelativeTime } from '@/lib/utils';
import { getTemplateById, TEMPLATES } from '@/templates/registry';
import type { BrandConfig, ProjectRecord, TemplateConfig } from '@/types/studio';

interface DashboardPageProps {
  projects: ProjectRecord[];
  brand: BrandConfig;
  onOpenProject: (project: ProjectRecord) => void;
  onCreateFromTemplate: (template: TemplateConfig) => void;
  onCreateDynamicAiProject: () => void;
  onDuplicateProject: (project: ProjectRecord) => void;
  onDeleteProject: (project: ProjectRecord) => void;
  onImportProjectZip: (file: File) => Promise<void>;
  onNavigateGallery: () => void;
}

export const DashboardPage: React.FC<DashboardPageProps> = ({
  projects,
  brand,
  onOpenProject,
  onCreateFromTemplate,
  onCreateDynamicAiProject,
  onDuplicateProject,
  onDeleteProject,
  onImportProjectZip,
  onNavigateGallery,
}) => {
  const [search, setSearch] = useState('');
  const [importing, setImporting] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const filteredProjects = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return projects;
    return projects.filter((p) => {
      const tpl = getTemplateById(p.templateId);
      return (
        p.title.toLowerCase().includes(q) ||
        (tpl?.name.toLowerCase().includes(q) ?? false) ||
        (tpl?.category.toLowerCase().includes(q) ?? false)
      );
    });
  }, [projects, search]);

  const handleImportChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setImporting(true);
    try {
      await onImportProjectZip(file);
    } finally {
      setImporting(false);
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  return (
    <div className="mx-auto max-w-6xl space-y-8 p-4 sm:p-6">
      {/* Top Action Header */}
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-xl font-bold text-slate-900">Dashboard Proyek</h1>
          <p className="mt-1 text-sm text-slate-500">
            Kelola carousel Instagram kampus secara lokal — cepat, konsisten, dan tanpa koneksi cloud.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <input
            ref={fileInputRef}
            type="file"
            accept=".zip"
            className="hidden"
            onChange={handleImportChange}
          />
          <Button
            variant="outline"
            onClick={() => fileInputRef.current?.click()}
            disabled={importing}
          >
            <Upload className="h-4 w-4" />
            {importing ? 'Mengimpor...' : 'Import ZIP'}
          </Button>
          <Button variant="secondary" onClick={onCreateDynamicAiProject}>
            <Sparkles className="h-4 w-4 text-ubsi-700" />
            Buat dengan AI Layout
          </Button>
          <Button onClick={onNavigateGallery}>
            <Plus className="h-4 w-4" />
            Proyek Baru
          </Button>
        </div>
      </div>

      {/* Recent Projects Section */}
      <section className="space-y-4">
        <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
          <h2 className="text-sm font-semibold uppercase tracking-wider text-slate-500">
            Proyek Terbaru ({filteredProjects.length})
          </h2>
          <div className="relative w-full sm:w-72">
            <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
            <Input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Cari proyek atau template..."
              className="pl-9"
            />
          </div>
        </div>

        {filteredProjects.length === 0 ? (
          <Card className="flex flex-col items-center justify-center border-dashed py-14 text-center">
            <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-ubsi-50 text-ubsi-600">
              <FolderOpen className="h-6 w-6" />
            </div>
            <h3 className="mt-4 text-base font-semibold text-slate-900">
              {projects.length === 0
                ? 'Belum ada proyek tersimpan'
                : 'Proyek tidak ditemukan'}
            </h3>
            <p className="mt-1 max-w-sm text-sm text-slate-500">
              {projects.length === 0
                ? 'Mulai buat carousel pertama Anda dengan memilih template resmi di bawah ini.'
                : 'Coba kata kunci pencarian lain atau buat proyek baru.'}
            </p>
            <Button className="mt-5" onClick={onNavigateGallery}>
              <Plus className="h-4 w-4" />
              Pilih Template
            </Button>
          </Card>
        ) : (
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {filteredProjects.map((project) => {
              const template = getTemplateById(project.templateId) ?? TEMPLATES[0];
              const firstSlide = project.slides[0];

              return (
                <Card
                  key={project.id}
                  className="group flex flex-col overflow-hidden transition-shadow hover:shadow-md"
                >
                  <button
                    type="button"
                    onClick={() => onOpenProject(project)}
                    className="flex items-center justify-center bg-slate-100 p-4 text-left transition-colors group-hover:bg-slate-200/70"
                  >
                    {firstSlide ? (
                      <div className="overflow-hidden rounded-lg shadow-sm ring-1 ring-slate-900/5">
                        <ScaledSlidePreview
                          template={template}
                          slide={firstSlide}
                          slideIndex={0}
                          totalSlides={project.slides.length}
                          brand={brand}
                          displayWidth={176}
                          imageQuality="thumbnail"
                        />
                      </div>
                    ) : null}
                  </button>

                  <div className="flex flex-1 flex-col justify-between p-4">
                    <div>
                      <div className="flex items-start justify-between gap-2">
                        <button
                          type="button"
                          onClick={() => onOpenProject(project)}
                          className="line-clamp-1 text-left text-sm font-semibold text-slate-900 hover:text-ubsi-600"
                        >
                          {project.title}
                        </button>
                      </div>
                      <div className="mt-2 flex flex-wrap items-center gap-1.5">
                        <Badge variant="default">{template.name}</Badge>
                        <Badge variant="outline">
                          <Layers className="h-3 w-3" />
                          {project.slides.length} slide
                        </Badge>
                      </div>
                    </div>

                    <div className="mt-4 flex items-center justify-between border-t border-slate-100 pt-3">
                      <span className="text-xs text-slate-400">
                        {formatRelativeTime(project.updatedAt)}
                      </span>
                      <div className="flex items-center gap-1">
                        <Button
                          variant="ghost"
                          size="icon"
                          title="Duplikasi proyek"
                          onClick={() => onDuplicateProject(project)}
                        >
                          <Copy className="h-3.5 w-3.5" />
                        </Button>
                        <Button
                          variant="ghost"
                          size="icon"
                          title="Hapus proyek"
                          className="text-slate-500 hover:bg-red-50 hover:text-red-600"
                          onClick={() => {
                            if (window.confirm(`Hapus proyek "${project.title}"?`)) {
                              onDeleteProject(project);
                            }
                          }}
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </Button>
                        <Button
                          size="sm"
                          variant="secondary"
                          onClick={() => onOpenProject(project)}
                        >
                          Buka
                        </Button>
                      </div>
                    </div>
                  </div>
                </Card>
              );
            })}
          </div>
        )}
      </section>

      {/* Quick Template Picker */}
      <section className="space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="text-sm font-semibold uppercase tracking-wider text-slate-500">
            Mulai Cepat dari Template
          </h2>
          <Button variant="ghost" size="sm" onClick={onNavigateGallery}>
            Lihat Semua Template ({TEMPLATES.length})
          </Button>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
          {TEMPLATES.slice(0, 3).map((tpl) => {
            const sampleSlide = tpl.initialSlides[0];
            return (
              <Card
                key={tpl.id}
                className="flex flex-col overflow-hidden transition-shadow hover:shadow-md"
              >
                <div className="flex items-center justify-center bg-slate-100 p-4">
                  <div className="overflow-hidden rounded-lg shadow-sm ring-1 ring-slate-900/5">
                    <ScaledSlidePreview
                      template={tpl}
                      slide={{
                        id: 'preview',
                        layoutId: sampleSlide.layoutId,
                        backgroundId:
                          sampleSlide.backgroundId ?? tpl.backgroundPresets[0].id,
                        values: sampleSlide.values,
                      }}
                      slideIndex={0}
                      totalSlides={tpl.initialSlides.length}
                      brand={brand}
                      displayWidth={160}
                      imageQuality="thumbnail"
                    />
                  </div>
                </div>
                <div className="flex flex-1 flex-col justify-between p-4">
                  <div>
                    <div className="flex items-center justify-between gap-2">
                      <h3 className="text-sm font-semibold text-slate-900">{tpl.name}</h3>
                      <Badge variant="default">{tpl.category}</Badge>
                    </div>
                    <p className="mt-1.5 line-clamp-2 text-xs text-slate-500">
                      {tpl.description}
                    </p>
                  </div>
                  <Button
                    className="mt-4 w-full"
                    size="sm"
                    onClick={() => onCreateFromTemplate(tpl)}
                  >
                    Gunakan Template
                  </Button>
                </div>
              </Card>
            );
          })}
        </div>
      </section>
    </div>
  );
};
