import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  Patch,
  Post,
} from '@nestjs/common';
import {
  PatientCareService,
  type TCareWithTreatments,
  type TTherapistOption,
} from './patient-care.service.js';
import { PatientCareDto } from './patient-care.dto.js';

@Controller('patients/:patientId/care')
export class PatientCareController {
  constructor(private readonly patientCareService: PatientCareService) {}

  @Post()
  create(
    @Param('patientId') patientId: string,
    @Body() payload: PatientCareDto,
  ): Promise<TCareWithTreatments> {
    return this.patientCareService.create(patientId, payload);
  }

  @Get()
  get(@Param('patientId') patientId: string): Promise<TCareWithTreatments> {
    return this.patientCareService.get(patientId);
  }

  @Get('therapists')
  getTherapists(
    @Param('patientId') patientId: string,
  ): Promise<TTherapistOption[]> {
    return this.patientCareService.getTherapists(patientId);
  }

  @Patch()
  update(
    @Param('patientId') patientId: string,
    @Body() payload: PatientCareDto,
  ): Promise<TCareWithTreatments> {
    return this.patientCareService.update(patientId, payload);
  }

  @Delete()
  @HttpCode(HttpStatus.NO_CONTENT)
  remove(@Param('patientId') patientId: string): Promise<void> {
    return this.patientCareService.remove(patientId);
  }
}
