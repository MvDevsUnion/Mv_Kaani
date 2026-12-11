import { useCallback, useEffect, useId, useRef, useState, type MouseEvent } from 'react';
import { ArrowUpRight, ChevronLeft, ChevronRight, Clock, Image as ImageIcon, X } from 'lucide-react';
import type { LangMode, ReportItem } from '../types/api';
import { formatMvtTime, formatRelativeTime } from '../utils/format';
import { t } from '../utils/i18n';
import {
  mostlyThaana,
  reportCategories,
  reportConditions,
  reportDescription,
  reportMedia,
  reportPlace,
  reportSeverity,
  reportSource,
  reportTime,
  reportVerification,
} from '../utils/reports';
import { ConditionIcon, PlaceName, ReportStatus } from './ReportParts';

// Everything Tab can land on. Video counts, because its controls take focus
const FOCUSABLE =
  'button, [href], input, select, textarea, video[controls], [tabindex]:not([tabindex="-1"])';

// Only what can actually be reached right now: the phone header is display:none on desktop, and an arrow
// at the end of the list is visibility:hidden, but both are still in the DOM
function reachable(root: HTMLElement): HTMLElement[] {
  return Array.from(root.querySelectorAll<HTMLElement>(FOCUSABLE)).filter(
    (el) =>
      !el.hasAttribute('disabled') &&
      el.getClientRects().length > 0 &&
      getComputedStyle(el).visibility !== 'hidden',
  );
}

