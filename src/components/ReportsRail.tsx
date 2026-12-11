import { memo, useCallback, useRef, useState } from 'react';
import { ChevronLeft, ChevronRight, ExternalLink, Image as ImageIcon, MapPin, Play } from 'lucide-react';
import type { LangMode, ReportItem } from '../types/api';
import { formatMvtTime, formatRelativeTime, isThaanaText } from '../utils/format';
import { t } from '../utils/i18n';
import {
  mostlyThaana,
  reportCategories,
  reportConditions,
  reportDescription,
  reportPlace,
  reportTime,
} from '../utils/reports';
import { ConditionIcon, PlaceName, ReportStatus } from './ReportParts';
import { ReportViewer } from './ReportViewer';

function ReportCard({
  report,
  lang,
  onOpen,
}: {
  report: ReportItem;
  lang: LangMode;
  onOpen: () => void;
}) {
  const cover = report.photos?.[0];
  const hasVideo = (report.videos?.length ?? 0) > 0;
  const place = reportPlace(report, lang);
  const time = reportTime(report);
  const relative = time ? formatRelativeTime(time.iso) : null;
  const category = reportCategories(report, lang)[0];
  const description = reportDescription(report);
  const descIsDv = mostlyThaana(description);
  // With no description to show, what the reporter saw takes its place
  const conditions = description ? [] : reportConditions(report, lang).slice(0, 3);

  return (
    <button
      type="button"
      onClick={onOpen}
      aria-label={`${[place.text, relative].filter(Boolean).join(', ')} — ${t(lang, 'reportDetails')}`}
      className="surface relative rounded-lg overflow-hidden flex flex-col w-[86vw] max-w-[320px] sm:max-w-[340px] shrink-0 snap-start text-start cursor-pointer hover:border-[#343c4a] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#89b4d9] transition"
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
          {hasVideo && (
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
          {time && relative && (
            <span
              dir="ltr"
              className="num text-[#c9d1d9]"
              title={formatMvtTime(time.iso, { withDate: true })}
            >
              {relative}
            </span>
          )}
        </div>
      </div>

      <div className="p-3 flex flex-1 flex-col gap-1.5">
        <div className="flex items-start gap-1.5 min-w-0">
          <MapPin className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#7d8590]" />
          {/* The line's own direction, so a long name is cut at its end on the Dhivehi page too */}
          <span
            dir={isThaanaText(place.name) ? 'rtl' : 'ltr'}
            className="truncate font-sans text-[13px] font-medium text-[#e6e9ee]"
          >
            <PlaceName place={place} showAtoll />
          </span>
        </div>

        {description ? (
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
        ) : (
          conditions.length > 0 && (
            <span className="flex flex-wrap gap-1.5 text-[11px] font-medium text-[#d0d7de]">
              {conditions.map((condition) => (
                <span
                  key={condition.key}
                  className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-md border border-[#2a313e] bg-[#1a1f27] px-2 py-0.5"
                >
                  <ConditionIcon kind={condition.icon} className="h-3.5 w-3.5 shrink-0 text-[#8b949e]" />
                  <span className={condition.numeric ? 'num' : undefined}>{condition.value}</span>
                </span>
              ))}
            </span>
          )
        )}

        <div className="mt-auto flex items-center gap-2 pt-1">
          <span className="text-[11px] font-medium">
            <ReportStatus report={report} lang={lang} iconClassName="h-2.5 w-2.5" />
          </span>
          {report.credit && (
            <span className="ms-auto truncate font-sans text-[10px] text-[#7d8590]">{report.credit}</span>
          )}
        </div>
      </div>
    </button>
  );
}

export const ReportsRail = memo(function ReportsRail({
  reports,
  lang,
}: {
  reports: ReportItem[];
  lang: LangMode;
}) {
  const railRef = useRef<HTMLDivElement | null>(null);
  // The list is copied when the pop-up opens, so a refresh in the background can't shift it mid-view
  const [viewer, setViewer] = useState<{ list: ReportItem[]; index: number } | null>(null);
  const closeViewer = useCallback(() => setViewer(null), []);

  const scrollRail = (direction: -1 | 1) => {
    const el = railRef.current;
    if (!el) return;
    const firstCard = el.firstElementChild as HTMLElement | null;
    const amount = (firstCard?.offsetWidth ?? el.clientWidth) + 12;
    const rtl = lang === 'dv';
    el.scrollBy({ left: direction * (rtl ? -1 : 1) * amount, behavior: 'smooth' });
  };

  // An open pop-up keeps its own copy of the list, so a refresh that comes back empty doesn't close it, and
  // it can't reappear by itself later
  if (!reports.length && !viewer) return null;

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
        {reports.map((report, index) => (
          <ReportCard
            key={report.id}
            report={report}
            lang={lang}
            onOpen={() => setViewer({ list: reports, index })}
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

      {viewer && (
        <ReportViewer
          reports={viewer.list}
          startIndex={viewer.index}
          lang={lang}
          onClose={closeViewer}
        />
      )}
    </section>
  );
});
