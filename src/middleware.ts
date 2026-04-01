import { Request, Response, NextFunction } from "express";
import { TokenBucketRateLimiter } from "./rate-limiter";

export interface RateLimiterOptions {
  capacity: number; // Max tokens in bucket
  rate: number; // Tokens refilled per second
  keyGenerator?: (req: Request) => string;
}

export function createRateLimiterMiddleware(
  limiter: TokenBucketRateLimiter,
  options: RateLimiterOptions,
) {
  const getKey =
    options.keyGenerator || ((req: Request) => req.ip || "unknown");

  return async (req: Request, res: Response, next: NextFunction) => {
    try {
      const key = getKey(req);
      const { allowed, remaining } = await limiter.consume(
        key,
        options.capacity,
        options.rate,
        1,
      );

      res.setHeader("X-RateLimit-Limit", options.capacity);
      res.setHeader("X-RateLimit-Remaining", Math.max(0, remaining));

      if (allowed) {
        next();
      } else {
        res.status(429).json({
          error: "Too Many Requests",
          message: "You have exceeded the allowed rate limit.",
        });
      }
    } catch (error) {
      console.error("Rate limiter error:", error);
      // In a production system, you might want to fail open if Redis is down
      // so you don't block legitimate traffic.
      next();
    }
  };
}
