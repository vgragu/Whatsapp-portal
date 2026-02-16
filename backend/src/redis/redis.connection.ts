import IORedis from "ioredis";

let redisClient: IORedis | null = null;

export const getRedisConnection = () => {
  if (!redisClient) {
    const redisUrl: string = process.env.REDIS_URL ?? "redis://127.0.0.1:6379";

    redisClient = new IORedis(redisUrl, {
      maxRetriesPerRequest: null,
      enableReadyCheck: true,
      lazyConnect: false,
    });

    redisClient.on("connect", () => {
      console.log("Redis connected");
    });

    redisClient.on("error", (err) => {
      console.error("Redis error:", err);
    });
  }

  return redisClient;
};
