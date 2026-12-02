ALTER TABLE `plugin_installations` ADD `consecutive_failures` integer DEFAULT 0 NOT NULL;--> statement-breakpoint
ALTER TABLE `plugin_installations` ADD `suspended_until` integer;