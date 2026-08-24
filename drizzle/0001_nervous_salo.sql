CREATE TABLE `chat_conversation_members` (
	`conversationId` varchar(36) NOT NULL,
	`profileId` varchar(36) NOT NULL,
	`joinedAt` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `chat_conversation_members_conversationId_profileId_pk` PRIMARY KEY(`conversationId`,`profileId`)
);
--> statement-breakpoint
CREATE TABLE `chat_conversations` (
	`id` varchar(36) NOT NULL,
	`type` enum('direct') NOT NULL DEFAULT 'direct',
	`lastMessagePreview` varchar(280),
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	`updatedAt` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `chat_conversations_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `chat_messages` (
	`id` varchar(36) NOT NULL,
	`conversationId` varchar(36) NOT NULL,
	`senderId` varchar(36) NOT NULL,
	`type` enum('text','image','audio') NOT NULL,
	`content` text,
	`mediaUrl` text,
	`mediaMime` varchar(128),
	`transcript` text,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	`readAt` timestamp,
	CONSTRAINT `chat_messages_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `chat_profiles` (
	`id` varchar(36) NOT NULL,
	`phone` varchar(32) NOT NULL,
	`displayName` varchar(80) NOT NULL,
	`avatarUrl` text,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	`updatedAt` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `chat_profiles_id` PRIMARY KEY(`id`),
	CONSTRAINT `chat_profiles_phone_unique` UNIQUE(`phone`)
);
--> statement-breakpoint
CREATE TABLE `chat_statuses` (
	`id` varchar(36) NOT NULL,
	`profileId` varchar(36) NOT NULL,
	`type` enum('text','image') NOT NULL,
	`content` text,
	`mediaUrl` text,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	`expiresAt` timestamp NOT NULL,
	CONSTRAINT `chat_statuses_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE INDEX `member_profile_idx` ON `chat_conversation_members` (`profileId`);--> statement-breakpoint
CREATE INDEX `message_conversation_created_idx` ON `chat_messages` (`conversationId`,`createdAt`);--> statement-breakpoint
CREATE INDEX `message_sender_idx` ON `chat_messages` (`senderId`);--> statement-breakpoint
CREATE INDEX `status_expires_idx` ON `chat_statuses` (`expiresAt`);