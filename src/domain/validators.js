const { AppError } = require("./errors");

const SUBSCRIPTION_CATEGORIES = ["entertainment", "productivity", "utilities", "other"];
const BILLING_CYCLES = ["monthly", "yearly"];
const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function roundCurrency(value) {
  return Math.round((value || 0) * 100) / 100;
}

function parsePositiveInt(value, { defaultValue = null, max = Infinity } = {}) {
  const parsed = Number.parseInt(value, 10);
  if (!Number.isFinite(parsed) || parsed <= 0) return defaultValue;
  return Math.min(parsed, max);
}

function normalizeEmail(email) {
  if (typeof email !== "string") {
    throw new AppError(400, "Informe um e-mail válido.", "INVALID_EMAIL");
  }
  const normalized = email.trim().toLowerCase();
  if (!EMAIL_REGEX.test(normalized)) {
    throw new AppError(400, "Formato de e-mail inválido.", "INVALID_EMAIL");
  }
  return normalized;
}

function validateNonEmptyString(value, fieldName, maxLength = 120) {
  if (typeof value !== "string" || value.trim().length === 0) {
    throw new AppError(400, `O campo "${fieldName}" é obrigatório.`, "VALIDATION_ERROR");
  }
  const trimmed = value.trim();
  if (trimmed.length > maxLength) {
    throw new AppError(
      400,
      `O campo "${fieldName}" deve ter no máximo ${maxLength} caracteres.`,
      "VALIDATION_ERROR"
    );
  }
  return trimmed;
}

function validateOptionalString(value, fieldName, maxLength = 100) {
  if (value === undefined) return undefined;
  if (value === null || value === "") return null;
  return validateNonEmptyString(value, fieldName, maxLength);
}

function validateAmount(value, fieldName = "price") {
  const numeric =
    typeof value === "string"
      ? value.trim() === ""
        ? NaN
        : Number(value)
      : value;

  if (typeof numeric !== "number" || !Number.isFinite(numeric) || numeric < 0) {
    throw new AppError(
      400,
      `O campo "${fieldName}" deve ser um número maior ou igual a zero.`,
      "VALIDATION_ERROR"
    );
  }
  return roundCurrency(numeric);
}

function validateDate(value, fieldName = "dueDate") {
  const parsed = value instanceof Date ? value : new Date(value);
  if (!value || Number.isNaN(parsed.getTime())) {
    throw new AppError(
      400,
      `O campo "${fieldName}" deve ser uma data ISO 8601 válida.`,
      "VALIDATION_ERROR"
    );
  }
  return parsed;
}

function validateCategory(value) {
  if (typeof value !== "string" || !SUBSCRIPTION_CATEGORIES.includes(value)) {
    throw new AppError(
      400,
      `Categoria inválida. Use: ${SUBSCRIPTION_CATEGORIES.join(", ")}.`,
      "VALIDATION_ERROR"
    );
  }
  return value;
}

function validateBillingCycle(value) {
  if (value === undefined || value === null) return "monthly";
  if (typeof value !== "string" || !BILLING_CYCLES.includes(value)) {
    throw new AppError(
      400,
      `Ciclo de cobrança inválido. Use: ${BILLING_CYCLES.join(", ")}.`,
      "VALIDATION_ERROR"
    );
  }
  return value;
}

function validateOptionalUrl(value, fieldName = "profilePhoto") {
  if (value === undefined) return undefined;
  if (value === null || value === "") return null;
  if (typeof value !== "string") {
    throw new AppError(400, `O campo "${fieldName}" deve ser uma URL válida.`, "VALIDATION_ERROR");
  }
  try {
    const parsed = new URL(value.trim());
    if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
      throw new Error("invalid protocol");
    }
    return parsed.toString();
  } catch {
    throw new AppError(
      400,
      `O campo "${fieldName}" deve ser uma URL HTTP/HTTPS válida.`,
      "VALIDATION_ERROR"
    );
  }
}

module.exports = {
  SUBSCRIPTION_CATEGORIES,
  BILLING_CYCLES,
  roundCurrency,
  parsePositiveInt,
  normalizeEmail,
  validateNonEmptyString,
  validateOptionalString,
  validateAmount,
  validateDate,
  validateCategory,
  validateBillingCycle,
  validateOptionalUrl,
};
