CREATE TABLE `registration_policy` (
	`id` integer PRIMARY KEY NOT NULL,
	`mode` text NOT NULL,
	`updatedAt` integer NOT NULL,
	CONSTRAINT "registration_policy_single_row" CHECK("registration_policy"."id" = 1)
);
