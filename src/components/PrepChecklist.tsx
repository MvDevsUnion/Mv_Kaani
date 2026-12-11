import { useEffect, useState } from 'react';
import { ChevronRight, ClipboardCheck, ExternalLink, X } from 'lucide-react';
import type { LangMode } from '../types/api';
import { t } from '../utils/i18n';

// Mirrors the storm-prep checklist published at https://aimme.dev/kaani-preparation-mv/
// (the shared "before / during / after" lists; regional extras are not included).
interface ChecklistItem {
  k: string;
  en: string;
  dv: string;
}

interface ChecklistGroup {
  k: 'b' | 'd' | 'a';
  h: { en: string; dv: string };
  i: ChecklistItem[];
}

const CHECKLIST: ChecklistGroup[] = [
  {
    k: 'b',
    h: { en: 'Before', dv: 'ކުރިން' },
    i: [
      {
        k: 'tie',
        en: 'Tie down or bring inside anything loose: roof sheets, water tanks, chairs, building material.',
        dv: 'ވައިގައި ދެވިދާނެ ތަކެތި ބަނދެލާ ނުވަތަ ގެއަށް ވައްދާ: ފުރާޅުގެ ތަގަޑު، ފެން ޓޭންކީ، ގޮނޑި، އިމާރާތުގެ ސާމާނު.',
      },
      {
        k: 'roof',
        en: 'Check roofs and fix loose sheets.',
        dv: 'ފުރާޅު ބަލާ، ބުރަވެފައިވާ ތަގަޑު ހަރުކޮށްލާ.',
      },
      {
        k: 'boat',
        en: 'Take boats into the harbour and tie them with extra rope.',
        dv: 'ދޯނިތައް ބަނދަރުގެ ތެރެއަށް ގެންގޮސް، އިތުރު ވާއި ބަނދެލާ.',
      },
      {
        k: 'shore',
        en: 'Move vehicles, machines and stored goods away from the shore.',
        dv: 'ދުއްވާ އެއްޗެހި، މެޝިނަރީ އަދި ރައްކާކުރި ތަކެތި އައްސޭރިން ދުރަށް ބޭރުކޮށްލާ.',
      },
      {
        k: 'sand',
        en: 'Put sandbags or other barriers at doorways to keep water out.',
        dv: 'ދޮރުތަކުގައި ވެލިގޮނި ނުވަތަ އެހެން ހުރަހެއް ބަހައްޓާ، ފެން ނުވަދެވޭނެ ގޮތަށް.',
      },
      {
        k: 'high',
        en: 'Water may come in: move electronics, valuables and food up to higher places.',
        dv: 'ގެއަށް ފެން ވަދެދާނެ: އިލެކްޓްރޯނިކްސް، އަގުހުރި ތަކެތި އަދި ކާނާ މަތީ ތަނަކަށް ބަދަލުކޮށްލާ.',
      },
      {
        k: 'unplug',
        en: 'Switch off and unplug electrical appliances you are not using.',
        dv: 'ބޭނުން ނުކުރާ ކަރަންޓު ސާމާނު ނިއްވާ، ޕްލަގު ނަގާލާ.',
      },
      {
        k: 'water',
        en: 'Store water and food for 3 days for each person.',
        dv: 'ކޮންމެ މީހަކަށް 3 ދުވަހަށް ފެނާއި ކާނާ ރައްކާކޮށްލާ.',
      },
      {
        k: 'charge',
        en: 'Charge phones and power banks; have a torch and spare batteries.',
        dv: 'ފޯނާއި ޕަވަރބޭންކް ޗާޖުކޮށްލާ. ޓޯޗާއި އިތުރު ބެޓަރީ ތައްޔާރުކޮށްލާ.',
      },
      {
        k: 'docs',
        en: 'Put ID cards, papers and medicines in a waterproof bag.',
        dv: 'ކާޑާއި މުހިންމު ލިޔުންތަކާއި ބޭސް ފެން ނުވަންނަ ދަބަހެއްގައި ބާއްވާ.',
      },
      {
        k: 'shelter',
        en: 'Ask your council which building is the shelter.',
        dv: 'ރައްކާތެރިވާން ދާނެ އިމާރާތަކީ ކޮބައިކަން ކައުންސިލުން ސާފުކޮށްލާ.',
      },
      {
        k: 'net',
        en: 'Phone networks may fail. Install an offline Bluetooth chat app such as Bitchat on family phones now; it only reaches people nearby who have it too. Write key numbers on paper.',
        dv: 'ފޯނު ނެޓްވޯކު ކެނޑިދާނެ. ނެޓް ނެތިވެސް ބްލޫޓޫތުން މެސެޖު ފޮނުވޭ އެޕެއް (މިސާލަކަށް Bitchat) މިހާރުން ގޭބީސީގެ ފޯނުތަކަށް ލާ. އެ ގުޅޭނީ ހަމައެކަނި ކައިރީގައި ހުރި، އެ އެޕް ލާފައިވާ މީހުންނާ. މުހިންމު ނަންބަރުތައް ކަރުދާހެއްގައި ލިޔެ ބަހައްޓާ.',
      },
      {
        k: 'app',
        en: "Install Moosun, the Met Service's official weather app (iOS and Android), and follow @MetMaldives.",
        dv: 'މޫސުމީ ޚިދުމަތުގެ ރަސްމީ އެޕް "މޫސުން" (iOS އަދި Android) ލައިގެން @MetMaldives ފޮލޯކުރޭ.',
      },
      {
        k: 'neigh',
        en: 'Check on each other: family, neighbours and friends. Help each other get ready.',
        dv: 'އެކަކު އަނެކަކުގެ ހާލު ބަލާ: އާއިލާ، އަވަށްޓެރިން އަދި ރަޙްމަތްތެރިން. ތައްޔާރުވުމުގައި އެކަކު އަނެކަކަށް އެހީތެރިވޭ.',
      },
    ],
  },
  {
    k: 'd',
    h: { en: 'During', dv: 'ތޫފާނުގެ ތެރޭގައި' },
    i: [
      {
        k: 'inside',
        en: 'Stay inside a strong building, away from windows and glass.',
        dv: 'ވަރުގަދަ އިމާރާތެއްގެ ތެރޭގައި، ދޮރުފޮތާއި ބިއްލޫރިން ދުރުގައި ހުންނަވާ.',
      },
      {
        k: 'beach',
        en: 'Do not go to the beach or the harbour.',
        dv: 'ގޮނޑުދޮށަށް ނުވަތަ ބަނދަރަށް ނުދާ.',
      },
      { k: 'sea', en: 'No one goes to sea.', dv: 'ކަނޑަށް ނުނިކުންނަވާ.' },
      {
        k: 'calm',
        en: 'If the wind suddenly drops, stay inside: the other side of the storm can come back from the opposite direction.',
        dv: 'ވައި ކުއްލިއަކަށް މަޑުވިޔަސް ބޭރަށް ނުނިކުންނަވާ. ތޫފާނުގެ އަނެއް ބައި އަނެއް ދިމާލުން އަނބުރާ ގަދަވެދާނެ.',
      },
      {
        k: 'power',
        en: 'If water comes in, switch off the electricity at the main switch.',
        dv: 'ގެއަށް ފެން ވަދެއްޖެނަމަ ކަރަންޓު މެއިން ސުވިޗުން ނިއްވާލާ.',
      },
      {
        k: 'radio',
        en: 'Keep a radio or phone on for official alerts: the Met Service app Moosun, @MetMaldives, meteorology.gov.mv.',
        dv: 'ރަސްމީ އިންޒާރުތަކަށް ރޭޑިއޯ ނުވަތަ ފޯނު ހުޅުވާލާ: މޫސުމީ ޚިދުމަތުގެ "މޫސުން" އެޕް، @MetMaldives، meteorology.gov.mv.',
      },
    ],
  },
  {
    k: 'a',
    h: { en: 'After', dv: 'ފަހުން' },
    i: [
      {
        k: 'lines',
        en: 'Keep away from fallen power lines and damaged buildings.',
        dv: 'ވެއްޓިފައިވާ ކަރަންޓު ވަޔަރާއި ގެއްލުންވެފައިވާ އިމާރާތްތަކުން ދުރުހެލިވާ.',
      },
      {
        k: 'dirty',
        en: "Don't drink water that may be dirty; boil it or use stored water.",
        dv: 'ނަޖިސްވެފައިވާކަމަށް ޝައްކުވާ ފެން ނުބޮއި، ކައްކައިގެން ނުވަތަ ރައްކާކުރި ފެން ބޭނުންކުރޭ.',
      },
      {
        k: 'photo',
        en: 'Photograph damage and report it to your council.',
        dv: 'ގެއްލުންތަކުގެ ފޮޓޯ ނަގައި ކައުންސިލަށް ރިޕޯޓުކުރޭ.',
      },
      {
        k: 'neigh2',
        en: 'Check on your neighbours again.',
        dv: 'އަވަށްޓެރިންގެ ހާލު އަނެއްކާވެސް ބަލާ.',
      },
    ],
  },
];

