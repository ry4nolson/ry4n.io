---
title: "two claude accounts, one mac, zero crossover"
date: 2026-12-10
tags: [code]
type: post
description: a work claude account and a personal one on the same mac. how they got crossed, the cleanup, and the hook that names the account on every session.
---

i have two claude accounts. one is work, one is mine. work stuff happens in the terminal and VS Code. personal stuff happens in the claude desktop app. they should never touch.

for a while they did anyway. this is how i found out, how i cleaned it up, and what i put in place so it can't happen quietly again.

## the setup

claude code keeps your login, settings, plugins, and session transcripts in a config directory. the default is `~/.claude`. set `CLAUDE_CONFIG_DIR` and it uses whatever folder you point it at instead.

so the plan was simple:

- `~/.claude` is personal. the desktop app uses it.
- `~/.claude-work` is work. `claude` in the terminal and the VS Code extension use it.

each folder gets its own login, so each one is signed into a different account. that part's easy. everything below is about making sure the right process ends up in the right folder.

## how it broke

### round one: the export

the first version of the work profile was one line in `~/.zshrc`:

```zsh
export CLAUDE_CONFIG_DIR="$HOME/.claude-work"
```

terminal sessions went to work, like i wanted. so did the desktop app. it pulls your shell environment when it starts its sessions, so it picked up the export and started looking in `~/.claude-work`. every desktop session i had came up with "session not found on disk." my history was still sitting in `~/.claude`, untouched. the app was just looking in the wrong folder.

i worked through that one in a chat with claude. it found the export on line 185 and swapped it for aliases:

```zsh
alias claude='CLAUDE_CONFIG_DIR=$HOME/.claude-work command claude'
alias claude-personal='command claude'
```

aliases never become environment variables, so the app can't inherit them. i quit the app and reopened it, and the sessions were back. fixed.

mostly. the same chat pointed out the hole. an alias only exists in an interactive zsh. anything that starts `claude` on its own, like a script or an IDE extension, skips the alias and lands on `~/.claude`, the personal profile. nothing warns you.

### round two: the hole

that's how my CLI sessions ended up logged into my personal account. work sessions were getting written into `~/.claude`, right next to my personal ones.

i had another session working on that. somewhere in there the desktop app ended up back on the work profile for about a week, writing my personal transcripts into `~/.claude-work`. then i restarted the app. it was back on `~/.claude` where it belonged, went looking for those transcripts, and they weren't there. every personal session came up with "couldn't find this session's messages." there was a helpful button that said "import CLI sessions." i clicked it.

remember all those work sessions sitting in `~/.claude`? the app found them. it imported every one. dozens of work sessions, sitting in my personal app.

by then i had three problems. the terminal had been on the wrong account, my personal sessions were broken, and my work sessions were showing up in my personal app. two rules came out of that. never export `CLAUDE_CONFIG_DIR` globally. and don't count on an alias to cover every way `claude` gets started.

## the cleanup

this part was mostly file shuffling, done carefully.

the desktop app keeps a small json record per session under `~/Library/Application Support/Claude/claude-code-sessions/`. each record has a `cliSessionId` that points to a transcript at `<config dir>/projects/<project folder>/<id>.jsonl`. that mapping told me which transcripts the broken sessions wanted.

1. i copied the 13 personal transcripts from `~/.claude-work/projects` back into `~/.claude/projects`. the sessions opened again.
2. i removed the imported work sessions from the app. that deletes the app's records, not the transcripts.
3. the work transcripts from the terminal's time on the personal account were still in `~/.claude`. i backed those up and copied them into `~/.claude-work/projects` so the work profile had them. once i'd confirmed every one landed, i moved the copies in `~/.claude` to the trash.

before deleting the backup later, i diffed it against the work folder one more time. two transcripts in the backup were a few lines longer than the work copies. each work copy was a clean prefix of its backup. i copied the longer ones over first, then deleted the backup. cheap check. saved two sessions.

## routing every entry point to the right account

there are four places `claude` can start on my machine. the alias only covered one of them. each one needed its own fix.

**the terminal.** a shell function in `~/.zshrc`, not an export and not a plain alias:

```zsh
claude() {
  if [[ "$__CFBundleIdentifier" == com.anthropic.claudefordesktop ]]; then
    CLAUDE_CONFIG_DIR="$HOME/.claude" command claude "$@"
  else
    CLAUDE_CONFIG_DIR="$HOME/.claude-work" command claude "$@"
  fi
}
alias claude-personal='CLAUDE_CONFIG_DIR=$HOME/.claude command claude'
```

