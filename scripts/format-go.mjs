import { execFileSync } from "node:child_process";
import { globSync, readFileSync } from "node:fs";

const write = process.argv.includes("--write");
const files = globSync("**/*.go", {
	exclude: ["**/{node_modules,vendor,bin,dist,build,generated}/**"],
}).filter(
	(path) =>
		!/^\/\/ Code generated .* DO NOT EDIT\.$/m.test(readFileSync(path, "utf8")),
);

if (files.length) {
	const changed = execFileSync("gofmt", [write ? "-w" : "-l", ...files], {
		encoding: "utf8",
	});
	if (changed) {
		process.stderr.write(changed);
		process.exitCode = 1;
	}
}
