# Local Notion Dispatcher

Use this dispatcher to get a Notion workflow running quickly on one Mac. Try an agent profile, queue a real assignment, and review the result before expanding the workflow.

**Use it for local development and small, trusted pilots only.** It cannot scale to company-wide production. One signed-in Mac runs one assignment at a time using local credentials. If it sleeps or disconnects, work waits. There is no failover or isolation between operators.

## Quick start

Start with a read-only Editor assignment. It exercises the full workflow without requiring a project checkout or granting code-editing access.

1. On the designated Mac, install Git, Node.js 22 or later, Codex CLI and Claude Code. Sign in to Codex with ChatGPT and Claude Code with your Claude subscription. You need a Notion integration token, but no model API keys.
2. Clone the repository and open the dispatcher directory.

   ```sh
   git clone https://github.com/daviddripps/cokit.git
   cd cokit/local-notion-dispatcher
   ```

3. If your workspace is already configured, save its private JSON file as `~/cokit.private.json`. Otherwise, run `cp -n config.example.json ~/cokit.private.json`, then [prepare Notion](#prepare-notion) and fill in the IDs. For this first run, set `projects` to `{}`. Use an empty test queue and an Editor profile with `Preferred client — Claude Code` followed by instructions to review a draft.
4. Run the installer. Enter `primary` and your Notion token when prompted. Check the queue preview before typing `yes` to enable automatic execution for all configured queues.

   ```sh
   bash setup.command "$HOME/cokit.private.json"
   ```

5. In Notion, create a task with a short draft in its body and set its status to **Ready for Work**. Create a run titled **Review my draft**, link the task, select **Editor**, and set **Queued** last.

Keep the Mac awake and signed in. The dispatcher checks for work every five minutes. When the run reaches **Review**, open it to read the feedback. If it reaches **Blocked** or **Failed**, check **Summary** for the reason.

## Prepare Notion

Keep your workspace configuration outside Git. Replace placeholders in your private copy of [config.example.json](config.example.json) and remove unused project entries. Give an internal Notion connection read, insert and update access to the following resources. Restrict editing to trusted operators.

- One or more run databases. Each needs Run (title), Task (relation), Agent and Client (select), Started and Finished (date), Summary (text) and State (select with Queued, Running, Blocked, Failed, Review and Completed). Add Project (relation) for project-only work. Use data source IDs in queues.
- Related task and project databases. Tasks need Status (status, Ready for Work and Done). Project and Depends on are optional relations. Grant access to linked pages so Notion returns the relations.
- Agent directory page. Each direct child page is a profile. Its title matches Agent, ignoring case, spaces, hyphens and .md. Put a line such as “Preferred client — Codex” or “Preferred client — Claude Code” above the instructions. Matching project profiles override shared profiles. Client on the run overrides the default.
- Health database with one primary row. Set health to the row page ID. Use Machine (title), Installation (text), Last heartbeat (date), and Availability (formula). Leave Installation and Last heartbeat empty at first. Suggested formula:

```
if(empty(prop("Last heartbeat")), "Not connected", if(dateBetween(now(), prop("Last heartbeat"), "minutes") >= 15, "Offline · waiting", "Online"))
```

## Install on the primary Mac only

1. Install Node 22+, Git and both CLIs. Sign in to Codex via ChatGPT and Claude Code via your Claude plan. Disable account-level paid overages for a hard budget cap. The dispatcher checks authentication and omits API-key environment variables, but cannot enforce vendor billing settings.
2. In the private JSON, projects maps project page IDs to optional settings. Add repo with an absolute checkout path for engineering. Never put credentials in this file. Only roles in editors can edit, and require Codex and a mapped repo. Other assignments use a read-only clone or empty directory. Context arrays hold additional Notion page IDs. Only committed HEAD is cloned. No automatic pull, dependency installation, push, merge or deployment.
3. In Terminal run `bash setup.command /absolute/path/to/private.json` from this directory. Supply the token at the hidden prompt. The installer checks connections and previews one assignment before requesting activation. The token lives in ~/.local-notion-dispatcher/token with mode 600. Keep this directory private. Use a dedicated macOS account, trusted profiles, repositories and input. CLI sandboxing is not a secret vault.
4. Inspect ~/.local-notion-dispatcher/config.json to change configuration after install. Run `node ~/.local-notion-dispatcher/dispatch.mjs check` to validate access and `node ~/.local-notion-dispatcher/dispatch.mjs preview` to check the queue without invoking a client.

## Dispatch and recovery

Create one run per attempt. Link either a Ready for Work task with completed dependencies, or a project with instructions in the run body. Standalone tasks are supported. Include source text directly. Arbitrary links, attachments and analytics are not fetched. Select Agent and set Queued last. The dispatcher selects the oldest queued assignment across configured sources. The output is appended to the run for human review. Changes stay in ~/.local-notion-dispatcher/runs/<page-id>/work with result.txt alongside work. Clean up retained clones after review.

A launchd heartbeat runs at login and every five minutes while awake. Each successful heartbeat triggers the separate queue worker. A different installation ID cannot claim a registered primary. Do not copy the installation directory to another Mac. The health formula indicates a 15-minute gap when Notion recalculates. A disconnected Mac cannot log remotely while offline. On return it records the missed interval on the health page. Sleep, network and service outages are indistinguishable. Pending work stays queued. A local journal allows interrupted preparation to retry and saved answers to be posted. If a client was started and no answer survived, the run fails for manual review to avoid repeating potentially completed work.

Check ~/.local-notion-dispatcher/errors.log. A Running row without a matching journal pauses new work. Verify no client is active before resolving it. To stop, unload both agents while idle and move their plist files out of ~/Library/LaunchAgents before the next login.

```sh
launchctl bootout "gui/$(id -u)/local.notion.dispatcher.heartbeat"
launchctl bootout "gui/$(id -u)/local.notion.dispatcher"
```

Only clear the health row's Installation field when retiring an inactive primary. Run `node --test dispatch.test.mjs` here for offline tests using fake Notion and CLI responses.
