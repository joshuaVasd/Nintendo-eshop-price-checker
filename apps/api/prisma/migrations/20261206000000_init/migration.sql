-- CreateSchema
CREATE SCHEMA IF NOT EXISTS "public";

-- CreateEnum
CREATE TYPE "UserRole" AS ENUM ('USER', 'ADMIN');

-- CreateEnum
CREATE TYPE "RegionCode" AS ENUM ('US', 'PH');

-- CreateEnum
CREATE TYPE "CurrencyCode" AS ENUM ('USD', 'PHP');

-- CreateEnum
CREATE TYPE "AvailabilityStatus" AS ENUM ('AVAILABLE', 'UNAVAILABLE', 'UNLISTED', 'PREORDER', 'FREE');

-- CreateEnum
CREATE TYPE "NotificationType" AS ENUM ('PRICE_DROP', 'TARGET_PRICE_REACHED', 'NEW_DISCOUNT', 'SYSTEM');

-- CreateEnum
CREATE TYPE "JobStatus" AS ENUM ('QUEUED', 'RUNNING', 'COMPLETED', 'FAILED');

-- CreateEnum
CREATE TYPE "ProviderHealthStatus" AS ENUM ('HEALTHY', 'DEGRADED', 'DOWN');

-- CreateTable
CREATE TABLE "users" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "username" TEXT,
    "email" TEXT NOT NULL,
    "email_verified" BOOLEAN NOT NULL DEFAULT false,
    "image" TEXT,
    "role" "UserRole" NOT NULL DEFAULT 'USER',
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "users_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "sessions" (
    "id" TEXT NOT NULL,
    "expires_at" TIMESTAMP(3) NOT NULL,
    "token" TEXT NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,
    "ip_address" TEXT,
    "user_agent" TEXT,
    "user_id" TEXT NOT NULL,

    CONSTRAINT "sessions_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "accounts" (
    "id" TEXT NOT NULL,
    "account_id" TEXT NOT NULL,
    "provider_id" TEXT NOT NULL,
    "user_id" TEXT NOT NULL,
    "access_token" TEXT,
    "refresh_token" TEXT,
    "id_token" TEXT,
    "access_token_expires_at" TIMESTAMP(3),
    "refresh_token_expires_at" TIMESTAMP(3),
    "scope" TEXT,
    "password" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "accounts_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "verifications" (
    "id" TEXT NOT NULL,
    "identifier" TEXT NOT NULL,
    "value" TEXT NOT NULL,
    "expires_at" TIMESTAMP(3) NOT NULL,
    "created_at" TIMESTAMP(3) DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3),

    CONSTRAINT "verifications_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "games" (
    "id" TEXT NOT NULL,
    "slug" TEXT NOT NULL,
    "canonical_key" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "description" TEXT NOT NULL DEFAULT '',
    "cover_image" TEXT NOT NULL,
    "publisher" TEXT NOT NULL DEFAULT 'Unknown',
    "developer" TEXT,
    "genres" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "platform" TEXT NOT NULL DEFAULT 'Nintendo Switch',
    "release_date" TIMESTAMP(3),
    "popularity_score" INTEGER NOT NULL DEFAULT 0,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "games_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "regional_listings" (
    "id" TEXT NOT NULL,
    "game_id" TEXT NOT NULL,
    "region" "RegionCode" NOT NULL,
    "regional_game_id" TEXT NOT NULL,
    "store_url" TEXT,
    "availability_status" "AvailabilityStatus" NOT NULL DEFAULT 'AVAILABLE',
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "regional_listings_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "prices" (
    "id" TEXT NOT NULL,
    "regional_listing_id" TEXT NOT NULL,
    "original_price" DECIMAL(12,2),
    "current_price" DECIMAL(12,2),
    "currency" "CurrencyCode" NOT NULL,
    "discount_percentage" INTEGER NOT NULL DEFAULT 0,
    "sale_start" TIMESTAMP(3),
    "sale_end" TIMESTAMP(3),
    "last_checked_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "prices_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "price_history" (
    "id" TEXT NOT NULL,
    "regional_listing_id" TEXT NOT NULL,
    "price" DECIMAL(12,2) NOT NULL,
    "original_price" DECIMAL(12,2) NOT NULL,
    "discount_percentage" INTEGER NOT NULL DEFAULT 0,
    "collection_event_key" TEXT,
    "recorded_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "price_history_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "wishlists" (
    "id" TEXT NOT NULL,
    "user_id" TEXT NOT NULL,
    "game_id" TEXT NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "wishlists_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "price_alerts" (
    "id" TEXT NOT NULL,
    "user_id" TEXT NOT NULL,
    "regional_listing_id" TEXT NOT NULL,
    "target_price" DECIMAL(12,2) NOT NULL,
    "enabled" BOOLEAN NOT NULL DEFAULT true,
    "last_triggered_at" TIMESTAMP(3),
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "price_alerts_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "notifications" (
    "id" TEXT NOT NULL,
    "user_id" TEXT NOT NULL,
    "game_id" TEXT,
    "notification_type" "NotificationType" NOT NULL,
    "title" TEXT NOT NULL,
    "message" TEXT NOT NULL,
    "is_read" BOOLEAN NOT NULL DEFAULT false,
    "email_sent" BOOLEAN NOT NULL DEFAULT false,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "notifications_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "notification_preferences" (
    "id" TEXT NOT NULL,
    "user_id" TEXT NOT NULL,
    "in_app_enabled" BOOLEAN NOT NULL DEFAULT true,
    "email_enabled" BOOLEAN NOT NULL DEFAULT true,
    "price_drop_alerts" BOOLEAN NOT NULL DEFAULT true,
    "target_price_alerts" BOOLEAN NOT NULL DEFAULT true,
    "new_discount_alerts" BOOLEAN NOT NULL DEFAULT true,
    "preferred_display_currency" "CurrencyCode" NOT NULL DEFAULT 'PHP',
    "default_region" "RegionCode" NOT NULL DEFAULT 'PH',
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "notification_preferences_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "exchange_rates" (
    "id" TEXT NOT NULL,
    "base_currency" "CurrencyCode" NOT NULL,
    "target_currency" "CurrencyCode" NOT NULL,
    "exchange_rate" DECIMAL(12,6) NOT NULL,
    "provider" TEXT NOT NULL,
    "recorded_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "exchange_rates_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "background_job_logs" (
    "id" TEXT NOT NULL,
    "queue_name" TEXT NOT NULL,
    "job_id" TEXT,
    "job_name" TEXT NOT NULL,
    "status" "JobStatus" NOT NULL,
    "items_checked" INTEGER NOT NULL DEFAULT 0,
    "items_updated" INTEGER NOT NULL DEFAULT 0,
    "error_summary" TEXT,
    "started_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "finished_at" TIMESTAMP(3),

    CONSTRAINT "background_job_logs_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "data_collection_logs" (
    "id" TEXT NOT NULL,
    "provider_name" TEXT NOT NULL,
    "region" "RegionCode",
    "success" BOOLEAN NOT NULL,
    "records_fetched" INTEGER NOT NULL DEFAULT 0,
    "records_saved" INTEGER NOT NULL DEFAULT 0,
    "duration_ms" INTEGER NOT NULL DEFAULT 0,
    "error_message" TEXT,
    "collected_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "data_collection_logs_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "provider_status" (
    "id" TEXT NOT NULL,
    "provider_name" TEXT NOT NULL,
    "region" "RegionCode",
    "status" "ProviderHealthStatus" NOT NULL DEFAULT 'HEALTHY',
    "last_success_at" TIMESTAMP(3),
    "last_failure_at" TIMESTAMP(3),
    "consecutive_fails" INTEGER NOT NULL DEFAULT 0,
    "last_error_summary" TEXT,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "provider_status_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "app_settings" (
    "key" TEXT NOT NULL,
    "value" TEXT NOT NULL,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "app_settings_pkey" PRIMARY KEY ("key")
);

-- CreateIndex
CREATE UNIQUE INDEX "users_username_key" ON "users"("username");

-- CreateIndex
CREATE UNIQUE INDEX "users_email_key" ON "users"("email");

-- CreateIndex
CREATE UNIQUE INDEX "sessions_token_key" ON "sessions"("token");

-- CreateIndex
CREATE INDEX "sessions_user_id_idx" ON "sessions"("user_id");

-- CreateIndex
CREATE INDEX "sessions_expires_at_idx" ON "sessions"("expires_at");

-- CreateIndex
CREATE INDEX "accounts_user_id_idx" ON "accounts"("user_id");

-- CreateIndex
CREATE UNIQUE INDEX "accounts_provider_id_account_id_key" ON "accounts"("provider_id", "account_id");

-- CreateIndex
CREATE INDEX "verifications_identifier_idx" ON "verifications"("identifier");

-- CreateIndex
CREATE UNIQUE INDEX "games_slug_key" ON "games"("slug");

-- CreateIndex
CREATE UNIQUE INDEX "games_canonical_key_key" ON "games"("canonical_key");

-- CreateIndex
CREATE INDEX "games_title_idx" ON "games"("title");

-- CreateIndex
CREATE INDEX "games_popularity_score_idx" ON "games"("popularity_score" DESC);

-- CreateIndex
CREATE INDEX "games_updated_at_idx" ON "games"("updated_at" DESC);

-- CreateIndex
CREATE INDEX "regional_listings_region_availability_status_idx" ON "regional_listings"("region", "availability_status");

-- CreateIndex
CREATE UNIQUE INDEX "regional_listings_game_id_region_key" ON "regional_listings"("game_id", "region");

-- CreateIndex
CREATE UNIQUE INDEX "regional_listings_region_regional_game_id_key" ON "regional_listings"("region", "regional_game_id");

-- CreateIndex
CREATE UNIQUE INDEX "prices_regional_listing_id_key" ON "prices"("regional_listing_id");

-- CreateIndex
CREATE INDEX "prices_discount_percentage_idx" ON "prices"("discount_percentage" DESC);

-- CreateIndex
CREATE INDEX "prices_current_price_idx" ON "prices"("current_price");

-- CreateIndex
CREATE INDEX "prices_last_checked_at_idx" ON "prices"("last_checked_at" DESC);

-- CreateIndex
CREATE INDEX "price_history_regional_listing_id_recorded_at_idx" ON "price_history"("regional_listing_id", "recorded_at" DESC);

-- CreateIndex
CREATE UNIQUE INDEX "price_history_regional_listing_id_collection_event_key_key" ON "price_history"("regional_listing_id", "collection_event_key");

-- CreateIndex
CREATE INDEX "wishlists_user_id_created_at_idx" ON "wishlists"("user_id", "created_at" DESC);

-- CreateIndex
CREATE UNIQUE INDEX "wishlists_user_id_game_id_key" ON "wishlists"("user_id", "game_id");

-- CreateIndex
CREATE INDEX "price_alerts_user_id_enabled_idx" ON "price_alerts"("user_id", "enabled");

-- CreateIndex
CREATE INDEX "price_alerts_regional_listing_id_enabled_idx" ON "price_alerts"("regional_listing_id", "enabled");

-- CreateIndex
CREATE UNIQUE INDEX "price_alerts_user_id_regional_listing_id_key" ON "price_alerts"("user_id", "regional_listing_id");

-- CreateIndex
CREATE INDEX "notifications_user_id_is_read_created_at_idx" ON "notifications"("user_id", "is_read", "created_at" DESC);

-- CreateIndex
CREATE UNIQUE INDEX "notification_preferences_user_id_key" ON "notification_preferences"("user_id");

-- CreateIndex
CREATE INDEX "exchange_rates_base_currency_target_currency_recorded_at_idx" ON "exchange_rates"("base_currency", "target_currency", "recorded_at" DESC);

-- CreateIndex
CREATE INDEX "background_job_logs_queue_name_started_at_idx" ON "background_job_logs"("queue_name", "started_at" DESC);

-- CreateIndex
CREATE INDEX "background_job_logs_status_idx" ON "background_job_logs"("status");

-- CreateIndex
CREATE INDEX "data_collection_logs_provider_name_collected_at_idx" ON "data_collection_logs"("provider_name", "collected_at" DESC);

-- CreateIndex
CREATE UNIQUE INDEX "provider_status_provider_name_key" ON "provider_status"("provider_name");

-- AddForeignKey
ALTER TABLE "sessions" ADD CONSTRAINT "sessions_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "accounts" ADD CONSTRAINT "accounts_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "regional_listings" ADD CONSTRAINT "regional_listings_game_id_fkey" FOREIGN KEY ("game_id") REFERENCES "games"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "prices" ADD CONSTRAINT "prices_regional_listing_id_fkey" FOREIGN KEY ("regional_listing_id") REFERENCES "regional_listings"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "price_history" ADD CONSTRAINT "price_history_regional_listing_id_fkey" FOREIGN KEY ("regional_listing_id") REFERENCES "regional_listings"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "wishlists" ADD CONSTRAINT "wishlists_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "wishlists" ADD CONSTRAINT "wishlists_game_id_fkey" FOREIGN KEY ("game_id") REFERENCES "games"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "price_alerts" ADD CONSTRAINT "price_alerts_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "price_alerts" ADD CONSTRAINT "price_alerts_regional_listing_id_fkey" FOREIGN KEY ("regional_listing_id") REFERENCES "regional_listings"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "notifications" ADD CONSTRAINT "notifications_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "notification_preferences" ADD CONSTRAINT "notification_preferences_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