the variable only exists for that one command. nothing leaks into the rest of the shell, and nothing leaks into the desktop app.

**the desktop app's terminal panel.** the app has a built-in terminal, and it runs your normal `.zshrc`. without the bundle id check above, typing `claude` in there would start a work session inside the personal app. the app sets `__CFBundleIdentifier=com.anthropic.claudefordesktop` for its child processes, so the function sends it to personal. opening the panel by itself changes nothing. it only matters if you run `claude` in it.

**VS Code.** this is the kind of hole the alias left. the extension doesn't go through your `.zshrc`, so it needs the variable handed to it directly. two settings, because the extension and the integrated terminal are separate:

```json
"claudeCode.environmentVariables": [
  { "name": "CLAUDE_CONFIG_DIR", "value": "/Users/me/.claude-work" }
],
"terminal.integrated.env.osx": {
  "CLAUDE_CONFIG_DIR": "/Users/me/.claude-work"
}
```

**the desktop app itself.** it uses `~/.claude` and handles login on its own. one thing threw me. `claude auth status` against `~/.claude` says you're logged out. that's expected. the app hands its sessions their auth directly, so the CLI login in that folder is empty.

## a tripwire

routing works until it doesn't. i wanted something that yells the moment a session lands on the wrong account, instead of finding out a week later.

claude code has hooks. a `SessionStart` hook runs a script when a session starts, and whatever it prints can go to the screen and into the model's context. so i wrote one that checks where it is and who it's signed in as:

```bash
#!/bin/bash
work_dir="$HOME/.claude-work"
config_dir="${CLAUDE_CONFIG_DIR:-$HOME/.claude}"
config_dir="${config_dir%/}"
entrypoint="${CLAUDE_CODE_ENTRYPOINT:-unknown}"

if [[ "$config_dir" == "$HOME/.claude" ]]; then
  global_json="$HOME/.claude.json"
else
  global_json="$config_dir/.claude.json"
fi

email="${CLAUDE_CODE_USER_EMAIL:-}"
if [[ -z "$email" && -f "$global_json" ]]; then
  email=$(/usr/bin/plutil -extract oauthAccount.emailAddress raw -o - "$global_json" 2>/dev/null)
fi

in_desktop=false
if [[ "$entrypoint" == "claude-desktop" || "${__CFBundleIdentifier:-}" == "com.anthropic.claudefordesktop" ]]; then
  in_desktop=true
fi

problems=()
[[ "$in_desktop" == true && "$config_dir" == "$work_dir" ]] && problems+=("desktop session is on the work profile")
[[ "$in_desktop" == false && -z "${CLAUDE_CONFIG_DIR:-}" ]] && problems+=("terminal session is on the personal profile")
[[ "$config_dir" == "$work_dir" && -n "$email" && "$email" != *@company.com ]] && problems+=("work profile is signed in as $email")
[[ "$config_dir" != "$work_dir" && "$email" == *@company.com ]] && problems+=("personal profile is signed in as $email")

[[ "$config_dir" == "$work_dir" ]] && profile="work" || profile="personal"
banner="Claude account: ${email:-unknown} ($profile profile, ${config_dir/#$HOME/~})"

if [[ ${#problems[@]} -eq 0 ]]; then
  msg="$banner"
  ctx="$banner. Start your first reply in this session with one line stating exactly: $banner"
else
  joined=$(printf '%s; ' "${problems[@]}")
  msg="$banner. PROFILE MISMATCH: ${joined%; }."
  ctx="$msg Tell the user about this before doing anything else."
fi

/usr/bin/python3 -c 'import json,sys; print(json.dumps({"systemMessage": sys.argv[1], "hookSpecificOutput": {"hookEventName": "SessionStart", "additionalContext": sys.argv[2]}}))' "$msg" "$ctx"
```

a few notes on that:

- the desktop app sets `CLAUDE_CODE_ENTRYPOINT=claude-desktop` and `CLAUDE_CODE_USER_EMAIL` for its sessions. the CLI doesn't set the email, so the script falls back to reading `oauthAccount.emailAddress` out of the profile's `.claude.json`. `plutil` reads json fine and ships with macOS, so no `jq` needed.
- the personal profile's global config is `~/.claude.json`, which sits next to the folder, not inside it. any other config directory keeps it inside, at `<dir>/.claude.json`. that tripped me up for a minute.
- it checks both directions: wrong folder for the entry point, and wrong account for the folder.
- `systemMessage` is what you see. `additionalContext` is what the model sees. i use both.

