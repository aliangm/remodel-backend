import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { GoogleGenerativeAI } from '@google/generative-ai';
import type { Part } from '@google/generative-ai';
import { RemodelRequest, Tile } from '@prisma/client';
import OpenAI from 'openai';
import { createReadStream, promises as fs } from 'fs';
import { basename, join } from 'path';
import * as mime from 'mime-types';
import {
  RemodelRequestCreateInput,
  SelectTileInput,
  remodelRequestCreateSchema,
  selectTileSchema,
} from '../shared';
import { PrismaService } from '../prisma/prisma.service';
import { buildUploadPath, getPublicUrl } from '../common/urls';
import { allowedImageMimeTypes } from '../common/multer.config';

export interface EstimateBreakdown {
  effectiveAreaM2: number;
  tileAreaM2: number;
  tilesNeeded: number;
  wasteFactor: number;
  totalCents: number;
}

export interface EstimateResponse {
  request: ReturnType<RemodelRequestsService['mapRequest']>;
  breakdown: EstimateBreakdown;
  previewImageUrl: string;
}

export interface PreviewResponse {
  request: ReturnType<RemodelRequestsService['mapRequest']>;
  previewImageUrl: string;
}

interface GeneratedImage {
  data: string;
  mimeType: string;
}

@Injectable()
export class RemodelRequestsService {
  constructor(private readonly prisma: PrismaService) { }

  async create(input: RemodelRequestCreateInput, file?: Express.Multer.File) {
    if (!file) {
      throw new BadRequestException('Wall image is required.');
    }
    this.assertImageUpload(file);

    const parsed = remodelRequestCreateSchema.parse(input);

    if (parsed.hasWindow && (!parsed.windowWidthCm || !parsed.windowHeightCm)) {
      throw new BadRequestException('Window dimensions are required when hasWindow is true.');
    }

    const request = await this.prisma.remodelRequest.create({
      data: {
        wallWidthCm: parsed.wallWidthCm,
        wallHeightCm: parsed.wallHeightCm,
        wallImageUrl: buildUploadPath(file.filename),
        hasWindow: parsed.hasWindow,
        windowWidthCm: parsed.hasWindow ? parsed.windowWidthCm : null,
        windowHeightCm: parsed.hasWindow ? parsed.windowHeightCm : null,
        notes: parsed.notes ?? null,
      },
    });

    return this.mapRequest(request);
  }

  async list() {
    const requests = await this.prisma.remodelRequest.findMany({
      orderBy: { createdAt: 'desc' },
    });

    return requests.map((request) => this.mapRequest(request));
  }

  async get(id: string) {
    const request = await this.prisma.remodelRequest.findUnique({ where: { id } });
    if (!request) {
      throw new NotFoundException('Remodel request not found');
    }
    return this.mapRequest(request);
  }

  async selectTile(id: string, input: SelectTileInput): Promise<EstimateResponse> {
    const parsed = selectTileSchema.parse(input);

    const request = await this.prisma.remodelRequest.findUnique({ where: { id } });
    if (!request) {
      throw new NotFoundException('Remodel request not found');
    }

    const tile = await this.prisma.tile.findUnique({ where: { id: parsed.tileId } });
    if (!tile) {
      throw new NotFoundException('Tile not found');
    }

    const breakdown = this.calculateEstimate(request, tile);

    const updated = await this.prisma.remodelRequest.update({
      where: { id },
      data: {
        selectedTileId: tile.id,
        estimateTotalCents: breakdown.totalCents,
      },
    });

    const preview = await this.createPreview(updated, tile);

    return {
      request: this.mapRequest(preview.request),
      breakdown,
      previewImageUrl: preview.previewImageUrl,
    };
  }

  async generatePreview(id: string): Promise<PreviewResponse> {
    const request = await this.prisma.remodelRequest.findUnique({ where: { id } });
    if (!request) {
      throw new NotFoundException('Remodel request not found');
    }

    if (!request.selectedTileId) {
      throw new BadRequestException('Select a tile before generating a preview.');
    }

    const tile = await this.prisma.tile.findUnique({ where: { id: request.selectedTileId } });
    if (!tile) {
      throw new NotFoundException('Tile not found');
    }

    const preview = await this.createPreview(request, tile);
    return {
      request: this.mapRequest(preview.request),
      previewImageUrl: preview.previewImageUrl,
    };
  }

