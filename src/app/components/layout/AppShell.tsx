import React from 'react';
import { CheckCircle2, WifiOff } from 'lucide-react';
import { cn } from '@/lib/utils';
import type { BrandConfig } from '@/types/studio';

export interface ShellNavItem<T extends string> {
  id: T;
  label: string;
  shortLabel: string;
  description: string;
  icon: React.ComponentType<{ className?: string }>;
  group: 'create' | 'settings';
}

interface AppShellProps<T extends string> {
  brand: BrandConfig;
  navItems: ShellNavItem<T>[];
  activeId: T;
  onNavigate: (id: T) => void;
  isOffline: boolean;
  children: React.ReactNode;
}

const GROUP_LABEL: Record<ShellNavItem<string>['group'], string> = {
  create: 'Produksi konten',
  settings: 'Pengaturan',
};

const BrandMark: React.FC<{ brand: BrandConfig; size?: 'sm' | 'md' }> = ({
  brand,
  size = 'md',
}) => (
  <div
    aria-hidden="true"
    className={cn(
      'flex flex-shrink-0 items-center justify-center rounded-xl font-extrabold tracking-tight text-white shadow-sm ring-1 ring-black/5',
      size === 'md' ? 'h-10 w-10 text-[11px]' : 'h-9 w-9 text-[10px]'
    )}
    style={{ backgroundColor: brand.primaryColor }}
  >
    {(brand.shortName || 'UBSI').slice(0, 4).toUpperCase()}
  </div>
);

const StorageStatus: React.FC<{ isOffline: boolean; compact?: boolean }> = ({
  isOffline,
  compact,
}) => (
  <span
    className={cn(
      'inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] font-medium',
      isOffline
        ? 'border-amber-200 bg-amber-50 text-amber-800'
        : 'border-emerald-200 bg-emerald-50 text-emerald-800'
    )}
  >
    {isOffline ? (
      <WifiOff className="h-3 w-3" aria-hidden="true" />
    ) : (
      <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" aria-hidden="true" />
    )}
    {compact ? (isOffline ? 'Offline' : 'Lokal') : isOffline ? 'Mode offline' : 'Tersimpan lokal'}
  </span>
);

