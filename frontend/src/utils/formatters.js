const NUMBER_FORMATTER = new Intl.NumberFormat("en-KE", {
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

const INTEGER_FORMATTER = new Intl.NumberFormat("en-KE");

export function formatMoneyFromCents(amountCents, currency = "KES") {
  const safeCents = Number.isFinite(Number(amountCents)) ? Number(amountCents) : 0;
  return `${currency} ${NUMBER_FORMATTER.format(safeCents / 100)}`;
}

export function formatMoneyFromAmount(amount, currency = "KES") {
  const numeric = Number(amount);
  if (!Number.isFinite(numeric)) {
    return `${currency} 0.00`;
  }
  return `${currency} ${NUMBER_FORMATTER.format(numeric)}`;
}

export function formatCount(count) {
  const numeric = Number(count);
  return INTEGER_FORMATTER.format(Number.isFinite(numeric) ? numeric : 0);
}

export function formatPercentage(partCents, totalCents) {
  const total = Number(totalCents || 0);
  if (total <= 0) return "0%";
  const pct = (Number(partCents || 0) / total) * 100;
  if (pct > 0 && pct < 0.1) return "<0.1%";
  return `${pct.toFixed(pct >= 10 ? 0 : 1)}%`;
}

export function toYmdString(date) {
  if (!(date instanceof Date) || Number.isNaN(date.getTime())) return "";
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

export function formatYmdDisplay(ymd) {
  if (!ymd || typeof ymd !== "string") return "";
  const parts = ymd.split("-").map(Number);
  if (parts.length !== 3 || parts.some(Number.isNaN)) return ymd;
  const [year, month, day] = parts;
  const utcDate = new Date(Date.UTC(year, month - 1, day));
  return utcDate.toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
    timeZone: "UTC",
  });
}

export function formatPeriodRangeLabel(periodInfo) {
  if (!periodInfo?.fromDate) return "";
  if (!periodInfo.toDate || periodInfo.fromDate === periodInfo.toDate) {
    return formatYmdDisplay(periodInfo.fromDate);
  }
  return `${formatYmdDisplay(periodInfo.fromDate)} – ${formatYmdDisplay(periodInfo.toDate)}`;
}

export function formatNairobiTimestamp(isoString) {
  if (!isoString) return "—";
  const date = new Date(isoString);
  if (Number.isNaN(date.getTime())) return "—";

  return date.toLocaleString("en-KE", {
    timeZone: "Africa/Nairobi",
    month: "short",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  });
}

export function formatNairobiDateTimeParts(isoString) {
  if (!isoString) return { date: "—", time: "", full: "—" };
  const d = new Date(isoString);
  if (Number.isNaN(d.getTime())) return { date: "—", time: "", full: "—" };

  const date = d.toLocaleDateString("en-KE", {
    timeZone: "Africa/Nairobi",
    year: "numeric",
    month: "short",
    day: "2-digit",
  });
  const time = d.toLocaleTimeString("en-KE", {
    timeZone: "Africa/Nairobi",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hour12: false,
  });

  return {
    date,
    time,
    full: `${date}, ${time}`,
  };
}

export function isSha256Hash(value) {
  if (typeof value !== "string") return false;
  return /^[a-f0-9]{64}$/i.test(value.trim());
}

export function formatTransactionAmount(tx) {
  const currency = tx?.currency || "KES";
  if (Number.isSafeInteger(tx?.amountCents)) {
    return formatMoneyFromCents(tx.amountCents, currency);
  }
  return formatMoneyFromAmount(tx?.amount, currency);
}

export function formatCustomerName(customerName, fallback = "M-Pesa Payer") {
  if (!customerName || typeof customerName !== "object") return fallback;
  const parts = [
    customerName.firstName,
    customerName.middleName,
    customerName.lastName,
  ]
    .filter((v) => typeof v === "string" && v.trim())
    .map((v) => v.trim());

  return parts.length > 0 ? parts.join(" ") : fallback;
}
