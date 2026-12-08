import {
  BadRequestException,
  UnsupportedMediaTypeException,
} from '@nestjs/common';
import {
  DocumentContentExtractor,
  MAX_DOCUMENT_SIZE_BYTES,
} from './document-content-extractor.service';

describe('DocumentContentExtractor', () => {
  const extractor = new DocumentContentExtractor();

  it('extracts valid UTF-8 text files', async () => {
    await expect(
      extractor.extract('notes.txt', Buffer.from('Knowledge assistant notes')),
    ).resolves.toMatchObject({
      extension: 'txt',
      mimeType: 'text/plain',
      text: 'Knowledge assistant notes',
    });
  });

  it('extracts text from a valid PDF', async () => {
    const result = await extractor.extract(
      'notes.pdf',
      createPdf('PDF sample text'),
    );

    expect(result).toMatchObject({
      extension: 'pdf',
      mimeType: 'application/pdf',
    });
    expect(result.text).toContain('PDF sample text');
  });

  it('rejects invalid text encoding, empty text, and mismatched PDF content', async () => {
    await expect(
      extractor.extract('notes.txt', Buffer.from([0xff])),
    ).rejects.toBeInstanceOf(BadRequestException);
    await expect(
      extractor.extract('notes.txt', Buffer.from(' \n\t')),
    ).rejects.toBeInstanceOf(BadRequestException);
    await expect(
      extractor.extract('notes.pdf', Buffer.from('not a PDF')),
    ).rejects.toBeInstanceOf(BadRequestException);
    await expect(
      extractor.extract('notes.pdf', Buffer.from('%PDF-1.4 invalid')),
    ).rejects.toBeInstanceOf(BadRequestException);
  });

  it('rejects file extensions outside the supported formats', async () => {
    await expect(
      extractor.extract('notes.docx', Buffer.from('content')),
    ).rejects.toBeInstanceOf(UnsupportedMediaTypeException);
  });

  it('rejects files larger than the configured maximum', async () => {
    await expect(
      extractor.extract(
        'large.txt',
        Buffer.alloc(MAX_DOCUMENT_SIZE_BYTES + 1, 'a'),
      ),
    ).rejects.toMatchObject({ status: 413 });
  });
});

function createPdf(text: string): Buffer {
  const stream = `BT /F1 18 Tf 50 80 Td (${text}) Tj ET`;
  const objects = [
    '<< /Type /Catalog /Pages 2 0 R >>',
    '<< /Type /Pages /Kids [3 0 R] /Count 1 >>',
    '<< /Type /Page /Parent 2 0 R /MediaBox [0 0 300 144] /Resources << /Font << /F1 4 0 R >> >> /Contents 5 0 R >>',
    '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>',
    `<< /Length ${Buffer.byteLength(stream)} >>\nstream\n${stream}\nendstream`,
  ];

  let pdf = '%PDF-1.4\n';
  const offsets = [0];
  for (const [index, object] of objects.entries()) {
    offsets.push(Buffer.byteLength(pdf, 'latin1'));
    pdf += `${index + 1} 0 obj\n${object}\nendobj\n`;
  }

  const xrefOffset = Buffer.byteLength(pdf, 'latin1');
  pdf += `xref\n0 ${offsets.length}\n0000000000 65535 f \n`;
  pdf += offsets
    .slice(1)
    .map((offset) => `${offset.toString().padStart(10, '0')} 00000 n \n`)
    .join('');
  pdf += `trailer\n<< /Size ${offsets.length} /Root 1 0 R >>\nstartxref\n${xrefOffset}\n%%EOF`;
  return Buffer.from(pdf, 'latin1');
}
