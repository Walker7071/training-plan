import { t } from '../i18n'
import { MUSCLE_NAMES } from '../components/body/bodyData'

/** Localized muscle name for a muscle code (English is the translation key). */
export const muscleName = (code: string): string => (MUSCLE_NAMES[code] ? t(MUSCLE_NAMES[code]) : code)
