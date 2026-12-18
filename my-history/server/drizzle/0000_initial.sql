CREATE TABLE `sessions` (
	`token_hash` text PRIMARY KEY NOT NULL,
	`created_at` integer NOT NULL,
	`expires_at` integer NOT NULL
);
--> statement-breakpoint
CREATE TABLE `sign_in_attempts` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`address` text,
	`succeeded` integer NOT NULL,
	`attempted_at` integer NOT NULL
);
--> statement-breakpoint
CREATE INDEX `sign_in_attempts_attempted_at_idx` ON `sign_in_attempts` (`attempted_at`);--> statement-breakpoint
CREATE TABLE `keys` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`label` text NOT NULL,
	`hash` text NOT NULL,
	`created_at` integer NOT NULL,
	`last_used_at` integer,
	`revoked_at` integer
);
--> statement-breakpoint
CREATE UNIQUE INDEX `keys_hash_unique` ON `keys` (`hash`);--> statement-breakpoint
CREATE TABLE `visits` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`url` text NOT NULL,
	`visited_at` integer NOT NULL,
	`time_zone` text NOT NULL,
	`browser` text NOT NULL,
	`browser_version` text NOT NULL,
	`account` text,
	`device_id` text NOT NULL,
	`ip` text,
	`key_id` integer NOT NULL,
	`received_at` integer NOT NULL
);
--> statement-breakpoint
CREATE INDEX `visits_visited_at_idx` ON `visits` (`visited_at`,`id`);--> statement-breakpoint
CREATE INDEX `visits_device_idx` ON `visits` (`device_id`);--> statement-breakpoint
CREATE INDEX `visits_account_idx` ON `visits` (`account`);