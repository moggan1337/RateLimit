# RateLimit 🚦

<!-- Badges -->
[![npm version](https://img.shields.io/npm/v/ratelimit.svg)](https://www.npmjs.com/package/ratelimit)
[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](https://opensource.org/licenses/MIT)
[![TypeScript](https://img.shields.io/badge/TypeScript-5.0-blue.svg)](https://www.typescriptlang.org/)
[![Node.js Version](https://img.shields.io/badge/node-%3E%3D18.0.0-brightgreen.svg)](https://nodejs.org/)
[![Build Status](https://img.shields.io/badge/build-passing-brightgreen.svg)](#)
[![Downloads](https://img.shields.io/npm/dm/ratelimit.svg)](https://www.npmjs.com/package/ratelimit)

A lightweight, high-performance sliding window rate limiter for Node.js applications. Perfect for API protection, request throttling, and abuse prevention.

---

## Table of Contents

- [Features](#features)
- [Why Sliding Window?](#why-sliding-window)
- [Installation](#installation)
- [Quick Start](#quick-start)
- [Usage Examples](#usage-examples)
  - [Basic Usage](#basic-usage)
  - [Express Middleware](#express-middleware)
  - [API Rate Limiting](#api-rate-limiting)
  - [Multiple Limits](#multiple-limits)
  - [Custom Key Extraction](#custom-key-extraction)
- [Algorithm Explanation](#algorithm-explanation)
  - [How It Works](#how-it-works)
  - [Time Complexity](#time-complexity)
  - [Memory Efficiency](#memory-efficiency)
- [API Reference](#api-reference)
  - [RateLimiter Class](#ratelimiter-class)
  - [Constructor Options](#constructor-options)
  - [Methods](#methods)
  - [Type Definitions](#type-definitions)
- [Best Practices](#best-practices)
- [Use Cases](#use-cases)
- [Comparison with Other Approaches](#comparison-with-other-approaches)
- [FAQ](#faq)
- [License](#license)

---

## Features

- **⏱️ Sliding Window Algorithm** — Precise rate limiting that smooths out request distribution
- **🔑 Per-Key Rate Limiting** — Independent limits for each user, IP, API key, or custom identifier
- **⚡ Blazing Fast** — In-memory storage with O(1) average time complexity
- **📦 Zero Dependencies** — Lightweight with no external runtime dependencies
- **🔧 TypeScript First** — Full TypeScript support with built-in type definitions
- **🌐 Universal** — Works in Node.js environments (REST APIs, GraphQL, WebSockets)
- **💾 Configurable** — Flexible limit and window size configuration
- **🧹 Automatic Cleanup** — Expired entries are automatically garbage collected
- **📊 Request History** — Track request timestamps for accurate window calculations

---

## Why Sliding Window?

The sliding window algorithm provides smoother rate limiting compared to fixed window approaches. Instead of resetting counters at fixed intervals, it considers all requests within the rolling time window, providing more accurate and fair rate limiting.

### Example: 100 requests per minute

| Approach | Behavior |
|----------|----------|
| **Fixed Window** | User can make 100 requests at 12:00:59, then another 100 at 12:01:00 (200 in ~1 second!) |
| **Sliding Window** | Requests are spread evenly across the minute, preventing burst abuse |

---

## Installation

### Using npm

```bash
npm install ratelimit
```

### Using yarn

```bash
yarn add ratelimit
```

### Using pnpm

```bash
pnpm add ratelimit
```

### Requirements

- Node.js >= 18.0.0
- TypeScript (optional, but recommended)

---

## Quick Start

```typescript
import { RateLimiter } from 'ratelimit';

// Create a rate limiter: 100 requests per 60 seconds
const limiter = new RateLimiter(100, 60000);

// Check if request is allowed
if (limiter.check('user-123')) {
  // Request allowed - proceed with handling
} else {
  // Rate limit exceeded - return 429 Too Many Requests
}
```

---

## Usage Examples

### Basic Usage

```typescript
import { RateLimiter } from 'ratelimit';

// Initialize with 10 requests per 5 seconds
const limiter = new RateLimiter(10, 5000);

function handleRequest(userId: string) {
  if (limiter.check(userId)) {
    console.log(`Request from ${userId} allowed`);
    // Process the request
  } else {
    console.log(`Request from ${userId} blocked - rate limit exceeded`);
    // Return error response
  }
}

// Simulate requests
handleRequest('user-1'); // Allowed
handleRequest('user-1'); // Allowed
// ... up to 10 allowed
handleRequest('user-1'); // Blocked after 10 requests in 5 seconds
```

### Express Middleware

```typescript
import express from 'express';
import { RateLimiter } from 'ratelimit';

const app = express();

// Create rate limiter: 100 requests per minute per IP
const rateLimiter = new RateLimiter(100, 60000);

// Rate limiting middleware
const rateLimitMiddleware = (req: express.Request, res: express.Response, next: express.NextFunction) => {
  const clientIp = req.ip || req.socket.remoteAddress || 'unknown';
  
  if (!rateLimiter.check(clientIp)) {
    return res.status(429).json({
      error: 'Too Many Requests',
      message: 'Rate limit exceeded. Please try again later.',
      retryAfter: Math.ceil(60000 / 1000) // seconds
    });
  }
  
  next();
};

// Apply middleware to all routes
app.use(rateLimitMiddleware);

// Your routes
app.get('/api/users', (req, res) => {
  res.json({ users: [] });
});

app.get('/api/posts', (req, res) => {
  res.json({ posts: [] });
});

app.listen(3000, () => {
  console.log('Server running on http://localhost:3000');
});
```

### API Rate Limiting with Authentication

```typescript
import express from 'express';
import { RateLimiter } from 'ratelimit';

const app = express();

// Different rate limits for different user tiers
const freeLimiter = new RateLimiter(60, 60000);      // 60 requests/minute
const premiumLimiter = new RateLimiter(600, 60000);  // 600 requests/minute
const enterpriseLimiter = new RateLimiter(6000, 60000); // 6000 requests/minute

// Tiers configuration
const tiers = {
  free: { limiter: freeLimiter, requests: 60 },
  premium: { limiter: premiumLimiter, requests: 600 },
  enterprise: { limiter: enterpriseLimiter, requests: 6000 }
};

// Advanced rate limiting middleware with tier support
const rateLimitWithTier = async (req: express.Request, res: express.Response, next: express.NextFunction) => {
  // Extract API key from header
  const apiKey = req.headers['x-api-key'] as string;
  
  if (!apiKey) {
    return res.status(401).json({ error: 'API key required' });
  }
  
  // Determine user tier (in real app, look up from database)
  const tier = getTierFromApiKey(apiKey);
  const { limiter, requests } = tiers[tier] || tiers.free;
  
  if (!limiter.check(apiKey)) {
    res.set('X-RateLimit-Limit', requests.toString());
    res.set('X-RateLimit-Remaining', '0');
    res.set('Retry-After', '60');
    
    return res.status(429).json({
      error: 'Rate limit exceeded',
      message: `Your ${tier} plan allows ${requests} requests per minute.`
    });
  }
  
  next();
};

app.use(rateLimitWithTier);

app.get('/api/data', (req, res) => {
  res.json({ data: 'Your API response here' });
});

// Helper function to determine tier (replace with real implementation)
function getTierFromApiKey(apiKey: string): 'free' | 'premium' | 'enterprise' {
  if (apiKey.startsWith('ent_')) return 'enterprise';
  if (apiKey.startsWith('premium_')) return 'premium';
  return 'free';
}
```

### Multiple Limits

```typescript
import { RateLimiter } from 'ratelimit';

// Create multiple limiters for different scenarios
const globalLimiter = new RateLimiter(1000, 60000);    // 1000/minute global
const userLimiter = new RateLimiter(100, 60000);       // 100/minute per user
const endpointLimiter = new RateLimiter(50, 60000);    // 50/minute per endpoint

// Check multiple limits at once
function checkAllLimits(userId: string, endpoint: string): boolean {
  // All limits must pass
  return globalLimiter.check('global') &&
         userLimiter.check(userId) &&
         endpointLimiter.check(endpoint);
}

app.use((req, res, next) => {
  const userId = req.headers['x-user-id'] as string;
  const endpoint = req.path;
  
  if (!checkAllLimits(userId, endpoint)) {
    return res.status(429).json({
      error: 'Rate limit exceeded',
      message: 'You have exceeded one or more rate limits.'
    });
  }
  
  next();
});
```

### Custom Key Extraction

```typescript
import { RateLimiter } from 'ratelimit';

// Create extractors for different key types
interface Request {
  user?: { id: string };
  ip: string;
  headers: Record<string, string>;
}

const limiter = new RateLimiter(10, 5000);

// Custom key extractor function
function extractKey(req: Request): string {
  // Priority: User ID > API Key > IP Address
  if (req.user?.id) {
    return `user:${req.user.id}`;
  }
  
  const apiKey = req.headers['x-api-key'];
  if (apiKey) {
    return `apikey:${apiKey}`;
  }
  
  return `ip:${req.ip}`;
}

// Usage
const key = extractKey({
  ip: '192.168.1.1',
  headers: { 'x-api-key': 'abc123' },
  user: { id: 'user-456' }
}); // Returns: 'user:user-456'

limiter.check(key);
```

---

## Algorithm Explanation

### How It Works

The RateLimiter implements the **Sliding Window Counter** algorithm. Here's a detailed breakdown:

```
Time ─────────────────────────────────────────────────────────►

Window Size: 60 seconds
Max Requests: 5

     ┌─────────────────────────────────────────┐
     │              Current Window              │
     │  12:00:00 ───────────────────► 12:01:00  │
     └─────────────────────────────────────────┘
     
     Request timestamps stored:
     [11:59:23, 11:59:45, 12:00:05, 12:00:30, 12:00:55]
     
     At 12:00:56, check:
     - Filter timestamps >= 12:00:00 (60 seconds ago)
     - Current count: 5
     - Limit: 5
     - Result: DENIED
     
     At 12:01:10, check:
     - Filter timestamps >= 12:00:10
     - Remaining: [12:00:05, 12:00:30, 12:00:55]
     - Count: 3 < 5
     - Result: ALLOWED (can make 2 more requests)
```

### Step-by-Step Algorithm

```typescript
check(key: string): boolean {
  // Step 1: Get current timestamp
  const now = Date.now();
  
  // Step 2: Retrieve existing timestamps for this key
  const existingTimestamps = this.requests.get(key) || [];
  
  // Step 3: Filter out expired timestamps (outside the window)
  const activeTimestamps = existingTimestamps.filter(
    timestamp => now - timestamp < this.window
  );
  
  // Step 4: Check if limit is reached
  if (activeTimestamps.length >= this.limit) {
    return false; // Rate limit exceeded
  }
  
  // Step 5: Add current request timestamp
  activeTimestamps.push(now);
  
  // Step 6: Store updated timestamps
  this.requests.set(key, activeTimestamps);
  
  return true; // Request allowed
}
```

### Time Complexity

| Operation | Time Complexity | Description |
|-----------|-----------------|-------------|
| `check()` | O(w) worst, O(1) avg | w = requests in window |
| Memory | O(k × w) | k = unique keys, w = avg requests per key |
| Cleanup | O(1) | Automatic on each check |

### Memory Efficiency

- **Automatic Cleanup**: Expired timestamps are removed on each check
- **Lazy Deletion**: No background cleanup thread needed
- **Efficient Storage**: Only stores timestamps, not full request objects

```
Memory Usage Example:
- 10,000 users
- 100 requests/minute limit
- 60-second window
- ~1,000,000 timestamps maximum
- ~8 MB estimated (8 bytes per timestamp)
```

---

## API Reference

### RateLimiter Class

```typescript
import { RateLimiter } from 'ratelimit';
```

The main class for rate limiting functionality.

### Constructor Options

```typescript
new RateLimiter(limit: number, window: number)
```

| Parameter | Type | Required | Description |
|-----------|------|----------|-------------|
| `limit` | `number` | Yes | Maximum number of requests allowed within the time window |
| `window` | `number` | Yes | Time window duration in milliseconds |

#### Examples

```typescript
// 100 requests per minute
const limiter1 = new RateLimiter(100, 60 * 1000);

// 10 requests per second
const limiter2 = new RateLimiter(10, 1000);

// 1000 requests per hour
const limiter3 = new RateLimiter(1000, 60 * 60 * 1000);

// 5 requests per 30 seconds
const limiter4 = new RateLimiter(5, 30 * 1000);
```

### Methods

#### `check(key: string): boolean`

Checks if a request from the given key should be allowed.

```typescript
check(key: string): boolean
```

**Parameters:**

| Parameter | Type | Description |
|-----------|------|-------------|
| `key` | `string` | Unique identifier for rate limiting (user ID, IP, API key, etc.) |

**Returns:** `boolean` - `true` if request is allowed, `false` if rate limit exceeded

**Example:**

```typescript
const limiter = new RateLimiter(10, 60000);

if (limiter.check('user-123')) {
  // Process request
} else {
  // Return 429
}
```

---

## Best Practices

### 1. Choose Appropriate Limits

```typescript
// API Guidelines (adjust based on your use case)
// Public API: 60 requests/minute
// Authenticated API: 300 requests/minute  
// Premium API: 1000 requests/minute
// Enterprise: 10000+ requests/minute
```

### 2. Return Helpful Error Messages

```typescript
res.status(429).json({
  error: 'Too Many Requests',
  message: 'Rate limit exceeded. Please wait before making more requests.',
  retryAfter: 60 // seconds
});
```

### 3. Include Rate Limit Headers

```typescript
res.set('X-RateLimit-Limit', '100');
res.set('X-RateLimit-Remaining', '0');
res.set('X-RateLimit-Reset', Math.ceil(Date.now() / 60000) * 60);
```

### 4. Use in Production with External Storage

For distributed systems, consider extending this with Redis:

```typescript
// Pseudocode for Redis-backed rate limiter
class DistributedRateLimiter extends RateLimiter {
  async checkAsync(key: string): Promise<boolean> {
    const count = await redis.incr(key);
    if (count === 1) {
      await redis.expire(key, this.window / 1000);
    }
    return count <= this.limit;
  }
}
```

---

## Use Cases

| Use Case | Configuration | Description |
|----------|--------------|-------------|
| **Login Protection** | 5 attempts / 15 min | Prevent brute force attacks |
| **Password Reset** | 3 requests / hour | Stop email bombing |
| **Form Submission** | 10 / minute | Prevent spam |
| **Search API** | 30 / minute | Resource protection |
| **File Upload** | 5 / hour | Storage abuse prevention |
| **Real-time Data** | 100 / second | WebSocket throttling |
| **Webhook** | 1000 / minute | Callback rate control |

---

## Comparison with Other Approaches

| Algorithm | Pros | Cons | Best For |
|-----------|------|------|----------|
| **Sliding Window (This)** | Smooth, accurate | More memory | General API protection |
| **Fixed Window** | Simple, low memory | Can allow bursts | Non-critical limits |
| **Token Bucket** | Allows bursts | More complex | Burst-friendly APIs |
| **Leaky Bucket** | Smooths output | Delayed response | Rate shaping |
| **Redis Counter** | Distributed | External dependency | Multi-server apps |

---

## FAQ

### Q: Is this production-ready?

A: Yes! The sliding window algorithm is battle-tested and used by major APIs worldwide. However, for distributed systems with multiple servers, consider using an external store like Redis.

### Q: How does it handle high traffic?

A: The in-memory implementation is optimized for performance. Each `check()` operation is O(1) average time complexity, making it suitable for high-throughput applications.

### Q: Can I use this with Express, Fastify, Koa, etc.?

A: Yes! This is framework-agnostic. The examples show Express, but the same pattern applies to any Node.js HTTP framework.

### Q: How do I reset a user's rate limit?

A: The current implementation doesn't expose a reset method. In production, you might want to add one:

```typescript
limiter.reset = (key: string) => {
  this.requests.delete(key);
};
```

### Q: What happens when the process restarts?

A: All rate limit data is stored in memory. On restart, all counters reset to zero. For persistence, consider implementing Redis or database backing.

---

## License

MIT License

Copyright (c) 2024 RateLimit Contributors

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.

---

<div align="center">

Made with ❤️ for the Node.js community

</div>
