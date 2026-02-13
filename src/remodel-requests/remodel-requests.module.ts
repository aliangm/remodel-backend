import { Module } from '@nestjs/common';
import { RemodelRequestsController } from './remodel-requests.controller';
import { RemodelRequestsService } from './remodel-requests.service';

@Module({
  controllers: [RemodelRequestsController],
  providers: [RemodelRequestsService],
})
export class RemodelRequestsModule {}
