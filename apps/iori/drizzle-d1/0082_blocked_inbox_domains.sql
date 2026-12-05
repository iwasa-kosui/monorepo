CREATE TABLE `blocked_inbox_domains` (
	`domain` text PRIMARY KEY NOT NULL,
	`createdBy` text NOT NULL,
	`createdAt` integer NOT NULL,
	FOREIGN KEY (`createdBy`) REFERENCES `users`(`userId`) ON UPDATE no action ON DELETE no action
);
