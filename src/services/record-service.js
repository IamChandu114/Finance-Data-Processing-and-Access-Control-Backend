import { randomUUID } from "node:crypto";

import { NotFoundError, ValidationError } from "../utils/errors.js";
import {
  ensureEnum,
  ensureIsoDate,
  ensurePositiveAmount,
  optionalString,
  parsePagination,
  RECORD_TYPES,
  requireNonEmptyString,
} from "../utils/validation.js";

function mapRecord(row) {
  if (!row) {
    return null;
  }

  return {
    id: row.id,
    amount: Number(row.amount),
    type: row.type,
    category: row.category,
    recordDate: row.record_date,
    notes: row.notes,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
    createdBy: {
      id: row.created_by,
      fullName: row.created_by_name,
    },
    updatedBy: {
      id: row.updated_by,
      fullName: row.updated_by_name,
    },
  };
}

function validateCreateRecord(input) {
  return {
    amount: ensurePositiveAmount(input.amount),
    type: ensureEnum(input.type, "type", RECORD_TYPES),
    category: requireNonEmptyString(input.category, "category", { maxLength: 80 }),
    recordDate: ensureIsoDate(input.recordDate, "recordDate"),
    notes: optionalString(input.notes, "notes", { maxLength: 500 }),
  };
}

function validateUpdateRecord(input) {
  if (Object.keys(input).length === 0) {
    throw new ValidationError("At least one field must be provided for update.");
  }

  const updates = {};

  if (input.amount !== undefined) {
    updates.amount = ensurePositiveAmount(input.amount);
  }

  if (input.type !== undefined) {
    updates.type = ensureEnum(input.type, "type", RECORD_TYPES);
  }

  if (input.category !== undefined) {
    updates.category = requireNonEmptyString(input.category, "category", { maxLength: 80 });
  }

  if (input.recordDate !== undefined) {
    updates.recordDate = ensureIsoDate(input.recordDate, "recordDate");
  }

  if (input.notes !== undefined) {
    updates.notes = optionalString(input.notes, "notes", { maxLength: 500 });
  }

  if (Object.keys(updates).length === 0) {
    throw new ValidationError("No supported record fields were provided.");
  }

  return updates;
}

function validateRecordFilters(query) {
  const filters = {};

  if (query.type !== undefined) {
    filters.type = ensureEnum(query.type, "type", RECORD_TYPES);
  }

  if (query.category !== undefined) {
    filters.category = requireNonEmptyString(query.category, "category", { maxLength: 80 });
  }

  if (query.fromDate !== undefined) {
    filters.fromDate = ensureIsoDate(query.fromDate, "fromDate");
  }

  if (query.toDate !== undefined) {
    filters.toDate = ensureIsoDate(query.toDate, "toDate");
  }

  if (filters.fromDate && filters.toDate && filters.fromDate > filters.toDate) {
    throw new ValidationError("fromDate cannot be later than toDate.");
  }

  return {
    ...filters,
    ...parsePagination(query),
  };
}

function buildWhereClause(filters) {
  const clauses = [];
  const params = {};

  if (filters.type) {
    clauses.push("fr.type = :type");
    params.type = filters.type;
  }

  if (filters.category) {
    clauses.push("fr.category = :category");
    params.category = filters.category;
  }

  if (filters.fromDate) {
    clauses.push("fr.record_date >= :fromDate");
    params.fromDate = filters.fromDate;
  }

  if (filters.toDate) {
    clauses.push("fr.record_date <= :toDate");
    params.toDate = filters.toDate;
  }

  return {
    whereClause: clauses.length > 0 ? `WHERE ${clauses.join(" AND ")}` : "",
    params,
  };
}

export function createRecordService({ db }) {
  const baseSelect = `
    SELECT
      fr.id,
      fr.amount,
      fr.type,
      fr.category,
      fr.record_date,
      fr.notes,
      fr.created_by,
      fr.updated_by,
      fr.created_at,
      fr.updated_at,
      creator.full_name AS created_by_name,
      updater.full_name AS updated_by_name
    FROM financial_records fr
    INNER JOIN users creator ON creator.id = fr.created_by
    INNER JOIN users updater ON updater.id = fr.updated_by
  `;
  const insertRecordStatement = db.prepare(`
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
  const deleteRecordStatement = db.prepare("DELETE FROM financial_records WHERE id = ?");

  function getRecordRowById(id) {
    const row = db.prepare(`${baseSelect} WHERE fr.id = ?`).get(id);
    if (!row) {
      throw new NotFoundError("Financial record not found.");
    }

    return row;
  }

  return {
    listRecords(query) {
      const filters = validateRecordFilters(query);
      const { whereClause, params } = buildWhereClause(filters);

      const rows = db
        .prepare(`
          ${baseSelect}
          ${whereClause}
          ORDER BY fr.record_date DESC, fr.created_at DESC
          LIMIT :limit OFFSET :offset
        `)
        .all({
          ...params,
          limit: filters.limit,
          offset: filters.offset,
        });

      const totalCount = db
        .prepare(`
          SELECT COUNT(*) AS count
          FROM financial_records fr
          ${whereClause}
        `)
        .get(params).count;

      return {
        items: rows.map(mapRecord),
        pagination: {
          page: filters.page,
          pageSize: filters.pageSize,
          totalItems: totalCount,
          totalPages: Math.max(1, Math.ceil(totalCount / filters.pageSize)),
        },
      };
    },

    getRecordById(id) {
      return mapRecord(getRecordRowById(id));
    },

    createRecord(input, actor) {
      const payload = validateCreateRecord(input);
      const timestamp = new Date().toISOString();
      const recordId = randomUUID();

      insertRecordStatement.run(
        recordId,
        payload.amount,
        payload.type,
        payload.category,
        payload.recordDate,
        payload.notes,
        actor.id,
        actor.id,
        timestamp,
        timestamp,
      );

      return this.getRecordById(recordId);
    },

    updateRecord(id, input, actor) {
      const existing = getRecordRowById(id);
      const updates = validateUpdateRecord(input);
      const timestamp = new Date().toISOString();

      db.prepare(`
        UPDATE financial_records
        SET amount = ?, type = ?, category = ?, record_date = ?, notes = ?, updated_by = ?, updated_at = ?
        WHERE id = ?
      `).run(
        updates.amount ?? existing.amount,
        updates.type ?? existing.type,
        updates.category ?? existing.category,
        updates.recordDate ?? existing.record_date,
        updates.notes !== undefined ? updates.notes : existing.notes,
        actor.id,
        timestamp,
        id,
      );

      return this.getRecordById(id);
    },

    deleteRecord(id) {
      getRecordRowById(id);
      deleteRecordStatement.run(id);
    },

    buildSummaryFilters(query) {
      const filters = validateRecordFilters({
        fromDate: query.fromDate,
        toDate: query.toDate,
        category: query.category,
        page: "1",
        pageSize: "10",
      });

      return {
        type: filters.type,
        category: filters.category,
        fromDate: filters.fromDate,
        toDate: filters.toDate,
      };
    },

    buildWhereClause,
  };
}
