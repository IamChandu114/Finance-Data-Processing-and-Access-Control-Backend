import { randomUUID } from "node:crypto";

import { hashPassword } from "../services/auth-service.js";

const demoUsers = [
  {
    fullName: "Admin User",
    email: "admin@finance.local",
    password: "Admin@123",
    role: "admin",
    status: "active",
  },
  {
    fullName: "Analyst User",
    email: "analyst@finance.local",
    password: "Analyst@123",
    role: "analyst",
    status: "active",
  },
  {
    fullName: "Viewer User",
    email: "viewer@finance.local",
    password: "Viewer@123",
    role: "viewer",
    status: "active",
  },
];

const demoRecords = [
  { amount: 250000, type: "income", category: "Revenue", recordDate: "2026-01-05", notes: "January enterprise subscription payments" },
  { amount: 42000, type: "expense", category: "Payroll", recordDate: "2026-01-28", notes: "Operations payroll cycle" },
  { amount: 18000, type: "expense", category: "Infrastructure", recordDate: "2026-02-09", notes: "Cloud hosting invoice" },
  { amount: 310000, type: "income", category: "Revenue", recordDate: "2026-02-15", notes: "Annual plan renewals" },
  { amount: 12000, type: "expense", category: "Marketing", recordDate: "2026-03-03", notes: "Campaign spend" },
  { amount: 98000, type: "income", category: "Consulting", recordDate: "2026-03-17", notes: "Finance strategy engagement" },
  { amount: 15000, type: "expense", category: "Travel", recordDate: "2026-03-29", notes: "Client visit reimbursements" },
];

export function seedDatabase(db, { seedDemoData = true } = {}) {
  if (!seedDemoData) {
    return;
  }

  const userCount = db.prepare("SELECT COUNT(*) AS count FROM users").get().count;

  if (userCount === 0) {
    const insertUser = db.prepare(`
      INSERT INTO users (id, full_name, email, password_hash, role, status, created_at, updated_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?)
    `);

    const now = new Date().toISOString();

    for (const user of demoUsers) {
      insertUser.run(
        randomUUID(),
        user.fullName,
        user.email,
        hashPassword(user.password),
        user.role,
        user.status,
        now,
        now,
      );
    }
  }

  const recordCount = db.prepare("SELECT COUNT(*) AS count FROM financial_records").get().count;

  if (recordCount === 0) {
    const adminUser = db
      .prepare("SELECT id FROM users WHERE role = 'admin' ORDER BY created_at ASC LIMIT 1")
      .get();

    if (!adminUser) {
      return;
    }

    const insertRecord = db.prepare(`
      INSERT INTO financial_records (
        id,
        amount,
        type,
        category,
        record_date,
        notes,
        created_by,
        updated_by,
        created_at,
        updated_at
      )
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);

    for (const record of demoRecords) {
      const timestamp = new Date(`${record.recordDate}T09:00:00.000Z`).toISOString();
      insertRecord.run(
        randomUUID(),
        record.amount,
        record.type,
        record.category,
        record.recordDate,
        record.notes,
        adminUser.id,
        adminUser.id,
        timestamp,
        timestamp,
      );
    }
  }
}

export const demoCredentials = demoUsers.map(({ password, ...user }) => ({
  ...user,
  password,
}));
