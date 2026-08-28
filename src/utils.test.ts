import { describe, expect, it } from 'vitest'
import { cleanFilename, formatTime } from './utils'

describe('formatTime', () => {
  it('formats player timing consistently', () => {
    expect(formatTime(0)).toBe('0:00')
    expect(formatTime(65.9)).toBe('1:05')
    expect(formatTime(3601)).toBe('60:01')
  })

  it('handles invalid timing safely', () => {
    expect(formatTime(Number.NaN)).toBe('0:00')
    expect(formatTime(-4)).toBe('0:00')
  })
})

describe('cleanFilename', () => {
  it('turns a local filename into a readable fallback title', () => {
    expect(cleanFilename('late_night-drive.mp3')).toBe('late night drive')
  })
})

