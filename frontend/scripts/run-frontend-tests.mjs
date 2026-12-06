import { execFileSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { build } from "esbuild";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const frontendRoot = path.resolve(__dirname, "..");
const testsDir = path.join(frontendRoot, "src", "__tests__");
const testFiles = fs
  .readdirSync(testsDir)
  .filter((name) => name.endsWith(".test.tsx"))
  .sort();

const tempBundles = [];

try {
  for (const fileName of testFiles) {
    const entryFile = path.join(testsDir, fileName);
    const outFile = path.join(
      os.tmpdir(),
      `ustaad-${fileName.replace(/\.tsx$/, "")}-${Date.now()}.cjs`
    );
    tempBundles.push(outFile);

    await build({
      entryPoints: [entryFile],
      bundle: true,
      platform: "node",
      format: "cjs",
      jsx: "automatic",
      outfile: outFile,
      define: {
        "import.meta.env": "{}",
      },
      logLevel: "silent",
    });
  }

  execFileSync(process.execPath, ["--test", ...tempBundles], {
    cwd: frontendRoot,
    stdio: "inherit",
  });
} finally {
  for (const bundle of tempBundles) {
    if (fs.existsSync(bundle)) {
      fs.unlinkSync(bundle);
    }
  }
}
