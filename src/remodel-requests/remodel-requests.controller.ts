import {
  Body,
  Controller,
  Get,
  Param,
  Patch,
  Post,
  UploadedFile,
  UseInterceptors,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import {
  RemodelRequestCreateInput,
  SelectTileInput,
  remodelRequestCreateSchema,
  selectTileSchema,
} from '../shared';
import { ZodValidationPipe } from '../common/zod-validation.pipe';
import { uploadsMulterOptions } from '../common/multer.config';
import { RemodelRequestsService } from './remodel-requests.service';

@Controller('remodel-requests')
export class RemodelRequestsController {
  constructor(private readonly remodelRequestsService: RemodelRequestsService) {}

  @Post()
  @UseInterceptors(FileInterceptor('wallImage', uploadsMulterOptions))
  create(
    @Body(new ZodValidationPipe(remodelRequestCreateSchema)) body: RemodelRequestCreateInput,
    @UploadedFile() file?: Express.Multer.File,
  ) {
    return this.remodelRequestsService.create(body, file);
  }

  @Get()
  list() {
    return this.remodelRequestsService.list();
  }

  @Get(':id')
  get(@Param('id') id: string) {
    return this.remodelRequestsService.get(id);
  }

  @Patch(':id/select-tile')
  selectTile(
    @Param('id') id: string,
    @Body(new ZodValidationPipe(selectTileSchema)) body: SelectTileInput,
  ) {
    return this.remodelRequestsService.selectTile(id, body);
  }

  @Post(':id/generate-preview')
  generatePreview(@Param('id') id: string) {
    return this.remodelRequestsService.generatePreview(id);
  }
}
