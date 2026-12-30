import React, { Suspense, lazy, useCallback, useEffect, useState } from 'react';
import {
  Award,
  Film,
  FolderKanban,
  LayoutGrid,
  Palette,
  WifiOff,
  CheckCircle2,
} from 'lucide-react';
import { importProjectZip } from '@/export/projectZip';
import { createStarterDynamicSlide } from '@/lib/dynamicLayoutJson';
import { cn, generateId } from '@/lib/utils';
import { BrandSettingsPage } from '@/pages/BrandSettingsPage';
import { CarouselEditorPage } from '@/pages/CarouselEditorPage';
import { DashboardPage } from '@/pages/DashboardPage';
import { TemplateGalleryPage } from '@/pages/TemplateGalleryPage';
import {
  deleteProject,
  getBrandConfig,
  listProjects,
  saveBrandConfig,
  saveProject,
} from '@/storage/db';
import {
  createProjectFromTemplate,
  getTemplateById,
  TEMPLATES,
} from '@/templates/registry';
import {
  DEFAULT_BRAND_CONFIG,
  type BrandConfig,
  type ProjectRecord,
  type TemplateConfig,
} from '@/types/studio';

type AppView =
  | 'dashboard'
  | 'gallery'
  | 'brand'
  | 'video-generator'
  | 'certificate-generator'
  | 'editor';

const LazyVideoDashboard = lazy(() =>
  import('../modules/video-generator/components/VideoDashboard').then((m) => ({
    default: m.VideoDashboard,
  }))
);

const LazyCertificateDashboard = lazy(() =>
  import('../modules/certificate-generator/components/CertificateDashboard').then(
    (m) => ({
      default: m.CertificateDashboard,
    })
  )
);

