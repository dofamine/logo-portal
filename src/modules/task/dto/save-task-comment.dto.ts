import { IsString, Matches, MaxLength } from 'class-validator';

export class SaveTaskCommentDto {
  @IsString()
  @Matches(/\S/)
  @MaxLength(20000)
  body: string;
}
