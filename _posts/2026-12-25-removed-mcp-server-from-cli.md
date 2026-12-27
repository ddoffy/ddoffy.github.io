---
layout: post
title: "I built an MCP server into my CLI, then deleted it"
date: 2026-12-25 17:00:00 -0600
category: technology
author: D. Doffy
tags: [mcp, ai, rust, aws, cli]
description: "Why daps went from an MCP server to plain subcommands and a versioned guide that AI agents can read."
---

In April 2026 I added an MCP server to [daps](https://github.com/ddoffy/daps), my Rust command-line tool for AWS Parameter Store. About six weeks later I deleted it. AI agents can still use daps. They now use the same commands I do.

## The problem

daps started in May 2025 as an interactive prompt: press Tab to walk through a tree of AWS parameters. That suits a person at a keyboard. It does not suit an AI assistant, which needs one command in, one result out, and no session to manage.

## What I tried first

On 17 April I added a server for the Model Context Protocol (MCP), the standard that lets AI assistants call external tools. It spoke JSON-RPC over standard input and output, and ended up with six tools: get, list, set, insert, search and refresh.

On 29 April I added ordinary subcommands such as `daps get` and `daps search`. The same operations now had two non-interactive interfaces.

## What I chose

On 1 June I removed the MCP server: 335 lines in one file, plus two dependencies that only it used. My commit message gave the reason in one line: "native CLI + interactive REPL only — no agent protocol layer".

Behind that line were three practical reasons:

- **Tokens.** In my experience MCP servers burn a lot of them. Many assistants load every tool description into the context, whether they need the tool or not.
- **Confusion.** A long list of tools also confuses the model.
- **Resources.** A local MCP server like this one has to start with the session and then stay running. A CLI starts when it is called, does its job and exits.

What works better for me is a skill, a short instruction file the agent loads only when it needs it, combined with native or custom CLIs. Once daps had subcommands, an agent with a shell could already do everything the server offered.

Agents still needed to learn how to use the tool, so in November I added `daps guide`. It prints a short reference that needs no AWS access. Its first line carries a hash of the content, and an agent that already holds that hash can ask again:

```sh
daps guide --if-changed <hash>
```

If nothing changed, it gets one line back instead of the whole guide.

In December I added [a short skill for daps](https://github.com/ddoffy/daps/blob/main/skills/daps/SKILL.md). It holds the daily commands and the safety rules, and points to the guide for everything else. An agent that has the skill rarely needs the guide. I keep both because the guide ships inside the program, so it always matches the installed version. A copied skill can go out of date.

## What it costs in tokens

I measured this in December 2026 with Claude Code. I sent the same short prompt to an agent that already had a shell, and counted the extra input tokens each addition caused.

| Added to the context | Extra tokens |
|---|---|
| The old daps MCP server, 6 tools | 734 |
| The daps skill, installed but not used | 42 |
| The daps skill, when used | 335 |
| `daps guide`, the full text | 1,054 |
| `daps guide --if-changed`, nothing new | 29 |
| GitHub's official MCP server, 48 tools | 21,266 |

For daps alone, MCP was not expensive. Its tool list was even smaller than the full guide. But its 734 tokens are there in every session, even if I never touch AWS. The skill costs 42 in those sessions, and 335 when the agent uses daps, so it adds less in both cases.

The real cost comes from adding servers up. One large server with its default tools took more than 21,000 tokens before I had asked it anything.

The skill was measured in an agent that already had skills switched on. That support has a cost of its own, which is not in the table. In my test it was more than the old server's 734 tokens, but you pay it once for all your skills. The commands and their results are not counted either.

Three runs of each gave identical counts, and Claude Sonnet 5.6 and Claude Opus 5.6 showed the same differences. The MCP servers were measured with all their tools loaded up front. Some assistants, including Claude Code by default, load tool descriptions only when needed, which shrinks this cost: [I measured that separately](/search-tools-before-loading-them/). I did not measure the other two reasons, confusion and resources: those are my experience from daily use.

## The trade-offs

- **An MCP server describes its tools to the client.** With a CLI, a skill or a person has to tell the agent how to use it.
- **A CLI needs shell access.** An assistant that cannot run commands cannot use daps at all. For those, MCP is still the right answer.
- **Output is now an interface.** `gets` and `search` print tab-separated lines, and failures go to standard error with a non-zero exit code. Changing that would break callers.

## What I got wrong

daps encrypts the values it caches on disk. Until December 2026, if you had not set an encryption key, it used one written in the public source code. Early versions printed a one-line warning; from April 2026 it appeared only in verbose mode. Anyone who could read such a cache could decrypt it. [Version 0.2.0](https://github.com/ddoffy/daps/releases/tag/v0.2.0) refuses to touch the cache without a key. If you used an older version without one, its release notes explain how to replace the cache.

A secure default that can fail silently is not a secure default.

## Start from the problem, not the technology

MCP is not bad, and a CLI is not always better. The right choice depends on the problem: who uses the tool, where the assistant runs, and what it should be allowed to do.

| The situation | Use | Because |
|---|---|---|
| The assistant has no shell | MCP | It cannot run a command |
| The users are not developers | MCP | They should not have to install a tool |
| Access must be limited | MCP | The server offers only what you wrote |
| Many people share one service | MCP | Sign-in, permissions and logs stay in one place |
| The agent already has a shell | CLI | It can run the tool today |
| People, scripts and CI need it too | CLI | You build, fix and document it once |
| A good CLI already exists | CLI | A wrapper must add something to be worth it |
| The tool is needed only sometimes | CLI | It costs few or no tokens in other sessions |
| The output is large | CLI | The agent can filter it before reading |
| Both groups need the same operations | Both | Neither interface reaches everyone |

The reasons in more detail:

### Use MCP when

- **The assistant has no shell**, such as a chat app in a browser or on a phone. *Why:* it cannot run a command, so a CLI is out of reach. MCP gives it a way in.
- **The users are not developers.** *Why:* they should not have to install a tool, set environment variables or read error output. Someone can set up the server once for all of them.
- **Access must be limited.** *Why:* a shell can run anything the user can. An MCP server offers only the operations you wrote, so "read these parameters, never change them" can be enforced on the server.
- **Many people share one service.** *Why:* a central server keeps sign-in, permissions and logs in one place, instead of putting credentials on every laptop.

### Use a CLI, with a skill or a guide, when

- **The agent already has a shell**, as coding agents usually do. *Why:* it can run the tool today. A server would add a second way to do the same thing.
- **People, scripts and CI need the tool too.** *Why:* they cannot easily use an MCP server, but everyone can run a command. You build, fix and document it once.
- **A good CLI already exists**, such as `git` or `aws`. *Why:* models have usually seen many examples of it. Wrap it only if you can name what the wrapper adds.
- **The tool is needed only sometimes.** *Why:* instructions loaded on demand cost little or nothing in the other sessions. Tool descriptions loaded up front cost tokens in all of them.
- **The output is large.** *Why:* the agent can filter it with a pipe, so only the useful lines reach the model. An MCP result usually goes into the context whole.

### Use both when

- **The same operations must serve both groups.** *Why:* neither interface reaches everyone. Keep the logic in one place and make each interface thin, or you will fix every bug twice.

### Why not just use the AWS CLI?

By my own rule, daps needs a reason to exist, because `aws` can already read and write parameters. For one known parameter, it is enough:

```sh
aws ssm get-parameter --name /app/prod/db --with-decryption \
  --query Parameter.Value --output text
```

The daps version is `daps get /app/prod/db`. Shorter is pleasant, but it is not a good enough reason. These are:

- **I often do not know the path.** I started daps to explore parameters by pressing Tab, one level at a time. It also has fuzzy search over the names.
- **Searching should not call AWS every time.** daps searches an encrypted local cache. `daps get` still asks AWS, so the value is current.
- **The defaults suit the job.** daps decrypts the value and prints only that. With the AWS CLI, a person or an agent has to remember the right flags each time.

The cache has a price: it can be out of date, and it puts encrypted copies of secrets on my disk. That is where I made the mistake described above.

If your agent only reads a few parameters whose names it knows, use the AWS CLI and skip daps. daps covers only Parameter Store and Secrets Manager, so it does not replace the AWS CLI for anything else.

### Why daps is a CLI

I am a developer, my agent has a shell, and I use the same tool by hand. Every one of those answers points to a CLI. If I had to give a support team safe access to a few parameters from a chat app, every answer would change, and I would build the MCP server again.

So the question is not "MCP or CLI?". It is "who needs this, from where, and what should they be allowed to do?". The technology follows from the answer.
