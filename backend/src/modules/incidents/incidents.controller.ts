import { Controller, Post, Body, Get, Param, Req, Res } from '@nestjs/common';
import { ApiTags, ApiOperation } from '@nestjs/swagger';
import { Request, Response } from 'express';
import { IncidentsService } from './incidents.service';
import { CreateIncidentReportDto } from './dto/create-incident.dto';
import { maskIpAddress } from '../../common/utils/pii-sanitizer.util';

@ApiTags('Incident Reporting')
@Controller('incidents')
export class IncidentsController {
  constructor(private readonly incidentsService: IncidentsService) {}

  @Post('create-report')
  @ApiOperation({ summary: 'Tự động đóng gói Hồ sơ Sự cố Lừa đảo để trình báo' })
  async createReport(@Body() body: CreateIncidentReportDto, @Req() req: Request) {
    return this.incidentsService.createReport(body, maskIpAddress(req.ip));
  }

  @Get()
  @ApiOperation({ summary: 'Lấy danh sách các hồ sơ sự cố' })
  async getAll() {
    return this.incidentsService.findAll();
  }

  @Get(':id/download-pdf')
  @ApiOperation({ summary: 'Xuất bản in hồ sơ trình báo sự cố (HTML sẵn sàng in/lưu PDF)' })
  async downloadReport(@Param('id') id: string, @Res() res: Response) {
    const report = await this.incidentsService.findOne(id);
    const html = this.incidentsService.renderPrintableHtml(report);
    res.setHeader('Content-Type', 'text/html; charset=utf-8');
    res.setHeader(
      'Content-Disposition',
      `inline; filename="${report.incident_code}.html"`,
    );
    return res.send(html);
  }

  @Get(':id')
  @ApiOperation({ summary: 'Xem chi tiết một hồ sơ sự cố' })
  async getOne(@Param('id') id: string) {
    return this.incidentsService.findOne(id);
  }
}
