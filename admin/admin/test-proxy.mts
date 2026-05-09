import { Bot } from "grammy";
import { HttpsProxyAgent } from "https-proxy-agent";

const token = "8148624014:AAEUUCkuPg2HBzzrai5Pp1AAxKKmi9Tlwuw";
const proxy = "http://127.0.0.1:10809";
console.log("token:", token?.slice(0, 10) + "...");
console.log("proxy:", proxy);

const agent = new HttpsProxyAgent(proxy);

const bot = new Bot(token, {
  client: {
    baseFetchConfig: { agent } as any,
  },
});

console.log("calling bot.api.getMe...");
try {
  const me = await bot.api.getMe();
  console.log("SUCCESS:", me.username);
} catch (e: any) {
  console.error("ERROR:", e.message);
}
process.exit(0);
