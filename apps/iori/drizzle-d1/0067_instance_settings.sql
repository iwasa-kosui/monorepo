CREATE TABLE `instance_settings` (
	`id` integer PRIMARY KEY NOT NULL,
	`site_name` text NOT NULL,
	`site_description` text NOT NULL,
	`about_text` text NOT NULL,
	`time_zone` text NOT NULL,
	`locale` text NOT NULL,
	`updated_at` integer NOT NULL,
	CONSTRAINT "instance_settings_singleton" CHECK("instance_settings"."id" = 1)
);
