import { Controller, Post, Body, Get, Param, Query, Req, Res } from '@nestjs/common';
import { ApiBearerAuth, ApiTags, ApiOperation } from '@nestjs/swagger';
import { Request, Response } from 'express';
import { IncidentsService } from './incidents.service';
import { CreateIncidentReportDto } from './dto/create-incident.dto';
import { maskIpAddress } from '../../common/utils/pii-sanitizer.util';
import { CurrentUser } from '../../common/auth/current-user.decorator';
import { JwtPayload } from '../../common/auth/auth.types';

@ApiTags('Incident Reporting')
@ApiBearerAuth()
@Controller('incidents')
export class IncidentsController {
  constructor(private readonly incidentsService: IncidentsService) {}

  @Post('create-report')
  @ApiOperation({ summary: 'Tự động đóng gói Hồ sơ Sự cố Lừa đảo để trình báo' })
  async createReport(
    @CurrentUser() user: JwtPayload,
    @Body() body: CreateIncidentReportDto,
    @Req() req: Request,
  ) {
    return this.incidentsService.createReport(body, user.sub, maskIpAddress(req.ip));
  }

  @Get()
  @ApiOperation({ summary: 'Lấy danh sách các hồ sơ sự cố của tài khoản hiện tại (có phân trang)' })
  async getAll(
    @CurrentUser() user: JwtPayload,
    @Query('page') page?: string,
    @Query('limit') limit?: string,
  ) {
    return this.incidentsService.findAll(
      user.sub,
      page ? Number(page) : 1,
      limit ? Number(limit) : 20,
    );
  }

  @Get(':id/download-pdf')
  @ApiOperation({ summary: 'Xuất file PDF hồ sơ trình báo sự cố lừa đảo tài chính' })
  async downloadReport(
    @CurrentUser() user: JwtPayload,
    @Param('id') id: string,
    @Res() res: Response,
  ) {
    const report = await this.incidentsService.findOne(id, user.sub);
    const pdfBuffer = await this.incidentsService.generateIncidentPdf(report);
    const fileName = report.incident_code || 'incident-report';
    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', `attachment; filename="${fileName}.pdf"`);
    res.setHeader('Content-Length', pdfBuffer.length);
    return res.end(pdfBuffer);
  }

  @Get(':id')
  @ApiOperation({ summary: 'Xem chi tiết một hồ sơ sự cố của tài khoản hiện tại' })
  async getOne(@CurrentUser() user: JwtPayload, @Param('id') id: string) {
    return this.incidentsService.findOne(id, user.sub);
  }
}
