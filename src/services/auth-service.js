import { randomBytes, randomUUID, scryptSync, timingSafeEqual } from "node:crypto";

import { UnauthorizedError } from "../utils/errors.js";
import { ensurePassword, normalizeEmail, requireNonEmptyString } from "../utils/validation.js";

export function hashPassword(password) {
  const validPassword = ensurePassword(password);
  const salt = randomBytes(16).toString("hex");
  const derivedKey = scryptSync(validPassword, salt, 64).toString("hex");
  return `${salt}:${derivedKey}`;
}

export function verifyPassword(password, passwordHash) {
  const [salt, storedKey] = passwordHash.split(":");
  const derivedKey = scryptSync(password, salt, 64);
  const storedKeyBuffer = Buffer.from(storedKey, "hex");

  return (
    storedKeyBuffer.length === derivedKey.length &&
    timingSafeEqual(storedKeyBuffer, derivedKey)
  );
}

function mapUser(row) {
  if (!row) {
    return null;
  }

  return {
    id: row.id,
    fullName: row.full_name,
    email: row.email,
    role: row.role,
    status: row.status,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

export function createAuthService({ db, config }) {
  const findUserByEmail = db.prepare("SELECT * FROM users WHERE email = ?");
  const findSessionWithUser = db.prepare(`
    SELECT
      s.id AS session_id,
      s.token,
      s.user_id,
      s.created_at AS session_created_at,
      s.expires_at,
      s.last_used_at,
      u.id,
      u.full_name,
      u.email,
      u.role,
      u.status,
      u.created_at,
      u.updated_at
    FROM sessions s
    INNER JOIN users u ON u.id = s.user_id
    WHERE s.token = ?
  `);
  const insertSession = db.prepare(`
    INSERT INTO sessions (id, user_id, token, created_at, expires_at, last_used_at)
    VALUES (?, ?, ?, ?, ?, ?)
  `);
  const updateSessionUsage = db.prepare(`
    UPDATE sessions
    SET last_used_at = ?
    WHERE token = ?
  `);
  const deleteSession = db.prepare("DELETE FROM sessions WHERE token = ?");

  return {
    login({ email, password }) {
      const normalizedEmail = normalizeEmail(email);
      const suppliedPassword = requireNonEmptyString(password, "password", {
        minLength: 1,
        maxLength: 128,
      });
      const user = findUserByEmail.get(normalizedEmail);

      if (!user || !verifyPassword(suppliedPassword, user.password_hash)) {
        throw new UnauthorizedError("Invalid email or password.");
      }

      if (user.status !== "active") {
        throw new UnauthorizedError("This account is inactive.");
      }

      const now = new Date();
      const expiresAt = new Date(now.getTime() + config.sessionTtlHours * 60 * 60 * 1000);
      const token = randomBytes(32).toString("hex");

      insertSession.run(
        randomUUID(),
        user.id,
        token,
        now.toISOString(),
        expiresAt.toISOString(),
        now.toISOString(),
      );

      return {
        token,
        expiresAt: expiresAt.toISOString(),
        user: mapUser(user),
      };
    },

    authenticateBearerToken(token) {
      if (!token) {
        throw new UnauthorizedError("A bearer token is required.");
      }

      const session = findSessionWithUser.get(token);
      if (!session) {
        throw new UnauthorizedError("The provided token is invalid.");
      }

      if (session.status !== "active") {
        deleteSession.run(token);
        throw new UnauthorizedError("This account is inactive.");
      }

      if (new Date(session.expires_at).getTime() <= Date.now()) {
        deleteSession.run(token);
        throw new UnauthorizedError("The provided token has expired.");
      }

      updateSessionUsage.run(new Date().toISOString(), token);

      return {
        token,
        sessionId: session.session_id,
        expiresAt: session.expires_at,
        user: mapUser(session),
      };
    },

    logout(token) {
      deleteSession.run(token);
    },
  };
}
