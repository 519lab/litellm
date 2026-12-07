import { formatNumberWithCommas } from "@/utils/dataUtils";

export const formatUsdAmount = (value: number, decimals?: number): string => {
  const places = decimals ?? (Number.isInteger(value) ? 0 : 2);
  if (value > 0 && value < 10 ** -places) {
    return `$${value.toLocaleString("en-US", { maximumSignificantDigits: 2 })}`;
  }
  return `$${formatNumberWithCommas(value, places)}`;
};
