-- Hand-edited: widening referenced columns requires disabling FK checks for this migration only.
SET FOREIGN_KEY_CHECKS = 0;--> statement-breakpoint
ALTER TABLE `account` MODIFY COLUMN `id` varchar(64) NOT NULL;--> statement-breakpoint
ALTER TABLE `account` MODIFY COLUMN `user_id` varchar(64) NOT NULL;--> statement-breakpoint
ALTER TABLE `rate_limit` MODIFY COLUMN `id` varchar(64) NOT NULL;--> statement-breakpoint
ALTER TABLE `session` MODIFY COLUMN `id` varchar(64) NOT NULL;--> statement-breakpoint
ALTER TABLE `session` MODIFY COLUMN `user_id` varchar(64) NOT NULL;--> statement-breakpoint
ALTER TABLE `two_factor` MODIFY COLUMN `id` varchar(64) NOT NULL;--> statement-breakpoint
ALTER TABLE `two_factor` MODIFY COLUMN `user_id` varchar(64) NOT NULL;--> statement-breakpoint
ALTER TABLE `user` MODIFY COLUMN `id` varchar(64) NOT NULL;--> statement-breakpoint
ALTER TABLE `verification` MODIFY COLUMN `id` varchar(64) NOT NULL;--> statement-breakpoint
ALTER TABLE `bookings` MODIFY COLUMN `user_id` varchar(64);--> statement-breakpoint
ALTER TABLE `carts` MODIFY COLUMN `user_id` varchar(64);--> statement-breakpoint
ALTER TABLE `download_grants` MODIFY COLUMN `user_id` varchar(64);--> statement-breakpoint
ALTER TABLE `orders` MODIFY COLUMN `user_id` varchar(64);--> statement-breakpoint
ALTER TABLE `audit_log` MODIFY COLUMN `actor_id` varchar(64);--> statement-breakpoint
ALTER TABLE `content_blocks` MODIFY COLUMN `updated_by` varchar(64);--> statement-breakpoint
ALTER TABLE `site_settings` MODIFY COLUMN `updated_by` varchar(64);--> statement-breakpoint
SET FOREIGN_KEY_CHECKS = 1;
