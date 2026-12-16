import type { CSSProperties } from 'react'

/** Shared chart look (Recharts) consistent with the "Obsidian & Champagne" theme. */
export const CHART = {
  gold: '#d0a95a',
  goldSoft: '#ddc07c',
  coral: '#f0525a',
  sage: '#6fbf9b',
  grid: 'rgba(125,121,112,0.22)',
  axis: { fontSize: 11, fill: '#8b877e' },
  axisLine: { stroke: 'rgba(125,121,112,0.3)' },
} as const

export const tooltipStyle: { contentStyle: CSSProperties; labelStyle: CSSProperties; itemStyle: CSSProperties; cursor: { fill: string } } = {
  contentStyle: {
    background: 'rgba(19,19,23,0.96)',
    border: '1px solid rgba(255,255,255,0.1)',
    borderRadius: 12,
    fontSize: 12,
    color: '#f3f1ec',
    boxShadow: '0 12px 30px -10px rgba(0,0,0,0.6)',
  },
  labelStyle: { color: '#9d998f', marginBottom: 4 },
  itemStyle: { color: '#f3f1ec' },
  cursor: { fill: 'rgba(208,169,90,0.08)' },
}
