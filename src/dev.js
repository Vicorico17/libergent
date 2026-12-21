import { spawn } from "node:child_process";
import { loadEnv } from "./env.js";

loadEnv(process.cwd());

const processes = [
  spawn(process.execPath, ["src/server.js"], {
    stdio: "inherit",
    env: {
      ...process.env,
      HOST: process.env.HOST || "127.0.0.1",
      PORT: process.env.PORT || "8787",
      LIBERGENT_DEMO_CITY: process.env.LIBERGENT_DEMO_CITY || "București"
    }
  }),
  // Start Next directly so Windows does not need to spawn npm.cmd via a shell.
  spawn(process.execPath, ["node_modules/next/dist/bin/next", "dev", "--hostname", "127.0.0.1", "--port", process.env.UI_PORT || "3000"], {
    cwd: new URL("../ui/", import.meta.url),
    stdio: "inherit",
    env: {
      ...process.env,
      LIBERGENT_API_BASE: process.env.LIBERGENT_API_BASE || `http://127.0.0.1:${process.env.PORT || "8787"}`
    }
  })
];

function shutdown(signal) {
  for (const child of processes) {
    if (!child.killed) {
      child.kill(signal);
    }
  }
}

process.on("SIGINT", () => shutdown("SIGINT"));
process.on("SIGTERM", () => shutdown("SIGTERM"));

for (const child of processes) {
  child.on("error", error => {
    console.error(error.message);
    shutdown("SIGTERM");
    process.exitCode = 1;
  });
  child.on("exit", (code, signal) => {
    if (code && code !== 0) {
      shutdown(signal || "SIGTERM");
      process.exit(code);
    }
  });
}
