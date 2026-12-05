function errorHandler(err, req, res, next) {
  const status = err.status ||
    (err.type === "entity.parse.failed" ? 400 :
      (["23505", "23503"].includes(err.code) ? 409 :
        (["23514", "22P02", "22007"].includes(err.code) ? 400 : 500)));
  const message = status === 500
    ? "Internal server error"
    : err.code === "23505"
      ? "A record with this unique value already exists"
      : err.code === "23503"
        ? "This record is linked to other data and cannot be changed or deleted"
        : err.type === "entity.parse.failed"
          ? "Request body must contain valid JSON"
          : err.message;
  console.error(JSON.stringify({
    level: status >= 500 ? "error" : "warning",
    event: "request_failed",
    method: req.method,
    path: req.path,
    status,
    message: err.message
  }));
  res.status(status).json({ error: message });
}

module.exports = errorHandler;
