CREATE TABLE `cases` (
	`id` text PRIMARY KEY NOT NULL,
	`tenant` text NOT NULL,
	`awb` text NOT NULL,
	`data` text NOT NULL,
	`rev` integer DEFAULT 0 NOT NULL,
	`due` integer,
	`updated` integer NOT NULL
);
--> statement-breakpoint
CREATE INDEX `idx_queue` ON `cases` (`tenant`,`updated`);--> statement-breakpoint
CREATE INDEX `idx_due` ON `cases` (`due`);--> statement-breakpoint
CREATE TABLE `flags` (
	`k` text PRIMARY KEY NOT NULL,
	`v` text NOT NULL
);
--> statement-breakpoint
CREATE TABLE `limits` (
	`k` text PRIMARY KEY NOT NULL,
	`at` integer NOT NULL
);
