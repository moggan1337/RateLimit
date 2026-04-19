# RateLimit 🚦

**Rate Limiting** - Sliding window algorithm.

## Features

- **⏱️ Sliding Window** - Accurate rate limiting
- **🔑 Per-Key** - Limit per user/IP/key
- **⚡ Fast** - In-memory, O(1)

## Installation

```bash
npm install ratelimit
```

## Usage

```typescript
import { RateLimiter } from 'ratelimit';

// 100 requests per minute
const limiter = new RateLimiter(100, 60000);

app.use((req, res, next) => {
  const key = req.ip;
  if (!limiter.check(key)) {
    return res.status(429).json({ error: 'Too many requests' });
  }
  next();
});
```

## Algorithm

Uses sliding window counter:
1. Track timestamps of requests
2. Remove expired timestamps
3. Check count < limit

## API

```typescript
new RateLimiter(limit: number, window: number)
// limit: max requests
// window: time window in ms
```

## License

MIT
