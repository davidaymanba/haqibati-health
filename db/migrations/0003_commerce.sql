CREATE TABLE `order_numbers` (
	`id` int unsigned AUTO_INCREMENT NOT NULL,
	`created_at` datetime(3) NOT NULL,
	CONSTRAINT `order_numbers_id` PRIMARY KEY(`id`)
) AUTO_INCREMENT = 10001;
--> statement-breakpoint
CREATE TABLE `email_outbox` (
	`id` varchar(36) NOT NULL,
	`kind` varchar(64) NOT NULL,
	`dedupe_key` varchar(191) NOT NULL,
	`payload` json NOT NULL,
	`status` enum('pending','sent','failed') NOT NULL DEFAULT 'pending',
	`attempts` int unsigned NOT NULL DEFAULT 0,
	`last_error` varchar(1000),
	`next_attempt_at` datetime(3) NOT NULL,
	`sent_at` datetime(3),
	`created_at` datetime(3) NOT NULL,
	CONSTRAINT `email_outbox_id` PRIMARY KEY(`id`),
	CONSTRAINT `email_outbox_dedupeKey_unique` UNIQUE(`dedupe_key`)
);
--> statement-breakpoint
ALTER TABLE `orders` ADD `flag` varchar(64);--> statement-breakpoint
CREATE INDEX `email_outbox_status_next_idx` ON `email_outbox` (`status`,`next_attempt_at`);