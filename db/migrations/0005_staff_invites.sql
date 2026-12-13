CREATE TABLE `staff_invites` (
	`id` varchar(36) NOT NULL,
	`email` varchar(255) NOT NULL,
	`role` varchar(32) NOT NULL,
	`token_hash` varchar(64) NOT NULL,
	`invited_by` varchar(64),
	`expires_at` datetime(3) NOT NULL,
	`accepted_at` datetime(3),
	`revoked_at` datetime(3),
	`created_at` datetime(3) NOT NULL,
	CONSTRAINT `staff_invites_id` PRIMARY KEY(`id`),
	CONSTRAINT `staff_invites_tokenHash_unique` UNIQUE(`token_hash`)
);
--> statement-breakpoint
ALTER TABLE `staff_invites` ADD CONSTRAINT `staff_invites_invited_by_user_id_fk` FOREIGN KEY (`invited_by`) REFERENCES `user`(`id`) ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE INDEX `staff_invites_email_idx` ON `staff_invites` (`email`);