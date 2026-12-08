import type { DocumentFileExtension } from '../document-storage/document-storage.service';

export type DocumentStatus = 'EXTRACTED';

export interface DocumentRecord {
  id: string;
  ownerId: string;
  originalName: string;
  fileExtension: DocumentFileExtension;
  mimeType: string;
  sizeBytes: number;
  status: DocumentStatus;
  createdAt: Date;
}

export interface CreateDocument {
  id: string;
  ownerId: string;
  originalName: string;
  fileExtension: DocumentFileExtension;
  mimeType: string;
  sizeBytes: number;
  extractedText: string;
}