const TOTAL_ITEMS = CHECKLIST.reduce((n, g) => n + g.i.length, 0);
const STORAGE_KEY = 'mvkaani-storm-prep-checks-v1';

function loadChecks(): Set<string> {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return new Set();
    const parsed: unknown = JSON.parse(raw);
    return new Set(
      Array.isArray(parsed) ? parsed.filter((x): x is string => typeof x === 'string') : [],
    );
  } catch {
    return new Set();
  }
}

function saveChecks(checks: Set<string>) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify([...checks]));
  } catch {
    // Storage can be unavailable in private mode; ticks just won't persist.
  }
}

// App names in the checklist text are tappable (without toggling the row)
const LINK_PATTERN =
  /(\bbitchat\b|\bandroid\b|\bios\b|@metmaldives\b|\bmeteorology\.gov\.mv\b)/gi;
const APP_LINKS: Record<string, string> = {
  bitchat: 'https://bitchat.free',
  android:
    'https://play.google.com/store/apps/details?id=mv.gov.meteorology.moosun2&hl=en&pli=1',
  ios: 'https://apps.apple.com/mv/app/moosun-maldives-weather/id6758646509',
  '@metmaldives': 'https://x.com/MetMaldives',
  'meteorology.gov.mv': 'https://www.meteorology.gov.mv/',
};

