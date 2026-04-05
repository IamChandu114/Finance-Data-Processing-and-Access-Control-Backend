import { randomUUID } from "node:crypto";

import { hashPassword } from "./auth-service.js";
import { ConflictError, NotFoundError, ValidationError } from "../utils/errors.js";
import {
  ensureEnum,
  ensurePassword,
  normalizeEmail,
  optionalString,
  requireNonEmptyString,
  USER_ROLES,
  USER_STATUSES,
} from "../utils/validation.js";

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

function validateCreateUser(input) {
  return {
    fullName: requireNonEmptyString(input.fullName, "fullName", { maxLength: 120 }),
    email: normalizeEmail(input.email),
    password: ensurePassword(input.password),
    role: ensureEnum(input.role, "role", USER_ROLES),
    status: input.status ? ensureEnum(input.status, "status", USER_STATUSES) : "active",
  };
}

function validateUpdateUser(input) {
  const updates = {};

  if (Object.keys(input).length === 0) {
    throw new ValidationError("At least one field must be provided for update.");
  }

  if (input.fullName !== undefined) {
    updates.fullName = requireNonEmptyString(input.fullName, "fullName", { maxLength: 120 });
  }

  if (input.email !== undefined) {
    updates.email = normalizeEmail(input.email);
  }

  if (input.password !== undefined) {
    updates.password = ensurePassword(input.password);
  }

  if (input.role !== undefined) {
    updates.role = ensureEnum(input.role, "role", USER_ROLES);
  }

  if (input.status !== undefined) {
    updates.status = ensureEnum(input.status, "status", USER_STATUSES);
  }

  if (Object.keys(updates).length === 0) {
    throw new ValidationError("No supported user fields were provided.");
  }

  return updates;
}

export function createUserService({ db }) {
  const listUsersStatement = db.prepare(`
    SELECT id, full_name, email, role, status, created_at, updated_at
    FROM users
    ORDER BY created_at DESC
  `);
  const findUserByIdStatement = db.prepare(`
    SELECT id, full_name, email, role, status, created_at, updated_at
    FROM users
    WHERE id = ?
  `);
  const findUserByEmailStatement = db.prepare("SELECT id FROM users WHERE email = ?");
  const findRawUserByIdStatement = db.prepare("SELECT * FROM users WHERE id = ?");
  const countActiveAdminsStatement = db.prepare(`
    SELECT COUNT(*) AS count
    FROM users
    WHERE role = 'admin' AND status = 'active'
  `);
  const insertUserStatement = db.prepare(`
    INSERT INTO users (id, full_name, email, password_hash, role, status, created_at, updated_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?)
  `);
  const updateUserStatement = db.prepare(`
    UPDATE users
    SET full_name = ?, email = ?, password_hash = ?, role = ?, status = ?, updated_at = ?
    WHERE id = ?
  `);
  const deleteUserSessionsStatement = db.prepare("DELETE FROM sessions WHERE user_id = ?");

  function ensureUserExists(id) {
    const existing = findRawUserByIdStatement.get(id);
    if (!existing) {
      throw new NotFoundError("User not found.");
    }

    return existing;
  }

  function ensureEmailUnique(email, currentUserId = null) {
    const existing = findUserByEmailStatement.get(email);
    if (existing && existing.id !== currentUserId) {
      throw new ConflictError("A user with this email already exists.");
    }
  }

  function ensureAtLeastOneActiveAdmin(nextUser, currentUser) {
    const isDemotingOrDeactivatingAdmin =
      currentUser.role === "admin" &&
      currentUser.status === "active" &&
      (nextUser.role !== "admin" || nextUser.status !== "active");

    if (!isDemotingOrDeactivatingAdmin) {
      return;
    }

    const activeAdminCount = countActiveAdminsStatement.get().count;
    if (activeAdminCount <= 1) {
      throw new ValidationError("The system must retain at least one active admin user.");
    }
  }

  return {
    listUsers() {
      return listUsersStatement.all().map(mapUser);
    },

    getUserById(id) {
      const user = findUserByIdStatement.get(id);
      if (!user) {
        throw new NotFoundError("User not found.");
      }

      return mapUser(user);
    },

    createUser(input) {
      const payload = validateCreateUser(input);
      ensureEmailUnique(payload.email);

      const timestamp = new Date().toISOString();
      const userId = randomUUID();

      insertUserStatement.run(
        userId,
        payload.fullName,
        payload.email,
        hashPassword(payload.password),
        payload.role,
        payload.status,
        timestamp,
        timestamp,
      );

      return this.getUserById(userId);
    },

    updateUser(id, input) {
      const existing = ensureUserExists(id);
      const updates = validateUpdateUser(input);

      const nextUser = {
        full_name: updates.fullName ?? existing.full_name,
        email: updates.email ?? existing.email,
        password_hash: updates.password ? hashPassword(updates.password) : existing.password_hash,
        role: updates.role ?? existing.role,
        status: updates.status ?? existing.status,
      };

      ensureEmailUnique(nextUser.email, existing.id);
      ensureAtLeastOneActiveAdmin(
        { role: nextUser.role, status: nextUser.status },
        { role: existing.role, status: existing.status },
      );

      const timestamp = new Date().toISOString();

      updateUserStatement.run(
        nextUser.full_name,
        nextUser.email,
        nextUser.password_hash,
        nextUser.role,
        nextUser.status,
        timestamp,
        id,
      );

      if (updates.password || updates.status === "inactive") {
        deleteUserSessionsStatement.run(id);
      }

      return this.getUserById(id);
    },
  };
}
