import { UpdatePatientDto } from './update-patient.dto.js';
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
  Query,
} from '@nestjs/common';
import { type IPatientPreviewPage, PatientService } from './patient.service.js';
import { ListPatientsDto } from './list-patients.dto.js';
import { CreatePatientDto } from './create-patient.dto.js';
import { SessionUser } from '../../../core/decorators/session-user.decorator.js';
import type { TSessionUser } from '../../../shared/types/session-user.js';

@Controller('patients')
export class PatientController {
  constructor(private readonly patientService: PatientService) {}

  @Post()
  @HttpCode(HttpStatus.CREATED)
  createPatient(
    @Body() payload: CreatePatientDto,
    @SessionUser() user: TSessionUser,
  ) {
    return this.patientService.createPatient(payload, user.id);
  }

  @Get()
  getPatients(@Query() query: ListPatientsDto): Promise<IPatientPreviewPage> {
    return this.patientService.getPatientsPreview(query);
  }

  @Get(':id')
  getPatientInfo(@Param('id') id: string) {
    return this.patientService.getPatientPersonalInfo(id);
  }

  @Patch(':id')
  updatePatientInfo(
    @Param('id') id: string,
    @Body() payload: UpdatePatientDto,
  ) {
    return this.patientService.updatePatient(id, payload);
  }

  @Delete(':id')
  @HttpCode(HttpStatus.NO_CONTENT)
  removePatient(@Param('id') id: string) {
    return this.patientService.removePatient(id);
  }
}