export function AppShell<T extends string>({
  brand,
  navItems,
  activeId,
  onNavigate,
  isOffline,
  children,
}: AppShellProps<T>) {
  const activeItem = navItems.find((n) => n.id === activeId);
  const groups: Array<ShellNavItem<T>['group']> = ['create', 'settings'];

  return (
    <div className="flex h-[100dvh] flex-col overflow-hidden bg-slate-50 md:flex-row">
      {/* Mobile top bar */}
      <header className="flex flex-shrink-0 items-center justify-between gap-3 border-b border-slate-200 bg-white/95 px-4 pb-2.5 pt-[max(0.625rem,env(safe-area-inset-top))] backdrop-blur md:hidden">
        <div className="flex min-w-0 items-center gap-2.5">
          <BrandMark brand={brand} size="sm" />
          <div className="min-w-0">
            <div className="truncate text-[15px] font-bold leading-tight text-slate-900">
              {activeItem?.label ?? 'Campus Studio'}
            </div>
            <div className="truncate text-xs text-slate-500">
              {brand.institutionName || 'Campus Content Studio'}
            </div>
          </div>
        </div>
        <StorageStatus isOffline={isOffline} compact />
      </header>

      {/* Tablet rail (md) / laptop sidebar (lg+) */}
      <aside
        aria-label="Navigasi utama"
        className="hidden w-[84px] flex-shrink-0 flex-col border-r border-slate-200 bg-white md:flex lg:w-64"
      >
        <div className="flex h-16 items-center justify-center gap-3 border-b border-slate-200 px-3 lg:justify-start lg:px-5">
          <BrandMark brand={brand} />
          <div className="hidden min-w-0 lg:block">
            <div className="truncate text-sm font-bold text-slate-900">Campus Studio</div>
            <div className="truncate text-xs text-slate-500">
              {brand.institutionName || 'Content Studio'}
            </div>
          </div>
        </div>

        <nav className="flex-1 overflow-y-auto px-2.5 py-4 lg:px-3">
          {groups.map((group, gi) => {
            const items = navItems.filter((n) => n.group === group);
            if (items.length === 0) return null;
            return (
              <div key={group} className={cn(gi > 0 && 'mt-5 border-t border-slate-100 pt-4')}>
                <div className="mb-1.5 hidden px-3 text-xs font-medium text-slate-400 lg:block">
                  {GROUP_LABEL[group]}
                </div>
                <ul className="space-y-1">
                  {items.map((item) => {
                    const active = item.id === activeId;
                    const Icon = item.icon;
                    return (
                      <li key={item.id}>
                        <button
                          type="button"
                          onClick={() => onNavigate(item.id)}
                          aria-current={active ? 'page' : undefined}
                          title={item.label}
                          className={cn(
                            'group relative flex w-full flex-col items-center gap-1 rounded-xl px-1.5 py-2.5 text-center transition-colors duration-150',
                            'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ubsi-600 focus-visible:ring-offset-1',
                            'lg:flex-row lg:gap-3 lg:px-3 lg:py-2.5 lg:text-left',
                            active
                              ? 'bg-ubsi-50 text-ubsi-700'
                              : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
                          )}
                        >
                          {active ? (
                            <span
                              aria-hidden="true"
                              className="absolute left-0 top-1/2 hidden h-6 w-1 -translate-y-1/2 rounded-r-full bg-ubsi-600 lg:block"
                            />
                          ) : null}
                          <Icon
                            className={cn(
                              'h-5 w-5 flex-shrink-0',
                              active ? 'text-ubsi-600' : 'text-slate-500 group-hover:text-slate-700'
                            )}
                          />
                          <span className="min-w-0">
                            <span
                              className={cn(
                                'block text-[11px] leading-tight lg:hidden',
                                active ? 'font-semibold' : 'font-medium'
                              )}
                            >
                              {item.shortLabel}
                            </span>
                            <span
                              className={cn(
                                'hidden truncate text-sm leading-tight lg:block',
                                active ? 'font-semibold' : 'font-medium'
                              )}
                            >
                              {item.label}
                            </span>
                            <span className="mt-0.5 hidden truncate text-xs text-slate-400 lg:block">
                              {item.description}
                            </span>
                          </span>
                        </button>
                      </li>
                    );
                  })}
                </ul>
              </div>
            );
          })}
        </nav>

        <div className="border-t border-slate-200 p-3 lg:p-4">
          <div className="flex justify-center lg:justify-start">
            <span className="lg:hidden">
              <StorageStatus isOffline={isOffline} compact />
            </span>
            <span className="hidden lg:inline-flex">
              <StorageStatus isOffline={isOffline} />
            </span>
          </div>
          <p className="mt-2 hidden text-xs leading-relaxed text-slate-500 lg:block">
            Proyek & gambar disimpan di perangkat ini (IndexedDB), tanpa cloud.
          </p>
        </div>
      </aside>

      {/* Main content */}
      <main className="min-h-0 flex-1 overflow-y-auto pb-[calc(4.25rem+env(safe-area-inset-bottom))] md:pb-0">
        {children}
      </main>

      {/* Mobile bottom navigation */}
      <nav
        aria-label="Navigasi utama"
        className="fixed inset-x-0 bottom-0 z-40 border-t border-slate-200 bg-white/95 pb-[env(safe-area-inset-bottom)] backdrop-blur md:hidden"
      >
        <ul className="grid grid-cols-5">
          {navItems.map((item) => {
            const active = item.id === activeId;
            const Icon = item.icon;
            return (
              <li key={item.id}>
                <button
                  type="button"
                  onClick={() => onNavigate(item.id)}
                  aria-current={active ? 'page' : undefined}
                  aria-label={item.label}
                  className="flex h-[60px] w-full flex-col items-center justify-center gap-1 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ubsi-600"
                >
                  <span
                    className={cn(
                      'flex h-7 w-12 items-center justify-center rounded-full transition-colors duration-150',
                      active ? 'bg-ubsi-50 text-ubsi-700' : 'text-slate-500'
                    )}
                  >
                    <Icon className="h-5 w-5" />
                  </span>
                  <span
                    className={cn(
                      'text-[11px] leading-none',
                      active ? 'font-semibold text-ubsi-700' : 'font-medium text-slate-500'
                    )}
                  >
                    {item.shortLabel}
                  </span>
                </button>
              </li>
            );
          })}
        </ul>
      </nav>
    </div>
  );
}

export const Toast: React.FC<{ message: string | null; aboveBottomNav?: boolean }> = ({
  message,
  aboveBottomNav = false,
}) => (
  <div
    role="status"
    aria-live="polite"
    className={cn(
      'pointer-events-none fixed inset-x-4 z-50 flex justify-center sm:inset-x-auto sm:right-4',
      aboveBottomNav
        ? 'bottom-[calc(4.75rem+env(safe-area-inset-bottom))] md:bottom-4'
        : 'bottom-[max(1rem,env(safe-area-inset-bottom))]'
    )}
  >
    {message ? (
      <div className="pointer-events-auto flex max-w-md items-center gap-2 rounded-xl bg-slate-900 px-4 py-3 text-sm font-medium text-white shadow-lg">
        <CheckCircle2 className="h-4 w-4 flex-shrink-0 text-emerald-400" aria-hidden="true" />
        <span>{message}</span>
      </div>
    ) : null}
  </div>
);
