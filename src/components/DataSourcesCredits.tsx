import { useState } from 'react';
import { ChevronDown, ExternalLink } from 'lucide-react';
import type { Credit, LangMode, SourceStatus } from '../types/api';
import { formatRelativeTime } from '../utils/format';
import { t } from '../utils/i18n';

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

function formatCategory(cat: string | null): string {
  if (!cat) return '';
  if (cat.toLowerCase() === 'ngo') return 'NGO';
  return cat
    .split('-')
    .map((w) => (w ? w[0].toUpperCase() + w.slice(1) : ''))
    .join(' ');
}

/** Combined feed-status and data-credit list, shown at the very end of the page. */
export function DataSourcesCredits({
  sources,
  credits,
  lang,
}: {
  sources: SourceStatus[];
  credits: Credit[];
  lang: LangMode;
}) {
  const [open, setOpen] = useState(false);

  if (!sources.length && !credits.length) return null;

  return (
    <section id="data-sources" className="surface rounded-lg overflow-hidden scroll-mt-16">
      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        aria-expanded={open}
        aria-controls="data-sources-content"
        className="w-full px-4 py-3 sm:px-5 flex items-start justify-between gap-2 text-left hover:bg-[#171b22] transition cursor-pointer"
      >
        <div>
          <h2 className="text-sm font-semibold text-[#f1f3f5]">
            {t(lang, 'dataSourcesCredits')}
          </h2>
          <p className="text-xs text-[#7d8590]">{t(lang, 'creditsSubtitle')}</p>
        </div>
        <span className="flex items-center gap-2 text-xs text-[#7d8590] shrink-0 mt-0.5">
          <span>
            <span className="num">{sources.length}</span> {t(lang, 'feeds')}
          </span>
          <ChevronDown
            className={`h-3.5 w-3.5 transition-transform ${open ? 'rotate-180' : ''}`}
          />
        </span>
      </button>

      {open && (
        <div id="data-sources-content">
          {sources.length > 0 && (
            <>
              <h3 className="border-t border-[#242933] px-4 py-2 text-[11px] font-semibold uppercase tracking-wide text-[#7d8590] sm:px-5">
                {t(lang, 'sourcesTitle')}
              </h3>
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
            </>
          )}

          {credits.length > 0 && (
            <>
              <h3 className="border-t border-[#242933] px-4 py-2 text-[11px] font-semibold uppercase tracking-wide text-[#7d8590] sm:px-5">
                {t(lang, 'creditsTitle')}
              </h3>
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
                        <span className="text-[11px] text-[#7d8590]">
                          {formatCategory(c.category)}
                        </span>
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
                        <p className="text-[11px] text-[#6e7681] leading-relaxed">
                          {c.attribution}
                        </p>
                      )}
                    </div>
                    <ExternalLink className="h-3.5 w-3.5 text-[#6e7681] group-hover:text-[#d0d7de] shrink-0 mt-1" />
                  </a>
                ))}
              </div>
            </>
          )}
        </div>
      )}
    </section>
  );
}
