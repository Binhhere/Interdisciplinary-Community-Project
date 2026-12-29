import path from "node:path";
import { fileURLToPath } from "node:url";
import readline from "node:readline/promises";
import { stdin, stdout } from "node:process";
import { createPortalStore } from "./portal-store.server.mjs";

const scriptDir = path.dirname(fileURLToPath(import.meta.url));
const defaultDataDir = path.resolve(scriptDir, "..", ".portal-data");
const dataDir = process.env.PORTAL_DATA_DIR?.trim() || defaultDataDir;
const identifier = process.argv[2]?.trim();

if (!identifier) {
  console.error("Usage: node apps/portal/server/provision-credential.server.mjs <employee-id-or-username>");
  process.exit(2);
}

async function readHidden(prompt) {
  stdout.write(prompt);
  if (!stdin.isTTY || typeof stdin.setRawMode !== "function") {
    const rl = readline.createInterface({ input: stdin, output: stdout, terminal: false });
    const answer = await rl.question("");
    rl.close();
    return answer.replace(/[\r\n]+$/, "");
  }

  stdin.setRawMode(true);
  stdin.resume();
  return new Promise((resolve, reject) => {
    let value = "";
    const finish = (error) => {
      stdin.off("data", onData);
      stdin.setRawMode(false);
      stdin.pause();
      stdout.write("\n");
      if (error) reject(error);
      else resolve(value);
    };
    const onData = (chunk) => {
      const key = chunk.toString("utf8");
      if (key === "\u0003") return finish(new Error("Cancelled"));
      if (key === "\r" || key === "\n") return finish();
      if (key === "\u007f" || key === "\b") value = [...value].slice(0, -1).join("");
      else if (!key.startsWith("\u001b")) value += key;
    };
    stdin.on("data", onData);
  });
}

try {
  const password = await readHidden("Mật khẩu cá nhân (ít nhất 15 ký tự): ");
  if (stdin.isTTY) {
    const repeated = await readHidden("Nhập lại mật khẩu: ");
    if (password !== repeated) throw new Error("Hai mật khẩu không khớp.");
  }
  const store = createPortalStore({ dataDir, demoAuth: false });
  await store.provisionCredential(identifier, password);
  console.log("Đã cấp thông tin đăng nhập cho tài khoản.");
} catch (error) {
  console.error(error.message || "Không thể cấp thông tin đăng nhập.");
  process.exitCode = 1;
}
