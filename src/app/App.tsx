import React, { Suspense, lazy, useCallback, useEffect, useState } from 'react';
import {
  Award,
  Film,
  FolderKanban,
  LayoutGrid,
  Palette,
} from 'lucide-react';
import { AppShell, Toast, type ShellNavItem } from '@/components/layout/AppShell';
import { importProjectZip } from '@/export/projectZip';
import { createStarterDynamicSlide } from '@/lib/dynamicLayoutJson';
import { generateId } from '@/lib/utils';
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
        <Toast message={toast} />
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
        <Toast message={toast} />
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
          <Toast message={toast} />
        </>
      );
    }
  }

  const navItems: ShellNavItem<Exclude<AppView, 'editor'>>[] = [
    { id: 'dashboard', label: 'Dashboard', shortLabel: 'Beranda', description: 'Proyek carousel Anda', icon: FolderKanban, group: 'create' },
    { id: 'gallery', label: 'Template Gallery', shortLabel: 'Template', description: 'Mulai dari template', icon: LayoutGrid, group: 'create' },
    { id: 'certificate-generator', label: 'Sertifikat', shortLabel: 'Sertifikat', description: 'Bulk PDF otomatis', icon: Award, group: 'create' },
    { id: 'video-generator', label: 'Motion Video', shortLabel: 'Video', description: 'JSON ke MP4', icon: Film, group: 'create' },
    { id: 'brand', label: 'Brand Settings', shortLabel: 'Brand', description: 'Logo, warna & kontak', icon: Palette, group: 'settings' },
  ];

  const shellView: Exclude<AppView, 'editor'> = view === 'editor' ? 'dashboard' : view;

  return (
    <>
      <AppShell
        brand={brand}
        navItems={navItems}
        activeId={shellView}
        onNavigate={setView}
        isOffline={isOffline}
      >
        {shellView === 'dashboard' ? (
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

        {shellView === 'gallery' ? (
          <TemplateGalleryPage brand={brand} onSelectTemplate={handleCreateFromTemplate} />
        ) : null}

        {shellView === 'brand' ? (
          <BrandSettingsPage brand={brand} onSaveBrand={handleSaveBrand} />
        ) : null}
      </AppShell>
      <Toast message={toast} aboveBottomNav />
    </>
  );
};
