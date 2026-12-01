import fs from "fs";

const url = process.env.APP_URL?.trim() ?? "";
if (!url || /localhost|127\.0\.0\.1/i.test(url)) {
  console.error("APP_URL must be the public https address. Do not package localhost.");
  process.exit(1);
}

fs.mkdirSync("electron", { recursive: true });
fs.writeFileSync("electron/app-config.json", `${JSON.stringify({ appUrl: url }, null, 2)}\n`);
