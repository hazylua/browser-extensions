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
CREATE TABLE `devices` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`key_id` text NOT NULL,
	`public_key` text NOT NULL,
	`code` text NOT NULL,
	`label` text,
	`device_id` text NOT NULL,
	`browser` text NOT NULL,
	`browser_version` text NOT NULL,
	`account` text,
	`status` text NOT NULL,
	`created_at` integer NOT NULL,
	`approved_at` integer,
	`last_used_at` integer,
	`revoked_at` integer
);
--> statement-breakpoint
CREATE UNIQUE INDEX `devices_keyId_unique` ON `devices` (`key_id`);--> statement-breakpoint
CREATE UNIQUE INDEX `devices_code_unique` ON `devices` (`code`);--> statement-breakpoint
CREATE INDEX `devices_status_created_idx` ON `devices` (`status`,`created_at`);--> statement-breakpoint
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
	`device_ref` integer NOT NULL,
	`received_at` integer NOT NULL
);
--> statement-breakpoint
CREATE INDEX `visits_visited_at_idx` ON `visits` (`visited_at`,`id`);--> statement-breakpoint
CREATE INDEX `visits_device_idx` ON `visits` (`device_id`);--> statement-breakpoint
CREATE INDEX `visits_account_idx` ON `visits` (`account`);--> statement-breakpoint
CREATE UNIQUE INDEX `visits_device_time_url_unique` ON `visits` (`device_ref`,`visited_at`,`url`);