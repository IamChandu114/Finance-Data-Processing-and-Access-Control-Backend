import { createApp } from "./app.js";

const app = createApp();

app
  .start()
  .then(() => {
    const address = app.server.address();
    const port = typeof address === "object" && address ? address.port : "unknown";
    console.log(`Finance backend listening on http://localhost:${port}`);
  })
  .catch((error) => {
    console.error("Failed to start server:", error);
    process.exitCode = 1;
  });
