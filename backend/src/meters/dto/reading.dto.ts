import { IsISO8601, IsNotEmpty, IsString, Matches } from 'class-validator';
import { ApiProperty } from '@nestjs/swagger';

export class CreateReadingDto {
  @ApiProperty({ example: '10500.000', description: 'Cumulative litre reading' })
  @IsString()
  @Matches(/^\d+(?:\.\d{1,3})?$/, { message: 'readingValue must be a valid non-negative decimal' })
  @IsNotEmpty()
  readingValue! : string;

  @ApiProperty({ example: '2026-12-07T10:00:00+03:00' })
  @IsISO8601()
  recordedAt! : string;
}
