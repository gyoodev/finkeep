export function cashRunway(cash: number, expenses: number, income: number, shock: number, months: number) {
  const available = cash - shock;
  const burn = expenses - income;
  const coverage = available <= 0 ? 0 : burn > 0 ? available / burn : Infinity;
  const gap = Math.max(0, Math.max(0, burn) * months - available);
  return { available, burn, coverage, gap, balance: (n: number) => available - burn * n };
}

/** Effective annual rates with contributions at the end of each month. */
export function growthProjection(initial: number, monthly: number, rate: number, inflation: number, years: number) {
  const factor = (1 + rate / 100) ** (1 / 12);
  let balance = initial;
  return Array.from({ length: years }, (_, i) => {
    const year = i + 1;
    for (let month = 0; month < 12; month++) balance = balance * factor + monthly;
    const invested = initial + monthly * 12 * year;
    return { year, balance, invested, gain: balance - invested, real: balance / (1 + inflation / 100) ** year };
  });
}
