CREATE TABLE `plugin_installations` (
	`plugin_id` text PRIMARY KEY NOT NULL,
	`enabled` integer NOT NULL,
	`settings` text DEFAULT '{}' NOT NULL,
	`updated_at` integer NOT NULL
);
