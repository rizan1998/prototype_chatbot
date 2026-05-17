-- AlterTable
ALTER TABLE "Company" ADD COLUMN "llmProvider" TEXT NOT NULL DEFAULT 'ollama';
ALTER TABLE "Company" ADD COLUMN "llmModel" TEXT NOT NULL DEFAULT 'tinyllama';
