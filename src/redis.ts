import Redis from "ioredis";
import dotenv from "dotenv";

dotenv.config({ quiet: true });

export const redis = new Redis({
  host: process.env.REDIS_HOST || "127.0.0.1",
  port: Number(process.env.REDIS_PORT) || 6379,
  password: process.env.REDIS_PASSWORD || undefined,
});

redis.on("error", (err) => {
  console.error("Redis Client Error:", err);
});

redis.on("ready", () => {
  console.log(
    "Redis Client Ready... connected to",
    process.env.REDIS_HOST || "127.0.0.1",
  );
});
