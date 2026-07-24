export function usd(n: number, decimals = 0): string {
  return (
    "$" +
    n.toLocaleString("en-US", {
      minimumFractionDigits: decimals,
      maximumFractionDigits: decimals,
    })
  );
}

export function pct(n: number | null, decimals = 2): string {
  if (n === null || Number.isNaN(n)) return "—";
  return (
    n.toLocaleString("en-US", {
      minimumFractionDigits: decimals,
      maximumFractionDigits: decimals,
    }) + "%"
  );
}

export function signColor(n: number | null): string {
  if (n === null) return "text-slate-500";
  return n >= 0 ? "text-positive" : "text-negative";
}
