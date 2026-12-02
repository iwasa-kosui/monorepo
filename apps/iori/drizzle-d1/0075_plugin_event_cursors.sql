CREATE TABLE `plugin_event_cursors` (
	`plugin_id` text NOT NULL,
	`handler_name` text NOT NULL,
	`sent_occurred_at` integer NOT NULL,
	`sent_event_id` text NOT NULL,
	`confirmed_occurred_at` integer NOT NULL,
	`confirmed_event_id` text NOT NULL,
	`generation` integer DEFAULT 0 NOT NULL,
	`in_flight_since` integer,
	`consecutive_failures` integer DEFAULT 0 NOT NULL,
	`updated_at` integer NOT NULL,
	PRIMARY KEY(`plugin_id`, `handler_name`)
);
