const fs = require("node:fs");
const path = require("node:path");
const runChecks = require("./behavior.js");
const source = fs.readFileSync(path.join(__dirname, "..", "bootstrap.js"), "utf8");
runChecks(source).then(passed => {
  for (const name of passed) console.log("PASS " + name);
  console.log(`${passed.length} checks passed`);
}).catch(error => {
  console.error(error);
  process.exitCode = 1;
});
