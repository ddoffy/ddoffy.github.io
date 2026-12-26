---
layout: page
title: Privacy of comments
description: "What is stored when you comment on ddoffy.org, and how to have it deleted."
comments: false
---

Comments on this site run on [Remark42](https://remark42.com/), open-source software on a server I operate myself. Traffic to it passes through Cloudflare. You can read every post without signing in.

## What is stored when you comment

- Your public name, your profile picture, and an ID made from your account at the service you sign in with. Remark42 does not ask Google or GitHub for your email address, and it never sees your password.
- Your comments and votes, with the time and the page.
- A keyed hash of your IP address with each comment and vote, to limit abuse. The address itself is not stored with them.

Your name, picture, ID and comments are public, and search engines may index them.

The server log records requests: the address asked for, the time, a shortened hash of the IP address, and the start of what was submitted. Some error lines can contain an IP address.

## In your browser

Signing in sets cookies that keep you signed in, by default for 200 hours after your last visit. The comment box also uses local storage for unsent text and display settings such as the sort order. Comments load only when you scroll near them or follow a link to a comment.

## Other parties

The service you sign in with knows that you signed in. I do not sell this data or use it for advertising.

## Deleting your data

To delete your comments, profile data and picture, sign in, click your name in the comment box, choose "Request deletion of my data" and send the email it prepares. Or write to [cuongnsm@gmail.com](mailto:cuongnsm@gmail.com). I complete each request by hand.

Some things are not removed at that moment:

- Votes you gave on other people's comments stay counted, and stay linked to your account ID.
- Server logs stay until they are replaced by newer ones.
- Up to ten automatic daily backups keep older copies until newer ones replace them.
