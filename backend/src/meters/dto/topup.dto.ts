import { IsNotEmpty, IsString, Matches } from 'class-validator';
import { ApiProperty } from '@nestjs/swagger';

export class CreateTopupDto {
  @ApiProperty({ example: '20000.00', description: 'Top-up amount in TZS' })
  @IsString()
  @Matches(/^(?!0+(?:\.0{1,2})?$)\d+(?:\.\d{1,2})?$/, {
    message: 'amount must be greater than zero',
  })
  @IsNotEmpty()
  amount! : string;
}
