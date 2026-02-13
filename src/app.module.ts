import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { ServeStaticModule } from '@nestjs/serve-static';
import { MulterModule } from '@nestjs/platform-express';
import { TilesModule } from './tiles/tiles.module';
import { RemodelRequestsModule } from './remodel-requests/remodel-requests.module';
import { PrismaModule } from './prisma/prisma.module';
import { uploadsDir, uploadsMulterOptions } from './common/multer.config';

@Module({
  imports: [
    ConfigModule.forRoot({ isGlobal: true }),
    ServeStaticModule.forRoot({
      rootPath: uploadsDir,
      serveRoot: '/uploads',
    }),
    MulterModule.register(uploadsMulterOptions),
    PrismaModule,
    TilesModule,
    RemodelRequestsModule,
  ],
})
export class AppModule {}
