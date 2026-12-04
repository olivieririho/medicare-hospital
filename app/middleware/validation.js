class ValidationError extends Error {
  constructor(message) {
    super(message);
    this.name = "ValidationError";
    this.status = 400;
  }
}

function text(value, label, { optional = false, max = 160 } = {}) {
  if (value === undefined || value === null || value === "") {
    if (optional) return null;
    throw new ValidationError(`${label} is required`);
  }
  if (typeof value !== "string") {
    throw new ValidationError(`${label} must be text`);
  }
  const result = value.trim();
  if (!result && optional) return null;
  if (!result) throw new ValidationError(`${label} is required`);
  if (result.length > max) throw new ValidationError(`${label} must be at most ${max} characters`);
  return result;
}

function date(value, label, { optional = false, notFuture = false } = {}) {
  if ((value === undefined || value === null || value === "") && optional) return null;
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    throw new ValidationError(`${label} must be a valid date`);
  }
  const [year, month, day] = value.split("-").map(Number);
  const parsed = new Date(Date.UTC(year, month - 1, day));
  if (
    parsed.getUTCFullYear() !== year ||
    parsed.getUTCMonth() !== month - 1 ||
    parsed.getUTCDate() !== day
  ) {
    throw new ValidationError(`${label} must be a valid date`);
  }
  const normalized = parsed.toISOString().slice(0, 10);
  if (notFuture && normalized > new Date().toISOString().slice(0, 10)) {
    throw new ValidationError(`${label} cannot be in the future`);
  }
  return normalized;
}

function positiveId(value, label) {
  const parsed = Number(value);
  if (!Number.isSafeInteger(parsed) || parsed < 1) {
    throw new ValidationError(`${label} must be a positive whole number`);
  }
  return parsed;
}

function time(value, label) {
  if (typeof value !== "string" || !/^(?:[01]\d|2[0-3]):[0-5]\d(?::[0-5]\d)?$/.test(value)) {
    throw new ValidationError(`${label} must be a valid time`);
  }
  return value.length === 5 ? `${value}:00` : value;
}

function oneOf(value, label, allowed) {
  if (!allowed.includes(value)) {
    throw new ValidationError(`${label} must be one of: ${allowed.join(", ")}`);
  }
  return value;
}

function email(value) {
  const normalized = text(value, "Email", { max: 160 }).toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalized)) {
    throw new ValidationError("Email must be a valid email address");
  }
  return normalized;
}

module.exports = { ValidationError, text, date, positiveId, time, oneOf, email };
