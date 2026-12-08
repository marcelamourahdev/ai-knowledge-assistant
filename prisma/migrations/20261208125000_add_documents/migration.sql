CREATE TYPE "DocumentStatus" AS ENUM ('EXTRACTED');

CREATE TABLE "documents" (
    "id" UUID NOT NULL,
    "owner_id" UUID NOT NULL,
    "original_name" VARCHAR(255) NOT NULL,
    "file_extension" VARCHAR(4) NOT NULL,
    "mime_type" VARCHAR(100) NOT NULL,
    "size_bytes" INTEGER NOT NULL,
    "extracted_text" TEXT NOT NULL,
    "status" "DocumentStatus" NOT NULL DEFAULT 'EXTRACTED',
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "documents_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "documents_owner_id_fkey" FOREIGN KEY ("owner_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE
);

CREATE INDEX "documents_owner_id_created_at_idx" ON "documents"("owner_id", "created_at" DESC);
