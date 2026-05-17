import {
  Controller,
  Post,
  Get,
  Delete,
  Param,
  UseInterceptors,
  UploadedFile,
  BadRequestException,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { ApiTags, ApiOperation, ApiConsumes } from '@nestjs/swagger';
import { DocumentsService } from './documents.service';

@ApiTags('documents')
@Controller('documents')
export class DocumentsController {
  constructor(private docs: DocumentsService) {}

  @Post('upload')
  @ApiOperation({ summary: 'Upload a document for RAG context' })
  @ApiConsumes('multipart/form-data')
  @UseInterceptors(FileInterceptor('file'))
  async uploadFile(@UploadedFile() file: Express.Multer.File) {
    if (!file) throw new BadRequestException('No file provided');

    let content = '';

    if (file.mimetype === 'application/pdf') {
      content = await this.extractPdfText(file.buffer);
    } else if (file.mimetype === 'text/plain' || file.mimetype.startsWith('text/')) {
      content = file.buffer.toString('utf-8');
    } else if (file.mimetype === 'application/json') {
      content = file.buffer.toString('utf-8');
    } else {
      content = file.buffer.toString('utf-8');
    }

    const doc = await this.docs.uploadDocument(
      file.originalname,
      file.mimetype,
      content,
    );

    if (!doc) throw new Error('Failed to save document');

    return { id: doc.id, filename: doc.filename, mimeType: doc.mimeType, indexed: doc.indexed };
  }

  @Get()
  @ApiOperation({ summary: 'List all documents' })
  async listDocuments() {
    return this.docs.listDocuments();
  }

  @Get(':id')
  @ApiOperation({ summary: 'Get document details' })
  async getDocument(@Param('id') id: string) {
    return this.docs.getDocument(id);
  }

  @Delete(':id')
  @ApiOperation({ summary: 'Delete a document' })
  async deleteDocument(@Param('id') id: string) {
    return this.docs.deleteDocument(id);
  }

  @Post('reindex')
  @ApiOperation({ summary: 'Reindex all unindexed documents' })
  async reindexAll() {
    return this.docs.reindexAll();
  }

  private async extractPdfText(buffer: Buffer): Promise<string> {
    const pdfParse = await import('pdf-parse');
    const data = await pdfParse.default(buffer);
    return data.text;
  }
}
