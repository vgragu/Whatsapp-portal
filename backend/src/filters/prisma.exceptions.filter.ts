import {
  ArgumentsHost,
  Catch,
  HttpException,
  HttpServer,
  HttpStatus,
} from '@nestjs/common';
import { BaseExceptionFilter } from '@nestjs/core';
import { MyLogger } from '../modules/logger/logger.service';

interface PrismaError extends Error {
  code?: string;
}

export class PrismaClientExceptionFilter extends BaseExceptionFilter {
  private errorCodesStatusMapping: Record<string, number> = {
    P2000: HttpStatus.BAD_REQUEST,
    P2001: HttpStatus.NOT_FOUND,
    P2002: HttpStatus.CONFLICT,
    P2003: HttpStatus.CONFLICT,
    P2004: HttpStatus.BAD_REQUEST,
    P2005: HttpStatus.BAD_REQUEST,
    P2006: HttpStatus.BAD_REQUEST,
    P2007: HttpStatus.BAD_REQUEST,
    P2008: HttpStatus.BAD_REQUEST,
    P2009: HttpStatus.BAD_REQUEST,
    P2010: HttpStatus.INTERNAL_SERVER_ERROR,
    P2011: HttpStatus.BAD_REQUEST,
    P2012: HttpStatus.BAD_REQUEST,
    P2013: HttpStatus.BAD_REQUEST,
    P2014: HttpStatus.BAD_REQUEST,
    P2015: HttpStatus.NOT_FOUND,
    P2016: HttpStatus.BAD_REQUEST,
    P2017: HttpStatus.BAD_REQUEST,
    P2018: HttpStatus.NOT_FOUND,
    P2019: HttpStatus.BAD_REQUEST,
    P2020: HttpStatus.BAD_REQUEST,
    P2021: HttpStatus.NOT_FOUND,
    P2022: HttpStatus.NOT_FOUND,
    P2023: HttpStatus.BAD_REQUEST,
    P2024: HttpStatus.INTERNAL_SERVER_ERROR,
    P2025: HttpStatus.NOT_FOUND,
    P2026: HttpStatus.BAD_REQUEST,
    P2027: HttpStatus.INTERNAL_SERVER_ERROR,
  };

  constructor(
    private readonly logger: MyLogger,
    applicationRef?: HttpServer,
  ) {
    super(applicationRef);
  }

  catch(exception: unknown, host: ArgumentsHost) {
    const ctx = host.switchToHttp();
    const response = ctx.getResponse();

    const err = exception as PrismaError;

    // Check if it looks like a Prisma known request error
    if (err.code && this.errorCodesStatusMapping[err.code]) {
      const statusCode = this.errorCodesStatusMapping[err.code];
      const message = `[${err.code}]: ${err.message}`;

      this.logger.setContext('PrismaError');
      this.logger.error(err.message);

      return super.catch(
        new HttpException({ statusCode, message }, statusCode),
        host,
      );
    }

    // fallback for all other errors
    this.logger.setContext('UnknownError');
    this.logger.error(JSON.stringify(exception));

    return super.catch(exception, host);
  }
}
