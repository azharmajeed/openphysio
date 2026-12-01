CREATE TABLE `app_setting` (
	`id` text PRIMARY KEY NOT NULL,
	`updated_at` integer NOT NULL,
	`deleted_at` integer,
	`key` text NOT NULL,
	`value` text NOT NULL
);
--> statement-breakpoint
CREATE TABLE `assessment` (
	`id` text PRIMARY KEY NOT NULL,
	`updated_at` integer NOT NULL,
	`deleted_at` integer,
	`kind` text NOT NULL,
	`progress` text DEFAULT '{}' NOT NULL,
	`started_at` integer NOT NULL,
	`completed_at` integer
);
--> statement-breakpoint
CREATE TABLE `finding` (
	`id` text PRIMARY KEY NOT NULL,
	`updated_at` integer NOT NULL,
	`deleted_at` integer,
	`assessment_id` text,
	`rule_id` text NOT NULL,
	`status` text DEFAULT 'open' NOT NULL,
	`source` text DEFAULT 'app' NOT NULL,
	`at` integer NOT NULL
);
--> statement-breakpoint
CREATE TABLE `history_entry` (
	`id` text PRIMARY KEY NOT NULL,
	`updated_at` integer NOT NULL,
	`deleted_at` integer,
	`kind` text NOT NULL,
	`answers` text DEFAULT '{}' NOT NULL,
	`transcript` text,
	`at` integer NOT NULL
);
--> statement-breakpoint
CREATE TABLE `morning_check` (
	`id` text PRIMARY KEY NOT NULL,
	`updated_at` integer NOT NULL,
	`deleted_at` integer,
	`injury_id` text NOT NULL,
	`session_id` text,
	`due_at` integer NOT NULL,
	`answer` text,
	`at` integer
);
--> statement-breakpoint
CREATE TABLE `plan_change` (
	`id` text PRIMARY KEY NOT NULL,
	`updated_at` integer NOT NULL,
	`deleted_at` integer,
	`proposal_id` text NOT NULL,
	`inverse` text NOT NULL,
	`undo_deadline` integer
);
--> statement-breakpoint
CREATE TABLE `plan_outline` (
	`id` text PRIMARY KEY NOT NULL,
	`updated_at` integer NOT NULL,
	`deleted_at` integer,
	`start_date` text NOT NULL,
	`phases` text DEFAULT '[]' NOT NULL,
	`record_version` text NOT NULL
);
--> statement-breakpoint
CREATE TABLE `plan_proposal` (
	`id` text PRIMARY KEY NOT NULL,
	`updated_at` integer NOT NULL,
	`deleted_at` integer,
	`scope` text NOT NULL,
	`payload` text NOT NULL,
	`verdict` text,
	`issues` text DEFAULT '[]' NOT NULL,
	`source` text NOT NULL,
	`model` text,
	`record_version` text NOT NULL,
	`status` text DEFAULT 'pending' NOT NULL,
	`at` integer NOT NULL
);
--> statement-breakpoint
CREATE TABLE `routine` (
	`id` text PRIMARY KEY NOT NULL,
	`updated_at` integer NOT NULL,
	`deleted_at` integer,
	`name` text NOT NULL,
	`items` text DEFAULT '[]' NOT NULL
);
--> statement-breakpoint
CREATE TABLE `screening_answer` (
	`id` text PRIMARY KEY NOT NULL,
	`updated_at` integer NOT NULL,
	`deleted_at` integer,
	`item_id` text NOT NULL,
	`answer` text NOT NULL,
	`at` integer NOT NULL
);
--> statement-breakpoint
CREATE TABLE `test_result` (
	`id` text PRIMARY KEY NOT NULL,
	`updated_at` integer NOT NULL,
	`deleted_at` integer,
	`assessment_id` text NOT NULL,
	`test_id` text NOT NULL,
	`side` text,
	`value` real,
	`unit` text,
	`method_id` text,
	`confidence` real,
	`pain_during` integer,
	`skipped_reason` text,
	`clip_uri` text,
	`at` integer NOT NULL
);
--> statement-breakpoint
CREATE INDEX `test_result_assessment_idx` ON `test_result` (`assessment_id`);--> statement-breakpoint
ALTER TABLE `injury` ADD `injury_type` text;--> statement-breakpoint
ALTER TABLE `injury` ADD `stage_id` text;--> statement-breakpoint
ALTER TABLE `injury` ADD `irritability` text;--> statement-breakpoint
ALTER TABLE `injury` ADD `behaviour` text DEFAULT '[]' NOT NULL;--> statement-breakpoint
ALTER TABLE `injury` ADD `history_transcript` text;--> statement-breakpoint
ALTER TABLE `injury` ADD `cleared_at` integer;--> statement-breakpoint
ALTER TABLE `injury` ADD `cleared_by` text;--> statement-breakpoint
ALTER TABLE `injury` ADD `clearance_note` text;--> statement-breakpoint
ALTER TABLE `planned_session` ADD `source` text DEFAULT 'rules' NOT NULL;--> statement-breakpoint
ALTER TABLE `planned_session` ADD `reasons` text DEFAULT '[]' NOT NULL;--> statement-breakpoint
ALTER TABLE `planned_session` ADD `routine_id` text;--> statement-breakpoint
ALTER TABLE `planned_session` ADD `outline_id` text;--> statement-breakpoint
ALTER TABLE `profile` ADD `training_days` text DEFAULT '[]' NOT NULL;--> statement-breakpoint
ALTER TABLE `profile` ADD `session_minutes` integer;--> statement-breakpoint
ALTER TABLE `profile` ADD `experience` text;--> statement-breakpoint
ALTER TABLE `profile` ADD `path` text DEFAULT 'plan' NOT NULL;--> statement-breakpoint
ALTER TABLE `profile` ADD `ai_drafts` text DEFAULT 'rules' NOT NULL;
--> statement-breakpoint
-- Existing rows come from the template engine: keep them as history (TP-005 section 11).
UPDATE `planned_session` SET `source` = 'legacy';
