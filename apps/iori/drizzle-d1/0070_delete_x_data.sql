-- X 連携のデータを削除する（B04）
DROP TABLE IF EXISTS `__x_post_ids`;--> statement-breakpoint
DROP TABLE IF EXISTS `__x_notification_ids`;--> statement-breakpoint
CREATE TABLE `__x_post_ids` (`postId` text PRIMARY KEY NOT NULL);--> statement-breakpoint
CREATE TABLE `__x_notification_ids` (`notificationId` text PRIMARY KEY NOT NULL);--> statement-breakpoint
INSERT OR IGNORE INTO `__x_post_ids` SELECT `xPostsPostId` FROM `digests` WHERE `xPostsPostId` IS NOT NULL;--> statement-breakpoint
INSERT OR IGNORE INTO `__x_post_ids` SELECT json_extract(`aggregateState`, '$.xPostsPostId') FROM `domain_events` WHERE `eventName` = 'digest.created' AND json_extract(`aggregateState`, '$.xPostsPostId') IS NOT NULL;--> statement-breakpoint
INSERT OR IGNORE INTO `__x_post_ids` SELECT json_extract(`eventPayload`, '$.xPostsPostId') FROM `domain_events` WHERE `eventName` = 'digest.created' AND json_extract(`eventPayload`, '$.xPostsPostId') IS NOT NULL;--> statement-breakpoint
INSERT OR IGNORE INTO `__x_notification_ids` SELECT `notificationId` FROM `notification_likes` WHERE `likedPostId` IN (SELECT `postId` FROM `__x_post_ids`);--> statement-breakpoint
INSERT OR IGNORE INTO `__x_notification_ids` SELECT `notificationId` FROM `notification_emoji_reacts` WHERE `reactedPostId` IN (SELECT `postId` FROM `__x_post_ids`);--> statement-breakpoint
INSERT OR IGNORE INTO `__x_notification_ids` SELECT `notificationId` FROM `notification_replies` WHERE `replyPostId` IN (SELECT `postId` FROM `__x_post_ids`) OR `originalPostId` IN (SELECT `postId` FROM `__x_post_ids`);--> statement-breakpoint
INSERT OR IGNORE INTO `__x_notification_ids` SELECT `notificationId` FROM `notification_mentions` WHERE `mentionPostId` IN (SELECT `postId` FROM `__x_post_ids`);--> statement-breakpoint
INSERT OR IGNORE INTO `__x_notification_ids` SELECT `notificationId` FROM `notification_reposts` WHERE `repostedPostId` IN (SELECT `postId` FROM `__x_post_ids`);--> statement-breakpoint
INSERT OR IGNORE INTO `__x_notification_ids` SELECT `notificationId` FROM `notification_bluesky` WHERE `targetPostId` IN (SELECT `postId` FROM `__x_post_ids`);--> statement-breakpoint
DELETE FROM `notification_likes` WHERE `notificationId` IN (SELECT `notificationId` FROM `__x_notification_ids`);--> statement-breakpoint
DELETE FROM `notification_emoji_reacts` WHERE `notificationId` IN (SELECT `notificationId` FROM `__x_notification_ids`);--> statement-breakpoint
DELETE FROM `notification_replies` WHERE `notificationId` IN (SELECT `notificationId` FROM `__x_notification_ids`);--> statement-breakpoint
DELETE FROM `notification_mentions` WHERE `notificationId` IN (SELECT `notificationId` FROM `__x_notification_ids`);--> statement-breakpoint
DELETE FROM `notification_reposts` WHERE `notificationId` IN (SELECT `notificationId` FROM `__x_notification_ids`);--> statement-breakpoint
DELETE FROM `notification_bluesky` WHERE `notificationId` IN (SELECT `notificationId` FROM `__x_notification_ids`);--> statement-breakpoint
DELETE FROM `notifications` WHERE `notificationId` IN (SELECT `notificationId` FROM `__x_notification_ids`);--> statement-breakpoint
DELETE FROM `local_likes` WHERE `likeId` IN (SELECT `likeId` FROM `likes` WHERE `postId` IN (SELECT `postId` FROM `__x_post_ids`));--> statement-breakpoint
DELETE FROM `remote_likes` WHERE `likeId` IN (SELECT `likeId` FROM `likes` WHERE `postId` IN (SELECT `postId` FROM `__x_post_ids`));--> statement-breakpoint
DELETE FROM `likes` WHERE `postId` IN (SELECT `postId` FROM `__x_post_ids`);--> statement-breakpoint
DELETE FROM `bookmarks` WHERE `postId` IN (SELECT `postId` FROM `__x_post_ids`);--> statement-breakpoint
DELETE FROM `reposts` WHERE `postId` IN (SELECT `postId` FROM `__x_post_ids`);--> statement-breakpoint
DELETE FROM `emoji_reacts` WHERE `postId` IN (SELECT `postId` FROM `__x_post_ids`);--> statement-breakpoint
DELETE FROM `federated_timeline_items` WHERE `postId` IN (SELECT `postId` FROM `__x_post_ids`);--> statement-breakpoint
DELETE FROM `post_images` WHERE `postId` IN (SELECT `postId` FROM `__x_post_ids`);--> statement-breakpoint
DELETE FROM `post_translations` WHERE `postId` IN (SELECT `postId` FROM `__x_post_ids`);--> statement-breakpoint
DELETE FROM `link_previews` WHERE `postId` IN (SELECT `postId` FROM `__x_post_ids`);--> statement-breakpoint
DELETE FROM `post_quotes` WHERE `postId` IN (SELECT `postId` FROM `__x_post_ids`) OR `quoteUri` IN (SELECT `uri` FROM `remote_posts` WHERE `postId` IN (SELECT `postId` FROM `__x_post_ids`)) OR EXISTS (SELECT 1 FROM `__x_post_ids` `x` WHERE `post_quotes`.`quoteUri` LIKE '%/posts/' || `x`.`postId`);--> statement-breakpoint
DELETE FROM `remote_post_poll_votes` WHERE `postId` IN (SELECT `postId` FROM `__x_post_ids`);--> statement-breakpoint
DELETE FROM `remote_post_polls` WHERE `postId` IN (SELECT `postId` FROM `__x_post_ids`);--> statement-breakpoint
DELETE FROM `local_posts` WHERE `postId` IN (SELECT `postId` FROM `__x_post_ids`);--> statement-breakpoint
DELETE FROM `remote_post_recipients` WHERE `postId` IN (SELECT `postId` FROM `__x_post_ids`);--> statement-breakpoint
DELETE FROM `direct_post_participants` WHERE `postId` IN (SELECT `postId` FROM `__x_post_ids`);--> statement-breakpoint
DELETE FROM `timeline_items` WHERE `postId` IN (SELECT `postId` FROM `__x_post_ids`);--> statement-breakpoint
DELETE FROM `bluesky_crossposts` WHERE `postId` IN (SELECT `postId` FROM `__x_post_ids`);--> statement-breakpoint
DELETE FROM `ai_agent_bot_triggers` WHERE `postId` IN (SELECT `postId` FROM `__x_post_ids`);--> statement-breakpoint
DELETE FROM `ai_agent_bot_followups` WHERE `postId` IN (SELECT `postId` FROM `__x_post_ids`);--> statement-breakpoint
DELETE FROM `remote_posts` WHERE `postId` IN (SELECT `postId` FROM `__x_post_ids`);--> statement-breakpoint
DELETE FROM `posts` WHERE `postId` IN (SELECT `postId` FROM `__x_post_ids`);--> statement-breakpoint
DELETE FROM `domain_events` WHERE `aggregateName` = 'post' AND `aggregateId` IN (SELECT `postId` FROM `__x_post_ids` UNION ALL SELECT '"' || `postId` || '"' FROM `__x_post_ids`);--> statement-breakpoint
DELETE FROM `domain_events` WHERE `aggregateName` = 'feedEntry' AND CASE WHEN json_valid(`aggregateState`) THEN json_extract(`aggregateState`, '$.feedSourceId') END IN (SELECT `feedSourceId` FROM `feed_sources` WHERE `kind` = 'x_user');--> statement-breakpoint
DELETE FROM `domain_events` WHERE `aggregateName` = 'feedEntry' AND `aggregateId` IN (SELECT '{"feedEntryId":"' || `feedEntryId` || '"}' FROM `feed_entries` WHERE `feedSourceId` IN (SELECT `feedSourceId` FROM `feed_sources` WHERE `kind` = 'x_user'));--> statement-breakpoint
DELETE FROM `domain_events` WHERE `aggregateName` = 'feedSource' AND (`aggregateId` IN (SELECT '{"feedSourceId":"' || `feedSourceId` || '"}' FROM `feed_sources` WHERE `kind` = 'x_user') OR CASE WHEN json_valid(`aggregateState`) THEN json_extract(`aggregateState`, '$.kind') END = 'x_user');--> statement-breakpoint
DELETE FROM `domain_events` WHERE `eventName` = 'digest.xPostsRemoved';--> statement-breakpoint
UPDATE `domain_events` SET `aggregateState` = CASE WHEN `aggregateState` LIKE '%xPostsPostId%' OR `aggregateState` LIKE '%xPostFeedEntryIds%' THEN json_remove(`aggregateState`, '$.xPostsPostId', '$.xPostFeedEntryIds') ELSE `aggregateState` END, `eventPayload` = CASE WHEN `eventPayload` LIKE '%xPostsPostId%' OR `eventPayload` LIKE '%xPostFeedEntryIds%' THEN json_remove(`eventPayload`, '$.xPostsPostId', '$.xPostFeedEntryIds') ELSE `eventPayload` END WHERE `aggregateName` = 'digest' AND (`aggregateState` LIKE '%xPostsPostId%' OR `aggregateState` LIKE '%xPostFeedEntryIds%' OR `eventPayload` LIKE '%xPostsPostId%' OR `eventPayload` LIKE '%xPostFeedEntryIds%');--> statement-breakpoint
DELETE FROM `domain_events` WHERE `aggregateName` NOT IN ('post', 'digest') AND EXISTS (SELECT 1 FROM `__x_post_ids` `x` WHERE instr(`domain_events`.`aggregateState`, `x`.`postId`) > 0 OR instr(`domain_events`.`eventPayload`, `x`.`postId`) > 0);--> statement-breakpoint
DELETE FROM `digest_items` WHERE `feedEntryId` IN (SELECT `feedEntryId` FROM `feed_entries` WHERE `feedSourceId` IN (SELECT `feedSourceId` FROM `feed_sources` WHERE `kind` = 'x_user'));--> statement-breakpoint
DELETE FROM `digest_x_posts`;--> statement-breakpoint
UPDATE `digests` SET `xPostsPostId` = NULL WHERE `xPostsPostId` IS NOT NULL;--> statement-breakpoint
DELETE FROM `feed_entries` WHERE `feedSourceId` IN (SELECT `feedSourceId` FROM `feed_sources` WHERE `kind` = 'x_user');--> statement-breakpoint
DELETE FROM `feed_sources` WHERE `kind` = 'x_user';--> statement-breakpoint
DROP TABLE `__x_notification_ids`;--> statement-breakpoint
DROP TABLE `__x_post_ids`;
