import { ValidationError } from "./errors.js";

export const USER_ROLES = ["viewer", "analyst", "admin"];
export const USER_STATUSES = ["active", "inactive"];
export const RECORD_TYPES = ["income", "expense"];

export function requireNonEmptyString(value, fieldName, { maxLength = 255, minLength = 1 } = {}) {
  if (typeof value !== "string") {
    throw new ValidationError(`${fieldName} must be a string.`);
  }

  const trimmed = value.trim();

  if (trimmed.length < minLength) {
    throw new ValidationError(`${fieldName} is required.`);
  }

  if (trimmed.length > maxLength) {
    throw new ValidationError(`${fieldName} must be at most ${maxLength} characters long.`);
  }

  return trimmed;
}

export function optionalString(value, fieldName, { maxLength = 1000, allowEmpty = true } = {}) {
  if (value === undefined || value === null) {
    return null;
  }

  if (typeof value !== "string") {
    throw new ValidationError(`${fieldName} must be a string.`);
  }

  const trimmed = value.trim();

  if (!allowEmpty && trimmed.length === 0) {
    throw new ValidationError(`${fieldName} cannot be empty.`);
  }

  if (trimmed.length > maxLength) {
    throw new ValidationError(`${fieldName} must be at most ${maxLength} characters long.`);
  }

  return trimmed;
}

export function normalizeEmail(value) {
  const email = requireNonEmptyString(value, "email", { maxLength: 320 }).toLowerCase();
  const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

  if (!emailPattern.test(email)) {
    throw new ValidationError("email must be a valid email address.");
  }

  return email;
}

export function ensureEnum(value, fieldName, allowedValues) {
  if (!allowedValues.includes(value)) {
    throw new ValidationError(`${fieldName} must be one of: ${allowedValues.join(", ")}.`);
  }

  return value;
}

export function ensureIsoDate(value, fieldName) {
  if (typeof value !== "string") {
    throw new ValidationError(`${fieldName} must be a date string in YYYY-MM-DD format.`);
  }

  const trimmed = value.trim();
  const isoDatePattern = /^\d{4}-\d{2}-\d{2}$/;

  if (!isoDatePattern.test(trimmed)) {
    throw new ValidationError(`${fieldName} must use YYYY-MM-DD format.`);
  }

  const date = new Date(`${trimmed}T00:00:00.000Z`);
  if (Number.isNaN(date.getTime())) {
    throw new ValidationError(`${fieldName} must be a valid calendar date.`);
  }

  if (date.toISOString().slice(0, 10) !== trimmed) {
    throw new ValidationError(`${fieldName} must be a valid calendar date.`);
  }

  return trimmed;
}

export function ensurePositiveAmount(value) {
  const numericValue = typeof value === "number" ? value : Number.parseFloat(value);

  if (!Number.isFinite(numericValue) || numericValue <= 0) {
    throw new ValidationError("amount must be a positive number.");
  }

  return Number(numericValue.toFixed(2));
}

export function ensurePassword(value) {
  const password = requireNonEmptyString(value, "password", { minLength: 8, maxLength: 128 });
  const strongEnough =
    /[A-Z]/.test(password) &&
    /[a-z]/.test(password) &&
    /[0-9]/.test(password) &&
    /[^A-Za-z0-9]/.test(password);

  if (!strongEnough) {
    throw new ValidationError(
      "password must include upper-case, lower-case, numeric, and special characters.",
    );
  }

  return password;
}

export function parsePagination(query) {
  const page = query.page ? Number.parseInt(query.page, 10) : 1;
  const pageSize = query.pageSize ? Number.parseInt(query.pageSize, 10) : 10;

  if (!Number.isInteger(page) || page < 1) {
    throw new ValidationError("page must be a positive integer.");
  }

  if (!Number.isInteger(pageSize) || pageSize < 1 || pageSize > 100) {
    throw new ValidationError("pageSize must be an integer between 1 and 100.");
  }

  return {
    page,
    pageSize,
    limit: pageSize,
    offset: (page - 1) * pageSize,
  };
}
