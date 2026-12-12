-- AlterTable
ALTER TABLE "expenses" ADD COLUMN     "is_lucky_draw" BOOLEAN NOT NULL DEFAULT false;

-- AlterTable
ALTER TABLE "groups" ADD COLUMN     "vibe" TEXT NOT NULL DEFAULT 'chill';

-- AlterTable
ALTER TABLE "outing_attendees" ADD COLUMN     "live_status" TEXT,
ADD COLUMN     "live_status_at" TIMESTAMP(3);

-- AlterTable
ALTER TABLE "outings" ADD COLUMN     "scrapbook_note" TEXT;

-- AlterTable
ALTER TABLE "polls" ADD COLUMN     "winner_option_id" UUID;

-- CreateTable
CREATE TABLE "poll_reactions" (
    "id" UUID NOT NULL,
    "option_id" UUID NOT NULL,
    "user_id" UUID NOT NULL,
    "emoji" TEXT NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "poll_reactions_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "golden_vetos" (
    "id" UUID NOT NULL,
    "poll_id" UUID NOT NULL,
    "option_id" UUID NOT NULL,
    "user_id" UUID NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "golden_vetos_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "place_swipes" (
    "id" UUID NOT NULL,
    "place_id" UUID NOT NULL,
    "user_id" UUID NOT NULL,
    "liked" BOOLEAN NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "place_swipes_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "packing_items" (
    "id" UUID NOT NULL,
    "outing_id" UUID NOT NULL,
    "label" TEXT NOT NULL,
    "emoji" TEXT NOT NULL DEFAULT '🎒',
    "claimed_by_id" UUID,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "packing_items_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "poll_reactions_option_id_idx" ON "poll_reactions"("option_id");

-- CreateIndex
CREATE UNIQUE INDEX "poll_reactions_option_id_user_id_key" ON "poll_reactions"("option_id", "user_id");

-- CreateIndex
CREATE INDEX "golden_vetos_user_id_created_at_idx" ON "golden_vetos"("user_id", "created_at");

-- CreateIndex
CREATE UNIQUE INDEX "golden_vetos_poll_id_user_id_key" ON "golden_vetos"("poll_id", "user_id");

-- CreateIndex
CREATE INDEX "place_swipes_place_id_idx" ON "place_swipes"("place_id");

-- CreateIndex
CREATE UNIQUE INDEX "place_swipes_place_id_user_id_key" ON "place_swipes"("place_id", "user_id");

-- CreateIndex
CREATE INDEX "packing_items_outing_id_idx" ON "packing_items"("outing_id");

-- AddForeignKey
ALTER TABLE "poll_reactions" ADD CONSTRAINT "poll_reactions_option_id_fkey" FOREIGN KEY ("option_id") REFERENCES "poll_options"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "poll_reactions" ADD CONSTRAINT "poll_reactions_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "golden_vetos" ADD CONSTRAINT "golden_vetos_poll_id_fkey" FOREIGN KEY ("poll_id") REFERENCES "polls"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "golden_vetos" ADD CONSTRAINT "golden_vetos_option_id_fkey" FOREIGN KEY ("option_id") REFERENCES "poll_options"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "golden_vetos" ADD CONSTRAINT "golden_vetos_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "place_swipes" ADD CONSTRAINT "place_swipes_place_id_fkey" FOREIGN KEY ("place_id") REFERENCES "places"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "place_swipes" ADD CONSTRAINT "place_swipes_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "packing_items" ADD CONSTRAINT "packing_items_outing_id_fkey" FOREIGN KEY ("outing_id") REFERENCES "outings"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "packing_items" ADD CONSTRAINT "packing_items_claimed_by_id_fkey" FOREIGN KEY ("claimed_by_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;
