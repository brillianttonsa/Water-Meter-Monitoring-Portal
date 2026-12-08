import { Controller, Get, Param, Post, Query, Body, ParseUUIDPipe } from '@nestjs/common';
import { MetersService } from './meters.service';
import { MeterListDto } from './dto/meter-list.dto';
import { CreateReadingDto } from './dto/reading.dto';
import { CreateTopupDto } from './dto/topup.dto';
import { ApiOperation, ApiParam, ApiQuery, ApiTags } from '@nestjs/swagger';

@ApiTags('meters')
@Controller('meters')
export class MetersController {
  constructor(private readonly meters: MetersService) {}

  @Get()
  @ApiOperation({ summary: 'List meters with search, status filtering, and pagination' })
  @ApiQuery({ name: 'search', required: false })
  @ApiQuery({ name: 'status', required: false, enum: ['ok', 'low_balance', 'offline', 'leak'] })
  @ApiQuery({ name: 'page', required: false, example: 1 })
  @ApiQuery({ name: 'limit', required: false, example: 20 })
  list(@Query() query: MeterListDto) {
    return this.meters.list(query);
  }

  @Get(':id')
  @ApiParam({ name: 'id', format: 'uuid' })
  detail(@Param('id', new ParseUUIDPipe()) id: string) {
    return this.meters.detail(id);
  }

  @Get(':id/consumption')
  @ApiParam({ name: 'id', format: 'uuid' })
  @ApiQuery({ name: 'from', required: true, example: '2026-12-01' })
  @ApiQuery({ name: 'to', required: true, example: '2026-12-07' })
  consumption(
    @Param('id', new ParseUUIDPipe()) id: string,
    @Query('from') from: string,
    @Query('to') to: string,
  ) {
    return this.meters.consumption(id, from, to);
  }

  @Post(':id/readings')
  @ApiParam({ name: 'id', format: 'uuid' })
  createReading(
    @Param('id', new ParseUUIDPipe()) id: string,
    @Body() dto: CreateReadingDto,
  ) {
    return this.meters.createReading(id, dto);
  }

  @Post(':id/topups')
  @ApiParam({ name: 'id', format: 'uuid' })
  createTopup(
    @Param('id', new ParseUUIDPipe()) id: string,
    @Body() dto: CreateTopupDto,
  ) {
    return this.meters.createTopup(id, dto);
  }
}
