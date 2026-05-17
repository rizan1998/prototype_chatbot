import {
  Controller,
  Post,
  Get,
  Delete,
  Param,
  UseInterceptors,
  UploadedFile,
  BadRequestException,
  UseGuards,
  PayloadTooLargeException,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { ApiTags, ApiOperation, ApiConsumes, ApiBearerAuth } from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import { DocumentsService } from './documents.service';
import { CompanyId } from '../auth/decorators/company-id.decorator';
import { CompanyGuard } from '../auth/guards/company.guard';

const ALLOWED_MIMES = [
  'text/plain',
  'application/pdf',
  'application/json',
  'text/markdown',
];

const ALLOWED_EXTENSIONS = ['.txt', '.pdf', '.json', '.md'];

const MAX_FILE_SIZE = 5 * 1024 * 1024; // 5MB

@ApiTags('documents')
@ApiBearerAuth()
@UseGuards(CompanyGuard)
@Controller('documents')
export class DocumentsController {
  constructor(private docs: DocumentsService) {}

  @Post('upload')
  @Throttle({ default: { ttl: 60000, limit: 10 } })
  @ApiOperation({ summary: 'Upload a document for RAG context' })
  @ApiConsumes('multipart/form-data')
  @UseInterceptors(FileInterceptor('file', { limits: { fileSize: MAX_FILE_SIZE } }))
  async uploadFile(
    @UploadedFile() file: Express.Multer.File,
    @CompanyId() companyId: string,
  ) {
    if (!file) throw new BadRequestException('No file provided');

    const ext = '.' + file.originalname.split('.').pop()?.toLowerCase();
    if (!ALLOWED_EXTENSIONS.includes(ext)) {
      throw new BadRequestException(
        `File type "${ext}" not supported. Allowed: ${ALLOWED_EXTENSIONS.join(', ')}`,
      );
    }

    if (!ALLOWED_MIMES.includes(file.mimetype)) {
      throw new BadRequestException(`MIME type "${file.mimetype}" not allowed`);
    }

    if (file.size > MAX_FILE_SIZE) {
      throw new PayloadTooLargeException(`File exceeds ${MAX_FILE_SIZE / 1024 / 1024}MB limit`);
    }

    let content = '';

    if (file.mimetype === 'application/pdf') {
      content = await this.extractPdfText(file.buffer);
    } else if (file.mimetype === 'text/plain' || file.mimetype === 'text/markdown') {
      content = file.buffer.toString('utf-8');
    } else if (file.mimetype === 'application/json') {
      content = file.buffer.toString('utf-8');
    } else {
      content = file.buffer.toString('utf-8');
    }

    if (content.length > 100000) {
      throw new BadRequestException('Document content exceeds 100KB limit');
    }

    const doc = await this.docs.uploadDocument(companyId, file.originalname, file.mimetype, content);

    if (!doc) throw new Error('Failed to save document');

    return { id: doc.id, filename: doc.filename, mimeType: doc.mimeType, indexed: doc.indexed };
  }

  @Get()
  @ApiOperation({ summary: 'List all documents for the company' })
  async listDocuments(@CompanyId() companyId: string) {
    return this.docs.listDocuments(companyId);
  }

  @Get(':id')
  @ApiOperation({ summary: 'Get document details' })
  async getDocument(@Param('id') id: string, @CompanyId() companyId: string) {
    return this.docs.getDocument(companyId, id);
  }

  @Delete(':id')
  @ApiOperation({ summary: 'Delete a document' })
  async deleteDocument(@Param('id') id: string, @CompanyId() companyId: string) {
    return this.docs.deleteDocument(companyId, id);
  }

  @Post('reindex')
  @ApiOperation({ summary: 'Reindex all unindexed documents for the company' })
  async reindexAll(@CompanyId() companyId: string) {
    return this.docs.reindexAll(companyId);
  }

  private async extractPdfText(buffer: Buffer): Promise<string> {
    const pdfParse = await import('pdf-parse');
    const data = await pdfParse.default(buffer);
    return data.text;
  }
}
