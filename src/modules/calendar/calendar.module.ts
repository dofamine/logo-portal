import { Module } from '@nestjs/common';
import { CalendarController } from './calendar.controller.js';
import { CalendarEventWriterService } from './calendar-event-writer.service.js';
import { CalendarService } from './calendar.service.js';

@Module({
  controllers: [CalendarController],
  providers: [CalendarService, CalendarEventWriterService],
})
export class CalendarModule {}
