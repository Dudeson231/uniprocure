import {
  Injectable,
  UnauthorizedException,
  ConflictException,
  BadRequestException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { RegisterDto, LoginDto } from './dto/auth.dto';
import * as bcrypt from 'bcrypt';
import * as jwt from 'jsonwebtoken';

@Injectable()
export class AuthService {
  constructor(private prisma: PrismaService) {}

  private async getOrCreateRole(name: string) {
    const existing = await this.prisma.role.findFirst({ where: { name } });
    if (existing) return existing;
    return this.prisma.role.create({ data: { name, permissions: '{}' } });
  }

  async register(dto: RegisterDto) {
    const secondAdminEmail = dto.secondAdminEmail?.trim() || '';
    const officerEmail = dto.officerEmail?.trim() || '';
    const secondAdminPassword = dto.secondAdminPassword?.trim() || '';
    const officerPassword = dto.officerPassword?.trim() || '';

    if (secondAdminEmail && !secondAdminPassword) {
      throw new BadRequestException('A temporary password is required for the second admin.');
    }
    if (officerEmail && !officerPassword) {
      throw new BadRequestException('A temporary password is required for the procurement officer.');
    }

    const emailsToCheck = [dto.email, officerEmail, secondAdminEmail].filter(Boolean);
    if (new Set(emailsToCheck.map((e) => e.toLowerCase())).size !== emailsToCheck.length) {
      throw new BadRequestException('Each account must use a different email address.');
    }

    const existingUsers = await this.prisma.user.findMany({
      where: { email: { in: emailsToCheck } },
    });
    if (existingUsers.length > 0) {
      throw new ConflictException(`Email already in use: ${existingUsers[0].email}`);
    }

    const adminRole = await this.getOrCreateRole('ROLE_ADMIN');

    // 1. Company + required primary Higher Admin (chooses own password, no forced change)
    const company = await this.prisma.company.create({
      data: {
        name: dto.companyName,
        users: {
          create: {
            email: dto.email,
            password: await bcrypt.hash(dto.password, 10),
            requiresPasswordChange: false,
            roleId: adminRole.id,
          },
        },
      },
      include: { users: true },
    });
    const primaryAdmin = company.users[0];

    // 2. Optional second Higher Admin (temporary password)
    if (secondAdminEmail) {
      await this.prisma.user.create({
        data: {
          email: secondAdminEmail,
          password: await bcrypt.hash(secondAdminPassword, 10),
          tenantId: company.id,
          roleId: adminRole.id,
          requiresPasswordChange: true,
        },
      });
    }

    // 3. Optional Procurement Officer (temporary password)
    if (officerEmail) {
      const officerRole = await this.getOrCreateRole('ROLE_OFFICER');
      await this.prisma.user.create({
        data: {
          email: officerEmail,
          password: await bcrypt.hash(officerPassword, 10),
          tenantId: company.id,
          roleId: officerRole.id,
          requiresPasswordChange: true,
        },
      });
    }

    const token = this.signToken(primaryAdmin.id, primaryAdmin.tenantId, primaryAdmin.email, 'ROLE_ADMIN');
    const { password, ...userWithoutPassword } = primaryAdmin;

    return {
      message: 'Company and Higher Admin account created successfully',
      user: { ...userWithoutPassword, roleId: 'ROLE_ADMIN' },
      token,
      company: { id: company.id, name: company.name },
    };
  }

  async login(dto: LoginDto) {
    const user = await this.prisma.user.findUnique({
      where: { email: dto.email },
      include: { role: true },
    });

    if (!user || !(await bcrypt.compare(dto.password, user.password))) {
      throw new UnauthorizedException('Invalid credentials');
    }

    const roleName = user.role?.name || 'ROLE_OFFICER';
    const token = this.signToken(user.id, user.tenantId, user.email, roleName);

    const { password, ...userWithoutPassword } = user;
    const { role, ...safeUser } = userWithoutPassword;

    return { user: { ...safeUser, roleId: roleName }, token };
  }

  private signToken(userId: string, tenantId: string, email: string, roleId: string) {
    return jwt.sign(
      { sub: userId, tenantId, email, roleId },
      process.env.JWT_SECRET || 'nexus_dev_super_secret_key_2026',
      { expiresIn: '1h' },
    );
  }

  async updatePassword(userId: string, newPassword: string) {
    if (!newPassword || newPassword.length < 6) {
      throw new BadRequestException('Password must be at least 6 characters.');
    }
    const hashedPassword = await bcrypt.hash(newPassword, 10);

    const user = await this.prisma.user.update({
      where: { id: userId },
      data: {
        password: hashedPassword,
        requiresPasswordChange: false,
      },
    });

    const { password, ...userWithoutPassword } = user;
    return userWithoutPassword;
  }

  async updateProfile(userId: string, body: { name?: string; eSignature?: string | null }) {
    const data: Record<string, any> = {};
    if (body.name !== undefined) {
      const cleanName = body.name.trim();
      if (!cleanName) {
        throw new BadRequestException('Name cannot be empty.');
      }
      data.name = cleanName;
    }
    if (body.eSignature !== undefined) {
      data.eSignature = body.eSignature;
    }

    const user = await this.prisma.user.update({
      where: { id: userId },
      data,
      include: { role: true },
    });

    const { password, role, ...userWithoutPassword } = user;
    return { ...userWithoutPassword, roleId: role?.name || user.roleId };
  }
}
