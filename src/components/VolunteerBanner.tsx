import { useRef } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  Clock,
  ExternalLink,
  HeartHandshake,
  MapPin,
  Tag,
  UserCheck,
} from 'lucide-react';
import type { HelpRequest, LangMode, VolunteerItem } from '../types/api';
import { formatRelativeTime } from '../utils/format';
import { t } from '../utils/i18n';

function formatCategory(cat: string | null | undefined): string {
  if (!cat) return '';
  if (cat.toLowerCase() === 'ngo') return 'NGO';
  return cat
    .split('-')
    .map((w) => (w ? w[0].toUpperCase() + w.slice(1) : ''))
    .join(' ');
}

type RequestStatusKind =
  | 'open'
  | 'pending'
  | 'accepted'
  | 'done'
  | 'cancelled'
  | 'expired'
  | 'other';

function requestStatusKind(status: string | null | undefined): RequestStatusKind {
  const s = (status ?? '').toLowerCase();
  if (['open', 'available'].includes(s)) return 'open';
  if (['pending', 'requested', 'new', 'unclaimed'].includes(s)) return 'pending';
  if (['accepted', 'claimed', 'matched', 'assigned', 'in-progress', 'in progress'].includes(s)) {
    return 'accepted';
  }
  if (['done', 'completed', 'fulfilled', 'closed'].includes(s)) return 'done';
  if (['cancelled', 'canceled', 'rejected'].includes(s)) return 'cancelled';
  if (['expired'].includes(s)) return 'expired';
  return 'other';
}

function requestStatusStyle(status: string | null | undefined): string {
  const base = 'inline-flex items-center rounded border px-1.5 py-0.5 text-[10px] font-medium';
  const kind = requestStatusKind(status);
  if (kind === 'accepted') return `${base} border-[#3b82f6]/40 bg-[#3b82f6]/10 text-[#79c0ff]`;
  if (kind === 'done') return `${base} border-emerald-500/40 bg-emerald-500/10 text-emerald-300`;
  if (kind === 'pending' || kind === 'open') {
    return `${base} border-[#d9a336]/40 bg-[#d9a336]/10 text-[#e3bd6f]`;
  }
  if (kind === 'cancelled' || kind === 'expired') {
    return `${base} border-[#d94848]/35 bg-[#d94848]/10 text-[#e07a7a]`;
  }
  return `${base} border-[#2a313e] bg-[#13161b] text-[#8b949e]`;
}

function requestStatusLabel(status: string | null | undefined, lang: LangMode): string {
  switch (requestStatusKind(status)) {
    case 'open':
      return t(lang, 'requestOpen');
    case 'pending':
      return t(lang, 'requestPending');
    case 'accepted':
      return t(lang, 'requestAccepted');
    case 'done':
      return t(lang, 'requestDone');
    case 'cancelled':
      return t(lang, 'requestCancelled');
    case 'expired':
      return t(lang, 'requestExpired');
    default:
      return status ? status[0].toUpperCase() + status.slice(1) : '—';
  }
}

function relativeFromMs(ms: number | null | undefined): string {
  if (typeof ms !== 'number' || !Number.isFinite(ms)) return '—';
  return formatRelativeTime(new Date(ms).toISOString());
}

interface VolunteerBannerProps {
  volunteers: VolunteerItem[];
  requests: HelpRequest[];
  resolvedRequests: HelpRequest[];
  lang: LangMode;
  onViewAll: () => void;
}

