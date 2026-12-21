import { Logger } from '@nestjs/common';
import { cacheControlFor } from './app/cache-control';
import { NestFactory } from '@nestjs/core';
import { NestExpressApplication } from '@nestjs/platform-express';
import { existsSync } from 'fs';
import { join } from 'path';
import type { NextFunction, Request, Response } from 'express';
import { AppModule } from './app/app.module';

async function bootstrap() {
  const app = await NestFactory.create<NestExpressApplication>(AppModule);
  const production = process.env['NODE_ENV'] === 'production';
  app.setGlobalPrefix('api');
  app.enableShutdownHooks();

  if (production) {
    // Heroku terminates TLS at its router; redirect plain HTTP to HTTPS.
    app.set('trust proxy', 1);
    app.use((req: Request, res: Response, next: NextFunction) => {
      if (req.headers['x-forwarded-proto'] === 'http') {
        return res.redirect(
          301,
          `https://${req.headers.host}${req.originalUrl}`,
        );
      }
      next();
    });
  }

  // In production the API also serves the built UI from the same origin.
  const uiDir = process.env['UI_DIST'] ?? join(__dirname, '../ui');
  const indexHtml = join(uiDir, 'index.html');
  if (existsSync(indexHtml)) {
    app.useStaticAssets(uiDir, {
      index: false,
      setHeaders: (res, path) =>
        res.setHeader('Cache-Control', cacheControlFor(path, production)),
    });
    app.use((req: Request, res: Response, next: NextFunction) => {
      if (req.method !== 'GET' || /^\/(api|socket\.io)(\/|$)/.test(req.path))
        return next();
      res.setHeader('Cache-Control', 'no-cache');
      res.sendFile(indexHtml);
    });
  }

  const port = process.env['PORT'] || 3001;
  await app.listen(port);
  Logger.log(`🚀 Application is running on port ${port}`);
}

bootstrap();
