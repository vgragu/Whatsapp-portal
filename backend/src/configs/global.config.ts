import { Config } from './config.interface';

export const GLOBAL_CONFIG = (): Config => ({
  nest: {
    port: 3303,
  },
  cors: {
    enabled: true,
    origin: [
      'http://localhost:3000',
      'http://127.0.0.1:3000',
      'https://dev-wa.nibavlifts.com',
      ...(process.env.FRONTEND_URL ? process.env.FRONTEND_URL.split(',').map((origin) => origin.trim()) : []),
    ],
    methods: 'GET,HEAD,PUT,PATCH,POST,DELETE,OPTIONS',
    allowedHeaders: 'Content-Type, Authorization',
    credentials: true,
  },
  swagger: {
    enabled: true,
    title: 'Whatsapp portal API',
    description:
      'An API bridging seamless communication between web platforms, enabling synchronized data exchange and real-time interactions across multiple platforms.',
    version: '1.0',
    path: 'docs',   // ← FIXED
  },
  security: {
    expiresIn: 3600 * 24, // 24h
    bcryptSaltOrRound: 10,
  },
  redis: {
    host: process.env.REDIS_HOST || "",
    port: Number(process.env.REDIS_PORT),
    password: process.env.REDIS_PASSWORD || "",
  }
});
