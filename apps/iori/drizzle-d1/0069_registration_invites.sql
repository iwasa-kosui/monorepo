CREATE TABLE `registration_invite_redemptions` (
	`inviteId` text PRIMARY KEY NOT NULL,
	`userId` text NOT NULL,
	`redeemedAt` integer NOT NULL,
	FOREIGN KEY (`inviteId`) REFERENCES `registration_invites`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`userId`) REFERENCES `users`(`userId`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE TABLE `registration_invites` (
	`id` text PRIMARY KEY NOT NULL,
	`tokenHash` text NOT NULL,
	`createdBy` text NOT NULL,
	`createdAt` integer NOT NULL,
	`expiresAt` integer NOT NULL,
	`revokedAt` integer,
	FOREIGN KEY (`createdBy`) REFERENCES `users`(`userId`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE UNIQUE INDEX `registration_invites_tokenHash_unique` ON `registration_invites` (`tokenHash`);