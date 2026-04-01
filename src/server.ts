import dotenv from "dotenv";
dotenv.config({ quiet: true });

import express from "express";
import { redis } from "./redis";
import { TokenBucketRateLimiter } from "./rate-limiter";
import { createRateLimiterMiddleware } from "./middleware";

const app = express();

const limiter = new TokenBucketRateLimiter(redis);

const rateLimitMiddleware = createRateLimiterMiddleware(limiter, {
  capacity: Number(process.env.RATE_LIMIT_CAPACITY) || 5,
  rate: Number(process.env.RATE_LIMIT_REFILL_RATE) || 1,
});

// Apply rate limiter to all routes
app.use(rateLimitMiddleware);

app.get("/", (req, res) => {
  res.json({ message: "Health Check Route" });
});

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => {
  console.log(`Server is running at http://localhost:${PORT}`);
});
