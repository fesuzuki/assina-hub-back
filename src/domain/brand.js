const { AppError } = require("./errors");

const KNOWN_BRANDS = ["spotify", "netflix", "disney", "figma", "youtube", "adguard", "adobe", "max"];
const ALL_BRAND_TYPES = [...KNOWN_BRANDS, "generic"];
const DEFAULT_SYMBOL = "creditcard.fill";
const DEFAULT_TINT_HEX = 0x6366f1;
const HEX_COLOR_REGEX = /^[0-9a-f]{1,6}$/i;

function parseTintHex(value) {
  let parsed = value;
  if (typeof parsed === "string") {
    const cleaned = parsed.trim().replace(/^(#|0x)/i, "");
    parsed = HEX_COLOR_REGEX.test(cleaned) ? Number.parseInt(cleaned, 16) : NaN;
  }
  if (typeof parsed !== "number" || !Number.isInteger(parsed) || parsed < 0 || parsed > 0xffffff) {
    throw new AppError(
      400,
      "Para brand.type = 'generic', tintHex deve ser um inteiro entre 0 e 16777215 (0xFFFFFF) ou uma string hexadecimal válida.",
      "INVALID_BRAND"
    );
  }
  return parsed;
}

function normalizeBrand(input) {
  if (typeof input === "string") {
    const type = input.trim().toLowerCase();
    if (KNOWN_BRANDS.includes(type)) return { type };
    throw new AppError(
      400,
      `Marca inválida: "${input}". Use uma das marcas conhecidas (${KNOWN_BRANDS.join(", ")}) ou o formato generic.`,
      "INVALID_BRAND"
    );
  }

  if (input && typeof input === "object" && !Array.isArray(input)) {
    const type = typeof input.type === "string" ? input.type.trim().toLowerCase() : "";
    if (KNOWN_BRANDS.includes(type)) return { type };

    if (type === "generic") {
      const symbol =
        typeof input.symbol === "string" && input.symbol.trim().length > 0
          ? input.symbol.trim()
          : DEFAULT_SYMBOL;
      return { type: "generic", symbol, tintHex: parseTintHex(input.tintHex) };
    }
  }

  throw new AppError(
    400,
    `Campo brand inválido. Use { type: "${KNOWN_BRANDS.join('" | "')}" } ou { type: "generic", symbol: "...", tintHex: 0xFFFFFF }.`,
    "INVALID_BRAND"
  );
}

function serializeBrand(brand) {
  if (!brand) {
    return { type: "generic", symbol: DEFAULT_SYMBOL, tintHex: DEFAULT_TINT_HEX };
  }
  if (brand.type === "generic") {
    return {
      type: "generic",
      symbol: brand.symbol || DEFAULT_SYMBOL,
      tintHex: typeof brand.tintHex === "number" ? brand.tintHex : DEFAULT_TINT_HEX,
    };
  }
  return { type: brand.type };
}

module.exports = {
  KNOWN_BRANDS,
  ALL_BRAND_TYPES,
  normalizeBrand,
  serializeBrand,
};
