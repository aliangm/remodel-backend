import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { Tile } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { buildUploadPath, getPublicUrl } from '../common/urls';
import { allowedImageMimeTypes } from '../common/multer.config';
import {
  TileCreateInput,
  TileListQuery,
  TileUpdateInput,
  tileCreateSchema,
  tileUpdateSchema,
} from '../shared';

@Injectable()
export class TilesService {
  constructor(private readonly prisma: PrismaService) {}

  async list(query: TileListQuery) {
    const where: Record<string, unknown> = {};
    if (query.shape) {
      where.shape = query.shape;
    }
    if (query.color) {
      where.color = { contains: query.color, mode: 'insensitive' };
    }

    const tiles = await this.prisma.tile.findMany({
      where,
      orderBy: { createdAt: 'desc' },
    });
    return tiles.map((tile) => this.mapTile(tile));
  }

  async get(id: string) {
    const tile = await this.prisma.tile.findUnique({ where: { id } });
    if (!tile) {
      throw new NotFoundException('Tile not found');
    }
    return this.mapTile(tile);
  }

  async create(input: TileCreateInput, file?: Express.Multer.File) {
    const parsed = tileCreateSchema.parse(input);
    this.assertImageUpload(file);
    const tile = await this.prisma.tile.create({
      data: {
        ...parsed,
        textureImageUrl: file ? buildUploadPath(file.filename) : null,
      },
    });
    return this.mapTile(tile);
  }

  async update(id: string, input: TileUpdateInput, file?: Express.Multer.File) {
    const parsed = tileUpdateSchema.parse(input);
    const existing = await this.prisma.tile.findUnique({ where: { id } });
    if (!existing) {
      throw new NotFoundException('Tile not found');
    }

    this.assertImageUpload(file);
    const data = { ...parsed } as Record<string, unknown>;
    if (file) {
      data.textureImageUrl = buildUploadPath(file.filename);
    }

    const tile = await this.prisma.tile.update({
      where: { id },
      data,
    });

    return this.mapTile(tile);
  }

  async remove(id: string) {
    try {
      const tile = await this.prisma.tile.delete({ where: { id } });
      return this.mapTile(tile);
    } catch (error) {
      throw new NotFoundException('Tile not found');
    }
  }

  private mapTile(tile: Tile) {
    return {
      ...tile,
      textureImageUrl: getPublicUrl(tile.textureImageUrl),
      createdAt: tile.createdAt.toISOString(),
      updatedAt: tile.updatedAt.toISOString(),
    };
  }

  private assertImageUpload(file?: Express.Multer.File) {
    if (!file) return;
    const allowedMimeTypes = allowedImageMimeTypes;
    if (!allowedMimeTypes.includes(file.mimetype as (typeof allowedImageMimeTypes)[number])) {
      throw new BadRequestException(
        `Unsupported image type. Allowed: ${allowedMimeTypes.join(', ')}.`,
      );
    }
  }
}
