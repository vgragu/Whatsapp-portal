export interface Config {
  nest: NestConfig;
  cors: CorsConfig;
  swagger: SwaggerConfig;
  security: SecurityConfig;
  redis:Redis
}

export interface NestConfig {
  port: number;
}

export interface CorsConfig {
  enabled: boolean;
  origin?: string | string[];
  methods?: string | string[];
  allowedHeaders?: string | string[];
  credentials?: boolean;
}

export interface SwaggerConfig {
  enabled: boolean;
  title: string;
  description: string;
  version: string;
  path: string;
}

export interface GraphqlConfig {
  playgroundEnabled: boolean;
  debug: boolean;
  schemaDestination: string;
  sortSchema: boolean;
}

export interface SecurityConfig {
  expiresIn: number;
  bcryptSaltOrRound: string | number;
}
export interface Redis{
  host:string;
  port:number;
  password:string;
}
