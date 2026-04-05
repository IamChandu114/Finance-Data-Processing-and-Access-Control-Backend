export function createDashboardService({ db, recordService }) {
  return {
    getSummary(query) {
      const filters = recordService.buildSummaryFilters(query);
      const { whereClause, params } = recordService.buildWhereClause(filters);

      const totals = db.prepare(`
        SELECT
          COALESCE(SUM(CASE WHEN fr.type = 'income' THEN fr.amount END), 0) AS total_income,
          COALESCE(SUM(CASE WHEN fr.type = 'expense' THEN fr.amount END), 0) AS total_expenses,
          COUNT(*) AS total_records
        FROM financial_records fr
        ${whereClause}
      `).get(params);

      const categoryTotals = db.prepare(`
        SELECT
          fr.category,
          fr.type,
          ROUND(SUM(fr.amount), 2) AS total
        FROM financial_records fr
        ${whereClause}
        GROUP BY fr.category, fr.type
        ORDER BY total DESC, fr.category ASC
      `).all(params);

      const monthlyTrends = db.prepare(`
        SELECT
          SUBSTR(fr.record_date, 1, 7) AS month,
          ROUND(COALESCE(SUM(CASE WHEN fr.type = 'income' THEN fr.amount END), 0), 2) AS total_income,
          ROUND(COALESCE(SUM(CASE WHEN fr.type = 'expense' THEN fr.amount END), 0), 2) AS total_expenses
        FROM financial_records fr
        ${whereClause}
        GROUP BY month
        ORDER BY month DESC
        LIMIT 6
      `).all(params);

      const recentActivity = db.prepare(`
        SELECT
          fr.id,
          fr.amount,
          fr.type,
          fr.category,
          fr.record_date,
          fr.notes,
          fr.updated_at,
          updater.full_name AS updated_by_name
        FROM financial_records fr
        INNER JOIN users updater ON updater.id = fr.updated_by
        ${whereClause}
        ORDER BY fr.updated_at DESC
        LIMIT 5
      `).all(params);

      const totalIncome = Number(totals.total_income ?? 0);
      const totalExpenses = Number(totals.total_expenses ?? 0);

      return {
        totals: {
          totalIncome,
          totalExpenses,
          netBalance: Number((totalIncome - totalExpenses).toFixed(2)),
          totalRecords: totals.total_records,
        },
        categoryTotals: categoryTotals.map((row) => ({
          category: row.category,
          type: row.type,
          total: Number(row.total),
        })),
        monthlyTrends: monthlyTrends.map((row) => ({
          month: row.month,
          totalIncome: Number(row.total_income),
          totalExpenses: Number(row.total_expenses),
          netBalance: Number((row.total_income - row.total_expenses).toFixed(2)),
        })),
        recentActivity: recentActivity.map((row) => ({
          id: row.id,
          amount: Number(row.amount),
          type: row.type,
          category: row.category,
          recordDate: row.record_date,
          notes: row.notes,
          updatedAt: row.updated_at,
          updatedByName: row.updated_by_name,
        })),
      };
    },
  };
}
