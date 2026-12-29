---
layout: post
title: "Add a search tool to your MCP server"
date: 2026-12-25 18:00:00 -0600
category: technology
author: D. Doffy
tags: [ai, mcp, agents, tokens]
description: "GitHub's MCP server puts 48 tools and 21,266 tokens in front of every request. Behind a search tool it was 2 tools and 227 tokens. How it works, and what it costs you."
---

> **Update, 29 December 2026:** Claude Code has had its own tool search on by default since [version 2.1.7](https://code.claude.com/docs/en/changelog), released 14 January 2026. At first it started only when MCP tool descriptions passed 10% of the context window. **With Claude Code, adding a search tool to the server is no longer worth it.** It still saves a few thousand tokens, but the client now does most of the job by itself, with your real tools and their permissions. It can still help with a client that has no tool search. See [a second benchmark](#a-second-benchmark-notion).

An MCP server hands over its whole tool list at the start of a session: every name, description and parameter. Unless the client holds it back, all of that reaches the agent before your request, and most of it will not be used.

On the command line we do not work that way. To find out what a tool supports, I do not read its whole manual. I search it with `rg` or `grep`, and read only the part that matches.

An MCP server can offer the same thing. Instead of listing all its tools, it lists two: one to search, and one to call what the search found.

## The problem

I measured GitHub's official MCP server, which has 48 tools. It added **21,266 tokens** before I had asked for anything. Tool definitions are sent again with every request in the session. Caching makes the repeats cheaper, but they still take up space.

Size is not the only cost. [Anthropic's documentation](https://platform.claude.com/docs/en/agents-and-tools/tool-use/tool-search-tool) says that Claude gets worse at picking the right tool once there are more than 30 to 50 to choose from.

## The idea

The server shows the agent only these:

- `search_tools(query)` returns the few tools that match, with their descriptions and parameters.
- `call_tool(name, arguments)` runs one of them.

A session then goes like this:

1. The agent reads your request: "list the open issues".
2. It calls `search_tools` with "list issues".
3. It gets back three matching tools instead of 48.
4. It calls `call_tool` with `list_issues` and the right arguments.

## How to build it

My first version counted matching words, and gave more weight to the tool's name. It is short enough to show the idea, but it [misses too much](#a-second-benchmark-notion):

```python
def search_tools(query, limit=3):
    words = re.findall(r"[a-z0-9]+", query.lower())

    def score(tool):
        name = tool["name"].lower()
        text = tool.get("description", "").lower()
        return sum(3 * (w in name) + (w in text) for w in words)

    hits = [t for t in catalog.values() if score(t) > 0]
    return sorted(hits, key=score, reverse=True)[:limit]


def call_tool(name, arguments):
    if name not in catalog:
        return error("Unknown tool. Use search_tools first.")
    return run(name, arguments)
```

`catalog` holds the full tool definitions, and `run` is whatever your server already does to run a tool.

You do not have to own the server. I put these two tools in a small Python program that starts GitHub's server, reads its tool list, and passes the calls through. GitHub's server did not change. [The code is on GitHub](https://github.com/ddoffy/mcp-tool-search), with the benchmark behind the numbers below. It is test code, not a finished product.

## What I measured

I used Claude Code in December 2026. First, a prompt that needs no tool at all:

| Setup | Extra tokens |
|---|---|
| All 48 tools listed | 21,266 |
| Search built into the client | 1,866 |
| Search added to the server | 227 |

The middle row is Claude Code's own tool search. It is on by default; I switched it off for the other rows with the `ENABLE_TOOL_SEARCH` environment variable. It keeps the server as it is, and loads full definitions only when needed.

Then a task that needs one tool: list the open issues of a repository.

| Setup | Requests | Input tokens, added up | Time |
|---|---|---|---|
| All 48 tools listed | 2 | 44,727 | 1.8 s |
| Search in the client | 3 | 10,807 | 2.4 s |
| Search in the server | 3 | about 7,200 | 2.4 s |

Searching needs one more request, and took about half a second longer. Search in the server still used about 84% fewer input tokens than listing everything.

These are averages of three runs with Claude Sonnet 5.6. Claude Opus 5.6 saved about the same. With search in the server, both models found and called the right tool in all six runs. The limits:

- I gave GitHub's server no real access, so the call itself failed. A real answer would add its own tokens to every row.
- The totals include cached tokens, which are billed at a lower price. Do not read 84% as the saving on your bill.
- It was one simple task. A vague request could need several searches, or miss the right tool.

## A second benchmark: Notion

On 29 December 2026 I repeated the test with Notion's official local MCP server (version 2.7.0, 24 tools), Claude Sonnet 5.6 and Claude Code, averaging three runs. The task was one search. The server had a dummy token and a dead API address, so the call failed on purpose.

| Setup | Extra tokens, no tool used | Requests | Input tokens, added up | Time |
|---|---|---|---|---|
| All 24 tools listed | 33,442 | 2 | 68,994 | 1.4 s |
| Search in the client | 997 | 3 | 10,117 | 2.0 s |
| Search in the server | 227 | 3 | 7,519 | 2.4 s |

Against the client's own search, the server-side search saved about 2,600 input tokens on the whole task.

I also ran the same search through the hosted Notion connector in Claude, with the client's search. Loading `notion-search` added 2,642 tokens, and the real results added 1,206. My program cannot wrap that connector, because it only starts local servers.

### Finding the right tool

Saving tokens is no use if the search returns the wrong tool. I wrote 30 requests for Notion's tools and checked whether an expected tool was in the top three. I then replaced word counting with BM25, which gives rare words more weight, and added a short list of synonyms.

| Requests | Word counting | BM25 with synonyms |
|---|---|---|
| 20 used while improving the search | 10 | 18 |
| 10 held back | 5 | 8 |

Trust the held-back row more: I added some synonyms after seeing which of the 20 failed. I did not collect these requests from real use; an AI assistant wrote them. The token numbers above were measured with word counting, and I have not run them again.

## What you give up

- **Permissions get blurry.** *Why:* the client sees only `call_tool`. If you allow it once for reading issues, you may also have allowed deleting files. Split it into `call_read_tool` and `call_write_tool`, and let the server refuse a write sent to the wrong one.
- **The client can no longer check the arguments.** *Why:* it does not know the real tool's parameters. The server must check them and return a clear error.
- **A tool the search cannot find does not exist.** *Why:* the agent sees no list to fall back on. Use the words your users use: if they say "ticket" and the tool only says "issue", it may be missed.

## When to use it

**Add search to the server when** it has many tools, each session uses only a few, and people connect with clients that have no tool search. *Why:* for those clients the saving is large. For Claude Code it is not worth it anymore.

**Use the client's search when** it has one. *Why:* there is nothing to build, and the client still sees each real tool, so permissions stay clear. The Claude API offers it too, through `defer_loading`.

**Do neither when** you have fewer than about ten tools, or use most of them every time. *Why:* there is little to save, and every task pays for the extra step. The old MCP server in my own CLI had 6 tools and cost 734 tokens. I would not add search to that.

## The same habit with a CLI

An agent with a shell can do this with no extra server. [daps](https://github.com/ddoffy/daps), my CLI for AWS parameters, has a guide for agents. To see what it can do with secrets, in version 0.2.0:

```sh
daps guide | rg -i secret
```

| What the agent reads | Extra tokens |
|---|---|
| The full guide | 1,054 |
| Only the matching lines | 184 |

That is 83% less, but there was a catch. The result included `secret-set`, which changes a secret in AWS. It did not include the heading above it, which said to confirm with the user first. A search returns the lines that match, not the warnings around them.

I fixed that in version 0.2.1. Each command that changes AWS now carries its own warning:

```
secret-set NAME [VALUE]   [ASK USER FIRST] update an existing secret
```

The same search now costs 206 tokens instead of 184. A test fails if one of those lines loses its warning.

So if you write a tool, put the warning on the same line as the command. If you use someone else's, search to find the command, then read its section before running anything that changes data. A warning is still only text: to be safe, give the agent credentials that can only read.

A skill follows the same idea: the agent sees a short description, and reads the rest only when needed. That is one reason [I replaced the MCP server in my CLI](/removed-mcp-server-from-cli/).

The rule behind all of them: **do not make the agent read what the task may not need. Give it a way to find it.**
