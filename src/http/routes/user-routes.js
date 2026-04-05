import { json, readJsonBody } from "../../utils/http.js";

export function registerUserRoutes(router, { userService, config, authMiddleware, adminOnly }) {
  router.get("/api/users", authMiddleware, adminOnly, async (req, res) => {
    json(res, 200, {
      data: userService.listUsers(),
    });
  });

  router.get("/api/users/:id", authMiddleware, adminOnly, async (req, res) => {
    json(res, 200, {
      data: userService.getUserById(req.params.id),
    });
  });

  router.post("/api/users", authMiddleware, adminOnly, async (req, res) => {
    const body = await readJsonBody(req, { limitBytes: config.bodyLimitBytes });
    const user = userService.createUser(body);

    json(res, 201, {
      data: user,
    });
  });

  router.patch("/api/users/:id", authMiddleware, adminOnly, async (req, res) => {
    const body = await readJsonBody(req, { limitBytes: config.bodyLimitBytes });
    const user = userService.updateUser(req.params.id, body);

    json(res, 200, {
      data: user,
    });
  });
}
