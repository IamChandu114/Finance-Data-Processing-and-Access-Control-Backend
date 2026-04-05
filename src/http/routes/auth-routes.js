import { json, noContent, readJsonBody } from "../../utils/http.js";

export function registerAuthRoutes(router, { authService, config, authMiddleware }) {
  router.post("/api/auth/login", async (req, res) => {
    const body = await readJsonBody(req, { limitBytes: config.bodyLimitBytes });
    const session = authService.login(body);

    json(res, 200, {
      data: session,
    });
  });

  router.get("/api/me", authMiddleware, async (req, res) => {
    json(res, 200, {
      data: req.auth.user,
    });
  });

  router.post("/api/auth/logout", authMiddleware, async (req, res) => {
    authService.logout(req.auth.token);
    noContent(res);
  });
}
