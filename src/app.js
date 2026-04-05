import { createServer } from "node:http";

import { resolveConfig } from "./config/env.js";
import { createDatabase } from "./database/connection.js";
import { seedDatabase } from "./database/seed.js";
import { applySchema } from "./database/schema.js";
import { allowRoles, requireAuth } from "./http/middleware/auth.js";
import { registerAuthRoutes } from "./http/routes/auth-routes.js";
import { registerDashboardRoutes } from "./http/routes/dashboard-routes.js";
import { registerRecordRoutes } from "./http/routes/record-routes.js";
import { registerUserRoutes } from "./http/routes/user-routes.js";
import { Router } from "./http/router.js";
import { createAuthService } from "./services/auth-service.js";
import { createDashboardService } from "./services/dashboard-service.js";
import { createRecordService } from "./services/record-service.js";
import { createUserService } from "./services/user-service.js";
import { toErrorResponse } from "./utils/errors.js";
import { json } from "./utils/http.js";

export function createApp(overrides = {}) {
  const config = resolveConfig(overrides);
  const db = createDatabase(config.databasePath);

  applySchema(db);
  seedDatabase(db, config);

  const authService = createAuthService({ db, config });
  const userService = createUserService({ db });
  const recordService = createRecordService({ db });
  const dashboardService = createDashboardService({ db, recordService });

  const router = new Router();
  const authMiddleware = requireAuth(authService);
  const adminOnly = allowRoles("admin");
  const analystOrAdmin = allowRoles("analyst", "admin");
  const dashboardAccess = async (req, res, next) => {
    await authMiddleware(req, res, async () => {
      await allowRoles("viewer", "analyst", "admin")(req, res, next);
    });
  };

  router.get("/api/health", async (req, res) => {
    json(res, 200, {
      data: {
        status: "ok",
        service: config.appName,
      },
    });
  });

  router.get("/", async (req, res) => {
    json(res, 200, {
      data: {
        name: config.appName,
        version: "1.0.0",
        docsHint: "Read README.md for setup instructions and endpoint examples.",
      },
    });
  });

  registerAuthRoutes(router, { authService, config, authMiddleware });
  registerUserRoutes(router, { userService, config, authMiddleware, adminOnly });
  registerRecordRoutes(router, {
    recordService,
    config,
    authMiddleware,
    analystOrAdmin,
    adminOnly,
  });
  registerDashboardRoutes(router, {
    dashboardViewer: dashboardAccess,
    dashboardService,
  });

  const server = createServer(async (req, res) => {
    try {
      await router.handle(req, res);
    } catch (error) {
      const { status, body } = toErrorResponse(error);
      json(res, status, body);
    }
  });

  return {
    config,
    db,
    services: {
      authService,
      userService,
      recordService,
      dashboardService,
    },
    server,
    async start(port = config.port) {
      await new Promise((resolve, reject) => {
        server.once("error", reject);
        server.listen(port, () => {
          server.removeListener("error", reject);
          resolve();
        });
      });

      return server.address();
    },
    async stop() {
      await new Promise((resolve, reject) => {
        if (!server.listening) {
          resolve();
          return;
        }

        server.close((error) => {
          if (error) {
            reject(error);
            return;
          }

          resolve();
        });
      });

      db.close();
    },
  };
}
