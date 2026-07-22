import { DEFAULT_APP_LOCALE, type AppLocale } from '../lib/i18n'

/**
 * Fork-owned UI copy.
 *
 * Upstream copy lives in `src/lib/locales/*.json` and is machine-translated by
 * `pnpm l10n:translate`. The fork keeps its strings here instead so merges never
 * conflict on those files. Locales without an entry fall back to English.
 *
 * ponytail: en + fr only. Wire `src/fork/locales.ts` into lara.yaml when the
 * fork needs the other 17 locales.
 */
const FORK_STRINGS = {
  en: {
    'fork.dailyNotes.today': "Today's Note",
    'fork.dailyNotes.previous': 'Previous Daily Note',
    'fork.dailyNotes.next': 'Next Daily Note',
    'fork.feature.dailyNotes': 'Daily Notes',
    'fork.flags.enable': 'Enable {feature} (Fork)',
    'fork.flags.disable': 'Disable {feature} (Fork)',
  },
  'fr-FR': {
    'fork.dailyNotes.today': "Note du jour",
    'fork.dailyNotes.previous': 'Note quotidienne précédente',
    'fork.dailyNotes.next': 'Note quotidienne suivante',
    'fork.feature.dailyNotes': 'Notes quotidiennes',
    'fork.flags.enable': 'Activer {feature} (Fork)',
    'fork.flags.disable': 'Désactiver {feature} (Fork)',
  },
} as const

export type ForkTranslationKey = keyof typeof FORK_STRINGS['en']

type ForkTranslationValues = Record<string, string>

function interpolate(template: string, values: ForkTranslationValues | undefined): string {
  if (!values) return template
  return template.replace(/\{(\w+)\}/g, (match, key: string) =>
    (Reflect.get(values, key) as string | undefined) ?? match)
}

/** Translator for fork copy; unknown locales fall back to English. */
export function createForkTranslator(locale: AppLocale = DEFAULT_APP_LOCALE) {
  const catalog = Reflect.get(FORK_STRINGS, locale) as Record<ForkTranslationKey, string> | undefined
  return (key: ForkTranslationKey, values?: ForkTranslationValues): string => {
    const localized = catalog ? (Reflect.get(catalog, key) as string | undefined) : undefined
    return interpolate(localized ?? (Reflect.get(FORK_STRINGS.en, key) as string), values)
  }
}