// The report pop-up: one report at a time from the rail's list, with previous and next.
// A bottom sheet on phones; from md up, the media on the left and the details in a column on the right
export function ReportViewer({
  reports,
  startIndex,
  lang,
  onClose,
}: {
  reports: ReportItem[];
  startIndex: number;
  lang: LangMode;
  onClose: () => void;
}) {
  const [index, setIndex] = useState(startIndex);
  // Which photo or video of the report is showing; tied to the report, so another report starts at its first
  const [mediaPick, setMediaPick] = useState<{ reportId: number; item: number } | null>(null);
  const dialogRef = useRef<HTMLDivElement | null>(null);
  const scrollerRef = useRef<HTMLDivElement | null>(null);
  const asideRef = useRef<HTMLElement | null>(null);
  const prevRef = useRef<HTMLButtonElement | null>(null);
  const nextRef = useRef<HTMLButtonElement | null>(null);
  const titleId = useId();
  const latestId = useId();

  const count = reports.length;
  const rtl = lang === 'dv';
  const report = reports[Math.min(index, count - 1)];

  const go = useCallback(
    (step: number) => setIndex((current) => Math.min(count - 1, Math.max(0, current + step))),
    [count],
  );

  const visibleClose = () =>
    dialogRef.current
      ? (reachable(dialogRef.current).find((el) => el.hasAttribute('data-report-close')) ?? null)
      : null;

  // Lock the page behind, start on the close button, and hand focus back to the card on the way out
  useEffect(() => {
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const returnTo = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    visibleClose()?.focus();
    return () => {
      document.body.style.overflow = previousOverflow;
      if (returnTo?.isConnected) returnTo.focus();
    };
    // Once per opening; moving between reports doesn't move focus back to Close
  }, []);

  // Escape closes, Tab stays inside, and the arrow keys move between reports (flipped on the Dhivehi page)
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      const dialog = dialogRef.current;
      if (!dialog) return;

      if (event.key === 'Escape') {
        event.preventDefault();
        onClose();
        return;
      }

      if (event.key === 'Tab') {
        const items = reachable(dialog);
        if (items.length === 0) {
          event.preventDefault();
          return;
        }
        const first = items[0];
        const last = items[items.length - 1];
        const active = document.activeElement;
        const outside = !(active instanceof Node) || !dialog.contains(active);
        if (event.shiftKey && (active === first || outside)) {
          event.preventDefault();
          last.focus();
        } else if (!event.shiftKey && (active === last || outside)) {
          event.preventDefault();
          first.focus();
        }
        return;
      }

      if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return;
      if (event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
      // The video uses the arrow keys to seek
      if (event.target instanceof Element && event.target.closest('video, input, textarea, select')) return;
      event.preventDefault();
      const toward = event.key === 'ArrowRight' ? 1 : -1;
      go(rtl ? -toward : toward);
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [go, onClose, rtl]);

  // Each report starts at its top. If paging hid or removed what had focus (an arrow at the first or last
  // report, or the photo switcher on a report with one photo), focus moves to an arrow that's still there,
  // or to Close when there is only one report
  useEffect(() => {
    scrollerRef.current?.scrollTo({ top: 0 });
    asideRef.current?.scrollTo({ top: 0 });
    const dialog = dialogRef.current;
    if (!dialog) return;
    const active = document.activeElement;
    const lost =
      !(active instanceof Node) ||
      !dialog.contains(active) ||
      (active === prevRef.current && index === 0) ||
      (active === nextRef.current && index === count - 1);
    if (!lost) return;
    (index < count - 1 ? nextRef.current : index > 0 ? prevRef.current : visibleClose())?.focus();
  }, [index, count]);

  if (!report) return null;

  const place = reportPlace(report, lang);
  const time = reportTime(report);
  const categories = reportCategories(report, lang);
  const hasStatus = Boolean(reportSeverity(report) || reportVerification(report));
  const description = reportDescription(report);
  const descriptionIsDv = mostlyThaana(description);
  const conditions = reportConditions(report, lang);
  const source = reportSource(report);
  const media = reportMedia(report);
  const mediaIndex =
    mediaPick && mediaPick.reportId === report.id ? Math.min(mediaPick.item, media.length - 1) : 0;
  const current = media[mediaIndex];
  // Wraps round, like the photo lightbox, so neither button ever disappears from under focus
  const mediaAt = (step: number) => (mediaIndex + step + media.length) % media.length;
  const mediaLabel = (step: -1 | 1) =>
    media[mediaAt(step)]?.kind === 'video'
      ? t(lang, step < 0 ? 'reportPreviousVideo' : 'reportNextVideo')
      : t(lang, step < 0 ? 'reportPreviousPhoto' : 'reportNextPhoto');
  const showMedia = (step: -1 | 1) => setMediaPick({ reportId: report.id, item: mediaAt(step) });

  const onBackdropClick = (event: MouseEvent<HTMLDivElement>) => {
    if (event.target === event.currentTarget) onClose();
  };

  const header = (visibility: string) => (
    <div
      className={`${visibility} sticky top-0 z-10 items-center justify-between gap-2 border-b border-[#242933] bg-[#13161b] ps-4 pe-1 py-1`}
    >
      <span className="text-xs text-[#8b949e]">
        <span className="num font-medium text-[#c9d1d9]">
          {index + 1} {t(lang, 'reportOf')} {count}
        </span>
        {report.ref && (
          <span dir="ltr" className="num">
            {` · ${report.ref}`}
          </span>
        )}
      </span>
      <button
        type="button"
        data-report-close=""
        onClick={onClose}
        aria-label={t(lang, 'close')}
        className="inline-flex h-11 w-11 items-center justify-center rounded-lg text-[#7d8590] hover:bg-[#1f242e] hover:text-white cursor-pointer focus-visible:outline-2 focus-visible:outline-[#89b4d9]"
      >
        <X aria-hidden="true" className="h-5 w-5" />
      </button>
    </div>
  );

  const arrow =
    'absolute top-1/2 -translate-y-1/2 inline-flex h-11 w-11 items-center justify-center rounded-full border border-white/10 bg-black/60 text-white hover:bg-black/85 cursor-pointer focus-visible:outline-2 focus-visible:outline-[#89b4d9]';

  return (
    <div
      role="presentation"
      onClick={onBackdropClick}
      className="fixed inset-0 z-50 flex items-end md:items-center justify-center bg-black/75 p-0 md:p-6"
    >
      <div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        className="w-full h-[90dvh] md:max-w-4xl md:h-[min(85vh,720px)] flex flex-col overflow-hidden rounded-t-2xl md:rounded-xl border border-[#242933] bg-[#13161b] shadow-2xl"
      >
        <div
          ref={scrollerRef}
          className="flex-1 min-h-0 overflow-y-auto md:overflow-hidden flex flex-col md:flex-row"
        >
          {header('flex md:hidden')}

          {/* Media, with previous and next on its edges. A fixed height on phones, so the arrows and the
              details stay put while paging; landscape media sits centred with black above and below */}
          <div className="relative shrink-0 h-[55dvh] md:h-auto md:shrink md:flex-1 md:min-w-0 bg-black flex items-center justify-center">
            {/* Keyed by report and item, so a playing video stops when either changes */}
            {current?.kind === 'video' ? (
              <video
                key={`${report.id}-${mediaIndex}`}
                src={current.src}
                poster={current.poster}
                controls
                playsInline
                preload="metadata"
                className="block h-full w-full object-contain bg-black"
              />
            ) : current ? (
              <img
                key={`${report.id}-${mediaIndex}`}
                src={current.src}
                alt=""
                className="block h-full w-full object-contain"
              />
            ) : (
              <div className="flex h-full w-full items-center justify-center text-[#3d4654]">
                <ImageIcon aria-hidden="true" className="h-8 w-8" />
              </div>
            )}

            <button
              ref={prevRef}
              type="button"
              onClick={() => go(-1)}
              aria-label={t(lang, 'previous')}
              className={`${arrow} start-2 ${index === 0 ? 'invisible' : ''}`}
            >
              <ChevronLeft aria-hidden="true" className="h-5 w-5 rtl:rotate-180" />
            </button>
            <button
              ref={nextRef}
              type="button"
              onClick={() => go(1)}
              aria-label={t(lang, 'next')}
              className={`${arrow} end-2 ${index === count - 1 ? 'invisible' : ''}`}
            >
              <ChevronRight aria-hidden="true" className="h-5 w-5 rtl:rotate-180" />
            </button>

            {/* More than one photo or video: a small switcher at the top, clear of the report arrows on the
                sides and the video controls at the bottom */}
            {media.length > 1 && (
              <div className="absolute top-2 left-1/2 -translate-x-1/2 inline-flex items-center rounded-full border border-white/10 bg-black/60 text-white">
                <button
                  type="button"
                  onClick={() => showMedia(-1)}
                  aria-label={mediaLabel(-1)}
                  className="inline-flex h-8 w-8 items-center justify-center rounded-full hover:bg-black/60 cursor-pointer focus-visible:outline-2 focus-visible:outline-[#89b4d9]"
                >
                  <ChevronLeft aria-hidden="true" className="h-4 w-4 rtl:rotate-180" />
                </button>
                <span aria-hidden="true" className="num px-0.5 text-xs font-medium">
                  {mediaIndex + 1} / {media.length}
                </span>
                <button
                  type="button"
                  onClick={() => showMedia(1)}
                  aria-label={mediaLabel(1)}
                  className="inline-flex h-8 w-8 items-center justify-center rounded-full hover:bg-black/60 cursor-pointer focus-visible:outline-2 focus-visible:outline-[#89b4d9]"
                >
                  <ChevronRight aria-hidden="true" className="h-4 w-4 rtl:rotate-180" />
                </button>
              </div>
            )}
          </div>

          <aside
            ref={asideRef}
            className="grow md:grow-0 md:w-[22rem] md:shrink-0 md:border-s md:border-[#242933] md:overflow-y-auto flex flex-col"
          >
            {header('hidden md:flex')}

            <div className="grow px-4 pt-4 pb-[max(1rem,env(safe-area-inset-bottom))] flex flex-col gap-5">
              <div>
                <h2 id={titleId} className="text-lg font-semibold leading-tight text-[#f1f3f5]">
                  <PlaceName place={place} showAtoll={false} />
                </h2>
                {place.atoll && <p className="mt-0.5 text-sm text-[#8b949e]">{place.atoll}</p>}
                {place.extraNote && (
                  <p dir="auto" className="mt-0.5 text-sm text-[#8b949e]">
                    {place.extraNote}
                  </p>
                )}
                {time && (
                  <p className="mt-2.5 flex items-center gap-1.5 text-xs">
                    <Clock aria-hidden="true" className="h-3.5 w-3.5 shrink-0 text-[#7d8590]" />
                    <span className="num font-medium text-[#e6e9ee]">{formatRelativeTime(time.iso)}</span>
                    <span className="text-[#8b949e]">
                      {`· ${t(lang, time.filmed ? 'reportFilmed' : 'reportedAt')} `}
                      <span className="num">{formatMvtTime(time.iso, { withDate: true })}</span>
                    </span>
                  </p>
                )}
              </div>

              {(categories.length > 0 || hasStatus) && (
                <div className="flex flex-wrap items-center gap-x-3 gap-y-2 text-xs font-medium">
                  {categories.length > 0 && (
                    <span className="flex flex-wrap gap-1.5">
                      {categories.map((category) => (
                        <span
                          key={category}
                          className="rounded-md border border-[#343c4a] bg-[#1a1f27] px-2.5 py-0.5 text-[11px] font-medium text-[#c9d1d9]"
                        >
                          {category}
                        </span>
                      ))}
                    </span>
                  )}
                  <ReportStatus report={report} lang={lang} iconClassName="h-3 w-3" />
                </div>
              )}

              {description && (
                <p
                  dir={descriptionIsDv ? 'rtl' : 'ltr'}
                  className={`break-words ${
                    descriptionIsDv
                      ? 'font-dv text-[16px] text-[#e6e9ee]'
                      : 'font-sans text-sm leading-relaxed text-[#d0d7de]'
                  }`}
                >
                  {description}
                </p>
              )}

              {conditions.length > 0 && (
                // The same 10px inset as the category chips above, so their text starts on one line
                <dl className="grid grid-cols-2 gap-x-4 gap-y-2.5 rounded-lg border border-[#20252f] bg-[#0f1217] px-2.5 py-2.5">
                  {conditions.map((condition) => (
                    <div key={condition.key} className="min-w-0">
                      <dt className="flex items-center gap-1 text-[11px] text-[#7d8590]">
                        <ConditionIcon kind={condition.icon} className="h-3 w-3 shrink-0" />
                        {condition.label}
                      </dt>
                      <dd className="text-[13px] font-semibold text-[#f1f3f5]">
                        <span className={condition.numeric ? 'num' : undefined}>{condition.value}</span>
                        {condition.extra && (
                          <span className="font-normal text-[#8b949e]">{` ${condition.extra}`}</span>
                        )}
                      </dd>
                    </div>
                  ))}
                </dl>
              )}

              {/* On phones a short report leaves room in the sheet; the footer sits at its bottom */}
              {(report.credit || source) && (
                <div className="max-md:mt-auto flex flex-wrap items-center gap-x-3 gap-y-2 border-t border-[#242933] pt-3 text-xs">
                  {report.credit && (
                    <span className="min-w-0 break-words text-[#8b949e]">
                      {`${t(lang, 'reportCredit')} `}
                      <span className="text-[#c9d1d9]">{report.credit}</span>
                    </span>
                  )}
                  {source && (
                    <a
                      href={source.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="ms-auto inline-flex items-center gap-1 rounded py-1 -my-1 text-[#89b4d9] hover:underline underline-offset-2 focus-visible:outline-2 focus-visible:outline-[#89b4d9]"
                    >
                      {`${t(lang, 'reportOriginalPostOn')} ${source.platform}`}
                      <ArrowUpRight aria-hidden="true" className="h-3.5 w-3.5 rtl:-scale-x-100" />
                    </a>
                  )}
                </div>
              )}

              {/* Desktop only: the rail's reports as thumbnails, pinned to the bottom of the column */}
              {count > 1 && (
                <section aria-labelledby={latestId} className="hidden md:block mt-auto space-y-2">
                  <h3 id={latestId} className="text-xs font-medium text-[#8b949e]">
                    {t(lang, 'reportLatest')}
                  </h3>
                  <div className="grid grid-cols-6 gap-1.5">
                    {reports.map((item, i) => {
                      const itemTime = reportTime(item);
                      const age = itemTime ? formatRelativeTime(itemTime.iso) : '';
                      const thumb = item.photos?.[0];
                      return (
                        <button
                          key={item.id}
                          type="button"
                          onClick={() => setIndex(i)}
                          aria-label={[reportPlace(item, lang).text, age].filter(Boolean).join(', ')}
                          aria-current={i === index ? 'true' : undefined}
                          className={`relative aspect-square overflow-hidden rounded-md bg-[#0c1016] cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#89b4d9] ${
                            i === index ? '' : 'opacity-70 hover:opacity-100'
                          }`}
                        >
                          {thumb ? (
                            <img src={thumb} alt="" loading="lazy" className="h-full w-full object-cover" />
                          ) : (
                            <span className="flex h-full w-full items-center justify-center text-[#3d4654]">
                              <ImageIcon aria-hidden="true" className="h-4 w-4" />
                            </span>
                          )}
                          {age && (
                            <span
                              aria-hidden="true"
                              className="num absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/85 to-transparent px-1 pb-0.5 pt-3 text-start text-[10px] font-medium leading-tight text-white"
                            >
                              {age.replace(/ ago$/, '')}
                            </span>
                          )}
                          {/* The current report's ring, drawn inside the thumbnail so it never pokes past
                              the column's edge the way an outer ring does */}
                          {i === index && (
                            <span
                              aria-hidden="true"
                              className="pointer-events-none absolute inset-0 rounded-md ring-2 ring-inset ring-[#89b4d9]"
                            />
                          )}
                        </button>
                      );
                    })}
                  </div>
                </section>
              )}
            </div>
          </aside>
        </div>

        {/* Tells screen readers which report is showing after previous, next or a thumbnail, and which
            photo or video when the report has several */}
        <p className="sr-only" aria-live="polite">
          {`${index + 1} ${t(lang, 'reportOf')} ${count}: ${place.text}`}
          {media.length > 1 &&
            `, ${t(lang, current?.kind === 'video' ? 'reportVideo' : 'reportPhoto')} ${mediaIndex + 1} ${t(lang, 'reportOf')} ${media.length}`}
        </p>
      </div>
    </div>
  );
}
