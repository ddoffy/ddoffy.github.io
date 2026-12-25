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

These are my observations from daily use, not a benchmark.

Agents still needed to learn how to use the tool, so in November I added `daps guide`. It prints a short reference that needs no AWS access. Its first line carries a hash of the content, and an agent that already holds that hash can ask again:

```sh
daps guide --if-changed <hash>
```

If nothing changed, it gets one line back instead of the whole guide.

## The trade-offs

- **An MCP server describes its tools to the client.** With a CLI, the agent has to be told to run `daps guide` first.
- **A CLI needs shell access.** An assistant that cannot run commands cannot use daps at all. For those, MCP is still the right answer.
- **Output is now an interface.** `gets` and `search` print tab-separated lines, and failures go to standard error with a non-zero exit code. Changing that would break callers.

## What I got wrong

daps encrypts the values it caches on disk. Until December 2026, if you had not set an encryption key, it used one written in the public source code. Early versions printed a one-line warning; from April 2026 it appeared only in verbose mode. Anyone who could read such a cache could decrypt it. [Version 0.2.0](https://github.com/ddoffy/daps/releases/tag/v0.2.0) refuses to touch the cache without a key. If you used an older version without one, its release notes explain how to replace the cache.

A secure default that can fail silently is not a secure default.

## When I would choose each

- **A skill plus a CLI first** when the agent already has a shell and people need the tool too.
- **MCP** when the assistant has no shell, or when you want to expose only a fixed set of operations.
