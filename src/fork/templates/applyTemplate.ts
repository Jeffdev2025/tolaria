import { isForkFeatureEnabled } from '../flags'
import { expandTemplateVariables } from './templateVariables'

/**
 * Template variables (fork feature #20): expansion pass applied on top of
 * upstream's static per-type templates at note creation. Behind the
 * `templateVariables` flag; a disabled flag returns the template untouched.
 */
export function forkApplyTemplateVariables(template: string | null, title: string | null): string | null {
  if (template === null || !isForkFeatureEnabled('templateVariables')) return template
  return expandTemplateVariables(template, { title: title ?? '', now: new Date() })
}
