// Money shown to members. Safe for client and server code.

export type Currency = "usd" | "cad";

export function parseCurrency(raw: unknown): Currency {
  return raw === "cad" ? "cad" : "usd";
}

/** "$39" / "CA$49" — whole dollars when the amount is whole. */
export function formatMoney(cents: number, currency: Currency | string): string {
  const amount = cents / 100;
  const whole = Number.isInteger(amount);
  const n = amount.toLocaleString("en-US", { minimumFractionDigits: whole ? 0 : 2, maximumFractionDigits: 2 });
  return currency === "cad" ? `CA$${n}` : `$${n}`;
}

const CANADIAN_ZONES = /^America\/(Toronto|Montreal|Vancouver|Edmonton|Winnipeg|Regina|Swift_Current|Halifax|Glace_Bay|Moncton|Goose_Bay|St_Johns|Whitehorse|Dawson|Dawson_Creek|Fort_Nelson|Creston|Yellowknife|Inuvik|Cambridge_Bay|Rankin_Inlet|Resolute|Iqaluit|Atikokan|Blanc-Sablon|Nipigon|Thunder_Bay|Rainy_River|Pangnirtung)$/;

/** Best guess at a member's currency: their country header, else their time zone. */
export function defaultCurrency(country?: string | null, timeZone?: string | null): Currency {
  if (country) return country.toUpperCase() === "CA" ? "cad" : "usd";
  return timeZone && CANADIAN_ZONES.test(timeZone) ? "cad" : "usd";
}
