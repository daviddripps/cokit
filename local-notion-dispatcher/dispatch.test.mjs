import { test } from "node:test";
import assert from "node:assert/strict";
import { plan, gap, invocation } from "./dispatch.mjs";
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
const row = {
	id: "r",
	properties: {
		Run: { title: [{ plain_text: "Review" }] },
		Agent: { select: { name: "Editor" } },
		Client: { select: null },
		Task: { relation: [{ id: "t" }] },
		State: { select: { name: "Queued" } },
	},
};
const task = {
	id: "t",
	properties: {
		"Task name": { title: [] },
		Status: { status: { name: "Ready for Work" } },
		Project: { relation: [{ id: "other" }] },
		"Depends on": { relation: [] },
	},
};
const cfg = {
	agents: "global",
	editors: ["Engineer"],
	projects: { website: { agents: "specific", context: ["private"] } },
};
const resolve = async (dir, role) =>
	"Preferred client — Claude Code\n" + dir + " " + role;
const route = (r, t) => plan(r, async () => t, cfg, resolve);
test("ad hoc tasks, project-only runs and scoped profiles", async () => {
	const t = structuredClone(task);
	const job = await route(row, t);
	assert.equal(job.repo, undefined);
	assert.deepEqual(job.context, []);
	assert.match(job.profile, /global/);
	t.properties.Project.relation = [];
	assert.equal((await route(row, t)).project, undefined);
	const p = structuredClone(row);
	p.properties.Project = { relation: [{ id: "website" }] };
	await assert.rejects(route(p, t), /Link one/);
	p.properties.Task.relation = [];
	const scoped = await route(p, t);
	assert.equal(scoped.task, null);
	assert.match(scoped.profile, /specific/);
	assert.deepEqual(scoped.context, ["private"]);
	p.properties.Agent.select.name = "Researcher";
	assert.match((await route(p, t)).profile, /Researcher/);
	p.properties.Agent.select.name = "Engineer";
	p.properties.Client.select = { name: "Codex" };
	await assert.rejects(route(p, t), /repository/);
});
test("role defaults, project and dependency checks", async () => {
	assert.equal((await route(row, task)).client, "Claude Code");
	const t = structuredClone(task);
	t.properties["Depends on"].relation.push({ id: "d" });
	await assert.rejects(route(row, t), /unfinished/);
	t.properties.Status.status.name = "Backlog";
	await assert.rejects(route(row, t), /Ready/);
	await assert.rejects(
		plan({
			...row,
			properties: { ...row.properties, Agent: { select: null } },
		}),
		/Agent/,
	);
	assert.ok(invocation("Codex", false)[1].includes("read-only"));
});
test("heartbeat expires after three missed intervals", () => {
	assert.equal(gap(null), false);
	assert.equal(gap(new Date(0).toISOString(), 899999), false);
	assert.equal(gap(new Date(0).toISOString(), 900000), true);
});
for (const [role, client] of [
	["Engineer", "codex"],
	["Editor", "claude"],
])
	test(role + " simulated queue to review", () => {
		const home = fs.mkdtempSync(path.join(os.tmpdir(), "dd-test-"));
		try {
			const dir = home + "/.local-notion-dispatcher";
			fs.mkdirSync(dir);
			const git = (...args) => execFileSync("git", args, { cwd: home });
			git("init", "-q", "site");
			git(
				"-C",
				"site",
				"-c",
				"user.name=Test",
				"-c",
				"user.email=test@example.org",
				"commit",
				"--allow-empty",
				"-qm",
				"test",
			);
			for (const [k, v] of Object.entries({
				"config.json": JSON.stringify({
					...cfg,
					health: "health",
					queues: ["shared"],
					projects:
						role === "Engineer" ? { other: { repo: home + "/site" } } : {},
				}),
				installation: "primary",
				token: "fake",
			}))
				fs.writeFileSync(dir + "/" + k, v);
			fs.writeFileSync(
				home + "/" + client,
				`#!/bin/sh
case "$1" in
login) echo 'Logged in using ChatGPT' ;;
auth) echo '{"loggedIn":true,"authMethod":"claude.ai","subscriptionType":"team"}' ;;
*) grep -q 'Role: ${role}' || exit 1
if [ "$1" = exec ]; then echo success; else echo '{"result":"success"}'; fi ;;
esac`,
				{ mode: 0o700 },
			);
			const r = structuredClone(row);
			r.properties.Agent.select.name = role;
			fs.writeFileSync(
				home + "/fake.mjs",
				`
 const row=${JSON.stringify(r)}
 let report=false
 globalThis.fetch=async (url,opts)=>{
 const body=opts.body&&JSON.parse(opts.body)
 let result
 if(url.endsWith('/health'))result={properties:{Installation:{rich_text:[{plain_text:'primary'}]},'Last heartbeat':{date:{start:new Date().toISOString()}}}}
 else if(url.endsWith('/query'))result={results:body.filter.select.equals==='Queued'?[row]:[]}
 else if(url.endsWith('/global/children'))result={results:[{type:'child_page',id:'profile',child_page:{title:'${role}'}}]}
 else if(url.endsWith('/other'))result={id:'other',properties:{}}
 else if(url.includes('/blocks/')){
 if(body)report=body.children[0].paragraph.rich_text[0].text.content==='success'
 result={results:[{type:'paragraph',paragraph:{rich_text:[{plain_text:'Preferred client — ${client === "codex" ? "Codex" : "Claude Code"}'}]}}]}
 }else if(url.endsWith('/t'))result=${JSON.stringify(task)}
 else if(url.endsWith('/r')){
 if(body){
 Object.assign(row.properties,body.properties)
 row.properties.Summary.rich_text[0].plain_text=row.properties.Summary.rich_text[0].text.content
 }
 result=row
 }else throw Error(url)
 return Response.json(result)
 }
 process.on('exit',()=>{if(!report||row.properties.State.select.name!=='Review')process.exitCode=1})`,
			);
			execFileSync(
				process.execPath,
				["--import", home + "/fake.mjs", "dispatch.mjs", "once"],
				{ env: { HOME: home, PATH: home + ":/usr/bin:/bin" } },
			);
			assert.equal(
				fs.readFileSync(dir + "/runs/r/result.txt", "utf8"),
				"success",
			);
		} finally {
			fs.rmSync(home, { recursive: true, force: true });
		}
	});
test("a second installation cannot register or launch work", () => {
	const home = fs.mkdtempSync(path.join(os.tmpdir(), "primary-test-"));
	try {
		const dir = home + "/.local-notion-dispatcher";
		fs.mkdirSync(dir);
		for (const [k, v] of Object.entries({
			"config.json": JSON.stringify({
				...cfg,
				health: "primary",
				queues: ["queue"],
			}),
			installation: "other",
			token: "fake",
		}))
			fs.writeFileSync(dir + "/" + k, v);
		fs.writeFileSync(
			home + "/fake.mjs",
			`globalThis.fetch=async(url,opts)=>{
   if(opts.method!=='GET'||!url.endsWith('/primary'))throw Error('unexpected request')
   return Response.json({properties:{Installation:{rich_text:[{plain_text:'owner'}]}}})
  }`,
		);
		for (const mode of ["register", "once", "pulse"])
			assert.throws(
				() =>
					execFileSync(
						process.execPath,
						["--import", home + "/fake.mjs", "dispatch.mjs", mode],
						{ env: { HOME: home }, stdio: "pipe" },
					),
				/not the registered primary/,
			);
	} finally {
		fs.rmSync(home, { recursive: true, force: true });
	}
});
