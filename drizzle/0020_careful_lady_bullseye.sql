ALTER TABLE `staff_accounts` ADD `second_factor_secret` text;--> statement-breakpoint
ALTER TABLE `staff_accounts` ADD `second_factor_at` integer;--> statement-breakpoint
ALTER TABLE `staff_accounts` ADD `second_factor_step` integer;--> statement-breakpoint
ALTER TABLE `staff_accounts` ADD `second_factor_recovery` text;--> statement-breakpoint
ALTER TABLE `staff_accounts` ADD `second_factor_pending` text;--> statement-breakpoint
ALTER TABLE `staff_accounts` ADD `second_factor_pending_until` integer;--> statement-breakpoint
ALTER TABLE `staff_sessions` ADD `second_factor` integer DEFAULT false NOT NULL;