export function VolunteerBanner({
  volunteers,
  requests,
  resolvedRequests,
  lang,
  onViewAll,
}: VolunteerBannerProps) {
  const requestsRailRef = useRef<HTMLDivElement | null>(null);

  const hasOpen = requests.length > 0;
  // Closed requests aren't shown, but having some means Island Hero answered, so the banner can say none are open
  const hasRequestData = hasOpen || resolvedRequests.length > 0;

  if (!volunteers.length && !hasRequestData) return null;

  // Swipe the request rail by one card (handles RTL scroll direction)
  const scrollRequestsRail = (direction: -1 | 1) => {
    const el = requestsRailRef.current;
    if (!el) return;
    const firstCard = el.firstElementChild as HTMLElement | null;
    const amount = (firstCard?.offsetWidth ?? el.clientWidth) + 10;
    const rtl = lang === 'dv';
    el.scrollBy({ left: direction * (rtl ? -1 : 1) * amount, behavior: 'smooth' });
  };

  return (
    <section
      role="button"
      tabIndex={0}
      onClick={onViewAll}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          onViewAll();
        }
      }}
      className="surface rounded-lg border-s-2 border-s-[#58a6ff] hover:border-[#343c4a] hover:border-s-[#58a6ff] transition cursor-pointer px-4 py-3.5 sm:px-5 space-y-3"
    >
      <div className="flex items-start gap-2.5 min-w-0">
        <HeartHandshake className="h-4 w-4 text-[#58a6ff] shrink-0 mt-0.5" />
        <div className="space-y-0.5 min-w-0">
          <h2 className="text-sm font-semibold text-[#f1f3f5]">
            {t(lang, 'volunteerBannerTitle')}
          </h2>
          <p className="text-xs text-[#9aa4b2]">{t(lang, 'volunteerBannerBody')}</p>
        </div>
      </div>

      {hasRequestData && (
        <div className="space-y-2">
          {/* min-h-7 is the arrow buttons' height, so the heading stays put when they're hidden */}
          <div className="flex items-center justify-between gap-2 min-h-7">
            <div className="flex items-baseline gap-1.5 min-w-0">
              <h3 className="text-[11px] font-semibold uppercase tracking-wide text-[#9aa4b2]">
                {t(lang, 'helpRequests')}
              </h3>
              {hasOpen && (
                <span className="num text-[11px] text-[#7d8590]">{requests.length}</span>
              )}
              {resolvedRequests.length > 0 && (
                <span className="text-[10px] text-[#6e7681]">
                  · {resolvedRequests.length} {t(lang, 'resolved')}
                </span>
              )}
            </div>
            {hasOpen && (
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    scrollRequestsRail(-1);
                  }}
                  aria-label={t(lang, 'previous')}
                  className="rounded border border-[#242933] bg-[#13161b] p-1.5 text-[#8b949e] hover:text-white transition cursor-pointer"
                >
                  <ChevronLeft className="h-3.5 w-3.5 rtl:rotate-180" />
                </button>
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    scrollRequestsRail(1);
                  }}
                  aria-label={t(lang, 'next')}
                  className="rounded border border-[#242933] bg-[#13161b] p-1.5 text-[#8b949e] hover:text-white transition cursor-pointer"
                >
                  <ChevronRight className="h-3.5 w-3.5 rtl:rotate-180" />
                </button>
              </div>
            )}
          </div>

          {/* As tall as a plain request card (one line of text, no note), so the empty space still reads as where requests go. The pb-1 wrapper matches the padding under the cards row */}
          {!hasOpen && (
            <div className="pb-1">
              <div className="w-full min-h-[130px] rounded border border-[#242933] bg-[#0f1217] p-3 flex items-center justify-center text-center">
                <p className="text-[11px] text-[#7d8590]">{t(lang, 'noOpenRequests')}</p>
              </div>
            </div>
          )}

          {hasOpen && (
            <div
              ref={requestsRailRef}
              onClick={(e) => e.stopPropagation()}
              onKeyDown={(e) => e.stopPropagation()}
              className="flex gap-2.5 overflow-x-auto no-scrollbar snap-x snap-mandatory pb-1"
            >
              {requests.map((r) => {
                const isDone = requestStatusKind(r.status) === 'done';
                const eventMs = (isDone ? r.doneAt : r.acceptedAt) ?? r.createdAt;
                return (
                  <a
                    key={`${r.code}-${r.createdAt ?? ''}`}
                    href={`https://islandhero.org/r/${encodeURIComponent(r.code)}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    onClick={(e) => e.stopPropagation()}
                    className="group w-[78vw] max-w-[300px] sm:max-w-[340px] shrink-0 snap-start rounded border border-[#242933] bg-[#0f1217] p-3 flex flex-col gap-2 min-w-0 hover:border-[#343c4a] hover:bg-[#13161b] transition"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="inline-flex items-center gap-1 min-w-0">
                        <span dir="ltr" className="num text-[11px] font-medium text-[#7d8590]">
                          {r.code}
                        </span>
                        <ExternalLink className="h-3 w-3 shrink-0 text-[#6e7681] group-hover:text-[#d0d7de] transition" />
                      </span>
                      <span className={requestStatusStyle(r.status)}>
                        {requestStatusLabel(r.status, lang)}
                      </span>
                    </div>

                    <p dir="auto" className="text-xs text-[#f1f3f5] leading-snug">
                      {r.text}
                    </p>

                    <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-[#8b949e]">
                      {r.area && (
                        <span className="inline-flex items-center gap-1 min-w-0">
                          <MapPin className="h-3 w-3 shrink-0 text-[#6e7681]" />
                          <span className="truncate">{r.area}</span>
                        </span>
                      )}
                      {r.category && (
                        <span className="inline-flex items-center gap-1 min-w-0">
                          <Tag className="h-3 w-3 shrink-0 text-[#6e7681]" />
                          <span className="truncate">{formatCategory(r.category)}</span>
                        </span>
                      )}
                    </div>

                    {r.outcomeNote && (
                      <p className="text-[11px] text-[#8b949e] leading-relaxed">{r.outcomeNote}</p>
                    )}

                    <div className="mt-auto flex items-center justify-between gap-2 border-t border-[#1f242e] pt-2 text-[11px] text-[#7d8590]">
                      {r.hero ? (
                        <span className="inline-flex items-center gap-1 min-w-0">
                          <UserCheck className="h-3 w-3 shrink-0 text-[#58a6ff]" />
                          <span className="truncate">
                            {t(lang, 'acceptedBy')} {r.hero}
                          </span>
                        </span>
                      ) : (
                        <span />
                      )}
                      <span className="inline-flex items-center gap-1 shrink-0">
                        <Clock className="h-3 w-3 text-[#6e7681]" />
                        {relativeFromMs(eventMs)}
                      </span>
                    </div>
                  </a>
                );
              })}
            </div>
          )}

          <p className="text-[11px] text-[#7d8590]">
            {t(lang, 'poweredBy')}{' '}
            <a
              href="https://islandhero.org/"
              target="_blank"
              rel="noopener noreferrer"
              dir="ltr"
              onClick={(e) => e.stopPropagation()}
              onKeyDown={(e) => e.stopPropagation()}
              className="inline-flex items-center gap-1 text-[#89b4d9] hover:text-white transition"
            >
              islandhero.org
              <ExternalLink className="h-3 w-3" />
            </a>
          </p>
        </div>
      )}

      {volunteers.length > 0 && (
        <div className="space-y-1.5 pt-0.5">
          <h3 className="text-[11px] font-semibold uppercase tracking-wide text-[#9aa4b2]">
            {t(lang, 'volunteerRegistration')}
          </h3>
          <div className="flex flex-wrap items-center gap-1.5 max-sm:grid max-sm:grid-cols-2 max-sm:items-stretch">
            {volunteers.map((v) => (
              <a
                key={v.id}
                href={v.url}
                target="_blank"
                rel="noopener noreferrer"
                dir="ltr"
                onClick={(e) => e.stopPropagation()}
                className="inline-flex items-center gap-1.5 rounded bg-white/[0.04] px-2.5 py-1 text-[11px] font-sans font-medium text-[#c9d1d9] hover:bg-white/[0.08] hover:text-white transition max-sm:min-w-0 max-sm:justify-between max-sm:py-1.5 max-sm:last:odd:col-span-2"
              >
                <span>{v.name}</span>
                <ExternalLink className="h-3 w-3 shrink-0 text-[#7d8590]" />
              </a>
            ))}
          </div>
        </div>
      )}
    </section>
  );
}