  private calculateEstimate(request: RemodelRequest, tile: Tile): EstimateBreakdown {
    const wallAreaM2 = (request.wallWidthCm / 100) * (request.wallHeightCm / 100);
    let effectiveAreaM2 = wallAreaM2;

    if (request.hasWindow) {
      if (!request.windowWidthCm || !request.windowHeightCm) {
        throw new BadRequestException('Window dimensions missing on request.');
      }

      const windowAreaM2 =
        (request.windowWidthCm / 100) * (request.windowHeightCm / 100);
      effectiveAreaM2 = wallAreaM2 - windowAreaM2;

      if (effectiveAreaM2 <= 0) {
        throw new BadRequestException('Window area exceeds wall area.');
      }
    }

    const tileAreaM2 = (tile.widthMm / 1000) * (tile.heightMm / 1000);
    if (tileAreaM2 <= 0) {
      throw new BadRequestException('Tile dimensions are invalid.');
    }

    const wasteFactor = request.hasWindow ? 0.15 : 0.1;
    const tilesNeeded = Math.ceil((effectiveAreaM2 / tileAreaM2) * (1 + wasteFactor));
    const totalCents = tilesNeeded * tile.priceCents;

    return {
      effectiveAreaM2,
      tileAreaM2,
      tilesNeeded,
      wasteFactor,
      totalCents,
    };
  }

  private async createPreview(request: RemodelRequest, tile: Tile) {
    const provider = (process.env.AI_PROVIDER ?? 'gemini').toLowerCase();
    const wallImagePath = this.getUploadFilePath(request.wallImageUrl);
    if (!wallImagePath) {
      throw new BadRequestException('Wall image is missing.');
    }
    const prompt = this.buildPrompt(request, tile);
    const texturePath = tile.textureImageUrl
      ? this.getUploadFilePath(tile.textureImageUrl)
      : null;

    let generated: GeneratedImage;
    if (provider === 'openai') {
      generated = await this.generateWithOpenAI(prompt, wallImagePath, texturePath);
    } else if (provider === 'gemini') {
      generated = await this.generateWithGemini(prompt, wallImagePath, texturePath);
    } else {
      throw new BadRequestException(`Unsupported AI_PROVIDER: ${provider}`);
    }

    return this.persistPreview(request, generated);
  }

  private mapRequest(request: RemodelRequest) {
    return {
      ...request,
      wallImageUrl: getPublicUrl(request.wallImageUrl) ?? request.wallImageUrl,
      previewImageUrl: getPublicUrl(request.previewImageUrl) ?? request.previewImageUrl,
      createdAt: request.createdAt.toISOString(),
      updatedAt: request.updatedAt.toISOString(),
    };
  }

  private buildPrompt(request: RemodelRequest, tile: Tile) {
    return [
      'You are a visual designer. Generate a realistic preview of the uploaded wall photo with the selected tile applied.',
      'Keep the wall dimensions and window placement consistent with the input.',
      'Render a clean, well-lit result. Output ONLY the generated image.',
      '',
      `Wall: ${request.wallWidthCm}cm × ${request.wallHeightCm}cm.`,
      request.hasWindow
        ? `Window: ${request.windowWidthCm}cm × ${request.windowHeightCm}cm.`
        : 'Window: none.',
      `Tile: ${tile.name} (${tile.shape}, ${tile.color}), ${tile.widthMm}×${tile.heightMm}mm.`,
      tile.description ? `Tile description: ${tile.description}.` : '',
    ]
      .filter(Boolean)
      .join(' ');
  }

