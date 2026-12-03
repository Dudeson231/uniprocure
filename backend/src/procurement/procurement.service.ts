import {
  Injectable,
  NotFoundException,
  ForbiddenException,
  BadRequestException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';

@Injectable()
export class ProcurementService {
  constructor(private prisma: PrismaService) {}

  // --- SITES, STAGES & LIMITS ---

  async createSite(tenantId: string, name: string, usesStages = false) {
    return this.prisma.site.create({
      data: { tenantId, name, usesStages },
    });
  }

  async updateSiteUsesStages(
    tenantId: string,
    siteId: string,
    data: { usesStages?: boolean; name?: string },
  ) {
    const site = await this.prisma.site.findFirst({ where: { id: siteId, tenantId } });
    if (!site) throw new NotFoundException('Site not found');
    const nameChanged = data.name !== undefined && data.name.trim() && data.name.trim() !== site.name;
    return this.prisma.site.update({
      where: { id: siteId },
      data: {
        ...(data.usesStages !== undefined ? { usesStages: data.usesStages } : {}),
        ...(nameChanged ? { name: data.name!.trim(), adminSiteNotice: `Site "${site.name}" was edited to "${data.name!.trim()}".` } : {}),
      },
    });
  }

  async toggleSiteOrdersStopped(tenantId: string, siteId: string, stopped: boolean) {
    const site = await this.prisma.site.findFirst({ where: { id: siteId, tenantId } });
    if (!site) throw new NotFoundException('Site not found');
    return this.prisma.site.update({
      where: { id: siteId },
      data: {
        isOrdersStopped: stopped,
        engineerStopNotice: stopped,
        adminSiteNotice: stopped
          ? `PO orders have been stopped for site "${site.name}".`
          : `PO orders have been resumed for site "${site.name}".`,
      },
    });
  }

  async completeAndArchiveSite(tenantId: string, siteId: string) {
    const site = await this.prisma.site.findFirst({ where: { id: siteId, tenantId } });
    if (!site) throw new NotFoundException('Site not found');
    return this.prisma.site.update({
      where: { id: siteId },
      data: { isCompleted: true, isArchived: true, engineerStopNotice: false },
    });
  }

  async unarchiveSite(tenantId: string, siteId: string) {
    const site = await this.prisma.site.findFirst({ where: { id: siteId, tenantId } });
    if (!site) throw new NotFoundException('Site not found');
    return this.prisma.site.update({
      where: { id: siteId },
      data: {
        isCompleted: false,
        isArchived: false,
        adminSiteNotice: `Completed site "${site.name}" was retrieved from archive for edits.`,
      },
    });
  }

  async getArchivedSites(tenantId: string) {
    return this.prisma.site.findMany({
      where: { tenantId, isArchived: true },
      include: {
        stages: { include: { limits: { include: { category: true } } } },
        requisitions: {
          where: { isDeleted: false },
          include: {
            items: { include: { category: true } },
            supplier: true,
            engineer: { select: { id: true, email: true, name: true } },
            assignedAdmin: { select: { id: true, email: true, name: true, eSignature: true } },
          },
          orderBy: { createdAt: 'desc' },
        },
      },
      orderBy: { updatedAt: 'desc' },
    });
  }

  async getSiteNotices(tenantId: string, roleId: string, userId: string) {
    if (roleId === 'ROLE_ADMIN') {
      return this.prisma.site.findMany({
        where: { tenantId, adminSiteNotice: { not: null } },
        select: { id: true, name: true, adminSiteNotice: true, isOrdersStopped: true },
      });
    }
    if (roleId === 'ROLE_ENGINEER') {
      const userSites = await this.prisma.userSite.findMany({
        where: {
          userId,
          site: { tenantId, engineerStopNotice: true, isCompleted: false, isArchived: false },
        },
        include: { site: { select: { id: true, name: true, isOrdersStopped: true } } },
      });
      return userSites.map((us) => us.site);
    }
    return [];
  }

  async acknowledgeSiteNotice(tenantId: string, siteId: string, roleId: string) {
    const site = await this.prisma.site.findFirst({ where: { id: siteId, tenantId } });
    if (!site) throw new NotFoundException('Site not found');
    return this.prisma.site.update({
      where: { id: siteId },
      data:
        roleId === 'ROLE_ADMIN'
          ? { adminSiteNotice: null }
          : roleId === 'ROLE_ENGINEER'
          ? { engineerStopNotice: false }
          : {},
    });
  }

  async getSites(tenantId: string, userId?: string, isOfficerOrAdmin = false) {
    if (isOfficerOrAdmin) {
      return this.prisma.site.findMany({
        where: { tenantId, isArchived: false },
        include: {
          stages: {
            include: {
              limits: { include: { category: true } },
            },
          },
        },
      });
    }
    // Engineers only see active (non-completed, non-archived) assigned sites
    const userSites = await this.prisma.userSite.findMany({
      where: {
        userId,
        site: { isCompleted: false, isArchived: false },
      },
      include: {
        site: {
          include: {
            stages: {
              include: {
                limits: { include: { category: true } },
              },
            },
          },
        },
      },
    });
    return userSites.map((us) => us.site);
  }

  async assignEngineerToSite(userId: string, siteId: string) {
    return this.prisma.userSite.upsert({
      where: { userId_siteId: { userId, siteId } },
      create: { userId, siteId },
      update: {},
    });
  }

  async createStage(siteId: string, name: string) {
    return this.prisma.siteStage.create({
      data: { siteId, name },
    });
  }

  async setStageLimit(
    stageId: string,
    categoryId: string,
    maxQuantity: number,
    unit = 'tons',
  ) {
    return this.prisma.stageMaterialLimit.upsert({
      where: { stageId_categoryId: { stageId, categoryId } },
      create: { stageId, categoryId, maxQuantity, unit },
      update: { maxQuantity, unit },
    });
  }

  async getStageLimits(stageId: string) {
    return this.prisma.stageMaterialLimit.findMany({
      where: { stageId },
      include: { category: true },
    });
  }

  // --- CATEGORIES & SUPPLIERS ---

  async createCategory(tenantId: string, name: string, description?: string) {
    return this.prisma.category.create({
      data: {
        tenantId,
        name: name.trim(),
        description: description?.trim() || null,
      },
    });
  }

  async getCategories(tenantId: string) {
    return this.prisma.category.findMany({ where: { tenantId } });
  }

  async createSupplier(tenantId: string, name: string, contactInfo?: string) {
    return this.prisma.supplier.create({
      data: { tenantId, name, contactInfo },
    });
  }

  async getSuppliers(tenantId: string) {
    return this.prisma.supplier.findMany({ where: { tenantId } });
  }

  // --- STAFF DIRECTORY (Engineers & Admins) ---

async createAdmin(tenantId: string, data: { email: string; password: string }) {
    const existingAdmins = await this.prisma.user.count({
      where: { tenantId, role: { name: 'ROLE_ADMIN' } },
    });

    if (existingAdmins >= 2) {
      throw new BadRequestException('A maximum of 2 Admin accounts is allowed per company.');
    }

    if (!data.email || !data.password || data.password.length < 6) {
      throw new BadRequestException('Email and a temporary password (min 6 characters) are required.');
    }
    const emailTaken = await this.prisma.user.findUnique({ where: { email: data.email } });
    if (emailTaken) {
      throw new BadRequestException('An account with this email already exists.');
    }

    const bcrypt = require('bcrypt');
    const hashedPassword = await bcrypt.hash(data.password, 10);

    let adminRole = await this.prisma.role.findFirst({
      where: { name: 'ROLE_ADMIN' },
    });

    if (!adminRole) {
      adminRole = await this.prisma.role.create({
        data: { name: 'ROLE_ADMIN', permissions: '{}' },
      });
    }

    return this.prisma.user.create({
      data: {
        email: data.email,
        password: hashedPassword,
        tenantId,
        roleId: adminRole.id,
        requiresPasswordChange: true,
      },
      select: { id: true, email: true, roleId: true },
    });
  }

  async getEngineers(tenantId: string) {
    return this.prisma.user.findMany({
      where: { tenantId, role: { name: 'ROLE_ENGINEER' } },
      select: {
        id: true,
        email: true,
        roleId: true,
        sites: { include: { site: true } },
      },
    });
  }

  async getAdmins(tenantId: string) {
    return this.prisma.user.findMany({
      where: { tenantId, role: { name: 'ROLE_ADMIN' } },
      select: { id: true, email: true, name: true, requiresPasswordChange: true },
      take: 2,
    });
  }

  // Admin sets a new temporary password for a teammate (forces change on next login)
  async resetTempPassword(tenantId: string, adminId: string, userId: string, password: string) {
    if (!password || password.length < 6) {
      throw new BadRequestException('Temporary password must be at least 6 characters.');
    }
    if (userId === adminId) {
      throw new BadRequestException('Use the change-password option for your own account.');
    }
    const target = await this.prisma.user.findFirst({
      where: { id: userId, tenantId },
      include: { role: true },
    });
    if (!target || !['ROLE_ADMIN', 'ROLE_OFFICER'].includes(target.role.name)) {
      throw new BadRequestException('Team member not found.');
    }
    const bcrypt = require('bcrypt');
    await this.prisma.user.update({
      where: { id: userId },
      data: { password: await bcrypt.hash(password, 10), requiresPasswordChange: true },
    });
    return { message: 'Temporary password assigned.' };
  }

  async createEngineer(tenantId: string, data: any) {
    const bcrypt = require('bcrypt');
    const hashedPassword = await bcrypt.hash(data.password, 10);

    let engineerRole = await this.prisma.role.findFirst({
      where: { name: 'ROLE_ENGINEER' },
    });

    if (!engineerRole) {
      engineerRole = await this.prisma.role.create({
        data: { name: 'ROLE_ENGINEER', permissions: '{}' },
      });
    }

    return this.prisma.user.create({
      data: {
        email: data.email,
        password: hashedPassword,
        tenantId,
        roleId: engineerRole.id,
        requiresPasswordChange: true,
      },
    });
  }

  // --- REQUISITION LIFECYCLE ---

  private async resolveCategoryId(
    tenantId: string,
    categoryId?: string,
    categoryName?: string,
  ): Promise<string> {
    if (categoryId && categoryId.trim()) {
      const category = await this.prisma.category.findFirst({
        where: { id: categoryId.trim(), tenantId },
      });
      if (!category) {
        throw new BadRequestException('Selected material category does not exist for this company.');
      }
      return category.id;
    }

    const cleanName = (categoryName || '').trim();
    if (!cleanName) {
      throw new BadRequestException(
        'Please select a category from the list or enter an optional custom category.',
      );
    }

    const existing = await this.prisma.category.findMany({ where: { tenantId } });
    const match = existing.find((c) => c.name.toLowerCase() === cleanName.toLowerCase());
    if (match) return match.id;

    const created = await this.prisma.category.create({
      data: { tenantId, name: cleanName },
    });
    return created.id;
  }

  // 1. Engineer creates Requisition (Auto-generated PO title & Stage quota check)
  async createRequisition(
    tenantId: string,
    engineerId: string,
    data: {
      siteId: string;
      stageId?: string;
      purposeOfUse: string;
      items: Array<{
        description: string;
        quantity: number;
        unit: string;
        categoryId?: string;
        categoryName?: string;
      }>;
    },
  ) {
    if (!data.items || data.items.length === 0) {
      throw new BadRequestException('At least one material item is required.');
    }

    const resolvedItems = await Promise.all(
      data.items.map(async (item) => ({
        description: item.description,
        quantity: item.quantity,
        unit: item.unit,
        categoryId: await this.resolveCategoryId(tenantId, item.categoryId, item.categoryName),
      })),
    );

    const uniqueCategories = new Set(resolvedItems.map((i) => i.categoryId));
    if (uniqueCategories.size > 1) {
      throw new BadRequestException(
        'Each LPO can only have one material category. Please submit a separate LPO for other categories.',
      );
    }

    const [firstCategory, site] = await Promise.all([
      this.prisma.category.findUnique({ where: { id: resolvedItems[0].categoryId } }),
      this.prisma.site.findUnique({ where: { id: data.siteId } }),
    ]);

    if (!site || site.isCompleted || site.isArchived) {
      throw new BadRequestException('This site is completed or archived and no longer accepts POs.');
    }
    if (site.isOrdersStopped) {
      throw new BadRequestException('PO orders have been stopped for this site by the Procurement Officer.');
    }

    const categoryPrefix =
      firstCategory && firstCategory.name.toLowerCase() !== 'general'
        ? firstCategory.name
        : resolvedItems[0].description.trim() || 'Material';
    const siteName = site ? site.name : 'Site';
    const autoTitle = `${categoryPrefix} PO - ${siteName}`;

    // Validate stage quantity limits if a stage is selected
    if (data.stageId) {
      for (const item of resolvedItems) {
        const limitRule = await this.prisma.stageMaterialLimit.findUnique({
          where: {
            stageId_categoryId: {
              stageId: data.stageId,
              categoryId: item.categoryId,
            },
          },
          include: { category: true },
        });

        if (limitRule) {
          const aggregate = await this.prisma.requisitionItem.aggregate({
            where: {
              categoryId: item.categoryId,
              requisition: {
                stageId: data.stageId,
                status: { notIn: ['REJECTED', 'DELETED'] },
              },
            },
            _sum: { quantity: true },
          });

          const currentTotal = aggregate._sum.quantity || 0;
          if (currentTotal + item.quantity > limitRule.maxQuantity) {
            throw new BadRequestException(
              `Order exceeds stage limit for ${limitRule.category.name}. Max allowed: ${limitRule.maxQuantity} ${limitRule.unit}, Already ordered: ${currentTotal}, Requested: ${item.quantity}.`,
            );
          }
        }
      }
    }

    return this.prisma.requisition.create({
      data: {
        tenantId,
        engineerId,
        siteId: data.siteId,
        stageId: data.stageId || null,
        title: autoTitle,
        purposeOfUse: data.purposeOfUse,
        status: 'PENDING',
        approvalStatus: 'UNASSIGNED',
        items: {
          create: resolvedItems.map((item) => ({
            description: item.description,
            quantity: item.quantity,
            unit: item.unit,
            categoryId: item.categoryId,
          })),
        },
      },
      include: {
        items: { include: { category: true } },
        site: true,
        stage: true,
        engineer: { select: { id: true, email: true } },
      },
    });
  }

  // 2. View Requisitions (Filtered by role / parameters)
  async getRequisitions(
    tenantId: string,
    filters?: {
      siteId?: string;
      status?: string;
      categoryId?: string;
      approvalStatus?: string;
      assignedAdminId?: string;
      isArchived?: boolean;
    },
  ) {
    const whereClause: any = { tenantId, isDeleted: false };

    if (filters?.siteId) whereClause.siteId = filters.siteId;
    if (filters?.status) whereClause.status = filters.status;
    if (filters?.approvalStatus) whereClause.approvalStatus = filters.approvalStatus;
    if (filters?.assignedAdminId) whereClause.assignedAdminId = filters.assignedAdminId;
    if (typeof filters?.isArchived === 'boolean') {
      whereClause.isArchived = filters.isArchived;
    }
    if (filters?.categoryId) {
      whereClause.items = { some: { categoryId: filters.categoryId } };
    }

    return this.prisma.requisition.findMany({
      where: whereClause,
      include: {
        site: true,
        stage: true,
        engineer: { select: { id: true, email: true, name: true } },
        assignedAdmin: { select: { id: true, email: true, name: true, eSignature: true } },
        supplier: true,
        items: { include: { category: true } },
      },
      orderBy: { createdAt: 'desc' },
    });
  }

  // 3. Engineer deletes Pending Requisition
  async deleteRequisition(requisitionId: string, engineerId: string) {
    const req = await this.prisma.requisition.findUnique({ where: { id: requisitionId } });
    if (!req) throw new NotFoundException('Requisition not found');
    if (req.engineerId !== engineerId) throw new ForbiddenException('Not authorized');
    if (req.status !== 'PENDING') throw new ForbiddenException('Only pending orders can be deleted');

    return this.prisma.requisition.delete({ where: { id: requisitionId } });
  }

  async officerDeleteRequisition(tenantId: string, requisitionId: string, reason: string) {
    if (!reason || !reason.trim()) {
      throw new BadRequestException('Please provide a reason for deleting this PO.');
    }
    const req = await this.prisma.requisition.findFirst({
      where: { id: requisitionId, tenantId, isDeleted: false },
    });
    if (!req) throw new NotFoundException('Requisition not found');

    return this.prisma.requisition.update({
      where: { id: requisitionId },
      data: {
        isDeleted: true,
        status: 'DELETED',
        deletionReason: reason.trim(),
        deletedByOfficerAt: new Date(),
        adminDeleteNotice: true,
        engineerDeleteNotice: true,
      },
    });
  }

  async getDeletedNotices(tenantId: string, roleId: string, userId: string) {
    if (roleId === 'ROLE_ADMIN') {
      return this.prisma.requisition.findMany({
        where: {
          tenantId,
          isDeleted: true,
          adminDeleteNotice: true,
        },
        include: { site: true, engineer: { select: { id: true, email: true, name: true } } },
        orderBy: { deletedByOfficerAt: 'desc' },
      });
    }
    if (roleId === 'ROLE_ENGINEER') {
      return this.prisma.requisition.findMany({
        where: {
          tenantId,
          isDeleted: true,
          engineerId: userId,
          engineerDeleteNotice: true,
        },
        include: { site: true },
        orderBy: { deletedByOfficerAt: 'desc' },
      });
    }
    return this.prisma.requisition.findMany({
      where: { tenantId, isDeleted: true },
      include: { site: true, engineer: { select: { id: true, email: true, name: true } } },
      orderBy: { deletedByOfficerAt: 'desc' },
    });
  }

  async acknowledgeDeleteNotice(tenantId: string, requisitionId: string, roleId: string) {
    const req = await this.prisma.requisition.findFirst({ where: { id: requisitionId, tenantId } });
    if (!req) throw new NotFoundException('Requisition not found');
    return this.prisma.requisition.update({
      where: { id: requisitionId },
      data:
        roleId === 'ROLE_ADMIN'
          ? { adminDeleteNotice: false }
          : roleId === 'ROLE_ENGINEER'
          ? { engineerDeleteNotice: false }
          : {},
    });
  }

  // 4. Officer & Admin Review: Add/remove items, adjust quantities, update NGN pricing (2 decimals)
  async reviewRequisition(
    requisitionId: string,
    data: {
      title?: string;
      purposeOfUse?: string;
      supplierId?: string;
      tax?: number;
      items: Array<{
        description: string;
        quantity: number;
        receivedQuantity?: number;
        unit: string;
        categoryId?: string;
        categoryName?: string;
        unitPrice: number;
      }>;
    },
    reviewerRole?: string,
  ) {
    const req = await this.prisma.requisition.findUnique({
      where: { id: requisitionId },
      include: { items: true },
    });
    if (!req) throw new NotFoundException('Requisition not found');

    const resolvedItems = await Promise.all(
      data.items.map(async (item, idx) => {
        const uPrice = Number(Number(item.unitPrice || 0).toFixed(2));
        const total = Number((item.quantity * uPrice).toFixed(2));
        const categoryId = await this.resolveCategoryId(
          req.tenantId,
          item.categoryId,
          item.categoryName,
        );
        const preservedReceived =
          item.receivedQuantity !== undefined
            ? Number(item.receivedQuantity || 0)
            : Number(req.items[idx]?.receivedQuantity || 0);
        return {
          requisitionId,
          description: item.description,
          quantity: item.quantity,
          receivedQuantity: Math.min(item.quantity, preservedReceived),
          unit: item.unit,
          categoryId,
          unitPrice: uPrice,
          totalPrice: total,
        };
      }),
    );

    // Detect if item quantities changed (for Engineer notification after approval)
    const quantityChanged =
      req.items.length !== resolvedItems.length ||
      req.items.some((oldIt, idx) => Number(oldIt.quantity) !== Number(resolvedItems[idx]?.quantity));

    let engineerChangeNotice = req.engineerChangeNotice;
    if (quantityChanged) {
      const actor = reviewerRole === 'ROLE_ADMIN' ? 'Higher Admin' : 'Procurement Officer';
      if (engineerChangeNotice && !engineerChangeNotice.includes(actor)) {
        engineerChangeNotice = 'Procurement Officer and Higher Admin updated item quantities on this PO.';
      } else {
        engineerChangeNotice = `${actor} updated item quantities on this PO.`;
      }
    }

    // Detect if Admin made any changes (for Officer notification)
    let officerChangeNotice = req.officerChangeNotice;
    if (reviewerRole === 'ROLE_ADMIN') {
      const newTitle = data.title !== undefined && data.title.trim() ? data.title.trim() : req.title;
      const newPurpose =
        data.purposeOfUse !== undefined ? data.purposeOfUse.trim() : req.purposeOfUse;
      const newSupplierId = data.supplierId || null;
      const parsedTaxCheck = Number((data.tax ?? 0).toFixed(2));

      const changes: string[] = [];
      if (newTitle !== req.title) changes.push('PO Title');
      if (newPurpose !== req.purposeOfUse) changes.push('Purpose of Use');
      if (newSupplierId !== req.supplierId) changes.push('Supplier');
      if (Number(req.tax || 0) !== parsedTaxCheck) changes.push('Tax Rate');

      if (req.items.length !== resolvedItems.length) {
        changes.push('Line Items');
      } else {
        const qtyChanged = req.items.some(
          (oldIt, idx) => Number(oldIt.quantity) !== Number(resolvedItems[idx]?.quantity),
        );
        const priceChanged = req.items.some(
          (oldIt, idx) =>
            Number(oldIt.unitPrice || 0) !== Number(resolvedItems[idx]?.unitPrice || 0),
        );
        const detailsChanged = req.items.some((oldIt, idx) => {
          const nw = resolvedItems[idx];
          return (
            oldIt.description !== nw.description ||
            oldIt.unit !== nw.unit ||
            oldIt.categoryId !== nw.categoryId
          );
        });
        if (qtyChanged) changes.push('Quantity');
        if (priceChanged) changes.push('Unit Price');
        if (detailsChanged) changes.push('Item Details');
      }

      if (changes.length > 0) {
        officerChangeNotice = `Higher Admin updated: ${changes.join(', ')}.`;
      }
    }

    // Detect if Officer made any changes (for Admin notification)
    let adminChangeNotice = req.adminChangeNotice;
    if (reviewerRole !== 'ROLE_ADMIN') {
      const newSupplierId = data.supplierId || null;
      const parsedTaxCheck = Number((data.tax ?? 0).toFixed(2));
      const changes: string[] = [];
      if (newSupplierId !== req.supplierId) changes.push('Supplier');
      if (Number(req.tax || 0) !== parsedTaxCheck) changes.push('Tax Rate');

      if (req.items.length !== resolvedItems.length) {
        changes.push('Line Items');
      } else {
        const qtyChanged = req.items.some(
          (oldIt, idx) => Number(oldIt.quantity) !== Number(resolvedItems[idx]?.quantity),
        );
        const priceChanged = req.items.some(
          (oldIt, idx) =>
            Number(oldIt.unitPrice || 0) !== Number(resolvedItems[idx]?.unitPrice || 0),
        );
        const detailsChanged = req.items.some((oldIt, idx) => {
          const nw = resolvedItems[idx];
          return (
            oldIt.description !== nw.description ||
            oldIt.unit !== nw.unit ||
            oldIt.categoryId !== nw.categoryId
          );
        });
        if (qtyChanged) changes.push('Quantity');
        if (priceChanged) changes.push('Unit Price');
        if (detailsChanged) changes.push('Item Details');
      }

      if (changes.length > 0) {
        adminChangeNotice = `Procurement Officer updated: ${changes.join(', ')}.`;
      }
    }

    await this.prisma.requisitionItem.deleteMany({
      where: { requisitionId },
    });

    const parsedTax = Number((data.tax ?? 0).toFixed(2));

    await this.prisma.requisitionItem.createMany({
      data: resolvedItems,
    });

    return this.prisma.requisition.update({
      where: { id: requisitionId },
      data: {
        ...(data.title !== undefined && data.title.trim() ? { title: data.title.trim() } : {}),
        ...(data.purposeOfUse !== undefined ? { purposeOfUse: data.purposeOfUse.trim() } : {}),
        supplierId: data.supplierId || null,
        tax: parsedTax,
        engineerChangeNotice,
        officerChangeNotice,
        adminChangeNotice,
        ...(reviewerRole === 'ROLE_OFFICER' && req.wasUnarchived
          ? { approvalStatus: 'PENDING_ADMIN' }
          : {}),
      },
      include: {
        items: { include: { category: true } },
        supplier: true,
        site: true,
      },
    });
  }

  async acknowledgeOfficerNotice(tenantId: string, requisitionId: string) {
    const req = await this.prisma.requisition.findFirst({ where: { id: requisitionId, tenantId } });
    if (!req) throw new NotFoundException('Requisition not found');
    return this.prisma.requisition.update({
      where: { id: requisitionId },
      data: { officerChangeNotice: null },
    });
  }

  async acknowledgeAdminNotice(tenantId: string, requisitionId: string) {
    const req = await this.prisma.requisition.findFirst({ where: { id: requisitionId, tenantId } });
    if (!req) throw new NotFoundException('Requisition not found');
    return this.prisma.requisition.update({
      where: { id: requisitionId },
      data: { adminChangeNotice: null },
    });
  }

  // 5. Officer sends reviewed PO to one of the two Admins for approval
  async sendToAdminForApproval(tenantId: string, requisitionId: string, adminId: string) {
    const admin = await this.prisma.user.findUnique({
      where: { id: adminId },
      include: { role: true },
    });

    if (!admin || admin.role.name !== 'ROLE_ADMIN' || admin.tenantId !== tenantId) {
      throw new BadRequestException('Selected recipient must be an Admin of your company');
    }

    const req = await this.prisma.requisition.findFirst({ where: { id: requisitionId, tenantId } });
    if (!req) throw new NotFoundException('Requisition not found');
    if (req.status !== 'PENDING' && req.status !== 'REJECTED') {
      throw new BadRequestException(
        'This PO has already been sent for approval or approved and cannot be re-sent unless rejected.',
      );
    }

    return this.prisma.requisition.update({
      where: { id: requisitionId },
      data: {
        assignedAdminId: adminId,
        status: 'PENDING_ADMIN_APPROVAL',
        approvalStatus: 'PENDING_ADMIN',
      },
      include: { assignedAdmin: { select: { id: true, email: true, name: true, eSignature: true } } },
    });
  }

  // 6. Admin approves or rejects PO
  async adminDecideRequisition(
    requisitionId: string,
    adminId: string,
    decision: 'APPROVED' | 'REJECTED',
    reason?: string,
  ) {
    const req = await this.prisma.requisition.findUnique({ where: { id: requisitionId } });
    if (!req) throw new NotFoundException('Requisition not found');
    if (req.assignedAdminId && req.assignedAdminId !== adminId) {
      throw new ForbiddenException('This PO was assigned to another administrator');
    }

    return this.prisma.requisition.update({
      where: { id: requisitionId },
      data: {
        approvalStatus: decision,
        status: decision === 'APPROVED' ? 'APPROVED' : 'REJECTED',
        rejectionReason: decision === 'REJECTED' ? reason?.trim() || null : null,
      },
    });
  }

  // 7. Officer changes operational status (ORDERED, ON_HOLD) — Officer can no longer approve
  async updateStatus(requisitionId: string, status: string) {
    if (status === 'APPROVED') {
      throw new ForbiddenException('Only Higher Admin staff can approve Purchase Orders.');
    }

    const req = await this.prisma.requisition.findUnique({ where: { id: requisitionId } });
    if (!req) throw new NotFoundException('Requisition not found');

    if (status === 'ORDERED' && req.approvalStatus !== 'APPROVED') {
      throw new BadRequestException('Cannot mark order as ORDERED until Admin approves it.');
    }

    return this.prisma.requisition.update({
      where: { id: requisitionId },
      data: {
        status,
        ...(req.wasUnarchived && status === 'ORDERED'
          ? { approvalStatus: 'PENDING_ADMIN' }
          : {}),
      },
    });
  }

  // 8. Engineer marks approved PO as Received (completely or partly) OR reports a delivery issue
  async engineerReceiveRequisition(
    requisitionId: string,
    engineerId: string,
    data: {
      isReceived?: boolean;
      isPartlyReceived?: boolean;
      receivedItems?: Array<{ itemId: string; quantityReceived: number }>;
      issueReport?: string;
    },
  ) {
    const req = await this.prisma.requisition.findUnique({
      where: { id: requisitionId },
      include: { items: true },
    });
    if (!req) throw new NotFoundException('Requisition not found');
    if (req.engineerId !== engineerId) {
      throw new ForbiddenException('Only the requesting Engineer can confirm site reception.');
    }
    if (req.approvalStatus !== 'APPROVED') {
      throw new BadRequestException('PO must be approved by Admin before site reception.');
    }

    if (data.isReceived) {
      await Promise.all(
        req.items.map((item) =>
          this.prisma.requisitionItem.update({
            where: { id: item.id },
            data: { receivedQuantity: item.quantity },
          }),
        ),
      );
      return this.prisma.requisition.update({
        where: { id: requisitionId },
        data: {
          isReceived: true,
          status: 'RECEIVED',
          receivedByEngineerAt: new Date(),
          issueReport: null,
          isArchived: true, // Moves completed order to Archive
        },
      });
    }

    if (data.isPartlyReceived) {
      const batch = data.receivedItems || [];
      if (batch.length === 0) {
        throw new BadRequestException('Please enter the received quantity for at least one item.');
      }
      for (const entry of batch) {
        const qty = Number(entry.quantityReceived || 0);
        if (qty <= 0) continue;
        const existingItem = req.items.find((i) => i.id === entry.itemId);
        if (!existingItem) continue;
        const nextReceived = Math.min(
          existingItem.quantity,
          Number((existingItem.receivedQuantity + qty).toFixed(2)),
        );
        await this.prisma.requisitionItem.update({
          where: { id: existingItem.id },
          data: { receivedQuantity: nextReceived },
        });
      }
      return this.prisma.requisition.update({
        where: { id: requisitionId },
        data: {
          isReceived: false,
          status: 'PARTLY_RECEIVED',
        },
      });
    }

    return this.prisma.requisition.update({
      where: { id: requisitionId },
      data: {
        isReceived: false,
        status: 'ON_HOLD',
        issueReport: data.issueReport || 'Delivery issue reported on site',
      },
    });
  }

  // 9. PO Archive & Retrieval
  async getArchivedRequisitions(tenantId: string) {
    return this.prisma.requisition.findMany({
      where: { tenantId, isArchived: true },
      include: {
        site: true,
        stage: true,
        engineer: { select: { id: true, email: true, name: true } },
        assignedAdmin: { select: { id: true, email: true, name: true, eSignature: true } },
        supplier: true,
        items: { include: { category: true } },
      },
      orderBy: { updatedAt: 'desc' },
    });
  }

  async unarchiveRequisition(requisitionId: string) {
    return this.prisma.requisition.update({
      where: { id: requisitionId },
      data: {
        isArchived: false,
        wasUnarchived: true,
        isReceived: false,
      },
    });
  }

  // 10. Officer Analytics: Material Usage Aggregation
  async getMaterialUsage(siteId: string, categoryId?: string) {
    const items = await this.prisma.requisitionItem.findMany({
      where: {
        requisition: { siteId, status: 'RECEIVED' },
        ...(categoryId ? { categoryId } : {}),
      },
      include: { requisition: true, category: true },
    });

    const summary = items.reduce((acc, item) => {
      const key = item.description.toLowerCase();
      if (!acc[key]) {
        acc[key] = { description: item.description, totalQuantity: 0, unit: item.unit };
      }
      acc[key].totalQuantity += item.quantity;
      return acc;
    }, {} as Record<string, { description: string; totalQuantity: number; unit: string }>);

    return Object.values(summary);
  }
  async getOfficers(tenantId: string) {
    return this.prisma.user.findMany({
      where: { tenantId, role: { name: 'ROLE_OFFICER' } },
      select: { id: true, email: true, name: true, requiresPasswordChange: true },
    });
  }

async createOfficer(tenantId: string, data: { email: string; password: string }) {
    const existing = await this.prisma.user.findUnique({
      where: { email: data.email },
    });
    if (existing) {
      throw new BadRequestException('An account with this email already exists.');
    }
    if (!data.password || data.password.length < 6) {
      throw new BadRequestException('Temporary password must be at least 6 characters.');
    }
    const officerCount = await this.prisma.user.count({
      where: { tenantId, role: { name: 'ROLE_OFFICER' } },
    });
    if (officerCount >= 1) {
      throw new BadRequestException('This company already has a Procurement Officer.');
    }

    const bcrypt = require('bcrypt');
    const hashedPassword = await bcrypt.hash(data.password, 10);

    let officerRole = await this.prisma.role.findFirst({
      where: { name: 'ROLE_OFFICER' },
    });

    if (!officerRole) {
      officerRole = await this.prisma.role.create({
        data: { name: 'ROLE_OFFICER', permissions: '{}' },
      });
    }

    return this.prisma.user.create({
      data: {
        email: data.email,
        password: hashedPassword,
        tenantId,
        roleId: officerRole.id,
        requiresPasswordChange: true,
      },
      select: { id: true, email: true, roleId: true, requiresPasswordChange: true },
    });
  }
}
