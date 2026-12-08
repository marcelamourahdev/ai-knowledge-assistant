import {
  BadRequestException,
  PayloadTooLargeException,
  UnsupportedMediaTypeException,
} from '@nestjs/common';
import { PDFParse } from 'pdf-parse';
import type { DocumentFileExtension } from '../document-storage/document-storage.service';

export const MAX_DOCUMENT_SIZE_BYTES = 10 * 1024 * 1024;

export interface ExtractedDocumentContent {
  extension: DocumentFileExtension;
  mimeType: 'application/pdf' | 'text/plain';
  text: string;
}

export class DocumentContentExtractor {
  async extract(
    fileName: string,
    content: Buffer,
  ): Promise<ExtractedDocumentContent> {
    if (content.length > MAX_DOCUMENT_SIZE_BYTES) {
      throw new PayloadTooLargeException('Maximum file size is 10 MB');
    }

    if (content.length === 0) {
      throw new BadRequestException('The uploaded file is empty');
    }

    const extension = fileName.split('.').pop()?.toLowerCase();
    if (extension !== 'pdf' && extension !== 'txt') {
      throw new UnsupportedMediaTypeException(
        'Only TXT and PDF files are supported',
      );
    }

    if (extension === 'txt') {
      return {
        extension,
        mimeType: 'text/plain',
        text: extractTextFile(content),
      };
    }

    return {
      extension,
      mimeType: 'application/pdf',
      text: await extractPdfText(content),
    };
  }
}

function extractTextFile(content: Buffer): string {
  if (content.includes(0)) {
    throw new BadRequestException('The TXT file is not valid UTF-8 text');
  }

  let text: string;
  try {
    text = new TextDecoder('utf-8', { fatal: true }).decode(content);
  } catch {
    throw new BadRequestException('The TXT file is not valid UTF-8 text');
  }

  return requireExtractableText(text);
}

async function extractPdfText(content: Buffer): Promise<string> {
  const header = content.subarray(0, 1024).toString('latin1');
  if (!header.includes('%PDF-')) {
    throw new BadRequestException('The file content does not match PDF format');
  }

  const parser = new PDFParse({ data: content });
  try {
    const result = await parser.getText();
    return requireExtractableText(result.text);
  } catch (error) {
    if (error instanceof BadRequestException) {
      throw error;
    }
    throw new BadRequestException(
      'The PDF is invalid or does not contain extractable text',
      { cause: error },
    );
  } finally {
    await parser.destroy();
  }
}

function requireExtractableText(text: string): string {
  const normalizedText = text.trim();
  if (!normalizedText) {
    throw new BadRequestException('The document contains no extractable text');
  }
  return normalizedText;
}
