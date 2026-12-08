import {
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  MaxFileSizeValidator,
  Param,
  ParseFilePipe,
  ParseUUIDPipe,
  Post,
  Query,
  UploadedFile,
  UseGuards,
  UseInterceptors,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiBody,
  ApiConsumes,
  ApiCreatedResponse,
  ApiNoContentResponse,
  ApiNotFoundResponse,
  ApiOkResponse,
  ApiResponse,
  ApiTags,
  ApiUnauthorizedResponse,
  ApiBadRequestResponse,
} from '@nestjs/swagger';
import { FileInterceptor } from '@nestjs/platform-express';
import { CurrentUser } from '../auth/current-user.decorator';
import type { AuthenticatedUser } from '../auth/auth-user';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { MAX_DOCUMENT_SIZE_BYTES } from './document-content-extractor.service';
import {
  DocumentListResponseDto,
  DocumentResponseDto,
} from './dto/document-response.dto';
import { ListDocumentsQueryDto } from './dto/list-documents-query.dto';
import { DocumentsService } from './documents.service';

@ApiTags('documents')
@ApiBearerAuth()
@ApiUnauthorizedResponse({ description: 'Missing, invalid, or expired token' })
@UseGuards(JwtAuthGuard)
@Controller('documents')
export class DocumentsController {
  constructor(private readonly documentsService: DocumentsService) {}

  @Post()
  @UseInterceptors(
    FileInterceptor('file', {
      defParamCharset: 'utf8',
      limits: { fileSize: MAX_DOCUMENT_SIZE_BYTES, files: 1 },
    }),
  )
  @ApiConsumes('multipart/form-data')
  @ApiBody({
    schema: {
      type: 'object',
      properties: { file: { type: 'string', format: 'binary' } },
      required: ['file'],
    },
  })
  @ApiCreatedResponse({ type: DocumentResponseDto })
  @ApiBadRequestResponse({
    description: 'Invalid, empty, or unsupported content',
  })
  @ApiResponse({ status: 413, description: 'File exceeds the 10 MB limit' })
  @ApiResponse({
    status: 415,
    description: 'Only TXT and PDF files are supported',
  })
  async upload(
    @CurrentUser() user: AuthenticatedUser,
    @UploadedFile(
      new ParseFilePipe({
        validators: [
          new MaxFileSizeValidator({ maxSize: MAX_DOCUMENT_SIZE_BYTES }),
        ],
      }),
    )
    file: Express.Multer.File,
  ): Promise<DocumentResponseDto> {
    return toDocumentResponse(
      await this.documentsService.upload(user.id, file),
    );
  }

  @Get()
  @ApiOkResponse({ type: DocumentListResponseDto })
  async list(
    @CurrentUser() user: AuthenticatedUser,
    @Query() query: ListDocumentsQueryDto,
  ): Promise<DocumentListResponseDto> {
    const result = await this.documentsService.list(
      user.id,
      query.limit,
      query.offset,
    );
    return {
      ...result,
      items: result.items.map(toDocumentResponse),
    };
  }

  @Get(':id')
  @ApiOkResponse({ type: DocumentResponseDto })
  @ApiNotFoundResponse({ description: 'Document not found' })
  async findOne(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id', new ParseUUIDPipe()) id: string,
  ): Promise<DocumentResponseDto> {
    return toDocumentResponse(await this.documentsService.findOne(user.id, id));
  }

  @Delete(':id')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiNoContentResponse({ description: 'Document permanently deleted' })
  @ApiNotFoundResponse({ description: 'Document not found' })
  async delete(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id', new ParseUUIDPipe()) id: string,
  ): Promise<void> {
    await this.documentsService.delete(user.id, id);
  }
}

function toDocumentResponse(document: {
  id: string;
  originalName: string;
  fileExtension: string;
  mimeType: string;
  sizeBytes: number;
  status: string;
  createdAt: Date;
}): DocumentResponseDto {
  return {
    id: document.id,
    originalName: document.originalName,
    fileExtension: document.fileExtension,
    mimeType: document.mimeType,
    sizeBytes: document.sizeBytes,
    status: document.status,
    createdAt: document.createdAt,
  };
}
