import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Patch,
  Post,
  Query,
  UploadedFile,
  UseInterceptors,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import {
  TileCreateInput,
  TileListQuery,
  TileUpdateInput,
  tileCreateSchema,
  tileListQuerySchema,
  tileUpdateSchema,
} from '../shared';
import { ZodValidationPipe } from '../common/zod-validation.pipe';
import { uploadsMulterOptions } from '../common/multer.config';
import { TilesService } from './tiles.service';

@Controller('tiles')
export class TilesController {
  constructor(private readonly tilesService: TilesService) {}

  @Get()
  list(@Query(new ZodValidationPipe(tileListQuerySchema)) query: TileListQuery) {
    return this.tilesService.list(query);
  }

  @Post()
  @UseInterceptors(FileInterceptor('textureImage', uploadsMulterOptions))
  create(
    @Body(new ZodValidationPipe(tileCreateSchema)) body: TileCreateInput,
    @UploadedFile() file?: Express.Multer.File,
  ) {
    return this.tilesService.create(body, file);
  }

  @Get(':id')
  get(@Param('id') id: string) {
    return this.tilesService.get(id);
  }

  @Patch(':id')
  @UseInterceptors(FileInterceptor('textureImage', uploadsMulterOptions))
  update(
    @Param('id') id: string,
    @Body(new ZodValidationPipe(tileUpdateSchema)) body: TileUpdateInput,
    @UploadedFile() file?: Express.Multer.File,
  ) {
    return this.tilesService.update(id, body, file);
  }

  @Delete(':id')
  remove(@Param('id') id: string) {
    return this.tilesService.remove(id);
  }
}
