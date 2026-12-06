import type { Response } from 'express';
import { vi } from 'vitest';
import { Test, TestingModule } from '@nestjs/testing';
import { AppController } from './app.controller.js';
import { AppService } from './app.service.js';

describe('AppController', () => {
  let appController: AppController;

  beforeEach(async () => {
    const app: TestingModule = await Test.createTestingModule({
      controllers: [AppController],
      providers: [AppService],
    }).compile();

    appController = app.get<AppController>(AppController);
  });

  describe('root', () => {
    it.each([
      [undefined, 'vi', 'Xin chào!'],
      ['en', 'en', 'Hello World!'],
    ])('localizes the greeting for %s', (header, locale, message) => {
      const response = { set: vi.fn().mockReturnThis(), vary: vi.fn() };
      expect(
        appController.getHello(header, response as unknown as Response),
      ).toBe(message);
      expect(response.set).toHaveBeenCalledWith('Content-Language', locale);
    });
  });
});
