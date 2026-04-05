import { json, noContent, readJsonBody } from "../../utils/http.js";

export function registerRecordRoutes(
  router,
  { recordService, config, authMiddleware, analystOrAdmin, adminOnly },
) {
  router.get("/api/records", authMiddleware, analystOrAdmin, async (req, res) => {
    json(res, 200, {
      data: recordService.listRecords(req.query),
    });
  });

  router.get("/api/records/:id", authMiddleware, analystOrAdmin, async (req, res) => {
    json(res, 200, {
      data: recordService.getRecordById(req.params.id),
    });
  });

  router.post("/api/records", authMiddleware, adminOnly, async (req, res) => {
    const body = await readJsonBody(req, { limitBytes: config.bodyLimitBytes });
    const record = recordService.createRecord(body, req.auth.user);

    json(res, 201, {
      data: record,
    });
  });

  router.patch("/api/records/:id", authMiddleware, adminOnly, async (req, res) => {
    const body = await readJsonBody(req, { limitBytes: config.bodyLimitBytes });
    const record = recordService.updateRecord(req.params.id, body, req.auth.user);

    json(res, 200, {
      data: record,
    });
  });

  router.delete("/api/records/:id", authMiddleware, adminOnly, async (req, res) => {
    recordService.deleteRecord(req.params.id);
    noContent(res);
  });
}
