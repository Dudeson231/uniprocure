/*//import { Injectable } from '@nestjs/common';
import { Injectable, OnModuleInit } from '@nestjs/common';
import { PrismaClient } from '@prisma/client';

@Injectable()
export class PrismaService extends PrismaClient implements OnModuleInit {
  async onModuleInit() {
    await this.$connect();
  }
}
*/
import { Injectable, OnModuleInit } from '@nestjs/common';
import { PrismaClient } from '@prisma/client';
import { PrismaLibSql } from '@prisma/adapter-libsql';

@Injectable()
export class PrismaService extends PrismaClient implements OnModuleInit {
  constructor() {
    // Pass the connection configuration directly to the adapter
    const adapter = new PrismaLibSql({ url: process.env.DATABASE_URL || 'file:./dev.db' });
    
    // Pass the adapter to the underlying PrismaClient
    super({ adapter });
  }

  async onModuleInit() {
    await this.$connect();
  }
}