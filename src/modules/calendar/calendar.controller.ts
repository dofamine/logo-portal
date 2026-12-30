import {
  Body,
  Controller,
  Delete,
  Get,
  Header,
  HttpCode,
  HttpStatus,
  Param,
  Patch,
  Post,
  Put,
  Query,
} from '@nestjs/common';
import { SessionUser } from '../../core/decorators/session-user.decorator.js';
import { Roles } from '../../core/decorators/roles.decorator.js';
import { Role } from '../../generated/prisma/enums.js';
import type { TSessionUser } from '../../shared/types/session-user.js';
import { CalendarEventWriterService } from './calendar-event-writer.service.js';
import {
  CalendarAlertService,
  type ICalendarAlert,
} from './alerts/calendar-alert.service.js';
import {
  CalendarService,
  type ICalendarOccurrence,
  type ICalendarOptions,
  type TCalendarItem,
  type TWorkloadItem,
} from './calendar.service.js';
import type { TCalendarPerson } from './calendar-event.js';
import {
  CalendarEventDto,
  CalendarEventsQueryDto,
  CalendarRangeDto,
  CalendarResponseDto,
  CalendarScopeDto,
  CalendarTimingDto,
} from './dto/calendar-event.dto.js';

@Controller('calendar')
export class CalendarController {
  constructor(
    private readonly calendarService: CalendarService,
    private readonly calendarEventWriterService: CalendarEventWriterService,
    private readonly calendarAlertService: CalendarAlertService,
  ) {}

  @Get('alerts')
  @Header('Cache-Control', 'no-store')
  getAlerts(@SessionUser() user: TSessionUser): Promise<ICalendarAlert[]> {
    return this.calendarAlertService.getAlerts(user.id);
  }

  @Get('options')
  getOptions(@SessionUser() user: TSessionUser): Promise<ICalendarOptions> {
    return this.calendarService.getOptions(user.id);
  }

  @Get('users')
  getCalendarUsers(
    @SessionUser() user: TSessionUser,
  ): Promise<TCalendarPerson[]> {
    return this.calendarService.getCalendarUsers(user.id);
  }

  @Get('users/:userId/events')
  @Header('Cache-Control', 'no-store')
  getUserOccurrences(
    @Param('userId') userId: string,
    @Query() query: CalendarRangeDto,
    @SessionUser() user: TSessionUser,
  ): Promise<TCalendarItem[]> {
    return this.calendarService.getUserOccurrences(query, userId, user.id);
  }

  @Get('events')
  @Header('Cache-Control', 'no-store')
  getOccurrences(
    @Query() query: CalendarEventsQueryDto,
    @SessionUser() user: TSessionUser,
  ): Promise<TCalendarItem[]> {
    return this.calendarService.getOccurrences(query, user.id);
  }

  @Get('workload')
  @Roles([Role.admin])
  @Header('Cache-Control', 'no-store')
  getWorkloadOccurrences(
    @Query() query: CalendarRangeDto,
    @SessionUser() user: TSessionUser,
  ): Promise<TWorkloadItem[]> {
    return this.calendarService.getWorkloadOccurrences(query, user.id);
  }

  @Get('events/:id')
  @Header('Cache-Control', 'no-store')
  getSeries(
    @Param('id') id: string,
    @SessionUser() user: TSessionUser,
  ): Promise<ICalendarOccurrence> {
    return this.calendarService.getSeries(id, user.id);
  }

  @Post('events')
  createEvent(
    @Body() payload: CalendarEventDto,
    @SessionUser() user: TSessionUser,
  ): Promise<void> {
    return this.calendarEventWriterService.createEvent(payload, user.id);
  }

  @Put('events/:id')
  @HttpCode(HttpStatus.NO_CONTENT)
  updateEvent(
    @Param('id') id: string,
    @Query() scope: CalendarScopeDto,
    @Body() payload: CalendarEventDto,
    @SessionUser() user: TSessionUser,
  ): Promise<void> {
    return this.calendarEventWriterService.updateEvent(
      id,
      scope,
      payload,
      user.id,
    );
  }

  @Patch('events/:id/timing')
  @HttpCode(HttpStatus.NO_CONTENT)
  updateTiming(
    @Param('id') id: string,
    @Query() scope: CalendarScopeDto,
    @Body() payload: CalendarTimingDto,
    @SessionUser() user: TSessionUser,
  ): Promise<void> {
    return this.calendarEventWriterService.updateTiming(
      id,
      scope,
      payload,
      user.id,
    );
  }

  @Patch('events/:id/response')
  @HttpCode(HttpStatus.NO_CONTENT)
  updateGuestResponse(
    @Param('id') id: string,
    @Body() payload: CalendarResponseDto,
    @SessionUser() user: TSessionUser,
  ): Promise<void> {
    return this.calendarService.updateGuestResponse(id, user.id, payload);
  }

  @Delete('events/:id')
  @HttpCode(HttpStatus.NO_CONTENT)
  deleteEvent(
    @Param('id') id: string,
    @Query() scope: CalendarScopeDto,
    @SessionUser() user: TSessionUser,
  ): Promise<void> {
    return this.calendarEventWriterService.deleteEvent(id, scope, user.id);
  }
}
