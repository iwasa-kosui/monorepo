ALTER TABLE `digest_subscriptions` ADD `deliveryHour` integer DEFAULT 6 NOT NULL;--> statement-breakpoint
ALTER TABLE `digest_subscriptions` ADD `timeZone` text;