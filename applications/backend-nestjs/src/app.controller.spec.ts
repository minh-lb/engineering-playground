import type { Response } from 'express';
import { vi } from 'vitest';
import { AppController } from './app.controller.js';

describe('AppController', () => {
  const appController = new AppController();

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
