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
    'fork.feature.graphView': 'Graph View',
    'fork.feature.globalTasks': 'Global Tasks',
    'fork.flags.enable': 'Enable {feature} (Fork)',
    'fork.flags.disable': 'Disable {feature} (Fork)',
    'fork.graph.open': 'Open Graph View',
    'fork.graph.title': 'Graph View',
    'fork.graph.filterPlaceholder': 'Filter by title or type…',
    'fork.graph.stats': '{notes} notes · {links} links',
    'fork.tasks.open': 'Open Global Tasks',
    'fork.tasks.title': 'Global Tasks',
    'fork.tasks.overdue': 'Overdue',
    'fork.tasks.today': 'Today',
    'fork.tasks.upcoming': 'Upcoming',
    'fork.tasks.noDue': 'No due date',
    'fork.tasks.empty': 'No open tasks in this vault.',
    'fork.tasks.loading': 'Scanning vault…',
    'fork.similar.open': 'Show Similar Notes',
    'fork.similar.title': 'Similar Notes',
    'fork.similar.empty': 'No similar notes found.',
    'fork.audit.open': 'Audit Vault',
    'fork.audit.title': 'Vault Audit',
    'fork.audit.duplicates': 'Near-duplicate notes',
    'fork.audit.broken': 'Broken wikilinks',
    'fork.audit.clean': 'No duplicates or broken links — vault is clean.',
    'fork.feature.similarNotes': 'Similar Notes',
    'fork.feature.vaultAudit': 'Vault Audit',
  },
  'fr-FR': {
    'fork.dailyNotes.today': "Note du jour",
    'fork.dailyNotes.previous': 'Note quotidienne précédente',
    'fork.dailyNotes.next': 'Note quotidienne suivante',
    'fork.feature.dailyNotes': 'Notes quotidiennes',
    'fork.feature.graphView': 'Vue graphe',
    'fork.feature.globalTasks': 'Tâches globales',
    'fork.flags.enable': 'Activer {feature} (Fork)',
    'fork.flags.disable': 'Désactiver {feature} (Fork)',
    'fork.graph.open': 'Ouvrir la vue graphe',
    'fork.graph.title': 'Vue graphe',
    'fork.graph.filterPlaceholder': 'Filtrer par titre ou type…',
    'fork.graph.stats': '{notes} notes · {links} liens',
    'fork.tasks.open': 'Ouvrir les tâches globales',
    'fork.tasks.title': 'Tâches globales',
    'fork.tasks.overdue': 'En retard',
    'fork.tasks.today': "Aujourd'hui",
    'fork.tasks.upcoming': 'À venir',
    'fork.tasks.noDue': 'Sans échéance',
    'fork.tasks.empty': 'Aucune tâche ouverte dans ce vault.',
    'fork.tasks.loading': 'Analyse du vault…',
    'fork.similar.open': 'Afficher les notes similaires',
    'fork.similar.title': 'Notes similaires',
    'fork.similar.empty': 'Aucune note similaire trouvée.',
    'fork.audit.open': 'Auditer le vault',
    'fork.audit.title': 'Audit du vault',
    'fork.audit.duplicates': 'Notes quasi identiques',
    'fork.audit.broken': 'Wikilinks cassés',
    'fork.audit.clean': 'Aucun doublon ni lien cassé — vault sain.',
    'fork.feature.similarNotes': 'Notes similaires',
    'fork.feature.vaultAudit': 'Audit du vault',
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
