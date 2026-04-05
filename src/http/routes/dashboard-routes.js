import { json } from "../../utils/http.js";

export function registerDashboardRoutes(router, { dashboardViewer, dashboardService }) {
  router.get("/api/dashboard/summary", dashboardViewer, async (req, res) => {
    json(res, 200, {
      data: dashboardService.getSummary(req.query),
    });
  });
}