export const App: React.FC = () => {
  const [view, setView] = useState<AppView>('dashboard');
  const [projects, setProjects] = useState<ProjectRecord[]>([]);
  const [brand, setBrand] = useState<BrandConfig>(DEFAULT_BRAND_CONFIG);
  const [activeProjectId, setActiveProjectId] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [isOffline, setIsOffline] = useState(!navigator.onLine);
  const [toast, setToast] = useState<string | null>(null);

  const showToast = useCallback((message: string) => {
    setToast(message);
    window.setTimeout(() => {
      setToast((curr) => (curr === message ? null : curr));
    }, 3000);
  }, []);

  const refreshData = useCallback(async () => {
    const [loadedProjects, loadedBrand] = await Promise.all([
      listProjects(),
      getBrandConfig(),
    ]);
    setProjects(loadedProjects);
    setBrand(loadedBrand);
  }, []);

  useEffect(() => {
    refreshData().finally(() => setLoading(false));

    const handleOnline = () => setIsOffline(false);
    const handleOffline = () => setIsOffline(true);
    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);
    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, [refreshData]);

  const handleCreateFromTemplate = async (template: TemplateConfig) => {
    const fresh = createProjectFromTemplate(template);
    const saved = await saveProject(fresh);
    setProjects((prev) => [saved, ...prev]);
    setActiveProjectId(saved.id);
    setView('editor');
  };

  const handleCreateDynamicAiProject = async () => {
    const baseTemplate = getTemplateById('ubsi-official') ?? TEMPLATES[0];
    const now = Date.now();
    const fresh: ProjectRecord = {
      id: generateId('proj'),
      title: 'Carousel AI Layout Baru',
      templateId: baseTemplate.id,
      templateVersion: baseTemplate.version,
      dimensions: { ...baseTemplate.dimensions },
      slides: [createStarterDynamicSlide(baseTemplate, brand)],
      createdAt: now,
      updatedAt: now,
    };
    const saved = await saveProject(fresh);
    setProjects((prev) => [saved, ...prev]);
    setActiveProjectId(saved.id);
    setView('editor');
  };

  const handleOpenProject = (project: ProjectRecord) => {
    setActiveProjectId(project.id);
    setView('editor');
  };

  const handleSaveProject = useCallback(async (project: ProjectRecord) => {
    const saved = await saveProject(project);
    setProjects((prev) => {
      const exists = prev.some((p) => p.id === saved.id);
      if (!exists) return [saved, ...prev];
      return prev
        .map((p) => (p.id === saved.id ? saved : p))
        .sort((a, b) => b.updatedAt - a.updatedAt);
    });
  }, []);

  const handleDuplicateProject = async (project: ProjectRecord) => {
    const now = Date.now();
    const duplicated: ProjectRecord = {
      ...project,
      id: generateId('proj'),
      title: `${project.title} (Salinan)`,
      slides: project.slides.map((s) => ({
        ...s,
        id: generateId('slide'),
        values: { ...s.values },
      })),
      createdAt: now,
      updatedAt: now,
    };
    const saved = await saveProject(duplicated);
    setProjects((prev) => [saved, ...prev]);
    showToast(`Proyek "${project.title}" berhasil diduplikasi.`);
  };

  const handleDeleteProject = async (project: ProjectRecord) => {
    await deleteProject(project.id);
    setProjects((prev) => prev.filter((p) => p.id !== project.id));
    if (activeProjectId === project.id) {
      setActiveProjectId(null);
      setView('dashboard');
    }
    showToast(`Proyek "${project.title}" dihapus.`);
  };

  const handleImportProjectZip = async (file: File) => {
    try {
      const imported = await importProjectZip(file);
      setProjects((prev) => [imported, ...prev]);
      showToast(`Proyek "${imported.title}" berhasil diimpor.`);
      setActiveProjectId(imported.id);
      setView('editor');
    } catch (err) {
      alert(err instanceof Error ? err.message : 'Gagal mengimpor file ZIP.');
    }
  };

  const handleSaveBrand = async (next: BrandConfig) => {
    const saved = await saveBrandConfig(next);
    setBrand(saved);
    showToast('Pengaturan brand global berhasil disimpan.');
  };

  if (loading) {
    return (
      <div className="flex h-screen items-center justify-center bg-slate-50 text-sm text-slate-500">
        Memuat Campus Content Studio...
      </div>
    );
  }

  // Dedicated full-screen Certificate Generator workspace
  if (view === 'certificate-generator') {
    return (
      <>
        <Suspense
          fallback={
            <div className="flex h-[100dvh] items-center justify-center bg-slate-50 text-sm text-slate-500">
              Memuat Pembuat Sertifikat Otomatis...
            </div>
          }
        >
          <LazyCertificateDashboard
            brand={brand}
            onBackDashboard={() => setView('dashboard')}
          />
        </Suspense>
        {toast ? (
          <div className="fixed bottom-4 right-4 z-50 flex items-center gap-2 rounded-lg bg-slate-900 px-4 py-2.5 text-xs font-medium text-white shadow-lg">
            <CheckCircle2 className="h-4 w-4 text-emerald-400" />
            {toast}
          </div>
        ) : null}
      </>
    );
  }

  // Dedicated full-screen Motion Video Generator workspace (auto-hides main App sidebar!)
  if (view === 'video-generator') {
    return (
      <>
        <Suspense
          fallback={
            <div className="flex h-[100dvh] items-center justify-center bg-slate-50 text-sm text-slate-500">
              Memuat Motion Video Generator...
            </div>
          }
        >
          <LazyVideoDashboard
            brand={brand}
            onSaveBrand={handleSaveBrand}
            onBackDashboard={() => setView('dashboard')}
          />
        </Suspense>
        {toast ? (
          <div className="fixed bottom-4 right-4 z-50 flex items-center gap-2 rounded-lg bg-slate-900 px-4 py-2.5 text-xs font-medium text-white shadow-lg">
            <CheckCircle2 className="h-4 w-4 text-emerald-400" />
            {toast}
          </div>
        ) : null}
      </>
    );
  }

  // Dedicated full-screen editor workspace
  if (view === 'editor' && activeProjectId) {
    const activeProject = projects.find((p) => p.id === activeProjectId);
    if (activeProject) {
      const activeTemplate = getTemplateById(activeProject.templateId) ?? TEMPLATES[0];
      return (
        <>
          <CarouselEditorPage
            key={activeProject.id}
            project={activeProject}
            template={activeTemplate}
            brand={brand}
            onSaveProject={handleSaveProject}
            onSaveBrand={handleSaveBrand}
            onBackDashboard={() => setView('dashboard')}
            onOpenBrandSettings={() => setView('brand')}
          />
          {toast ? (
            <div className="fixed bottom-4 right-4 z-50 flex items-center gap-2 rounded-lg bg-slate-900 px-4 py-2.5 text-xs font-medium text-white shadow-lg">
              <CheckCircle2 className="h-4 w-4 text-emerald-400" />
              {toast}
            </div>
          ) : null}
        </>
      );
    }
  }

  const navItems: Array<{ id: Exclude<AppView, 'editor'>; label: string; icon: React.ReactNode }> = [
    { id: 'dashboard', label: 'Dashboard', icon: <FolderKanban className="h-4 w-4" /> },
    { id: 'gallery', label: 'Template Gallery', icon: <LayoutGrid className="h-4 w-4" /> },
    { id: 'certificate-generator', label: 'Sertifikat', icon: <Award className="h-4 w-4" /> },
    { id: 'video-generator', label: 'Motion Video', icon: <Film className="h-4 w-4" /> },
    { id: 'brand', label: 'Brand Settings', icon: <Palette className="h-4 w-4" /> },
  ];

  return (
    <div className="flex h-[100dvh] flex-col overflow-hidden bg-slate-50 md:flex-row">
      {/* Mobile Top Header */}
      <header className="flex h-13 flex-shrink-0 items-center justify-between border-b border-slate-200 bg-white px-4 py-2.5 md:hidden">
        <div className="flex items-center gap-2.5">
          <div
            className="flex h-8 w-8 items-center justify-center rounded-lg text-[11px] font-extrabold text-white shadow-sm"
            style={{ backgroundColor: brand.primaryColor }}
          >
            {(brand.shortName || 'UBSI').slice(0, 4).toUpperCase()}
          </div>
          <div>
            <div className="text-sm font-bold leading-tight text-slate-900">Campus Studio</div>
            <div className="text-[10px] text-slate-500">Carousel Editor</div>
          </div>
        </div>
        <div className="flex items-center gap-1.5 rounded-full border border-slate-200 bg-slate-50 px-2.5 py-1 text-[10px] font-medium text-slate-600">
          {isOffline ? (
            <>
              <WifiOff className="h-3 w-3 text-amber-600" /> Offline
            </>
          ) : (
            <>
              <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" /> Lokal
            </>
          )}
        </div>
      </header>

      {/* Desktop Left Sidebar */}
      <aside className="hidden w-60 flex-shrink-0 flex-col justify-between border-r border-slate-200 bg-white md:flex">
        <div>
          <div className="flex items-center gap-2.5 border-b border-slate-200 px-4 py-4">
            <div
              className="flex h-9 w-9 items-center justify-center rounded-lg text-xs font-extrabold text-white shadow-sm"
              style={{ backgroundColor: brand.primaryColor }}
            >
              {(brand.shortName || 'UBSI').slice(0, 4).toUpperCase()}
            </div>
            <div className="min-w-0">
              <div className="truncate text-sm font-bold text-slate-900">
                Campus Studio
              </div>
              <div className="truncate text-[11px] text-slate-500">
                Carousel Editor
              </div>
            </div>
          </div>

          <nav className="space-y-1 p-3">
            {navItems.map((item) => {
              const active = view === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setView(item.id)}
                  className={cn(
                    'flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-sm font-medium transition-colors',
                    active
                      ? 'bg-ubsi-50 text-ubsi-700 font-semibold'
                      : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
                  )}
                >
                  {item.icon}
                  {item.label}
                </button>
              );
            })}
          </nav>
        </div>

        <div className="border-t border-slate-200 p-3.5 text-[11px] text-slate-500">
          <div className="flex items-center gap-1.5 font-medium text-slate-700">
            {isOffline ? (
              <>
                <WifiOff className="h-3.5 w-3.5 text-amber-600" />
                <span>Mode Offline Aktif</span>
              </>
            ) : (
              <>
                <span className="h-2 w-2 rounded-full bg-emerald-500" />
                <span>Penyimpanan Lokal (IndexedDB)</span>
              </>
            )}
          </div>
          <p className="mt-1 leading-relaxed text-slate-400">
            Semua proyek & gambar disimpan lokal di perangkat Anda.
          </p>
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="min-h-0 flex-1 overflow-y-auto pb-16 md:pb-0">
        {view === 'dashboard' ? (
          <DashboardPage
            projects={projects}
            brand={brand}
            onOpenProject={handleOpenProject}
            onCreateFromTemplate={handleCreateFromTemplate}
            onCreateDynamicAiProject={handleCreateDynamicAiProject}
            onDuplicateProject={handleDuplicateProject}
            onDeleteProject={handleDeleteProject}
            onImportProjectZip={handleImportProjectZip}
            onNavigateGallery={() => setView('gallery')}
          />
        ) : null}

        {view === 'gallery' ? (
          <TemplateGalleryPage
            brand={brand}
            onSelectTemplate={handleCreateFromTemplate}
          />
        ) : null}

        {view === 'brand' ? (
          <BrandSettingsPage brand={brand} onSaveBrand={handleSaveBrand} />
        ) : null}
      </div>

      {/* Mobile Bottom Navigation Bar */}
      <nav className="fixed inset-x-0 bottom-0 z-40 grid h-14 grid-cols-5 border-t border-slate-200 bg-white md:hidden">
        {navItems.map((item) => {
          const active = view === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => setView(item.id)}
              className={cn(
                'flex flex-col items-center justify-center gap-0.5 text-[11px] font-semibold transition-colors',
                active ? 'text-ubsi-600' : 'text-slate-500'
              )}
            >
              {item.icon}
              <span>{item.label.replace(' Settings', '').replace(' Gallery', '')}</span>
            </button>
          );
        })}
      </nav>

      {toast ? (
        <div className="fixed bottom-16 right-4 z-50 flex items-center gap-2 rounded-lg bg-slate-900 px-4 py-2.5 text-xs font-medium text-white shadow-lg md:bottom-4">
          <CheckCircle2 className="h-4 w-4 text-emerald-400" />
          {toast}
        </div>
      ) : null}
    </div>
  );
};
