---
layout: post
title: "Let the agent search for tools instead of reading them all"
date: 2026-12-25 18:00:00 -0600
category: technology
author: D. Doffy
tags: [ai, mcp, agents, tokens]
description: "One MCP server put 21,266 tokens in front of my request. With tool search it was 1,866. What I measured, and when it is not worth it."
---

Connect an AI agent to a few tool servers and it starts every session by reading. It reads the name, description and parameters of every tool, and all of that comes before your request. Most of those tools will not be used.

There is a better order: read the request first, then look for the tool.

## The problem

Tool definitions sit at the start of the model's context, ahead of your message. They are sent again with every request in the session. Caching makes the repeats cheaper, but they still take up space.

I measured GitHub's official MCP server, which has 48 tools. It added **21,266 tokens** before I had asked for anything.

Size is not the only cost. [Anthropic's documentation](https://platform.claude.com/docs/en/agents-and-tools/tool-use/tool-search-tool) says that Claude gets worse at picking the right tool once there are more than 30 to 50 to choose from.

## The idea

Give the agent one extra tool, whose only job is to find other tools:

1. The agent starts with the search tool and little else.
2. It reads your request.
3. It searches for a tool that fits.
4. Only the matching definitions are loaded.
5. It calls the tool.

We already work this way on the command line. To find out what a tool supports, I do not read its whole manual. I search it with `rg` or `grep`, and read only the part that matches.

## What I measured

I used Claude Code in December 2026, with the same GitHub server, and switched tool search off and on. First, a prompt that needs no tool at all:

| Setup | Extra tokens |
|---|---|
| All 48 tools loaded | 21,266 |
| Tool search | 1,866 |

That is 91% less. It is not zero, because the agent still has to know what it can search for.

Then a task that needs one tool: list the open issues of a repository.

| Whole task | All loaded | Tool search |
|---|---|---|
| Requests to the model | 2 | 3 |
| Input tokens, all requests added up | 44,727 | 10,807 |
| Time | about 1.8 s | about 2.4 s |

Tool search needed one more request, and was about half a second slower. It still used 76% fewer input tokens.

These are the Claude Sonnet 5.6 numbers, and three runs gave identical token counts. Claude Opus 5.6 also saved 91% and 76%. Three limits to keep in mind:

- I gave the server no real GitHub access, so the call itself failed. A real answer would add its own tokens to both columns.
- The token totals include cached tokens, which are billed at a lower price. Do not read 76% as the saving on your bill.
- I tested one simple task. I did not measure whether the agent picks better tools.

## How to add it to your own agent

With the Claude API, add the search tool and mark the others with `defer_loading`:

```python
tools = [
    {"type": "tool_search_tool_bm25_20251119", "name": "tool_search_tool_bm25"},
    {
        "name": "list_issues",
        "description": "List the issues of a GitHub repository",
        "input_schema": {
            "type": "object",
            "properties": {"repo": {"type": "string"}},
            "required": ["repo"],
        },
        "defer_loading": True,
    },
    # ...the other tools, also deferred
]
```

You still send every definition to the API. The API keeps the deferred ones out of the model's context until a search finds them. You can also write the search yourself, for example with embeddings.

Claude Code has this built in. The `ENABLE_TOOL_SEARCH` environment variable turns it on or off.

## Descriptions now matter more

A tool that the search cannot find does not exist for the agent. So:

- **Use the words your users use.** *Why:* the search matches names, descriptions and parameters. If people say "ticket" and the tool only says "issue", it may be missed.
- **Give related tools the same prefix**, such as `github_`. *Why:* one search then finds the whole group.
- **Keep the three to five most used tools loaded.** *Why:* searching for something you need every time is a wasted step.

## When not to use it

- **You have fewer than about ten tools.** *Why:* there is little to save. The old MCP server in my own CLI had 6 tools and cost 734 tokens, less than the 1,866 that tool search still used here.
- **Every request uses most of the tools.** *Why:* you load them all anyway, and pay for the search too.
- **Half a second matters more than tokens.** *Why:* the search is an extra step before the first tool call.

## The same habit with a CLI

An agent with a shell can do this today, with no special feature. [daps](https://github.com/ddoffy/daps), my CLI for AWS parameters, has a guide for agents. To see what it can do with secrets:

```sh
daps guide | rg -i secret
```

| What the agent reads | Extra tokens |
|---|---|
| The full guide | 1,054 |
| Only the matching lines | 184 |

That is 83% less, but there is a catch. The result includes `secret-set`, which changes a secret in AWS. It does not include the heading above it, which says to confirm with the user first. A search returns the lines that match, not the warnings around them.

So search to find the command, then read its section before running anything that changes data. If you write the tool, put the warning on the same line as the command.

A skill follows the same idea: the agent sees a short description, and reads the rest only when needed. That is one reason [I replaced the MCP server in my CLI](/removed-mcp-server-from-cli/).

The rule behind all of them: **do not make the agent read what the task may not need. Give it a way to find it.**
