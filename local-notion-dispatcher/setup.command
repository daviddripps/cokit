#!/bin/bash
set -eu
umask 077
cd "$(dirname "$0")"
root="$HOME/.local-notion-dispatcher"
mkdir -p "$root"
for cli in node git claude codex; do command -v "$cli" || exit 1; done
node -e 'if(+process.versions.node.split(".")[0]<22)throw Error("Install Node 22 or later")'
read -rp "Register this Mac as the sole primary? Type primary: " role
[[ "$role" == primary ]] || exit 1
if [[ ! -e "$root/installation" ]]; then uuidgen > "$root/installation"; fi
if [[ -n "${1:-}" ]]; then cp "$1" "$root/config.json"; fi
[[ -s "$root/config.json" ]] || { echo 'Supply the absolute path of your organization config as argument 1'; exit 1; }
read -rsp "Notion internal integration token (hidden): " secret
echo
[[ -n "$secret" ]] || exit 1
printf '%s' "$secret" > "$root/token"
unset secret
chmod 600 "$root/token"


cp dispatch.mjs "$root/"
cd "$root"
node dispatch.mjs check
node dispatch.mjs preview
read -rp 'Enable the primary heartbeat and automatic execution? Type yes: ' enable
[[ "$enable" == yes ]] || exit 0
node dispatch.mjs register
mkdir -p "$HOME/Library/LaunchAgents"
label=local.notion.dispatcher
plist="$HOME/Library/LaunchAgents/$label.plist"
node --input-type=module - "$plist" <<'JS'
import fs from 'node:fs'
const dir=process.cwd()
const esc=s=>s.replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;')
const field=(a,b)=>'<key>'+a+'</key><string>'+esc(b)+'</string>'
for(const mode of ['once','pulse']){
const suffix=mode==='once'?'':'.heartbeat'
fs.writeFileSync(process.argv[2].replace('.plist',suffix+'.plist'),'<plist version="1.0"><dict>'+field('Label','local.notion.dispatcher'+suffix)+
 '<key>ProgramArguments</key><array>'+[process.execPath,dir+'/dispatch.mjs',mode].map(s=>'<string>'+esc(s)+'</string>').join('')+'</array>'+
 (mode==='pulse'?'<key>RunAtLoad</key><true/><key>StartInterval</key><integer>300</integer>':'')+'<key>EnvironmentVariables</key><dict>'+field('PATH',process.env.PATH)+'</dict>'+
 field('WorkingDirectory',dir)+field('StandardErrorPath',dir+'/errors.log')+'</dict></plist>')
}
JS
beat="$HOME/Library/LaunchAgents/$label.heartbeat.plist"
plutil -lint "$plist" "$beat"
launchctl bootstrap "gui/$(id -u)" "$plist"
launchctl bootstrap "gui/$(id -u)" "$beat"
echo "Scheduled for this login and future logins."
