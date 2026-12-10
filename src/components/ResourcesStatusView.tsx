import { ExternalLink, HeartHandshake, Send } from 'lucide-react';
import type {
  Credit,
  HelpRequest,
  LangMode,
  RequestsResponse,
  Sim,
  SourceStatus,
  VolunteerItem,
} from '../types/api';
import { formatRelativeTime } from '../utils/format';
import { t, type CopyKey } from '../utils/i18n';

interface ResourcesStatusViewProps {
  sims: Sim[];
  volunteers: VolunteerItem[];
  helpRequests: RequestsResponse | null;
  sources: SourceStatus[];
  credits: Credit[];
  lang: LangMode;
}

// A feed that hasn't succeeded in this long is considered stalled
const SOURCE_STALE_MS = 30 * 60 * 1000;

// last_error persists after recovery, so only flag an error newer than the last success
function sourceHealth(s: SourceStatus): 'ok' | 'stale' | 'error' {
  const okAt = s.last_ok_at ? Date.parse(s.last_ok_at) : NaN;
  const errAt = s.last_error_at ? Date.parse(s.last_error_at) : NaN;
  if (!Number.isNaN(errAt) && (Number.isNaN(okAt) || errAt > okAt)) return 'error';
  if (Number.isNaN(okAt) || Date.now() - okAt > SOURCE_STALE_MS) return 'stale';
  return 'ok';
}

const ISLAND_HERO_URL = 'https://islandhero.org';
// The board can grow long; the rest are a tap away on Island Hero
const MAX_HELP_REQUESTS = 20;

// Requests still waiting for someone first, then ones a volunteer has taken, then finished ones
const REQUEST_STATUS: Record<string, { order: number; label: CopyKey; className: string }> = {
  open: {
    order: 0,
    label: 'requestOpen',
    className: 'border-[#d9a336]/40 bg-[#d9a336]/10 text-[#e8c170]',
  },
  accepted: {
    order: 1,
    label: 'requestAccepted',
    className: 'border-[#58a6ff]/40 bg-[#58a6ff]/10 text-[#9cc8ff]',
  },
  done: {
    order: 2,
    label: 'requestDone',
    className: 'border-emerald-500/40 bg-emerald-500/10 text-emerald-300',
  },
};

// Each request has its own page on Island Hero (e.g. /r/R-1015); the board itself if it has no code
function helpRequestUrl(r: HelpRequest): string {
  return r.code ? `${ISLAND_HERO_URL}/r/${encodeURIComponent(r.code)}` : ISLAND_HERO_URL;
}

function sortHelpRequests(requests: HelpRequest[]): HelpRequest[] {
  const order = (r: HelpRequest) => REQUEST_STATUS[r.status ?? '']?.order ?? 1;
  return [...requests].sort((a, b) => order(a) - order(b) || (b.createdAt ?? 0) - (a.createdAt ?? 0));
}

function formatCategory(cat: string | null): string {
  if (!cat) return '';
  if (cat.toLowerCase() === 'ngo') return 'NGO';
  return cat
    .split('-')
    .map((w) => (w ? w[0].toUpperCase() + w.slice(1) : ''))
    .join(' ');
}

