import React, { useMemo, useState } from 'react';
import { Layers, Maximize2, Search } from 'lucide-react';
import { ScaledSlidePreview } from '@/components/canvas/ScaledSlidePreview';
import { Badge, Button, Card, Input } from '@/components/ui/primitives';
import { getTemplateCategories, TEMPLATES } from '@/templates/registry';
import type { BrandConfig, TemplateConfig } from '@/types/studio';

interface TemplateGalleryPageProps {
  brand: BrandConfig;
  onSelectTemplate: (template: TemplateConfig) => void;
}

export const TemplateGalleryPage: React.FC<TemplateGalleryPageProps> = ({
  brand,
  onSelectTemplate,
}) => {
  const [selectedCategory, setSelectedCategory] = useState<string>('Semua');
  const [search, setSearch] = useState('');

  const categories = useMemo(() => ['Semua', ...getTemplateCategories()], []);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return TEMPLATES.filter((t) => {
      const matchCategory = selectedCategory === 'Semua' || t.category === selectedCategory;
      const matchQuery =
        !q ||
        t.name.toLowerCase().includes(q) ||
        t.category.toLowerCase().includes(q) ||
        t.description.toLowerCase().includes(q);
      return matchCategory && matchQuery;
    });
  }, [selectedCategory, search]);

  return (
    <div className="mx-auto max-w-6xl space-y-6 p-4 sm:p-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <h1 className="text-xl font-bold text-slate-900">Galeri Template</h1>
          <p className="mt-1 text-sm text-slate-500">
            Pilih template terstandarisasi kampus. Identitas brand & footer otomatis terkunci dan sinkron.
          </p>
        </div>

        <div className="relative w-full sm:w-72">
          <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
          <Input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Cari nama atau kategori..."
            className="pl-9"
          />
        </div>
      </div>

      {/* Category Filter Pills */}
      <div className="flex flex-wrap gap-2">
        {categories.map((cat) => {
          const active = selectedCategory === cat;
          return (
            <button
              key={cat}
              type="button"
              onClick={() => setSelectedCategory(cat)}
              className={`rounded-full px-3.5 py-1.5 text-xs font-semibold transition-colors ${
                active
                  ? 'bg-ubsi-600 text-white shadow-sm'
                  : 'border border-slate-200 bg-white text-slate-600 hover:bg-slate-100'
              }`}
            >
              {cat}
            </button>
          );
        })}
      </div>

      {/* Template Grid */}
      <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
        {filtered.map((tpl) => {
          const firstSlide = tpl.initialSlides[0];
          return (
            <Card
              key={tpl.id}
              className="flex flex-col overflow-hidden transition-shadow hover:shadow-md"
            >
              <div className="flex items-center justify-center bg-slate-100 p-5">
                <div className="overflow-hidden rounded-lg shadow-sm ring-1 ring-slate-900/5">
                  <ScaledSlidePreview
                    template={tpl}
                    slide={{
                      id: `tpl_${tpl.id}`,
                      layoutId: firstSlide.layoutId,
                      backgroundId: firstSlide.backgroundId ?? tpl.backgroundPresets[0].id,
                      values: firstSlide.values,
                    }}
                    slideIndex={0}
                    totalSlides={tpl.initialSlides.length}
                    brand={brand}
                    displayWidth={192}
                    imageQuality="thumbnail"
                  />
                </div>
              </div>

              <div className="flex flex-1 flex-col justify-between p-4">
                <div>
                  <div className="flex items-start justify-between gap-2">
                    <h3 className="text-sm font-bold text-slate-900">{tpl.name}</h3>
                    <Badge variant="default">{tpl.category}</Badge>
                  </div>
                  <p className="mt-1.5 text-xs leading-relaxed text-slate-500">
                    {tpl.description}
                  </p>

                  <div className="mt-3 flex flex-wrap items-center gap-2 text-[11px] text-slate-500">
                    <span className="inline-flex items-center gap-1 rounded bg-slate-100 px-2 py-0.5 font-medium">
                      <Layers className="h-3 w-3" />
                      {tpl.initialSlides.length} slide default
                    </span>
                    <span className="inline-flex items-center gap-1 rounded bg-slate-100 px-2 py-0.5 font-medium">
                      <Maximize2 className="h-3 w-3" />
                      {tpl.aspectRatioLabel} ({tpl.dimensions.width}×{tpl.dimensions.height})
                    </span>
                    <span className="rounded bg-slate-100 px-2 py-0.5 font-medium">
                      v{tpl.version}
                    </span>
                  </div>
                </div>

                <Button
                  className="mt-4 w-full"
                  onClick={() => onSelectTemplate(tpl)}
                >
                  Use Template
                </Button>
              </div>
            </Card>
          );
        })}
      </div>
    </div>
  );
};
