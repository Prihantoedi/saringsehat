"""Auth service: password hashing, token issue/verify, refresh rotation."""

import argon2 from "argon2";
import jwt from "jsonwebtoken";
import { v4 as uuidv4 } from "uuid";

export class AuthService {
  constructor(pgRepo) {
    this.pg = pgRepo;
  }

  async hashPassword(password) {
    return await argon2.hash(password);
  }

  async verifyPassword(password, hash) {
    try {
      return await argon2.verify(hash, password);
    } catch {
      return false;
    }
  }

  createAccessToken(userId) {
    const now = Math.floor(Date.now() / 1000);
    const ttl = parseInt(process.env.JWT_ACCESS_TTL_MINUTES || "15") * 60;
    return jwt.sign(
      { sub: userId, iat: now, exp: now + ttl, type: "access" },
      process.env.JWT_ACCESS_SECRET,
      { algorithm: "HS256" },
    );
  }

  createRefreshToken(userId) {
    const now = Math.floor(Date.now() / 1000);
    const ttlDays = parseInt(process.env.JWT_REFRESH_TTL_DAYS || "7");
    return jwt.sign(
      { sub: userId, iat: now, exp: now + ttlDays * 86400, type: "refresh" },
      process.env.JWT_REFRESH_SECRET,
      { algorithm: "HS256" },
    );
  }

  verifyAccessToken(token) {
    try {
      return jwt.verify(token, process.env.JWT_ACCESS_SECRET);
    } catch {
      return null;
    }
  }

  verifyRefreshToken(token) {
    try {
      return jwt.verify(token, process.env.JWT_REFRESH_SECRET);
    } catch {
      return null;
    }
  }

  async register(email, password) {
    const existing = await this.pg.getUserByEmail(email);
    if (existing) throw new Error("User already exists");

    const userId = uuidv4();
    const passwordHash = await this.hashPassword(password);
    await this.pg.createUser(userId, email, passwordHash);

    const accessToken = this.createAccessToken(userId);
    const refreshToken = this.createRefreshToken(userId);

    const tokenId = uuidv4();
    const expiresAt = new Date(Date.now() + parseInt(process.env.JWT_REFRESH_TTL_DAYS || "7") * 86400 * 1000);
    await this.pg.storeRefreshToken(tokenId, userId, refreshToken, expiresAt);

    return { userId, accessToken, refreshToken };
  }

  async login(email, password) {
    const user = await this.pg.getUserByEmail(email);
    if (!user || !(await this.verifyPassword(password, user.password_hash))) {
      throw new Error("Invalid credentials");
    }

    const userId = user.id;
    await this.pg.deleteRefreshTokensForUser(userId);

    const accessToken = this.createAccessToken(userId);
    const refreshToken = this.createRefreshToken(userId);

    const tokenId = uuidv4();
    const expiresAt = new Date(Date.now() + parseInt(process.env.JWT_REFRESH_TTL_DAYS || "7") * 86400 * 1000);
    await this.pg.storeRefreshToken(tokenId, userId, refreshToken, expiresAt);

    return { userId, accessToken, refreshToken };
  }

  async refresh(refreshToken) {
    const payload = this.verifyRefreshToken(refreshToken);
    if (!payload) throw new Error("Invalid or expired refresh token");

    const userId = payload.sub;
    const stored = await this.pg.getRefreshToken(refreshToken);
    if (!stored || stored.revoked_at) throw new Error("Refresh token revoked");

    await this.pg.revokeRefreshToken(refreshToken);

    const accessToken = this.createAccessToken(userId);
    const newRefreshToken = this.createRefreshToken(userId);

    const tokenId = uuidv4();
    const expiresAt = new Date(Date.now() + parseInt(process.env.JWT_REFRESH_TTL_DAYS || "7") * 86400 * 1000);
    await this.pg.storeRefreshToken(tokenId, userId, newRefreshToken, expiresAt);

    return { userId, accessToken, refreshToken: newRefreshToken };
  }

  async logout(refreshToken) {
    await this.pg.revokeRefreshToken(refreshToken);
  }
}