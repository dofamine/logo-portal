import { EventEmitter } from 'node:events';
import type { Request, Response } from 'express';
import { RequestLoggerMiddleware } from './request-logger.middleware';

describe('RequestLoggerMiddleware', () => {
  it('should be defined', () => {
    expect(new RequestLoggerMiddleware()).toBeDefined();
  });

  it('logs multipart request metadata without logging sensitive headers or paths', () => {
    const logger = vi.spyOn(console, 'log').mockImplementation(() => {});
    const next = vi.fn();
    const req = {
      method: 'POST',
      url: '/patients/private-id/files',
      headers: {
        'content-type': 'multipart/form-data; boundary=private-boundary',
        'content-length': '1234',
        cookie: 'private-cookie',
      },
      complete: true,
      readableEnded: true,
    } as unknown as Request;
    const res = Object.assign(new EventEmitter(), {
      statusCode: 400,
      writableFinished: true,
    });

    try {
      new RequestLoggerMiddleware().use(req, res as unknown as Response, next);
      res.emit('close');

      expect(next).toHaveBeenCalledOnce();
      const log = logger.mock.calls.at(-1)?.[0] as string;
      expect(JSON.parse(log)).toMatchObject({
        event: 'multipart-upload',
        contentLength: '1234',
        hasBoundary: true,
        requestComplete: true,
        statusCode: 400,
      });
      expect(log).not.toContain('private-');
    } finally {
      logger.mockRestore();
    }
  });
});
