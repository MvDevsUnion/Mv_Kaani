import {
  Check,
  CloudRain,
  Droplets,
  Ruler,
  TrendingUp,
  TriangleAlert,
  Waves,
  Wind,
  type LucideIcon,
} from 'lucide-react';
import type { LangMode, ReportItem } from '../types/api';
import { isThaanaText } from '../utils/format';
import { t, type CopyKey } from '../utils/i18n';
import {
  reportSeverity,
  reportVerification,
  type ConditionKind,
  type ReportPlace,
  type ReportSeverity,
} from '../utils/reports';

// Pieces the report cards and the report pop-up share, so the two always look alike

// Faruma for Thaana, without .font-dv's tall line height, which would push a one-line row taller
const DV_FONT = { fontFamily: 'var(--font-dv)' };

const CONDITION_ICONS: Record<ConditionKind, LucideIcon> = {
  flooding: Droplets,
  depth: Ruler,
  rising: TrendingUp,
  rain: CloudRain,
  wind: Wind,
  sea: Waves,
  damage: TriangleAlert,
};

export function ConditionIcon({ kind, className }: { kind: ConditionKind; className: string }) {
  const Icon = CONDITION_ICONS[kind];
  return <Icon aria-hidden="true" className={className} />;
}

// "Th. Buruni": the atoll code in grey, then the island. A Dhivehi place note follows in brackets.
// Without a code, the atoll follows the name ("Malé, Malé City") when showAtoll is set.
// The whole place is one isolated run, so it reads in the right order on the Dhivehi page too
export function PlaceName({ place, showAtoll }: { place: ReportPlace; showAtoll: boolean }) {
  const nameIsDv = isThaanaText(place.name);
  return (
    <bdi dir={nameIsDv ? 'rtl' : 'ltr'}>
      {place.code && <span className="font-normal text-[#8b949e]">{`${place.code}. `}</span>}
      <span style={nameIsDv ? DV_FONT : undefined}>{place.name}</span>
      {place.note && (
        <span className="font-normal text-[#8b949e]">
          {' ('}
          <bdi dir="rtl" style={DV_FONT}>
            {place.note}
          </bdi>
          {')'}
        </span>
      )}
      {showAtoll && !place.code && place.atoll && (
        <span className="font-normal text-[#8b949e]">{`, ${place.atoll}`}</span>
      )}
    </bdi>
  );
}

const SEVERITY_TEXT: Record<ReportSeverity, string> = {
  minor: 'text-[#a9cbe8]',
  moderate: 'text-[#e0b853]',
  major: 'text-[#f28b8b]',
};

const SEVERITY_LABEL: Record<ReportSeverity, CopyKey> = {
  minor: 'reportMinor',
  moderate: 'reportModerate',
  major: 'reportMajor',
};

// Severity as a dot and a word in its colour, then the verification level. Plain text rather than chips,
// so the row stays calm; the word carries the meaning, so colour is never the only signal
export function ReportStatus({
  report,
  lang,
  iconClassName,
}: {
  report: ReportItem;
  lang: LangMode;
  iconClassName: string;
}) {
  const severity = reportSeverity(report);
  const verification = reportVerification(report);
  // Major is shown by the red report card, so it doesn't need a badge as well
  const shownSeverity = severity === 'major' ? null : severity;
  if (!shownSeverity && !verification) return null;

  return (
    <span className="inline-flex items-center gap-3">
      {shownSeverity && (
        <span className={`inline-flex items-center gap-1.5 ${SEVERITY_TEXT[shownSeverity]}`}>
          <span aria-hidden="true" className="h-1.5 w-1.5 rounded-full bg-current" />
          {t(lang, SEVERITY_LABEL[shownSeverity])}
        </span>
      )}
      {verification === 'verified' && (
        <span className="inline-flex items-center gap-1 text-emerald-300">
          <Check aria-hidden="true" strokeWidth={3} className={iconClassName} />
          {t(lang, 'reportVerified')}
        </span>
      )}
      {verification === 'plausible' && (
        <span className="text-[#c9d1d9]">{t(lang, 'reportPlausible')}</span>
      )}
    </span>
  );
}
