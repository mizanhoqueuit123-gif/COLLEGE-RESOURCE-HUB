import { execFileSync } from "node:child_process";

const repository = "https://github.com/mizanhoqueuit123-gif/COLLEGE-RESOURCE-HUB.git";
const run = (args) => execFileSync("git", args, { stdio: "inherit" });

try {
  execFileSync("git", ["remote", "get-url", "github"], { stdio: "ignore" });
} catch {
  run(["remote", "add", "github", repository]);
}

run(["config", "core.hooksPath", ".githooks"]);
console.log("GitHub auto-push is configured for future commits on main.");
