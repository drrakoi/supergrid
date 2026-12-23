function cached<T>(create: (key: string) => T) {
  const entries = new Map<string, T>();
  return (key: string) => {
    let formatter = entries.get(key);
    if (!formatter) {
      formatter = create(key);
      if (entries.size >= 32) entries.delete(entries.keys().next().value!);
      entries.set(key, formatter);
    }
    return formatter;
  };
}

export function createFormatters(locale = "en-GB", currency = "USD") {
  try {
    Intl.getCanonicalLocales(locale);
  } catch {
    locale = "en-GB";
  }
  const numbers = cached((key) => {
    const [type, code] = key.split("/");
    return new Intl.NumberFormat(locale, {
      style: type === "percentage" ? "percent" : code ? "currency" : "decimal",
      currency: code,
      minimumFractionDigits: type === "decimal" ? 2 : undefined,
      // The same number of digits in every row keeps the points in line.
      maximumFractionDigits: type === "decimal" ? 2 : undefined,
    });
  });
  const dates = cached((key) => {
    const [type, zone] = key.split("/");
    const options: Intl.DateTimeFormatOptions =
      type === "time"
        ? { timeStyle: "medium" }
        : type === "datetime"
          ? {
              year: "numeric",
              month: "numeric",
              day: "numeric",
              hour: "numeric",
              minute: "2-digit",
              second: "2-digit",
            }
          : type === "MMM" || type === "MMMM"
            ? { month: type === "MMM" ? "short" : "long" }
            : { day: "2-digit", month: "short", year: "numeric" };
    return new Intl.DateTimeFormat(locale, { ...options, timeZone: zone });
  });
  let relative: Intl.RelativeTimeFormat | undefined;

  return {
    number(
      value: unknown,
      type: "currency" | "decimal" | "percentage" | "number",
      code = currency,
    ) {
      const n = typeof value === "bigint" ? value : Number(value);
      if (typeof n === "number" && !Number.isFinite(n)) return String(value);
      if (type === "currency" && !/^[a-z]{3}$/i.test(code))
        return String(value);
      return numbers(
        type === "currency" ? "currency/" + code.toUpperCase() : type,
      ).format(n);
    },
    date(
      value: unknown,
      type: "date" | "datetime" | "time" | "relative",
      pattern?: string,
    ) {
      const utc =
        typeof value === "string" && /^\d{4}-\d{2}-\d{2}$/.test(value);
      const d =
        value instanceof Date
          ? value
          : new Date(typeof value === "number" ? value : String(value));
      if (Number.isNaN(+d) || (utc && d.toISOString().slice(0, 10) !== value))
        return String(value);
      if (type === "relative") {
        relative ??= new Intl.RelativeTimeFormat(locale, { numeric: "auto" });
        return relative.format(Math.round((+d - Date.now()) / 86400000), "day");
      }
      const zone = utc ? "/UTC" : "";
      if (!pattern) return dates(type + zone).format(d);
      const pad = (n: number) => String(n).padStart(2, "0");

      return pattern.replace(/yyyy|MMMM|MMM|MM|dd|HH|mm|ss/g, (token) => {
        switch (token) {
          case "yyyy":
            return String(utc ? d.getUTCFullYear() : d.getFullYear()).padStart(
              4,
              "0",
            );
          case "MMMM":
          case "MMM":
            return dates(token + zone).format(d);
          case "MM":
            return pad((utc ? d.getUTCMonth() : d.getMonth()) + 1);
          case "dd":
            return pad(utc ? d.getUTCDate() : d.getDate());
          case "HH":
            return pad(utc ? d.getUTCHours() : d.getHours());
          case "mm":
            return pad(utc ? d.getUTCMinutes() : d.getMinutes());
          default:
            return pad(utc ? d.getUTCSeconds() : d.getSeconds());
        }
      });
    },
  };
}
