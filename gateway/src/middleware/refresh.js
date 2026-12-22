"""Refresh token middleware: verify refresh token from httpOnly cookie."""

import jwt from "jsonwebtoken";

export function refreshMiddleware(req, res, next) {
  const refreshToken = req.cookies.refresh_token;
  if (!refreshToken) {
    res.status(401).json({ error: "Missing refresh token cookie" });
    return;
  }

  try {
    const payload = jwt.verify(refreshToken, process.env.JWT_REFRESH_SECRET);
    req.user = { userId: payload.sub };
    req.refreshToken = refreshToken;
    next();
  } catch {
    res.status(401).json({ error: "Invalid or expired refresh token" });
  }
}