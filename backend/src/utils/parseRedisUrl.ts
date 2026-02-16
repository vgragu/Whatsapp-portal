export function parseRedisUrl(url: string) {
  const redisUrl = new URL(url);

  return {
    username: redisUrl.username || 'default',
    password: redisUrl.password,
    socket: {
      host: redisUrl.hostname,
      port: Number(redisUrl.port),
    },
  };
}
