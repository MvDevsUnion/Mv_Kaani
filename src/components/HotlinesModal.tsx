import { Phone, X } from 'lucide-react';
import { groupHotlines } from '../data/contacts';
import type { Hotline, LangMode } from '../types/api';
import { dialableNumbers, keepNumbersWhole } from '../utils/format';
import { t } from '../utils/i18n';

interface HotlinesModalProps {
  open: boolean;
  onClose: () => void;
  hotlines: Hotline[];
  lang: LangMode;
}

const PRIORITY_NUMBERS = new Set(['115', '911', '118', '102', '191']);

export function HotlinesModal({ open, onClose, hotlines, lang }: HotlinesModalProps) {
  if (!open) return null;

  const renderRow = (h: Hotline) => {
    const isPriority = PRIORITY_NUMBERS.has(h.number.trim());
    const numbers = dialableNumbers(h.number);
    const label = (
      <div>
        <div
          className={`text-xs font-sans ${
            isPriority ? 'text-[#f07171] font-medium' : 'text-[#9aa4b2]'
          }`}
        >
          {h.name}
        </div>
        <div className="text-base font-semibold text-[#f1f3f5]">
          <span dir="ltr" className="num">
            {keepNumbersWhole(h.number)}
          </span>
        </div>
      </div>
    );

    // One number: the whole row dials it, a big target to tap in a hurry. Otherwise each
    // number gets its own button, since one link can only dial one number.
    if (numbers.length === 1) {
      return (
        <a
          key={`${h.name}-${h.number}`}
          href={`tel:${numbers[0]}`}
          className="flex items-center justify-between px-4 py-3 hover:bg-[#171b22] transition"
        >
          {label}
          <span className="inline-flex items-center gap-1.5 rounded border border-[#2a313e] bg-[#0f1217] px-3 py-1.5 text-xs font-medium text-[#d0d7de]">
            <Phone className="h-3 w-3" /> {t(lang, 'dial')}
          </span>
        </a>
      );
    }

    return (
      <div key={`${h.name}-${h.number}`} className="flex items-center justify-between gap-3 px-4 py-3">
        {label}
        <div className="flex shrink-0 items-center gap-1.5">
          {numbers.map((num) => (
            <a
              key={num}
              href={`tel:${num}`}
              aria-label={`${t(lang, 'dial')} ${h.name} ${num}`}
              className="inline-flex items-center gap-1.5 rounded border border-[#2a313e] bg-[#0f1217] px-3 py-1.5 text-xs font-medium text-[#d0d7de] hover:bg-[#171b22] hover:text-white transition"
            >
              <Phone className="h-3 w-3" />
              <span dir="ltr" className="num">
                {num}
              </span>
            </a>
          ))}
        </div>
      </div>
    );
  };

  const groups = groupHotlines(hotlines);
  // The API backup has no groups, so then the list stays flat, the way it always was
  const grouped = groups.some((g) => g.name !== null);

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/75 p-0 sm:p-4"
      onClick={onClose}
    >
      <div
        className="surface w-full sm:max-w-md rounded-t-xl sm:rounded-lg overflow-hidden max-h-[82vh] flex flex-col"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between border-b border-[#242933] px-4 py-3.5">
          <h2 className="text-sm font-semibold text-[#f1f3f5]">
            {t(lang, 'emergencyHotlines')}
          </h2>
          <button
            type="button"
            onClick={onClose}
            className="rounded p-1 text-[#7d8590] hover:bg-[#1f242e] hover:text-white cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {grouped ? (
          <div className="overflow-y-auto bg-[#0a0c0f]">
            {groups.map((g) => (
              <section key={g.name ?? ''} className="group">
                <h3 className="px-4 py-3 text-[11px] font-semibold uppercase tracking-wide text-[#9aa4b2]">
                  {g.name ?? t(lang, 'hotlineGroupOther')}
                </h3>
                <div className="border-y border-[#242933] bg-[#13161b] divide-y divide-[#1f242e] group-last:border-b-0">
                  {g.items.map(renderRow)}
                </div>
              </section>
            ))}
          </div>
        ) : (
          <div className="overflow-y-auto divide-y divide-[#1f242e]">{hotlines.map(renderRow)}</div>
        )}
      </div>
    </div>
  );
}
