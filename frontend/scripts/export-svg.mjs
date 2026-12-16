// Generates static SVG files of the figure from the data in bodyData.ts.
// Usage: node scripts/export-svg.mjs   (Node >= 22.6 with type-stripping support)
import { writeFileSync, mkdirSync } from 'node:fs'
import { MUSCLES, OUTLINE_HALF, HEAD, MIRROR, MUSCLE_NAMES } from '../src/components/body/bodyData.ts'

const BASE = '#cbd5e1'
const PRIMARY = '#ef4444'
const SECONDARY = '#fb923c'

function view(name, offsetX, values) {
  const parts = MUSCLES.filter((m) => m.view === name)
  const half = (inner) => `<g>${inner}</g><g transform="${MIRROR}">${inner}</g>`
  const outline = `<path d="${OUTLINE_HALF}" fill="#e2e8f0" stroke="#e2e8f0" stroke-width="0.6"/>`
  const head = `<ellipse cx="${HEAD.cx}" cy="${HEAD.cy}" rx="${HEAD.rx}" ry="${HEAD.ry}" fill="#e2e8f0"/>`
  const muscles = parts
    .map((m) => {
      const v = values[m.code]
      const fill = v === 1 ? PRIMARY : v === 0.5 ? SECONDARY : BASE
      const paths = m.paths.map((d) => `<path d="${d}" fill="${fill}" stroke="#fff" stroke-width="0.8" stroke-linejoin="round"/>`).join('')
      return `<g id="${m.code}-${name}"><title>${MUSCLE_NAMES[m.code]}</title>${half(paths)}</g>`
    })
    .join('\n    ')
  return `<g transform="translate(${offsetX} 20)">\n    ${half(outline)}${head}\n    ${muscles}\n  </g>`
}

function svg(values) {
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 420 470" width="420" height="470" role="img" aria-label="Human body model">
  <rect width="420" height="470" fill="#ffffff"/>
  ${view('front', 5, values)}
  ${view('back', 215, values)}
  <text x="105" y="462" text-anchor="middle" font-family="sans-serif" font-size="12" fill="#64748b">FRONT</text>
  <text x="315" y="462" text-anchor="middle" font-family="sans-serif" font-size="12" fill="#64748b">BACK</text>
</svg>
`
}

mkdirSync('../docs', { recursive: true })
mkdirSync('public', { recursive: true })
const neutral = svg({})
const demo = svg({ chest: 1, triceps: 0.5, 'deltoid-anterior': 0.5, abs: 0.5, lats: 1, biceps: 0.5, quadriceps: 1, glutes: 0.5 })
writeFileSync('../docs/human-body.svg', neutral)
writeFileSync('../docs/human-body-demo.svg', demo)
writeFileSync('public/human-body.svg', neutral)
console.log('Saved docs/human-body.svg, docs/human-body-demo.svg, public/human-body.svg')
