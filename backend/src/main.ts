import { HttpAdapterHost, NestFactory } from '@nestjs/core';
import { ConfigService } from '@nestjs/config';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import { ValidationPipe } from '@nestjs/common';
import cookieParser from 'cookie-parser';
import { AppModule } from './modules/app/app.module';
import { API_PREFIX } from './shared/constants/global.constants';
import { CorsConfig, SwaggerConfig } from './configs/config.interface';
import { MyLogger } from './modules/logger/logger.service';
import { InvalidFormExceptionFilter } from './filters/invalid.form.exception.filter';
import { AllExceptionsFilter } from './filters/all.exceptions.filter';
import { PrismaClientExceptionFilter } from './filters/prisma.exceptions.filter';


// eslint-disable-next-line @typescript-eslint/no-var-requires
const dotenv = require('dotenv');
const { join } = require('path');

async function bootstrap() {
  dotenv.config({ path: join(process.cwd(), '.env') });
  const app = await NestFactory.create(AppModule, {
    logger: ['error', 'warn', 'log'],
  });

  const configService = app.get<ConfigService>(ConfigService);
  const corsConfig = configService.get<CorsConfig>('cors');
  const swaggerConfig = configService.get<SwaggerConfig>('swagger');
  const port = configService.get<number>('nest.port') || 3303;

  // CORS
  if (corsConfig?.enabled) {
    app.enableCors({
      origin: corsConfig.origin,
      methods: corsConfig.methods,
      allowedHeaders: corsConfig.allowedHeaders,
      credentials: corsConfig.credentials,
    });
  }

  const httpAdapterHost = app.get(HttpAdapterHost);
  const myLogger = app.get(MyLogger);

  app.setGlobalPrefix(API_PREFIX);

  app.useGlobalFilters(
    new AllExceptionsFilter(httpAdapterHost, myLogger),
    new InvalidFormExceptionFilter(),
    new PrismaClientExceptionFilter(
      myLogger,
      httpAdapterHost.httpAdapter,
    ),
  );

  app.useGlobalPipes(
    new ValidationPipe({ whitelist: true, forbidNonWhitelisted: true, transform: true }),
  );

  // eslint-disable-next-line @typescript-eslint/no-unsafe-call
  app.use(cookieParser());

  // Swagger setup

  if (swaggerConfig?.enabled) {
    const options = new DocumentBuilder()
      .setTitle(swaggerConfig.title)
      .setDescription(swaggerConfig.description)
      .setVersion(swaggerConfig.version)
      .addBearerAuth()
      .build();

    const document = SwaggerModule.createDocument(app, options);

    // Mount Swagger internally at a safe path
    SwaggerModule.setup(
      'swagger',
      app,
      document,
      {
        useGlobalPrefix: false,
        swaggerOptions: { persistAuthorization: true },
      }
    );

    // Redirect /docs → /swagger
    app.use('/docs', (req, res) => {
      res.redirect('/swagger');
    });
  }

  await app.listen(port, () =>
    myLogger.log(`Server started listening on port ${port}`),
  );
}

bootstrap();
