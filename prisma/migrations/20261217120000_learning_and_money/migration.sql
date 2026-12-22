-- Phase 3: Stripe billing, organiser-priced masterminds, courses and blog.
-- Emoji covers are replaced by optional cover images.

-- AlterTable
ALTER TABLE "Course" DROP COLUMN "color",
DROP COLUMN "coverEmoji",
ADD COLUMN     "coverImage" TEXT,
ADD COLUMN     "currency" TEXT NOT NULL DEFAULT 'usd',
ADD COLUMN     "minTier" TEXT NOT NULL DEFAULT 'free';

-- AlterTable
ALTER TABLE "Group" DROP COLUMN "coverEmoji",
ADD COLUMN     "coverImage" TEXT,
ADD COLUMN     "currency" TEXT NOT NULL DEFAULT 'usd',
ADD COLUMN     "feePercent" INTEGER NOT NULL DEFAULT 15,
ADD COLUMN     "joinMode" TEXT NOT NULL DEFAULT 'open',
ADD COLUMN     "reviewNote" TEXT,
ADD COLUMN     "reviewedAt" TIMESTAMP(3),
ALTER COLUMN "color" SET DEFAULT '#5B6B73',
ALTER COLUMN "minTier" SET DEFAULT 'free';

-- AlterTable
ALTER TABLE "GroupMembership" ADD COLUMN     "requestNote" TEXT;

-- AlterTable
ALTER TABLE "Lesson" ADD COLUMN     "videoUrl" TEXT;

-- AlterTable
ALTER TABLE "MembershipSubscription" ADD COLUMN     "currency" TEXT NOT NULL DEFAULT 'usd';

-- AlterTable
ALTER TABLE "Post" DROP COLUMN "color",
DROP COLUMN "coverEmoji",
ADD COLUMN     "coverImage" TEXT,
ADD COLUMN     "reviewNote" TEXT,
ADD COLUMN     "submittedAt" TIMESTAMP(3);

-- AlterTable
ALTER TABLE "User" ADD COLUMN     "payoutsReady" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "stripeAccountId" TEXT,
ADD COLUMN     "stripeCustomerId" TEXT;

-- CreateTable
CREATE TABLE "StripeEvent" (
    "id" TEXT NOT NULL,
    "type" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "StripeEvent_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "MembershipSubscription_providerRef_key" ON "MembershipSubscription"("providerRef");

-- CreateIndex
CREATE UNIQUE INDEX "User_stripeCustomerId_key" ON "User"("stripeCustomerId");

-- CreateIndex
CREATE UNIQUE INDEX "User_stripeAccountId_key" ON "User"("stripeAccountId");

-- Keep Supabase's REST API locked out of every table (see the init migration).
DO $$
DECLARE t record;
BEGIN
  FOR t IN SELECT tablename FROM pg_tables WHERE schemaname = 'public' AND NOT rowsecurity LOOP
    EXECUTE format('ALTER TABLE public.%I ENABLE ROW LEVEL SECURITY', t.tablename);
  END LOOP;
END $$;
