import { memo, useEffect, useRef, useState } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  ExternalLink,
  Image as ImageIcon,
  MapPin,
  Play,
  X,
} from 'lucide-react';
import type { LangMode, ReportItem } from '../types/api';
import { formatMvtTime, formatRelativeTime, isThaanaText } from '../utils/format';
import { t } from '../utils/i18n';

function cleanDescription(raw: string | null): string {
  return (raw ?? '')
    .replace(/https?:\/\/\S+/gi, '')
    .replace(/\s+/g, ' ')
    .replace(/\s*Source:\s*$/i, '')
    .trim();
}

// Report prose is a mix of Thaana and English; pick the font by whichever script dominates.
function mostlyThaana(text: string): boolean {
  const thaana = (text.match(/[\u0780-\u07BF]/g) ?? []).length;
  const latin = (text.match(/[A-Za-z]/g) ?? []).length;
  return thaana > latin;
}

function reportPlace(report: ReportItem): string {
  return (
    report.place_note?.trim() ||
    [report.atoll_name, report.island_name].filter(Boolean).join(' · ') ||
    report.island_name ||
    report.atoll_name ||
    '—'
  );
}

function categoryLabel(category: string | null, lang: LangMode): string | null {
  switch (category) {
    case 'flooding':
      return t(lang, 'reportFlooding');
    case 'tree_damage':
      return t(lang, 'reportTreeDamage');
    case 'vessel_damage':
      return t(lang, 'reportVesselDamage');
    case 'other':
      return t(lang, 'reportOther');
    default:
      return null;
  }
}

function severityBadge(
  severity: string | null,
  lang: LangMode,
): { label: string; className: string } | null {
  switch (severity) {
    case 'minor':
      return {
        label: t(lang, 'reportMinor'),
        className: 'border-[#5c8fb8]/40 bg-[#5c8fb8]/15 text-[#a9cbe8]',
      };
    case 'moderate':
      return {
        label: t(lang, 'reportModerate'),
        className: 'border-[#c99b32]/40 bg-[#c99b32]/15 text-[#e0b853]',
      };
    case 'major':
    case 'severe':
      return {
        label: t(lang, 'reportMajor'),
        className: 'border-[#d94848]/40 bg-[#d94848]/15 text-[#f28b8b]',
      };
    default:
      return null;
  }
}

function ReportCard({
  report,
  lang,
  onOpen,
}: {
  report: ReportItem;
  lang: LangMode;
  onOpen: () => void;
}) {
  const photos = report.photos ?? [];
  const videos = report.videos ?? [];
  const cover = photos[0];
  const place = reportPlace(report);
  const description = cleanDescription(report.description);
  const when = report.taken_at ?? report.created_at;
  const category = categoryLabel(report.category, lang);
  const severity = severityBadge(report.severity, lang);
  const placeIsDv = isThaanaText(place);
  const descIsDv = mostlyThaana(description);

  return (
    <button
      type="button"
      onClick={onOpen}
      aria-label={`${t(lang, 'reportDetails')} — ${report.ref ?? report.id}`}
      className="surface rounded-lg overflow-hidden flex flex-col w-[86vw] max-w-[320px] sm:max-w-[340px] shrink-0 snap-start text-start cursor-pointer hover:border-[#343c4a] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#89b4d9] transition"
    >
      <div className="relative h-44 sm:h-48 bg-[#0c1016] overflow-hidden">
        {cover ? (
          <img src={cover} alt="" loading="lazy" className="h-full w-full object-cover" />
        ) : (
          <div className="h-full w-full flex items-center justify-center text-[#3d4654]">
            <ImageIcon className="h-8 w-8" />
          </div>
        )}

        <div className="absolute inset-x-0 bottom-0 h-20 bg-gradient-to-t from-[#0c1016] via-[#0c1016]/60 to-transparent" />

        <div className="absolute inset-x-0 top-0 flex items-start justify-between gap-2 p-2.5">
          {category ? (
            <span className="rounded border border-white/15 bg-black/55 px-1.5 py-0.5 text-[10px] font-medium text-white backdrop-blur-sm">
              {category}
            </span>
          ) : (
            <span />
          )}
          {videos.length > 0 && (
            <span className="inline-flex items-center gap-1 rounded border border-white/15 bg-black/55 px-1.5 py-0.5 text-[10px] font-medium text-white backdrop-blur-sm">
              <Play className="h-2.5 w-2.5 fill-current" />
              {t(lang, 'reportVideo')}
            </span>
          )}
        </div>

        <div className="absolute inset-x-0 bottom-0 flex items-center justify-between gap-2 px-3 pb-2 text-[10px]">
          {report.ref && (
            <span dir="ltr" className="font-sans font-medium text-[#e6e9ee]">
              {report.ref}
            </span>
          )}
          <span
            dir="ltr"
            className="num text-[#c9d1d9]"
            title={formatMvtTime(when, { withDate: true })}
          >
            {formatRelativeTime(when)}
          </span>
        </div>
      </div>

      <div className="p-3 flex flex-1 flex-col gap-1.5">
        <div className="flex items-start gap-1.5 min-w-0">
          <MapPin className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#7d8590]" />
          <span
            dir={placeIsDv ? 'rtl' : 'ltr'}
            className={`truncate font-medium ${
              placeIsDv
                ? 'font-dv text-[14px] text-[#e6e9ee]'
                : 'font-sans text-[13px] text-[#e6e9ee]'
            }`}
          >
            {place}
          </span>
        </div>

        {description && (
          <p
            dir={descIsDv ? 'rtl' : 'ltr'}
            className={`line-clamp-3 break-words ${
              descIsDv
                ? 'font-dv text-[13px] text-[#c9d1d9]'
                : 'font-sans text-[12px] leading-relaxed text-[#9aa4b2]'
            }`}
          >
            {description}
          </p>
        )}

        <div className="mt-auto flex items-center justify-between gap-2 pt-1">
          {severity ? (
            <span
              className={`rounded border px-1.5 py-0.5 text-[10px] font-medium ${severity.className}`}
            >
              {severity.label}
            </span>
          ) : (
            <span />
          )}
          {report.credit && (
            <span className="truncate font-sans text-[10px] text-[#7d8590]">{report.credit}</span>
          )}
        </div>
      </div>
    </button>
  );
}