function renderItemText(text: string) {
  return text.split(LINK_PATTERN).map((part, index) => {
    const href = APP_LINKS[part.toLowerCase()];
    return href ? (
      <a
        key={index}
        href={href}
        target="_blank"
        rel="noopener noreferrer"
        dir="ltr"
        onClick={(event) => event.stopPropagation()}
        onKeyDown={(event) => event.stopPropagation()}
        className="text-[#9cc8ff] underline decoration-[#9cc8ff]/40 underline-offset-2 hover:text-white hover:decoration-white transition"
      >
        {part}
      </a>
    ) : (
      <span key={index}>{part}</span>
    );
  });
}

export function PrepChecklistBanner({ lang }: { lang: LangMode }) {
  const [open, setOpen] = useState(false);
  const [checks, setChecks] = useState<Set<string>>(loadChecks);

  const toggle = (id: string) => {
    setChecks((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      saveChecks(next);
      return next;
    });
  };

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return;
      event.preventDefault();
      setOpen(false);
    };
    window.addEventListener('keydown', onKeyDown);
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      document.body.style.overflow = previousOverflow;
    };
  }, [open]);

  return (
    <>
      <section
        role="button"
        tabIndex={0}
        onClick={() => setOpen(true)}
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            setOpen(true);
          }
        }}
        aria-haspopup="dialog"
        aria-expanded={open}
        className="rounded-lg bg-[#d97736] hover:bg-[#e08343] transition cursor-pointer px-4 py-3.5 sm:px-5 space-y-2.5"
      >
        <div className="flex items-center gap-2.5 min-w-0">
          <ClipboardCheck className="h-4 w-4 text-white shrink-0" />
          <h2 className="text-sm font-semibold text-white">{t(lang, 'prepBannerTitle')}</h2>
          <span className="ms-auto hidden shrink-0 items-center gap-1.5 rounded-lg bg-white px-3 py-1.5 text-xs font-semibold text-[#b45309] sm:inline-flex">
            {t(lang, 'prepBannerCta')}
            <ChevronRight className="h-3.5 w-3.5 rtl:rotate-180" />
          </span>
        </div>

        <p className="text-xs leading-relaxed text-white/85">{t(lang, 'prepBannerBody')}</p>

        <div className="flex flex-wrap items-center justify-between gap-x-2 gap-y-1.5 text-xs text-white/90">
          <span className="inline-flex flex-wrap items-center gap-x-1.5 gap-y-1">
            <span className="text-white/80">{t(lang, 'prepCredit')}</span>
            <a
              href="https://aimme.dev/kaani-preparation-mv/"
              target="_blank"
              rel="noopener noreferrer"
              dir="ltr"
              onClick={(e) => e.stopPropagation()}
              onKeyDown={(e) => e.stopPropagation()}
              className="inline-flex items-center gap-1 rounded bg-black/20 px-2 py-0.5 font-semibold text-white underline decoration-white/70 underline-offset-2 hover:bg-black/30 transition"
            >
              aimme.dev
              <ExternalLink className="h-3 w-3" />
            </a>
          </span>
          <span dir="ltr" className="num rounded bg-black/20 px-2 py-0.5 font-semibold text-white/90">
            {checks.size}/{TOTAL_ITEMS}
          </span>
        </div>
      </section>

      {open && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4"
          onClick={(event) => {
            if (event.target === event.currentTarget) setOpen(false);
          }}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="prep-checklist-title"
            className="surface flex max-h-[88vh] w-full max-w-2xl flex-col overflow-hidden rounded-lg"
          >
            <div className="flex items-start justify-between gap-3 bg-[#0f1217] px-4 py-3">
              <div>
                <h2
                  id="prep-checklist-title"
                  className={`font-semibold text-[#f1f3f5] ${lang === 'dv' ? 'font-dv text-lg' : 'text-sm'}`}
                >
                  {t(lang, 'prepBannerTitle')}
                </h2>
                <p className="mt-0.5 text-[11px] text-[#7d8590]">
                  {CHECKLIST.map((group) => (lang === 'dv' ? group.h.dv : group.h.en)).join(' · ')}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setOpen(false)}
                aria-label={t(lang, 'close')}
                autoFocus
                className="rounded p-1 text-[#7d8590] hover:bg-[#1f242e] hover:text-white transition cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="space-y-6 overflow-y-auto p-4 sm:p-5">
              {CHECKLIST.map((group) => (
                <section key={group.k}>
                  <h3
                    className={`font-semibold text-[#eb9559] ${lang === 'dv' ? 'font-dv text-[16px]' : 'text-sm'}`}
                  >
                    {lang === 'dv' ? group.h.dv : group.h.en}
                  </h3>
                  <ul className="mt-1.5">
                    {group.i.map((item) => {
                      const id = `prep-${group.k}-${item.k}`;
                      const checked = checks.has(id);
                      return (
                        <li key={item.k}>
                          <label
                            htmlFor={id}
                            className="flex cursor-pointer items-start gap-3 rounded-md px-2 py-2 -mx-2 hover:bg-[#171b22] transition"
                          >
                            <input
                              id={id}
                              type="checkbox"
                              checked={checked}
                              onChange={() => toggle(id)}
                              className="mt-1 h-4 w-4 shrink-0 accent-[#d97736]"
                            />
                            <span
                              dir={lang === 'dv' ? 'rtl' : 'ltr'}
                              className={
                                lang === 'dv'
                                  ? `font-dv text-[15px] leading-relaxed ${checked ? 'text-[#7d8590]' : 'text-[#e6e9ee]'}`
                                  : `font-sans text-[13px] leading-relaxed ${checked ? 'text-[#7d8590]' : 'text-[#e6e9ee]'}`
                              }
                            >
                              {renderItemText(lang === 'dv' ? item.dv : item.en)}
                            </span>
                          </label>
                        </li>
                      );
                    })}
                  </ul>
                </section>
              ))}
            </div>

            <div className="flex justify-center bg-[#0f1217] px-4 py-2.5 text-xs">
              <span className="inline-flex flex-wrap items-center justify-center gap-x-1.5 gap-y-0.5 text-[#c9d1d9]">
                <span className="text-[#8b949e]">{t(lang, 'prepCredit')}</span>
                <a
                  href="https://aimme.dev/kaani-preparation-mv/"
                  target="_blank"
                  rel="noopener noreferrer"
                  dir="ltr"
                  className="inline-flex items-center gap-1 font-medium text-[#9cc8ff] underline decoration-[#9cc8ff]/40 underline-offset-2 hover:text-white hover:decoration-white transition"
                >
                  aimme.dev
                  <ExternalLink className="h-3 w-3" />
                </a>
              </span>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
