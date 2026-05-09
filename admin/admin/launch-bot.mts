// Self-contained launcher that loads env and runs bot
import { resolve, dirname } from "path";
import { fileURLToPath } from "url";

const __dir = dirname(fileURLToPath(import.meta.url));
process.chdir(__dir);
process.loadEnvFile(resolve(__dir, ".env.local"));

console.log("Launcher: CWD =", process.cwd());
console.log("Launcher: BOT_TOKEN =", process.env.BOT_TOKEN?.slice(0, 10) + "...");
console.log("Launcher: HTTPS_PROXY =", process.env.HTTPS_PROXY);

await import("./src/bot/index");
