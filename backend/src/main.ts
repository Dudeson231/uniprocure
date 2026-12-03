//import { NestFactory } from '@nestjs/core';
//import { AppModule, ObserveInstrument } from './app.module';

//async function bootstrap() {
  //const app = await NestFactory.create(AppModule, {
    //instrument: ObserveInstrument,
  //});
  //await app.listen(process.env.PORT ?? 3000);
//}
//bootstrap();

import { NestFactory } from '@nestjs/core';
import { AppModule, ObserveInstrument } from './app.module';
import { ValidationPipe } from '@nestjs/common';
import { json } from 'express';

async function bootstrap() {
  const app = await NestFactory.create(AppModule, {
    instrument: ObserveInstrument,
  });
  app.use(json({ limit: '5mb' }));
  // Allow cross-origin requests from your frontend
  app.enableCors();
  // Enforce DTO validation rules globally
  app.useGlobalPipes(new ValidationPipe({ whitelist: true }));
  
  await app.listen(process.env.PORT || 3000, '0.0.0.0');
}
bootstrap();
