export function finiteFinancialValue(value: unknown): number | null {
  if (value === null || value === undefined || (typeof value === 'string' && value.trim() === '')) return null
  const number = typeof value === 'string' ? Number(value) : value
  return typeof number === 'number' && Number.isFinite(number) ? number : null
}

/** Reported balance-sheet NCI book proxy. Aliases denote one claim, not
 * additive claims; income attribution is never an equity balance. Missing is
 * the existing zero-adjustment assumption, not proof of zero economic NCI. */
export function reportedNoncontrollingInterest(balance?: Record<string, unknown>): number | null {
  if (!balance) return 0
  const values: number[] = []
  for (const key of ['NoncontrollingInterestBS', 'NoncontrollingInterest', 'MinorityInterest']) {
    const raw = balance[key]
    if (raw === undefined || raw === null || raw === '') continue
    const number = finiteFinancialValue(raw)
    if (number === null || number < 0) return null
    values.push(number)
  }
  if (values.some(value => value !== values[0])) return null
  return values[0] ?? 0
}

/** A balance-sheet identity is not a common-share valuation denominator.
 * Without explicit common equity, do not guess how temporary, preferred or
 * noncontrolling interests are included in the supplied total. */
export function applicableCommonEquity(balance?: Record<string, unknown>): number | null {
  if (!balance) return null
  const explicit = finiteFinancialValue(balance.CommonStockholdersEquity)
  if (explicit !== null) return explicit > 0 ? explicit : null
  const ambiguous = [
    'RedeemableEquity', 'TemporaryEquity', 'NoncontrollingInterestBS',
    'NoncontrollingInterest', 'MinorityInterest', 'PreferredStockValue',
    'PreferredStockCarryingValue',
  ].some(key => (finiteFinancialValue(balance[key]) ?? 0) !== 0)
  if (ambiguous) return null
  const equity = finiteFinancialValue(balance.TotalEquity ?? balance.StockholdersEquity ?? balance.StockholderEquity ?? balance.ShareholderEquity)
  return equity !== null && equity > 0 ? equity : null
}

export function reportedTotalDebt(balance?: Record<string, unknown>): number | null {
  if (!balance) return null
  const first = (...keys: string[]) => keys.map(key => finiteFinancialValue(balance[key])).find(value => value !== null) ?? null
  const total = first('TotalDebt', 'ShortLongTermDebtTotal', 'LongTermDebtAndCapitalLeaseObligationsIncludingCurrentMaturities')
  if (total !== null) return total >= 0 ? total : null
  const long = first('LongTermDebt', 'LongTermDebtNoncurrent', 'LongTermDebtAndCapitalLeaseObligations')
  const short = first('ShortTermDebt', 'LongTermDebtCurrent', 'CurrentPortionOfLongTermDebt', 'CurrentDebt', 'DebtCurrent', 'ShortTermBorrowings')
  if (long === null && short === null) return null
  if ((long ?? 0) < 0 || (short ?? 0) < 0) return null
  return (long ?? 0) + (short ?? 0)
}

/** Distinguish an absent disclosure from an explicit zero and invalid aliases. */
export function noncontrollingInterestBasis(balance?: Record<string, unknown>): 'reported-book-proxy' | 'unreported-zero-assumption' | 'unavailable' {
  if (reportedNoncontrollingInterest(balance) === null) return 'unavailable'
  return ['NoncontrollingInterestBS', 'NoncontrollingInterest', 'MinorityInterest'].some(key => balance?.[key] !== undefined && balance?.[key] !== null && balance?.[key] !== '')
    ? 'reported-book-proxy' : 'unreported-zero-assumption'
}
