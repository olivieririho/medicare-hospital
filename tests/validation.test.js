const test = require("node:test");
const assert = require("node:assert/strict");
const {
  ValidationError,
  text,
  date,
  positiveId,
  time,
  oneOf,
  email
} = require("../app/middleware/validation");

test("text values are trimmed, required, and length-limited", () => {
  assert.equal(text(" Alice ", "Name"), "Alice");
  assert.equal(text("", "Name", { optional: true }), null);
  assert.throws(() => text(" ", "Name"), ValidationError);
  assert.throws(() => text("long", "Name", { max: 3 }), /at most 3 characters/);
});

test("date validation rejects impossible dates and future dates when requested", () => {
  assert.equal(date("2000-02-29", "Birth date"), "2000-02-29");
  assert.throws(() => date("2025-02-29", "Birth date"), /valid date/);
  assert.throws(() => date("not-a-date", "Birth date"), /valid date/);
  assert.throws(() => date("2999-01-01", "Birth date", { notFuture: true }), /future/);
});

test("IDs, appointment times, enums, and email addresses are validated", () => {
  assert.equal(positiveId("12", "Patient"), 12);
  assert.throws(() => positiveId("0", "Patient"), /positive whole number/);
  assert.equal(time("09:30", "Time"), "09:30:00");
  assert.throws(() => time("25:61", "Time"), /valid time/);
  assert.equal(oneOf("Female", "Gender", ["Female", "Male"]), "Female");
  assert.throws(() => oneOf("Unknown", "Gender", ["Female", "Male"]), /must be one of/);
  assert.equal(email(" CLINIC@example.test "), "clinic@example.test");
  assert.throws(() => email("not-an-email"), /valid email/);
});
