/**
 * Dane geometryczne sylwetki człowieka (widok z przodu i z tyłu).
 *
 * Wszystkie ścieżki opisują WYŁĄCZNIE prawą połowę ciała (x ≥ 100 w układzie 200×440);
 * lewa połowa powstaje przez odbicie lustrzane (MIRROR). Dzięki temu każdy mięsień jest
 * zdefiniowany raz, a model pozostaje idealnie symetryczny.
 *
 * `code` mięśnia jest identyczny z kolumną `muscles.code` w bazie danych (migracja V2),
 * więc backend i SVG łączy jeden, wspólny słownik.
 *
 * Plik używa tylko składni TypeScript możliwej do usunięcia (bez enum), aby skrypt
 * `scripts/export-svg.mjs` mógł go zaimportować bezpośrednio w Node.
 */

export type BodyView = 'front' | 'back'

export interface MuscleShape {
  code: string
  view: BodyView
  /** ścieżki SVG prawej połowy ciała */
  paths: string[]
}

export const VIEWBOX = '0 0 200 440'
/** Transformacja odbijająca prawą połowę na lewą (oś symetrii x = 100). */
export const MIRROR = 'matrix(-1 0 0 1 200 0)'

export const HEAD = { cx: 100, cy: 30, rx: 17, ry: 22 }

/** Zarys sylwetki – prawa połowa (głowa rysowana osobno). */
export const OUTLINE_HALF =
  'M100 52 L109 52 L110 66 C122 72 138 76 147 84 C156 84 162 92 162 102 ' +
  'C163 120 161 140 160 154 C161 175 160 195 158 208 C160 215 162 225 160 238 ' +
  'C158 242 152 242 150 238 C148 228 148 216 147 208 C146 190 144 172 142 156 ' +
  'C141 140 141 126 141 112 C139 122 134 134 131 150 C129 162 127 172 128 184 ' +
  'C131 192 135 202 136 210 C139 232 137 270 134 300 C134 310 134 316 133 324 ' +
  'C133 345 130 365 127 385 C126 395 126 405 127 416 C129 424 132 428 132 433 ' +
  'L108 433 C108 428 108 425 108 416 C108 404 108 390 107 380 C105 360 106 340 107 322 ' +
  'C108 312 108 306 108 296 C105 270 103 240 101 218 L100 214 Z'

/** Rzędy mięśnia prostego brzucha („kaloryfer”) generowane programowo. */
const absRows = [126, 139, 152, 165].map(
  (y) =>
    `M101.5 ${y} C104 ${y - 0.8} 107 ${y - 0.8} 109 ${y + 1} L109 ${y + 11} ` +
    `C107 ${y + 11.8} 104 ${y + 11.8} 101.5 ${y + 11} Z`,
)

const DELT_INNER =
  'M144 91 C147 89 150 88 152 88 C151.5 92 151 98 151 106 C151 112 153 118 156 122 C150 118 146 112 143 106 C141 100 142 95 144 91 Z'
const DELT_LATERAL =
  'M152 88 C156 88 160 93 161 100 C161.5 108 159 115 156 122 C153 118 151 112 151 106 C151 98 151.5 92 152 88 Z'
const FOREARM =
  'M145 156 C150 157 157 157 159 156 C160 170 158 190 156 206 C153 207 150 207 148 206 C146 190 144 172 145 156 Z'

