# cokit

cokit connects assignments in Notion with agents that do the work and return results for review. Keep tasks, agent instructions, and run history in your workspace.

## Quick start

The fastest way to try cokit is to run the [Local Notion Dispatcher](local-notion-dispatcher/README.md) on one Mac with your existing ChatGPT and Claude subscriptions. For your first run, ask an Editor to review a draft. You can test the whole workflow without hosting a service, provisioning model API keys, or granting access to a codebase.

**This setup is for local development and small, trusted pilots.** One Mac handles one assignment at a time. Work waits when the Mac is offline, so this setup cannot support company-wide production use.

### 1. Get cokit

Install Git, Node.js 22 or later, Codex CLI, and Claude Code. Sign in to Codex with ChatGPT and to Claude Code with your Claude subscription.

```sh
git clone https://github.com/daviddripps/cokit.git
cd cokit
```

### 2. Connect a Notion workspace

If you already have a workspace configuration, save a private copy as `~/cokit.private.json`. Otherwise, copy the example and follow [Prepare Notion](local-notion-dispatcher/README.md#prepare-notion) to create the databases, grant integration access, and fill in the IDs.

```sh
cp -n local-notion-dispatcher/config.example.json "$HOME/cokit.private.json"
```

For a first run, use an empty test queue and set `projects` to `{}` in the test configuration. Create an **Editor** page in the agent directory with these instructions.

> Preferred client — Claude Code
>
> Read the draft in the task. Identify the strongest passage and suggest one revision that preserves the author's voice.

### 3. Start the local dispatcher

From the repository root, run the installer.

```sh
bash local-notion-dispatcher/setup.command "$HOME/cokit.private.json"
```

Enter `primary` and your Notion integration token when prompted. Check the queue preview before typing `yes`. This enables automatic execution for every configured queue.

### 4. Review your first result

In Notion, create a task with a short draft in its body and set its status to **Ready for Work**. In the run database, create **Review my draft**, link the task, select **Editor**, and set **Queued** last.

Keep the Mac awake and signed in. It checks for work every five minutes. When the run reaches **Review**, open it to read the feedback. If it reaches **Blocked** or **Failed**, check **Summary** and the [recovery guide](local-notion-dispatcher/README.md#dispatch-and-recovery).

## Develop the Go CLI

The Turborepo uses pnpm workspaces. Use Node.js 26 with pnpm 12.31.0 and Go 1.19 or newer. From the repository root, run:

```sh
pnpm install --frozen-lockfile
pnpm test
pnpm run build
./apps/cli/bin/cokit --help
```

The CLI currently supports help and a development version flag. Its Go module lives in `apps/cli`. Run `go test ./...` there to test just the CLI. The root test command also runs the existing local dispatcher tests.

## Formatting

From the repository root, run `pnpm format` to write changes and
`pnpm format:check` to check without writing. Both commands run gofmt
first, then Biome with its default formatting for JavaScript, TypeScript
and JSON. Use [Go Code Review Comments](https://go.dev/wiki/CodeReviewComments)
for naming and idioms.

Keep generated output in a `generated/` directory. Go files with the
standard generated-code header and Biome files named `*.generated.*`
are also skipped.