export function ResourcesStatusView({
  sims,
  volunteers,
  helpRequests,
  sources,
  credits,
  lang,
}: ResourcesStatusViewProps) {
  const shownRequests = sortHelpRequests(helpRequests?.requests ?? []).slice(0, MAX_HELP_REQUESTS);

  return (
    <div className="space-y-6">
      {/* 1. Volunteer & Relief Registration */}
      {volunteers.length > 0 && (
        <section id="volunteers-section" className="surface rounded-lg overflow-hidden scroll-mt-16">
          <div className="border-b border-[#242933] px-4 py-3 sm:px-5 flex items-baseline justify-between gap-2">
            <div>
              <h2 className="text-sm font-semibold text-[#f1f3f5]">
                {t(lang, 'volunteerTitle')}
              </h2>
              <p className="text-xs text-[#7d8590]">{t(lang, 'volunteerSubtitle')}</p>
            </div>
            <span className="inline-flex items-baseline gap-1.5 text-xs text-[#7d8590] shrink-0">
              <span dir="ltr" className="num">
                {volunteers.length}
              </span>
              <span>{t(lang, 'programs')}</span>
            </span>
          </div>
          <div className="divide-y divide-[#1f242e]">
            {volunteers.map((v) => (
              <a
                key={v.id}
                href={v.url}
                target="_blank"
                rel="noopener noreferrer"
                className="flex items-start justify-between gap-4 px-4 py-3.5 sm:px-5 hover:bg-[#171b22] transition group"
              >
                <div className="space-y-0.5 min-w-0 font-sans">
                  <div className="flex flex-wrap items-center gap-2">
                    <HeartHandshake className="h-3.5 w-3.5 text-[#58a6ff] shrink-0" />
                    <h3 className="text-sm font-medium text-[#f1f3f5] group-hover:text-white">
                      {v.name}
                    </h3>
                    {v.category && (
                      <span className="rounded border border-[#242933] bg-[#0f1217] px-1.5 py-0.5 text-[10px] text-[#8b949e]">
                        {formatCategory(v.category)}
                      </span>
                    )}
                  </div>
                  {v.description && (
                    <p className="text-xs text-[#8b949e] leading-relaxed">{v.description}</p>
                  )}
                </div>
                <ExternalLink className="h-4 w-4 text-[#6e7681] group-hover:text-[#d0d7de] shrink-0 mt-0.5" />
              </a>
            ))}
          </div>
        </section>
      )}

      {/* 2. Island Hero help requests */}
      {helpRequests && shownRequests.length > 0 && (
        <section className="surface rounded-lg overflow-hidden">
          <div className="border-b border-[#242933] px-4 py-3 sm:px-5 flex items-baseline justify-between gap-2">
            <div>
              <h2 className="text-sm font-semibold text-[#f1f3f5]">
                {t(lang, 'helpRequestsTitle')}
              </h2>
              <p className="text-xs text-[#7d8590]">{t(lang, 'helpRequestsSubtitle')}</p>
            </div>
            <span className="inline-flex items-baseline gap-1.5 text-xs text-[#7d8590] shrink-0">
              <span dir="ltr" className="num">
                {helpRequests.requests.length}
              </span>
              <span>{t(lang, 'requestsCount')}</span>
            </span>
          </div>
          <div className="divide-y divide-[#1f242e]">
            {shownRequests.map((r, i) => {
              const status = REQUEST_STATUS[r.status ?? ''];
              const meta = [
                r.code,
                r.area,
                r.category,
                typeof r.createdAt === 'number'
                  ? formatRelativeTime(new Date(r.createdAt).toISOString())
                  : null,
              ].filter(Boolean);
              return (
                <a
                  key={r.code ?? i}
                  href={helpRequestUrl(r)}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex items-start gap-3 px-4 py-3 sm:px-5 hover:bg-[#171b22] transition group"
                >
                  <div className="min-w-0 flex-1 space-y-1 font-sans">
                    <div className="flex items-start justify-between gap-3">
                      {/* Requests are written by the public, in English or Dhivehi */}
                      <p
                        dir="auto"
                        className="min-w-0 break-words text-sm text-[#f1f3f5] group-hover:text-white"
                      >
                        {r.text}
                      </p>
                      {r.status && (
                        <span
                          className={`shrink-0 rounded border px-1.5 py-0.5 text-[10px] ${
                            status?.className ?? 'border-[#242933] bg-[#0f1217] text-[#8b949e]'
                          }`}
                        >
                          {status ? t(lang, status.label) : formatCategory(r.status)}
                        </span>
                      )}
                    </div>
                    {meta.length > 0 && (
                      <div dir="ltr" className="text-[11px] text-[#7d8590]">
                        {meta.join(' · ')}
                      </div>
                    )}
                    {r.hero && (
                      <div dir="auto" className="flex items-center gap-1.5 text-[11px] text-[#8b949e]">
                        <HeartHandshake className="h-3 w-3 text-[#58a6ff] shrink-0" />
                        {r.hero}
                      </div>
                    )}
                  </div>
                  <ExternalLink className="h-3.5 w-3.5 text-[#6e7681] group-hover:text-[#d0d7de] shrink-0 mt-1" />
                </a>
              );
            })}
          </div>
          <div className="border-t border-[#242933] px-4 py-2.5 sm:px-5 flex items-center justify-between gap-3 text-[11px]">
            <span className="text-[#7d8590]">
              {helpRequests.stale && helpRequests.captured_at && (
                <>
                  {t(lang, 'dataAsOf')}{' '}
                  <span dir="ltr" className="num">
                    {formatRelativeTime(helpRequests.captured_at)}
                  </span>
                </>
              )}
            </span>
            <a
              href={ISLAND_HERO_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 text-[#8b949e] hover:text-white transition"
            >
              {t(lang, 'openIslandHero')}
              <ExternalLink className="h-3 w-3" />
            </a>
          </div>
        </section>
      )}

      {/* 3. External Trackers & Simulations */}
      <section className="surface rounded-lg overflow-hidden">
        <div className="border-b border-[#242933] px-4 py-3 sm:px-5">
          <h2 className="text-sm font-semibold text-[#f1f3f5]">{t(lang, 'trackersTitle')}</h2>
          <p className="text-xs text-[#7d8590]">{t(lang, 'trackersSubtitle')}</p>
        </div>
        <div className="divide-y divide-[#1f242e]">
          <a
            href="https://t.me/mvkaani"
            target="_blank"
            rel="noopener noreferrer"
            className="flex items-start justify-between gap-4 px-4 py-3.5 sm:px-5 hover:bg-[#171b22] transition group"
          >
            <div className="space-y-0.5 min-w-0">
              <div className="flex items-center gap-2">
                <Send className="h-3.5 w-3.5 text-[#58a6ff] shrink-0" />
                <h3 className="text-sm font-medium text-[#f1f3f5] group-hover:text-white">
                  {t(lang, 'telegramChannel')}
                </h3>
                <span dir="ltr" className="text-[11px] text-[#7d8590] font-sans">
                  t.me/mvkaani
                </span>
              </div>
              <p className="text-xs text-[#8b949e] leading-relaxed">
                {t(lang, 'telegramDesc')}
              </p>
            </div>
            <ExternalLink className="h-4 w-4 text-[#6e7681] group-hover:text-[#d0d7de] shrink-0 mt-0.5" />
          </a>

          {sims.map((sim) => (
            <a
              key={sim.id}
              href={sim.url}
              target="_blank"
              rel="noopener noreferrer"
              className="flex items-start justify-between gap-4 px-4 py-3.5 sm:px-5 hover:bg-[#171b22] transition group"
            >
              <div className="space-y-0.5 min-w-0 font-sans">
                <div className="flex items-baseline gap-2">
                  <h3 className="text-sm font-medium text-[#f1f3f5] group-hover:text-white">
                    {sim.name}
                  </h3>
                  {sim.category && (
                    <span className="text-[11px] text-[#7d8590] capitalize">{sim.category}</span>
                  )}
                </div>
                {sim.description && (
                  <p className="text-xs text-[#8b949e] leading-relaxed">{sim.description}</p>
                )}
              </div>
              <ExternalLink className="h-4 w-4 text-[#6e7681] group-hover:text-[#d0d7de] shrink-0 mt-0.5" />
            </a>
          ))}
        </div>
      </section>

      {/* 4. Sources (minimal dot status) */}
      {sources.length > 0 && (
        <section className="surface rounded-lg overflow-hidden">
          <div className="border-b border-[#242933] px-4 py-3 sm:px-5 flex items-baseline justify-between">
            <h2 className="text-sm font-semibold text-[#f1f3f5]">{t(lang, 'sourcesTitle')}</h2>
            <span className="text-xs text-[#7d8590]">
              <span className="num">{sources.length}</span> {t(lang, 'feeds')}
            </span>
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-px bg-[#20252f]">
            {sources.map((s) => {
              const health = sourceHealth(s);
              return (
                <div
                  key={s.source}
                  className="bg-[#13161b] px-3.5 py-2.5 min-w-0"
                  title={
                    health === 'error'
                      ? s.last_error || 'Error'
                      : `${s.source_name} · ${s.last_new_items} new on last poll`
                  }
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2 min-w-0">
                      <span
                        className={`h-2 w-2 rounded-full shrink-0 ${
                          health === 'error'
                            ? 'bg-[#d94848]'
                            : health === 'stale'
                              ? 'bg-[#d9a336]'
                              : 'bg-emerald-500'
                        }`}
                      />
                      <span className="text-xs text-[#d0d7de] truncate font-sans">
                        {s.source_name}
                      </span>
                    </div>
                    <span className="num text-[11px] text-[#7d8590] shrink-0">{s.items}</span>
                  </div>
                  <div
                    dir="ltr"
                    className={`mt-0.5 ps-4 text-[11px] num truncate ${
                      health === 'error' ? 'text-[#e07a7a]' : 'text-[#6e7681]'
                    }`}
                  >
                    {formatRelativeTime(health === 'error' ? s.last_error_at : s.last_ok_at)}
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      )}

      {/* 5. Credits for every upstream the API draws on */}
      {credits.length > 0 && (
        <section className="surface rounded-lg overflow-hidden">
          <div className="border-b border-[#242933] px-4 py-3 sm:px-5">
            <h2 className="text-sm font-semibold text-[#f1f3f5]">{t(lang, 'creditsTitle')}</h2>
            <p className="text-xs text-[#7d8590]">{t(lang, 'creditsSubtitle')}</p>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-px bg-[#20252f]">
            {credits.map((c) => (
              <a
                key={c.source}
                href={c.url}
                target="_blank"
                rel="noopener noreferrer"
                className="flex items-start justify-between gap-3 bg-[#13161b] px-4 py-3 hover:bg-[#171b22] transition group"
              >
                <div className="space-y-0.5 min-w-0 font-sans" dir="ltr">
                  <div className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
                    <h3 className="text-sm font-medium text-[#f1f3f5] group-hover:text-white">
                      {c.name}
                    </h3>
                    <span className="text-[11px] text-[#7d8590]">{formatCategory(c.category)}</span>
                    {c.license && (
                      <span className="rounded border border-[#242933] bg-[#0f1217] px-1.5 py-0.5 text-[10px] text-[#8b949e]">
                        {c.license}
                      </span>
                    )}
                  </div>
                  {c.description && (
                    <p className="text-xs text-[#8b949e] leading-relaxed">{c.description}</p>
                  )}
                  {c.attribution && (
                    <p className="text-[11px] text-[#6e7681] leading-relaxed">{c.attribution}</p>
                  )}
                </div>
                <ExternalLink className="h-3.5 w-3.5 text-[#6e7681] group-hover:text-[#d0d7de] shrink-0 mt-1" />
              </a>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
