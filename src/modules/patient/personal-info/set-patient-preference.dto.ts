import { IsBoolean } from 'class-validator';

export class SetPatientPreferenceDto {
  @IsBoolean()
  preferred!: boolean;
}
