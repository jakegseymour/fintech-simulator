import type { CurrencyCode, Money } from '../engine/types.ts'

/**
 * Display helpers: pure string-in, string-out. They live outside the
 * components so the JSX reads as structure, not arithmetic.
 */

const SYMBOL: Partial<Record<CurrencyCode, string>> = {
  NGN: '₦',
  USD: '$',
  HKD: 'HK$',
  CNY: 'CN¥',
}

/** NGN is displayed whole — nobody quotes kobo in this corridor. */
const DECIMALS: Record<CurrencyCode, number> = {
  NGN: 0,
  USD: 2,
  USDT: 2,
  USDC: 2,
  HKD: 2,
  CNY: 2,
}

export function formatMoney(money: Money): string {
  const digits = DECIMALS[money.currency]
  const n = new Intl.NumberFormat('en-US', {
    minimumFractionDigits: digits,
    maximumFractionDigits: digits,
  }).format(money.amount)
  const symbol = SYMBOL[money.currency]
  // USDT and USDC are not ISO currencies and have no symbol; the code goes
  // after the number, the way desks quote them.
  return symbol ? `${symbol}${n}` : `${n} ${money.currency}`
}

function formatMinutes(minutes: number): string {
  if (minutes < 90) return `${Math.round(minutes)} min`
  if (minutes < 48 * 60) return `${Math.round(minutes / 60)} h`
  return `${Math.round(minutes / (24 * 60))} d`
}

export function formatMinutesRange(min: number, max: number): string {
  const lo = formatMinutes(min)
  const hi = formatMinutes(max)
  return lo === hi ? lo : `${lo} – ${hi}`
}

/** 327.46 bps → "3.27%". Trailing zeros trimmed: 180 → "1.8%". */
export function formatBps(bps: number): string {
  return `${parseFloat((bps / 100).toFixed(2))}%`
}