register it in each profile's `settings.json`:

```json
"hooks": {
  "SessionStart": [
    {
      "matcher": "startup|resume|clear",
      "hooks": [
        { "type": "command", "command": "bash \"$HOME/.claude/hooks/profile-check.sh\"" }
      ]
    }
  ]
}
```

i keep one copy of the script. `~/.claude-work/hooks` is a symlink to `~/.claude/hooks`, so both profiles run the same file and there's nothing to keep in sync.

## always say who you are

the tripwire only went off when a session was on the wrong account. then i figured, why not have every session just tell me. that's what the banner line in the script is for. every session now starts with something like:

```
Claude account: me@company.com (work profile, ~/.claude-work)
```

and because of the `additionalContext` line, claude's first reply opens with the same line. i tested it with a throwaway `claude -p "hi"` on the work profile, and the first thing back was the account line, then "hi."

## and in the status line

a banner scrolls away. the status line doesn't. i already had a status line from another tool, and it only worked in repos that had that tool set up. so i wrapped it:

```bash
#!/bin/bash
input=$(cat)
config_dir="${CLAUDE_CONFIG_DIR:-$HOME/.claude}"
config_dir="${config_dir%/}"
if [[ "$config_dir" == "$HOME/.claude" ]]; then
  global_json="$HOME/.claude.json"
else
  global_json="$config_dir/.claude.json"
fi
email="${CLAUDE_CODE_USER_EMAIL:-}"
if [[ -z "$email" && -f "$global_json" ]]; then
  email=$(/usr/bin/plutil -extract oauthAccount.emailAddress raw -o - "$global_json" 2>/dev/null)
fi
if [[ "$config_dir" == "$HOME/.claude-work" ]]; then
  printf '\033[33m●\033[0m %s \033[2m· work\033[0m\n' "${email:-unknown}"
else
  printf '\033[32m●\033[0m %s \033[2m· personal\033[0m\n' "${email:-unknown}"
fi
helper="${CLAUDE_PROJECT_DIR:-.}/.claude/helpers/some-statusline.cjs"
[[ -f "$helper" ]] && printf '%s' "$input" | node "$helper"
exit 0
```

yellow dot is work, green dot is personal. the old status line still shows up underneath when a repo has it, and repos without it get the account line instead of nothing. point both profiles at it:

```json
"statusLine": {
  "type": "command",
  "command": "/Users/me/.claude/hooks/statusline.sh"
}
```

the status line command gets session json on stdin, so the wrapper reads it once and passes it along. if you read it and don't forward it, the tool underneath gets nothing.

## stuff that was still shared

once the accounts were split, i went looking for anything that still crossed over.

- **CLAUDE.md.** `~/.claude-work/CLAUDE.md` was a symlink to the personal one. so every personal session was loading my work instructions: the PR format, the repo list, the internal tool calls. split it. work got its own full copy, and the personal one dropped every work section. if you have a setup script at work that appends to CLAUDE.md, check which file it writes to the next time you run it.
- **hooks in settings.json.** my personal `settings.json` still had a couple of work hooks that injected reminders on every tool call. removed them from personal, left them in work.
- **plugins.** each profile has its own plugins, marketplaces, and enabled list. installing a plugin in the desktop app only installs it for personal. `claude plugin install` in the terminal only installs it for work. want it in both? install it twice. i did that with one i use everywhere.
- **skills.** separate folders, separate skills.
- **hooks and commands folders.** still shared, on purpose, through symlinks. a profile check that only lives in one profile isn't much of a check.

## gotchas

- **don't click "import CLI sessions"** if you run separate profiles. it imports whatever the CLI side has, and that's your other account.
- **scripts that call `claude` non-interactively** don't load `.zshrc`, so they never see the function. they land on `~/.claude`, which has no CLI login. they fail instead of quietly running on the wrong account. i'll take that.
- **check with `/status`.** after the last round of fixes i ran `/status` in each terminal session i already had open, and every one showed the work account. no restarts needed.
- **write the rules down where the agent can see them.** my global CLAUDE.md has a short table: which folder, which account, which entry point, and "if this doesn't match, say so immediately." the hook catches it, the table explains it.

## where it landed

every entry point goes to one account. every session says which one when it starts, and the status line keeps saying it. if something drifts, the first thing i see is a mismatch warning, not a week of transcripts in the wrong folder.

took longer than it should've. mostly because the first fix made it worse, and then i clicked a button.
