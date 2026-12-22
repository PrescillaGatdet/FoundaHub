-- AlterTable
ALTER TABLE "FeedPost" ADD COLUMN     "kind" TEXT NOT NULL DEFAULT 'post',
ADD COLUMN     "updateAsk" TEXT,
ADD COLUMN     "updateMetric" TEXT,
ADD COLUMN     "updateShipped" TEXT;

-- CreateIndex
CREATE INDEX "FeedPost_kind_createdAt_idx" ON "FeedPost"("kind", "createdAt");
