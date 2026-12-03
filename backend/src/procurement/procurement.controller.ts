import {
  Controller,
  Get,
  Post,
  Patch,
  Delete,
  Body,
  Param,
  Query,
  UseGuards,
  Request,
  ForbiddenException,
} from '@nestjs/common';
import { ProcurementService } from './procurement.service';
import { AuthGuard } from '../auth/guards/auth.guard';

@Controller('procurement')
@UseGuards(AuthGuard)
export class ProcurementController {
  constructor(private readonly procurementService: ProcurementService) {}

  // --- SITES & STAGES ---
  @Post('sites')
  createSite(
    @Request() req: any,
    @Body('name') name: string,
    @Body('usesStages') usesStages?: boolean,
  ) {
    return this.procurementService.createSite(req.user.tenantId, name, Boolean(usesStages));
  }

  @Patch('sites/:siteId')
  updateSite(
    @Request() req: any,
    @Param('siteId') siteId: string,
    @Body() body: { usesStages?: boolean; name?: string },
  ) {
    return this.procurementService.updateSiteUsesStages(req.user.tenantId, siteId, body);
  }

  @Patch('sites/:siteId/stop-orders')
  stopSiteOrders(
    @Request() req: any,
    @Param('siteId') siteId: string,
    @Body('stopped') stopped: boolean,
  ) {
    return this.procurementService.toggleSiteOrdersStopped(req.user.tenantId, siteId, Boolean(stopped));
  }

  @Patch('sites/:siteId/complete-archive')
  completeAndArchiveSite(@Request() req: any, @Param('siteId') siteId: string) {
    return this.procurementService.completeAndArchiveSite(req.user.tenantId, siteId);
  }

  @Patch('sites/:siteId/unarchive')
  unarchiveSite(@Request() req: any, @Param('siteId') siteId: string) {
    return this.procurementService.unarchiveSite(req.user.tenantId, siteId);
  }

  @Get('sites/archived')
  getArchivedSites(@Request() req: any) {
    return this.procurementService.getArchivedSites(req.user.tenantId);
  }

  @Get('site-notices')
  getSiteNotices(@Request() req: any) {
    return this.procurementService.getSiteNotices(req.user.tenantId, req.user.roleId, req.user.sub);
  }

  @Patch('sites/:siteId/acknowledge-notice')
  acknowledgeSiteNotice(@Request() req: any, @Param('siteId') siteId: string) {
    return this.procurementService.acknowledgeSiteNotice(req.user.tenantId, siteId, req.user.roleId);
  }

  @Get('sites')
  getSites(@Request() req: any) {
    const role = req.user.role || req.user.roleId;
    const isOfficerOrAdmin = role === 'ROLE_OFFICER' || role === 'ROLE_ADMIN';
    return this.procurementService.getSites(req.user.tenantId, req.user.sub, isOfficerOrAdmin);
  }

  @Post('sites/assign')
  assignEngineer(@Body('userId') userId: string, @Body('siteId') siteId: string) {
    return this.procurementService.assignEngineerToSite(userId, siteId);
  }

  @Post('sites/:siteId/stages')
  createStage(@Param('siteId') siteId: string, @Body('name') name: string) {
    return this.procurementService.createStage(siteId, name);
  }

  @Post('stages/:stageId/limits')
  setStageLimit(
    @Param('stageId') stageId: string,
    @Body() body: { categoryId: string; maxQuantity: number; unit?: string },
  ) {
    return this.procurementService.setStageLimit(
      stageId,
      body.categoryId,
      body.maxQuantity,
      body.unit,
    );
  }

  @Get('stages/:stageId/limits')
  getStageLimits(@Param('stageId') stageId: string) {
    return this.procurementService.getStageLimits(stageId);
  }

  // --- CATEGORIES & SUPPLIERS ---
  @Post('categories')
  createCategory(
    @Request() req: any,
    @Body() body: { name: string; description?: string },
  ) {
    return this.procurementService.createCategory(req.user.tenantId, body.name, body.description);
  }

  @Get('categories')
  getCategories(@Request() req: any) {
    return this.procurementService.getCategories(req.user.tenantId);
  }

  @Post('suppliers')
  createSupplier(@Request() req: any, @Body() body: { name: string; contactInfo?: string }) {
    return this.procurementService.createSupplier(req.user.tenantId, body.name, body.contactInfo);
  }

  @Get('suppliers')
  getSuppliers(@Request() req: any) {
    return this.procurementService.getSuppliers(req.user.tenantId);
  }

  // --- STAFF DIRECTORY ---
  @Get('engineers')
  getEngineers(@Request() req: any) {
    return this.procurementService.getEngineers(req.user.tenantId);
  }

  @Post('engineers')
  createEngineer(@Request() req: any, @Body() body: any) {
    return this.procurementService.createEngineer(req.user.tenantId, body);
  }

  @Get('admins')
  getAdmins(@Request() req: any) {
    return this.procurementService.getAdmins(req.user.tenantId);
  }

  @Post('admins')
  createAdmin(@Request() req: any, @Body() body: { email: string; password: string }) {
    if (req.user.roleId !== 'ROLE_ADMIN') {
      throw new ForbiddenException('Only Higher Admins can create Secondary Admin accounts.');
    }
    return this.procurementService.createAdmin(req.user.tenantId, body);
  }

  @Get('officers')
  getOfficers(@Request() req: any) {
    return this.procurementService.getOfficers(req.user.tenantId);
  }

