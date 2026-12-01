ALTER TABLE `users` ADD `role` text DEFAULT 'member' NOT NULL;--> statement-breakpoint
CREATE UNIQUE INDEX `users_single_admin` ON `users` (`role`) WHERE "users"."role" = 'admin';--> statement-breakpoint
UPDATE users SET role = 'admin' WHERE username = 'kosui';