  private async generateWithGemini(
    prompt: string,
    wallImagePath: string,
    texturePath?: string | null,
  ): Promise<GeneratedImage> {
    const apiKey = process.env.GEMINI_API_KEY;
    if (!apiKey) {
      throw new BadRequestException('Gemini API key is not configured.');
    }
    const modelName = process.env.GEMINI_MODEL ?? 'gemini-1.5-flash';
    const wallInline = await this.toInlineData(wallImagePath);

    const parts: Part[] = [{ text: prompt }, wallInline];

    if (texturePath) {
      parts.push({ text: 'Tile texture reference image.' });
      parts.push(await this.toInlineData(texturePath));
    }

    const model = new GoogleGenerativeAI(apiKey).getGenerativeModel({ model: modelName });
    const result = await model.generateContent(parts);
    const response = result.response;
    const imagePart = response.candidates?.[0]?.content?.parts?.find(
      (part) => 'inlineData' in part && part.inlineData?.data,
    ) as { inlineData?: { data: string; mimeType?: string } } | undefined;

    if (!imagePart?.inlineData?.data) {
      throw new BadRequestException('Gemini did not return an image.');
    }

    return {
      data: imagePart.inlineData.data,
      mimeType: imagePart.inlineData.mimeType ?? 'image/png',
    };
  }

  private async generateWithOpenAI(
    prompt: string,
    wallImagePath: string,
    texturePath?: string | null,
  ): Promise<GeneratedImage> {
    const apiKey = process.env.OPENAI_API_KEY;
    if (!apiKey) {
      throw new BadRequestException('OpenAI API key is not configured.');
    }
    const openai = new OpenAI({ apiKey });
    return this.generateWithOpenAIResponses(openai, prompt, wallImagePath, texturePath);
  }

  private async generateWithOpenAIResponses(
    openai: OpenAI,
    prompt: string,
    wallImagePath: string,
    texturePath?: string | null,
  ): Promise<GeneratedImage> {
    const wallDataUrl = await this.toDataUrl(wallImagePath);
    const content: Array<
      | { type: 'input_text'; text: string }
      | { type: 'input_image'; image_url: string; detail: 'low' | 'high' | 'auto' }
    > = [
      { type: 'input_text', text: prompt },
      { type: 'input_image', image_url: wallDataUrl, detail: 'high' },
    ];

    if (texturePath) {
      const textureDataUrl = await this.toDataUrl(texturePath);
      content.push({ type: 'input_text', text: 'Tile texture reference image.' });
      content.push({ type: 'input_image', image_url: textureDataUrl, detail: 'low' });
    }

    const responseModel = process.env.OPENAI_RESPONSES_MODEL ?? 'gpt-4o-mini';
    const response = await openai.responses.create({
      model: responseModel,
      input: [
        {
          role: 'user',
          content,
        },
      ],
      tools: [
        {
          type: 'image_generation',
          model: 'gpt-image-1',
          size: '1024x1024',
        },
      ],
      tool_choice: { type: 'image_generation' },
    });

    const imageCall = response.output.find(
      (item) => item.type === 'image_generation_call' && item.status === 'completed' && !!item.result,
    ) as { result?: string } | undefined;

    if (!imageCall?.result) {
      throw new BadRequestException('OpenAI did not return an image.');
    }

    return {
      data: imageCall.result,
      mimeType: 'image/png',
    };
  }

  private async persistPreview(request: RemodelRequest, generated: GeneratedImage) {
    const extension = (mime.extension(generated.mimeType) || 'png') as string;
    const filename = `preview-${request.id}-${Date.now()}.${extension}`;
    const filePath = join(process.cwd(), 'uploads', filename);
    const buffer = Buffer.from(generated.data, 'base64');
    await fs.writeFile(filePath, buffer);

    const previewImageUrl = buildUploadPath(filename);
    const updated = await this.prisma.remodelRequest.update({
      where: { id: request.id },
      data: { previewImageUrl },
    });

    return {
      request: updated,
      previewImageUrl: getPublicUrl(previewImageUrl) ?? previewImageUrl,
    };
  }

  private getUploadFilePath(pathValue?: string | null) {
    if (!pathValue) return null;
    const filename = basename(pathValue);
    if (!filename) return null;
    return join(process.cwd(), 'uploads', filename);
  }

  private async toInlineData(filePath: string): Promise<Part> {
    const buffer = await fs.readFile(filePath);
    const mimeType = (mime.lookup(filePath) || 'image/jpeg') as string;
    return {
      inlineData: {
        data: buffer.toString('base64'),
        mimeType,
      },
    };
  }

  private async toDataUrl(filePath: string) {
    const buffer = await fs.readFile(filePath);
    const mimeType = (mime.lookup(filePath) || 'image/png') as string;
    return `data:${mimeType};base64,${buffer.toString('base64')}`;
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