export const MUSCLES: MuscleShape[] = [
  // ───────────── PRZÓD ─────────────
  { code: 'neck', view: 'front', paths: ['M108.5 52 C110 60 108 68 102 76 C101.5 70 103 60 104 54 Z'] },
  {
    code: 'trapezius',
    view: 'front',
    paths: ['M108 62 C112 68 122 72 130 76 C138 79 143 84 146 90 C140 86 132 84 124 82 C116 80 110 74 107 67 Z'],
  },
  {
    code: 'chest',
    view: 'front',
    paths: ['M102 85 C116 82 132 85 144 93 C142 104 138 112 130 118 C120 124 110 124 102 122 Z'],
  },
  { code: 'deltoid-anterior', view: 'front', paths: [DELT_INNER] },
  { code: 'deltoid-lateral', view: 'front', paths: [DELT_LATERAL] },
  {
    code: 'serratus-anterior',
    view: 'front',
    paths: ['M131 119 C134 116 138 114 140 113 C139 123 137 132 134 138 C132 132 130 125 131 119 Z'],
  },
  {
    code: 'biceps',
    view: 'front',
    paths: ['M146 124 C151 125 157 127 159 131 C160 139 159 146 157 152 C152 153 148 152 145 150 C143 142 144 132 146 124 Z'],
  },
  { code: 'forearms', view: 'front', paths: [FOREARM] },
  { code: 'abs', view: 'front', paths: absRows },
  {
    code: 'obliques',
    view: 'front',
    paths: ['M111 128 C118 131 125 131 130 130 C131 140 129 156 127 172 C121 177 115 180 110 180 C112 162 112 144 111 128 Z'],
  },
  {
    code: 'hip-flexors',
    view: 'front',
    paths: ['M102 182 C110 184 118 186 128 192 C130 198 130 204 128 207 C120 205 112 207 104 213 C103 202 102 192 102 182 Z'],
  },
  {
    code: 'adductors',
    view: 'front',
    paths: ['M101.5 215 C104 214 107 212 110 210 C111 230 110 250 108 266 C105 262 102.5 240 101.5 215 Z'],
  },
  {
    code: 'quadriceps',
    view: 'front',
    paths: [
      'M121 208 C128 206 134 208 137 212 C139 235 135 275 131 302 C127 304 124 304 121 303 C123 270 123 235 121 208 Z',
      'M112 209 C116 207 119 207 120 208 C122 235 122 270 120 302 C116 303 113 303 111 302 C112 270 113 235 112 209 Z',
      'M111.5 232 C111.5 255 111 280 110 301 C107.5 304 105 303 104.5 298 C105 285 107 270 108 262 C109 252 110.5 242 111.5 232 Z',
    ],
  },
  {
    code: 'tibialis-anterior',
    view: 'front',
    paths: ['M112 326 C116 324 120 324 122 326 C123 345 122 365 120 384 C117 385 115 385 113 384 C112 365 111 345 112 326 Z'],
  },
  {
    code: 'calves',
    view: 'front',
    paths: ['M122.5 328 C127 330 130 336 130 345 C130 358 127 372 124 384 C122 385 121 385 120.5 384 C122 365 123 345 122.5 328 Z'],
  },

  // ───────────── TYŁ ─────────────
  {
    code: 'neck',
    view: 'back',
    paths: ['M100.5 54 C104 52 107 52 108.5 54 C110 58 110 62 109.5 65 C106 67 103 67 100.5 67 Z'],
  },
  {
    code: 'trapezius',
    view: 'back',
    paths: [
      'M100.5 68 C108 69 122 72 138 77 C144 80 147 86 146 90 C138 92 128 96 118 100 C112 96 106 92 101 88 Z',
      'M101 124 C105 126 110 128 113 130 C110 140 105 150 101 158 Z',
    ],
  },
  {
    code: 'rhomboids',
    view: 'back',
    paths: ['M102 92 C108 96 114 100 118 102 C118 112 116 120 113 126 C109 124 105 122 102 120 Z'],
  },
  { code: 'deltoid-posterior', view: 'back', paths: [DELT_INNER] },
  { code: 'deltoid-lateral', view: 'back', paths: [DELT_LATERAL] },
  {
    code: 'lats',
    view: 'back',
    paths: ['M121 108 C128 111 136 111 142 111 C140 126 134 142 126 156 C120 164 112 170 106 174 C109 160 113 148 116 136 C118 126 120 116 121 108 Z'],
  },
  {
    code: 'lower-back',
    view: 'back',
    paths: ['M101.5 160 C104 156 107 150 110 146 C111 158 110 168 108 176 C106 184 104 190 101.5 194 Z'],
  },
  {
    code: 'triceps',
    view: 'back',
    paths: ['M144 124 C150 126 158 128 160 132 C161 140 160 146 158 152 C152 153 148 152 145 150 C143 142 143 132 144 124 Z'],
  },
  { code: 'forearms', view: 'back', paths: [FOREARM] },
  {
    code: 'glutes',
    view: 'back',
    paths: ['M101 194 C112 188 126 190 134 200 C137 212 134 226 126 232 C116 236 106 232 101 226 Z'],
  },
  {
    code: 'hamstrings',
    view: 'back',
    paths: [
      'M120.5 239 C126 240 131 239 135.5 236 C137 255 135 280 131 302 C127 305 123 305 120 303 C121 280 121 260 120.5 239 Z',
      'M103 238 C108 239.5 114 240 119.5 239 C120 262 120 285 119.5 303 C116 305 112 305 110 303 C106 282 104 258 103 238 Z',
    ],
  },
  {
    code: 'calves',
    view: 'back',
    paths: [
      'M108 322 C114 320 119 322 120 326 C121 345 120 360 117 376 C114 380 111 380 109 376 C108 360 107 340 108 322 Z',
      'M121 326 C126 324 131 328 131 336 C131 352 128 366 125 378 C123 380 121 380 120.5 378 C121.5 360 121.5 340 121 326 Z',
      'M112 381 C116 381 124 381 127 381 C126 392 124 400 122 408 C118 410 114 410 111 408 C110 400 110 390 112 381 Z',
    ],
  },
]

/** Polskie nazwy – używane do podpowiedzi przy najechaniu i w legendzie. */
export const MUSCLE_NAMES: Record<string, string> = {
  neck: 'Szyja',
  trapezius: 'Mięsień czworoboczny (kaptury)',
  'deltoid-anterior': 'Barki – przód',
  'deltoid-lateral': 'Barki – bok',
  'deltoid-posterior': 'Barki – tył',
  chest: 'Klatka piersiowa',
  'serratus-anterior': 'Zębaty przedni',
  lats: 'Najszerszy grzbietu',
  rhomboids: 'Równoległoboczne',
  biceps: 'Biceps',
  triceps: 'Triceps',
  forearms: 'Przedramiona',
  abs: 'Mięśnie brzucha',
  obliques: 'Mięśnie skośne',
  'lower-back': 'Dolny odcinek grzbietu',
  'hip-flexors': 'Zginacze bioder',
  glutes: 'Pośladki',
  quadriceps: 'Czworogłowy uda',
  hamstrings: 'Dwugłowy uda',
  adductors: 'Przywodziciele',
  calves: 'Łydki',
  'tibialis-anterior': 'Piszczelowy przedni',
}

/** Widok, w którym mięsień jest najlepiej widoczny (do automatycznego przełączania przód/tył). */
export function primaryViewOf(code: string): BodyView {
  const views = new Set(MUSCLES.filter((m) => m.code === code).map((m) => m.view))
  return views.has('front') ? 'front' : 'back'
}

export function viewsOf(code: string): BodyView[] {
  return [...new Set(MUSCLES.filter((m) => m.code === code).map((m) => m.view))]
}
