import Redis from "ioredis";

export class TokenBucketRateLimiter {
  private redis: Redis;

  constructor(redis: Redis) {
    this.redis = redis;

    // Define a custom Redis command using a Lua script for atomic operations
    // Keys:
    // KEYS[1] = token count key
    // KEYS[2] = last refreshed timestamp key
    // Args:
    // ARGV[1] = refill rate (tokens per second)
    // ARGV[2] = bucket capacity
    // ARGV[3] = requested tokens
    // ARGV[4] = current timestamp (ms)
    this.redis.defineCommand("tokenBucket", {
      numberOfKeys: 2,
      lua: `
        local rate = tonumber(ARGV[1])
        local capacity = tonumber(ARGV[2])
        local requested = tonumber(ARGV[3])
        local now = tonumber(ARGV[4])

        local last_tokens = tonumber(redis.call('get', KEYS[1]))
        if last_tokens == nil then
          last_tokens = capacity
        end

        local last_refreshed = tonumber(redis.call('get', KEYS[2]))
        if last_refreshed == nil then
          last_refreshed = now
        end

        local delta_ms = math.max(0, now - last_refreshed)
        local delta_tokens = (delta_ms / 1000) * rate

        local tokens = math.min(capacity, last_tokens + delta_tokens)

        if tokens >= requested then
          local remaining = tokens - requested
          redis.call('set', KEYS[1], remaining)
          redis.call('set', KEYS[2], now)
          
          local ttl = math.ceil(capacity / rate) * 2
          redis.call('expire', KEYS[1], ttl)
          redis.call('expire', KEYS[2], ttl)

          return { 1, math.floor(remaining) }
        else
          return { 0, math.floor(tokens) }
        end
      `,
    });
  }

  /**
   * Attempt to consume tokens from the bucket.
   * @param key Unique identifier for the bucket (e.g., user ID, IP address)
   * @param capacity Maximum number of tokens the bucket can hold
   * @param rate Tokens to refill per second
   * @param requested Number of tokens requested (default: 1)
   * @returns Object containing whether the request is allowed and remaining tokens
   */
  async consume(
    key: string,
    capacity: number,
    rate: number,
    requested: number = 1,
  ): Promise<{ allowed: boolean; remaining: number }> {
    const tokensKey = `ratelimit:${key}:tokens`;
    const timestampKey = `ratelimit:${key}:ts`;
    const now = Date.now();

    const result = await (this.redis as any).tokenBucket(
      tokensKey,
      timestampKey,
      rate,
      capacity,
      requested,
      now,
    );

    return {
      allowed: result[0] === 1,
      remaining: result[1],
    };
  }
}
