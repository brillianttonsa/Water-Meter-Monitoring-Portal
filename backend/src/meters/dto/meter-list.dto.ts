import { IsIn, IsInt, IsOptional, IsString, Max, Min } from 'class-validator';
import { Type } from 'class-transformer';
import { ApiPropertyOptional } from '@nestjs/swagger';

export class MeterListDto {
  @ApiPropertyOptional({ example: 'AM-' })
  @IsOptional() @IsString()
  search?: string;

  @ApiPropertyOptional({ enum: ['ok', 'low_balance', 'offline', 'leak'] })
  @IsOptional() @IsIn(['ok', 'low_balance', 'offline', 'leak'])
  status?: 'ok' | 'low_balance' | 'offline' | 'leak';

  @ApiPropertyOptional({ default: 1, minimum: 1 })
  @IsOptional() @Type(() => Number) @IsInt() @Min(1)
  page = 1;

  @ApiPropertyOptional({ default: 20, minimum: 1, maximum: 100 })
  @IsOptional() @Type(() => Number) @IsInt() @Min(1) @Max(100)
  limit = 20;
}
