import { MiddlewareConsumer, Module, NestModule } from '@nestjs/common';
import { AppController } from './app.controller.js';
import { AppService } from './app.service.js';
import { CoreModule } from './core/core.module.js';
import { RequestLoggerMiddleware } from './core/middleware/request-logger/request-logger.middleware.js';
import { ApiModule } from './modules/api-module.js';
import { HealthModule } from './modules/health/health.module.js';

@Module({
  imports: [CoreModule, ApiModule, HealthModule],
  controllers: [AppController],
  providers: [AppService],
})
export class AppModule implements NestModule {
  configure(consumer: MiddlewareConsumer) {
    consumer.apply(RequestLoggerMiddleware).forRoutes('*');
  }
}
