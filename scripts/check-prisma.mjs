#!/usr/bin/env node

import { existsSync } from "node:fs";
import { spawnSync } from "node:child_process";
import { join } from "node:path";

const root = process.cwd();

const dbPath = join(root, "dev.db");
const prismaClientPath = join(
    root,
    "node_modules",
    "@prisma",
    "client",
    "index.js",
);

const hasDb = existsSync(dbPath);
const hasClient = existsSync(prismaClientPath);

if (hasDb && hasClient) {
    process.exit(0);
}

console.log(
    "[check-prisma] Prisma client or SQLite database not found, running migrations...",
);

const run = (cmd, args) => {
    const result = spawnSync(cmd, args, {
        stdio: "inherit",
        env: process.env,
    });

    if (result.status !== 0) {
        console.error(
            `[check-prisma] Command failed: ${cmd} ${args.join(" ")}`,
        );
        process.exit(result.status ?? 1);
    }
};

if (!hasDb) {
    run("npx", ["prisma", "migrate", "dev", "--name", "init", "--skip-generate"]);
}

if (!hasClient) {
    run("npx", ["prisma", "generate"]);
}

console.log("[check-prisma] Prisma setup completed.");


