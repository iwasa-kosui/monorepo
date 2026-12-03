CREATE TABLE `plugin_actor_settings` (
	`plugin_id` text NOT NULL,
	`actor_id` text NOT NULL,
	`enabled` integer NOT NULL,
	`settings` text DEFAULT '{}' NOT NULL,
	`updated_at` integer NOT NULL,
	PRIMARY KEY(`plugin_id`, `actor_id`)
);
--> statement-breakpoint
CREATE INDEX `plugin_actor_settings_actor_id_idx` ON `plugin_actor_settings` (`actor_id`);
