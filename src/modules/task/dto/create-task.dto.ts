import { IsEnum, IsString, Matches, MaxLength } from 'class-validator';
import { EPriority } from '../../../generated/prisma/enums.js';

export class CreateTaskDto {
  @IsString()
  @Matches(/\S/)
  @MaxLength(200)
  title: string;

  @IsString()
  @Matches(/\S/)
  @MaxLength(20000)
  body: string;

  @IsString()
  @Matches(/\S/)
  @MaxLength(100)
  assigneeId: string;

  @IsEnum(EPriority)
  priority: EPriority;
}
