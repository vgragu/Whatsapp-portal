import { Test, TestingModule } from '@nestjs/testing';
import { LoggerController } from './logger.controller';
import { MyLogger } from './logger.service';
import { expect } from '@playwright/test';
import { describe, beforeEach, it } from 'node:test';

describe('LoggerController', () => {
  let controller: LoggerController;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [LoggerController],
      providers: [MyLogger],
    }).compile();

    controller = module.get<LoggerController>(LoggerController);
  });

  it('should be defined', () => {
    expect(controller).toBeDefined();
  });
});
