CREATE TABLE `plugin_failures` (
	`id` text PRIMARY KEY NOT NULL,
	`plugin_id` text NOT NULL,
	`handler_name` text NOT NULL,
	`reason` text NOT NULL,
	`skipped_from_occurred_at` integer NOT NULL,
	`skipped_from_event_id` text NOT NULL,
	`skipped_to_occurred_at` integer NOT NULL,
	`skipped_to_event_id` text NOT NULL,
	`recorded_at` integer NOT NULL
);
--> statement-breakpoint
CREATE INDEX `plugin_failures_plugin_handler_recorded_at_idx` ON `plugin_failures` (`plugin_id`,`handler_name`,`recorded_at`);