  @Post('officers')
  createOfficer(@Request() req: any, @Body() body: { email: string; password: string }) {
    if (req.user.roleId !== 'ROLE_ADMIN') {
      throw new ForbiddenException('Only Higher Admins can create Officer accounts.');
    }
    return this.procurementService.createOfficer(req.user.tenantId, body);
  }

  @Patch('team/:userId/temp-password')
  assignTempPassword(
    @Request() req: any,
    @Param('userId') userId: string,
    @Body('password') password: string,
  ) {
    if (req.user.roleId !== 'ROLE_ADMIN') {
      throw new ForbiddenException('Only Higher Admins can assign temporary passwords.');
    }
    return this.procurementService.resetTempPassword(req.user.tenantId, req.user.sub, userId, password);
  }

  // --- REQUISITIONS ---
  @Post('requisitions')
  createRequisition(@Request() req: any, @Body() body: any) {
    return this.procurementService.createRequisition(req.user.tenantId, req.user.sub, body);
  }

  @Get('requisitions')
  getRequisitions(
    @Request() req: any,
    @Query('siteId') siteId?: string,
    @Query('status') status?: string,
    @Query('categoryId') categoryId?: string,
    @Query('approvalStatus') approvalStatus?: string,
    @Query('assignedAdminId') assignedAdminId?: string,
    @Query('isArchived') isArchived?: string,
  ) {
    return this.procurementService.getRequisitions(req.user.tenantId, {
      siteId,
      status,
      categoryId,
      approvalStatus,
      assignedAdminId,
      isArchived: isArchived === 'true' ? true : isArchived === 'false' ? false : undefined,
    });
  }

  @Delete('requisitions/:id')
  deleteRequisition(@Request() req: any, @Param('id') id: string) {
    return this.procurementService.deleteRequisition(id, req.user.sub);
  }

  @Patch('requisitions/:id/officer-delete')
  officerDeleteRequisition(
    @Request() req: any,
    @Param('id') id: string,
    @Body('reason') reason: string,
  ) {
    if (req.user.roleId !== 'ROLE_OFFICER') {
      throw new ForbiddenException('Only Procurement Officers can delete POs with a reason.');
    }
    return this.procurementService.officerDeleteRequisition(req.user.tenantId, id, reason);
  }

  @Get('deleted-notices')
  getDeletedNotices(@Request() req: any) {
    return this.procurementService.getDeletedNotices(
      req.user.tenantId,
      req.user.roleId,
      req.user.sub,
    );
  }

  @Patch('requisitions/:id/acknowledge-delete-notice')
  acknowledgeDeleteNotice(@Request() req: any, @Param('id') id: string) {
    return this.procurementService.acknowledgeDeleteNotice(req.user.tenantId, id, req.user.roleId);
  }

  // Officer & Admin edit items, quantities, supplier, and NGN pricing
  @Patch('requisitions/:id/review')
  reviewRequisition(@Request() req: any, @Param('id') id: string, @Body() body: any) {
    return this.procurementService.reviewRequisition(id, body, req.user.roleId);
  }

  // Officer acknowledges Admin-edit notification popup
  @Patch('requisitions/:id/acknowledge-officer-notice')
  acknowledgeOfficerNotice(@Request() req: any, @Param('id') id: string) {
    return this.procurementService.acknowledgeOfficerNotice(req.user.tenantId, id);
  }

  // Admin acknowledges Officer-edit notification popup
  @Patch('requisitions/:id/acknowledge-admin-notice')
  acknowledgeAdminNotice(@Request() req: any, @Param('id') id: string) {
    return this.procurementService.acknowledgeAdminNotice(req.user.tenantId, id);
  }

  // Officer sends PO to 1 of 2 Admins for approval
  @Patch('requisitions/:id/send-approval')
  sendToAdmin(@Request() req: any, @Param('id') id: string, @Body('adminId') adminId: string) {
    return this.procurementService.sendToAdminForApproval(req.user.tenantId, id, adminId);
  }

  // Admin approves or rejects PO
  @Patch('requisitions/:id/admin-decision')
  adminDecision(
    @Param('id') id: string,
    @Request() req: any,
    @Body() body: { decision: 'APPROVED' | 'REJECTED'; reason?: string },
  ) {
    return this.procurementService.adminDecideRequisition(
      id,
      req.user.sub,
      body.decision,
      body.reason,
    );
  }

  // Officer updates operational status (ORDERED, ON_HOLD)
  @Patch('requisitions/:id/status')
  updateStatus(@Param('id') id: string, @Body('status') status: string) {
    return this.procurementService.updateStatus(id, status);
  }

  // Engineer confirms site reception (complete or partial) or reports an issue
  @Patch('requisitions/:id/receive')
  engineerReceive(
    @Param('id') id: string,
    @Request() req: any,
    @Body()
    body: {
      isReceived?: boolean;
      isPartlyReceived?: boolean;
      receivedItems?: Array<{ itemId: string; quantityReceived: number }>;
      issueReport?: string;
    },
  ) {
    return this.procurementService.engineerReceiveRequisition(id, req.user.sub, body);
  }

  // --- ARCHIVE & ANALYTICS ---
  @Get('archive')
  getArchive(@Request() req: any) {
    return this.procurementService.getArchivedRequisitions(req.user.tenantId);
  }

  @Patch('requisitions/:id/unarchive')
  unarchive(@Param('id') id: string) {
    return this.procurementService.unarchiveRequisition(id);
  }

  @Get('analytics/material-usage')
  getMaterialUsage(@Query('siteId') siteId: string, @Query('categoryId') categoryId?: string) {
    return this.procurementService.getMaterialUsage(siteId, categoryId);
  }
  
}