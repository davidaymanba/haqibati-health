CREATE TABLE `quiz_questions` (
	`id` varchar(36) NOT NULL,
	`quiz` varchar(32) NOT NULL DEFAULT 'bls',
	`prompt_ar` text NOT NULL,
	`prompt_en` text,
	`options` json NOT NULL,
	`correct_index` tinyint unsigned NOT NULL,
	`explanation_ar` text,
	`explanation_en` text,
	`source` varchar(500),
	`status` enum('draft','published') NOT NULL DEFAULT 'draft',
	`sort` smallint NOT NULL DEFAULT 0,
	`created_at` datetime(3) NOT NULL,
	`updated_at` datetime(3) NOT NULL,
	CONSTRAINT `quiz_questions_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
ALTER TABLE `leads` ADD `message` text;--> statement-breakpoint
ALTER TABLE `leads` ADD `phone` varchar(32);--> statement-breakpoint
CREATE INDEX `quiz_questions_quiz_idx` ON `quiz_questions` (`quiz`,`status`,`sort`);