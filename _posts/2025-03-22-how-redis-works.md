---
layout: post
title: How Redis works
date: 2025-03-22 14:35
category: technology
author: D. Doffy
tags: [redis]
summary: A beginner-friendly explanation of how Redis works, including skip lists and their role in making Redis fast.
---

Redis is an open-source, in-memory data structure store that is widely used as a database, cache, and message broker. Its speed and efficiency make it a popular choice for applications requiring low-latency data access. In this post, we will explore how Redis works, with a focus on skip lists and their implementation.

## What is Redis?

Redis stands for **Remote Dictionary Server**. It stores data in key-value pairs and supports various data structures such as strings, hashes, lists, sets, and sorted sets. Redis keeps its whole dataset in memory, which makes reads and writes extremely fast. It can also save the data to disk, so it survives a restart.

## How Skip Lists Work

A **skip list** is a data structure that allows fast search, insertion, and deletion operations. It is an alternative to balanced trees and is particularly useful in scenarios where maintaining balance is complex or costly.

### Structure of a Skip List

A skip list consists of multiple levels of linked lists:
- The bottom level contains all the elements in sorted order.
- Higher levels act as "express lanes" to skip over multiple elements, reducing the number of comparisons needed during search operations.

Each element in the skip list has a random chance of being promoted to a higher level. This randomness keeps the skip list balanced on average, without any rebalancing work.

### Operations in a Skip List

1. **Search**: Start at the topmost level and move forward until the target element is found or the next element is greater than the target. If the target is not found, move down a level and repeat.
2. **Insertion**: Search for the right position, insert the element at the bottom level, and randomly decide whether to promote it to higher levels.
3. **Deletion**: Remove the element from all levels where it exists.

The time complexity for search, insertion, and deletion in a skip list is O(log n) on average. The worst case is O(n), but it is very unlikely.

## Skip Lists in Redis

Redis uses skip lists to implement larger **sorted sets** (data type `zset`). Small ones use a more compact format, [covered below](#small-sorted-sets-use-a-listpack). A sorted set is a collection of unique elements, each associated with a score. The elements are stored in order of their scores (elements with the same score are sorted alphabetically, byte by byte), allowing efficient range queries and rank-based operations.

### Why Skip Lists?

Skip lists are chosen for sorted sets in Redis because:
- Search, insertion, and deletion take O(log n) time on average, similar to balanced trees.
- They are simple to implement and maintain compared to balanced trees.
- They allow efficient range queries, which are essential for many Redis use cases.

### Implementation in Redis

Once a sorted set outgrows the compact format, Redis implements it using two data structures:
1. **Hash Table**: Maps elements to their scores for O(1) lookups.
2. **Skip List**: Maintains the elements in sorted order for efficient range queries and rank-based operations.

When you perform an operation on a sorted set stored this way, Redis uses the hash table for direct lookups and the skip list for range-based queries. This combination ensures both speed and flexibility.

### Small Sorted Sets Use a Listpack

Redis doesn't always use a skip list for sorted sets. In Redis 7, a small one is stored as a **listpack**, a compact format that saves memory. By default, a sorted set stays a listpack while both of these are true:

| Limit | Default | Setting |
|---|---|---|
| Number of elements | up to 128 | `zset-max-listpack-entries` |
| Size of each element | up to 64 bytes | `zset-max-listpack-value` |

Past either limit, Redis converts it to the skip list and hash table described above.

To see which one a key uses, run `OBJECT ENCODING`:

```bash
ZADD scores 10 "alice"
OBJECT ENCODING scores
# Output: "listpack"
```

For a larger sorted set, the output is `"skiplist"`.

## Strings in Redis

Strings are the simplest and most commonly used data type in Redis. A string in Redis is a sequence of bytes, and it can represent text, numbers, or binary data. Strings are versatile and can be used in a variety of ways.

### Key Features of Strings

1. **Storage of Simple Values**: Strings can store values such as text, integers, or floating-point numbers.
2. **Efficient Operations**: Redis provides commands to manipulate strings efficiently, such as appending, incrementing, or decrementing values.
3. **Binary Safety**: Strings in Redis are binary-safe, meaning they can store any sequence of bytes, including images or serialized objects.

### Common Use Cases for Strings

- **Caching**: Store frequently accessed data, such as user sessions or configuration settings.
- **Counters**: Use strings to implement counters with commands like `INCR` and `DECR`.
- **Serialized Objects**: Store a whole object, such as a JSON document, under one key. (For message queues, use lists or streams instead.)

### Commands for Strings

Here are some commonly used commands for working with strings in Redis:

- `SET key value`: Set the value of a key.
- `GET key`: Get the value of a key.
- `APPEND key value`: Append a value to a key, creating the key if it doesn't exist.
- `INCR key`: Increment the value of a key by 1.
- `DECR key`: Decrement the value of a key by 1.
- `STRLEN key`: Get the length, in bytes, of the value stored at a key.

### Example

```bash
SET user:1001 "John Doe"
GET user:1001
# Output: "John Doe"

INCR page:views
GET page:views
# Output: "1"

APPEND user:1001 " - Active"
GET user:1001
# Output: "John Doe - Active"
```

Strings are a fundamental building block in Redis and are often used in combination with other data types to build more complex data models.

## Why is Redis Extremely Fast?

Redis achieves its speed through several design choices:
- **In-Memory Storage**: All data is stored in memory, eliminating the need for disk I/O during normal operations.
- **Efficient Data Structures**: Redis uses optimized data structures like skip lists, hash tables, and listpacks to minimize overhead.
- **Single-Threaded Command Execution**: Redis runs commands one at a time in a single thread, avoiding the cost of locks and thread synchronization. Other threads help with work such as disk syncs and, if enabled, network I/O.
- **Pipelining**: Redis supports pipelining, which lets a client send multiple commands without waiting for each reply. This saves network round trips.

## Conclusion

Redis is a powerful tool for building high-performance applications. Its use of skip lists for sorted sets is a prime example of how thoughtful design choices can lead to exceptional performance. By understanding the underlying data structures like skip lists, you can better appreciate the efficiency and versatility of Redis.

If you're new to Redis, start by experimenting with basic commands and data structures. As you gain experience, explore advanced features like sorted sets and pipelines to unlock the full potential of Redis.