function ReportModal({
  report,
  lang,
  onOpenImage,
  onClose,
}: {
  report: ReportItem;
  lang: LangMode;
  onOpenImage?: (images: string[], index: number) => void;
  onClose: () => void;
}) {
  const photos = report.photos ?? [];
  const videos = report.videos ?? [];
  const place = reportPlace(report);
  const description = cleanDescription(report.description);
  const when = report.taken_at ?? report.created_at;
  const category = categoryLabel(report.category, lang);
  const severity = severityBadge(report.severity, lang);
  const descriptionIsDv = mostlyThaana(description);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return;
      event.preventDefault();
      onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onClose]);

  const openImage = (index: number) => {
    if (!onOpenImage) return;
    onOpenImage(photos, index);
    onClose();
  };

  const sourceUrl = report.source_url ?? report.archive_url;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={t(lang, 'reportDetails')}
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4"
      onClick={onClose}
    >
      <div
        className="surface w-full max-w-lg max-h-[85vh] overflow-y-auto rounded-lg"
        onClick={(event) => event.stopPropagation()}
      >
        <div className="sticky top-0 z-10 flex items-center justify-between gap-2 border-b border-[#242933] bg-[#13161b] px-4 py-3">
          <span dir="ltr" className="min-w-0 truncate font-sans text-xs font-medium text-[#c9d1d9]">
            {report.ref ?? t(lang, 'reportDetails')}
          </span>
          <button
            type="button"
            onClick={onClose}
            aria-label={t(lang, 'close')}
            className="rounded p-1 text-[#7d8590] hover:bg-[#1f242e] hover:text-white cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="space-y-4 p-4">
          {videos.length > 0 ? (
            <video
              src={videos[0]}
              poster={photos[0]}
              controls
              playsInline
              className="w-full rounded border border-[#242933] bg-black"
            />
          ) : photos.length > 0 ? (
            <button
              type="button"
              onClick={() => openImage(0)}
              className="block w-full overflow-hidden rounded border border-[#242933] bg-[#0c1016] cursor-zoom-in"
            >
              <img
                src={photos[0]}
                alt=""
                loading="lazy"
                className="w-full max-h-[50vh] object-contain"
              />
            </button>
          ) : null}

          {photos.length > 1 && (
            <div className="grid grid-cols-4 gap-1.5">
              {photos.slice(1).map((src, index) => (
                <button
                  key={`${src}-${index}`}
                  type="button"
                  onClick={() => openImage(index + 1)}
                  className="overflow-hidden rounded border border-[#242933] bg-[#0c1016] cursor-zoom-in"
                >
                  <img
                    src={src}
                    alt=""
                    loading="lazy"
                    className="aspect-square w-full object-cover"
                  />
                </button>
              ))}
            </div>
          )}

          <div className="space-y-1">
            <h3
              dir={isThaanaText(place) ? 'rtl' : 'ltr'}
              className={`font-semibold text-[#f1f3f5] ${
                isThaanaText(place) ? 'font-dv text-lg' : 'font-sans text-base'
              }`}
            >
              {place}
            </h3>
            <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-[11px] text-[#8b949e]">
              {report.atoll_name && <span>{report.atoll_name}</span>}
              {when && (
                <span dir="ltr" className="num">
                  {t(lang, 'reportedAt')} {formatMvtTime(when, { withDate: true })}
                </span>
              )}
            </div>
          </div>

          {(category || severity) && (
            <div className="flex flex-wrap items-center gap-1.5">
              {category && (
                <span className="rounded border border-[#343c4a] bg-[#1a1f27] px-2 py-0.5 text-[11px] font-medium text-[#c9d1d9]">
                  {category}
                </span>
              )}
              {severity && (
                <span
                  className={`rounded border px-2 py-0.5 text-[11px] font-medium ${severity.className}`}
                >
                  {severity.label}
                </span>
              )}
            </div>
          )}

          {description && (
            <p
              dir={descriptionIsDv ? 'rtl' : 'ltr'}
              className={`whitespace-pre-line break-words ${
                descriptionIsDv
                  ? 'font-dv text-[16px] text-[#e6e9ee]'
                  : 'font-sans text-[14px] leading-relaxed text-[#d0d7de]'
              }`}
            >
              {description}
            </p>
          )}

          <div className="flex items-center justify-between gap-2 border-t border-[#242933] pt-3">
            {report.credit ? (
              <span className="min-w-0 truncate text-[11px] text-[#7d8590]">{report.credit}</span>
            ) : (
              <span />
            )}
            {sourceUrl && (
              <a
                href={sourceUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex shrink-0 items-center gap-1.5 rounded bg-[#f1f3f5] px-3 py-1.5 text-xs font-semibold text-[#0d0f12] hover:bg-white transition"
              >
                {t(lang, 'openOriginal')}
                <ExternalLink className="h-3 w-3" />
              </a>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

export const ReportsRail = memo(function ReportsRail({
  reports,
  lang,
  onOpenImage,
}: {
  reports: ReportItem[];
  lang: LangMode;
  onOpenImage?: (images: string[], index: number) => void;
}) {
  const railRef = useRef<HTMLDivElement | null>(null);
  const [active, setActive] = useState<ReportItem | null>(null);

  const scrollRail = (direction: -1 | 1) => {
    const el = railRef.current;
    if (!el) return;
    const firstCard = el.firstElementChild as HTMLElement | null;
    const amount = (firstCard?.offsetWidth ?? el.clientWidth) + 12;
    const rtl = lang === 'dv';
    el.scrollBy({ left: direction * (rtl ? -1 : 1) * amount, behavior: 'smooth' });
  };

  if (!reports.length) return null;

  return (
    <section className="space-y-3">
      <div className="flex items-center justify-between gap-2">
        <h2 className="text-sm font-semibold text-[#f1f3f5]">{t(lang, 'communityReports')}</h2>
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => scrollRail(-1)}
            aria-label={t(lang, 'previous')}
            className="rounded border border-[#242933] bg-[#13161b] p-1.5 text-[#8b949e] hover:text-white transition cursor-pointer"
          >
            <ChevronLeft className="h-3.5 w-3.5 rtl:rotate-180" />
          </button>
          <button
            type="button"
            onClick={() => scrollRail(1)}
            aria-label={t(lang, 'next')}
            className="rounded border border-[#242933] bg-[#13161b] p-1.5 text-[#8b949e] hover:text-white transition cursor-pointer"
          >
            <ChevronRight className="h-3.5 w-3.5 rtl:rotate-180" />
          </button>
        </div>
      </div>

      <div
        ref={railRef}
        className="flex gap-3 overflow-x-auto no-scrollbar snap-x snap-mandatory pb-1"
      >
        {reports.map((report) => (
          <ReportCard
            key={report.id}
            report={report}
            lang={lang}
            onOpen={() => setActive(report)}
          />
        ))}
      </div>

      <p className="flex flex-wrap items-center gap-x-1 gap-y-0.5 text-[11px] text-[#7d8590]">
        <span>{t(lang, 'poweredBy')}</span>
        <a
          href="https://kaani.live/"
          target="_blank"
          rel="noopener noreferrer"
          dir="ltr"
          className="inline-flex items-center gap-1 text-[#89b4d9] hover:text-white transition"
        >
          kaani.live
          <ExternalLink className="h-3 w-3" />
        </a>
        <span>{t(lang, 'and')}</span>
        <a
          href="https://kaaniwatch.zerowastemaldives.com/"
          target="_blank"
          rel="noopener noreferrer"
          dir="ltr"
          title="kaaniwatch.zerowastemaldives.com"
          className="inline-flex items-center gap-1 text-[#89b4d9] hover:text-white transition"
        >
          kaaniwatch
          <ExternalLink className="h-3 w-3" />
        </a>
      </p>

      {active && (
        <ReportModal
          report={active}
          lang={lang}
          onOpenImage={onOpenImage}
          onClose={() => setActive(null)}
        />
      )}
    </section>
  );
});
