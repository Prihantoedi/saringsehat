"""Validation middleware using Zod schemas."""

import { z } from "zod";

export function validate(schema) {
  return function (req, res, next) {
    try {
      const parsed = schema.parse(req.body);
      req.validated = parsed;
      next();
    } catch (e) {
      res.status(400).json({ error: "Validation error", details: e.message });
    }
  };
}