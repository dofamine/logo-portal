import { Injectable, NestMiddleware } from '@nestjs/common';
import { NextFunction, Request, Response } from 'express';

@Injectable()
export class RequestLoggerMiddleware implements NestMiddleware {
  use(req: Request, res: Response, next: NextFunction): void {
    console.log(`${JSON.stringify(req.method)}`);

    if (
      /^multipart\/form-data(?:\s*;|$)/i.test(req.headers['content-type'] ?? '')
    ) {
      this.logMultipartRequest(req, res);
    }

    next();
  }

  private logMultipartRequest(req: Request, res: Response): void {
    const startedAt = Date.now();
    const contentType = req.headers['content-type'] ?? '';

    res.once('close', () => {
      console.log(
        JSON.stringify({
          event: 'multipart-upload',
          method: req.method,
          contentLength: req.headers['content-length'] ?? null,
          chunked: req.headers['transfer-encoding'] === 'chunked',
          hasBoundary: /(?:^|;)\s*boundary\s*=/i.test(contentType),
          requestComplete: req.complete,
          requestEnded: req.readableEnded,
          responseFinished: res.writableFinished,
          statusCode: res.writableFinished ? res.statusCode : null,
          durationMs: Date.now() - startedAt,
        }),
      );
    });
  }
}
