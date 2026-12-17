-- SocietyOS application schema for MySQL / MariaDB
-- Import into an EMPTY dedicated database selected in phpMyAdmin.
-- No DROP DATABASE, DROP TABLE, application records, passwords or sessions included.
-- Set DATABASE_URL to that database, then run npm.cmd run db:seed for development accounts.
-- SQL imports do not prompt for an application email/password. See README.md.


/*!40101 SET @OLD_CHARACTER_SET_CLIENT=@@CHARACTER_SET_CLIENT */;
/*!40101 SET @OLD_CHARACTER_SET_RESULTS=@@CHARACTER_SET_RESULTS */;
/*!40101 SET @OLD_COLLATION_CONNECTION=@@COLLATION_CONNECTION */;
/*!40101 SET NAMES utf8mb4 */;
/*!40103 SET @OLD_TIME_ZONE=@@TIME_ZONE */;
/*!40103 SET TIME_ZONE='+00:00' */;
/*!40014 SET @OLD_UNIQUE_CHECKS=@@UNIQUE_CHECKS, UNIQUE_CHECKS=0 */;
/*!40014 SET @OLD_FOREIGN_KEY_CHECKS=@@FOREIGN_KEY_CHECKS, FOREIGN_KEY_CHECKS=0 */;
/*!40101 SET @OLD_SQL_MODE=@@SQL_MODE, SQL_MODE='NO_AUTO_VALUE_ON_ZERO' */;
/*!40111 SET @OLD_SQL_NOTES=@@SQL_NOTES, SQL_NOTES=0 */;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!40101 SET character_set_client = utf8 */;
CREATE TABLE `_prisma_migrations` (
  `id` varchar(36) NOT NULL,
  `checksum` varchar(64) NOT NULL,
  `finished_at` datetime(3) DEFAULT NULL,
  `migration_name` varchar(255) NOT NULL,
  `logs` text DEFAULT NULL,
  `rolled_back_at` datetime(3) DEFAULT NULL,
  `started_at` datetime(3) NOT NULL DEFAULT current_timestamp(3),
  `applied_steps_count` int(10) unsigned NOT NULL DEFAULT 0,
  PRIMARY KEY (`id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!40101 SET character_set_client = utf8 */;
CREATE TABLE `AuditLog` (
  `id` varchar(191) NOT NULL,
  `actorId` varchar(191) NOT NULL,
  `action` varchar(100) NOT NULL,
  `entityId` varchar(191) NOT NULL,
  `createdAt` datetime(3) NOT NULL DEFAULT current_timestamp(3),
  PRIMARY KEY (`id`),
  KEY `AuditLog_actorId_createdAt_idx` (`actorId`,`createdAt`),
  CONSTRAINT `AuditLog_actorId_fkey` FOREIGN KEY (`actorId`) REFERENCES `User` (`id`) ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!40101 SET character_set_client = utf8 */;
CREATE TABLE `Block` (
  `id` varchar(191) NOT NULL,
  `societyId` varchar(191) NOT NULL,
  `name` varchar(80) NOT NULL,
  `createdAt` datetime(3) NOT NULL DEFAULT current_timestamp(3),
  PRIMARY KEY (`id`),
  UNIQUE KEY `Block_societyId_name_key` (`societyId`,`name`),
  UNIQUE KEY `Block_id_societyId_key` (`id`,`societyId`),
  CONSTRAINT `Block_societyId_fkey` FOREIGN KEY (`societyId`) REFERENCES `Society` (`id`) ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!40101 SET character_set_client = utf8 */;
CREATE TABLE `Booking` (
  `id` varchar(191) NOT NULL,
  `requestId` varchar(191) NOT NULL,
  `quotationId` varchar(191) NOT NULL,
  `providerId` varchar(191) NOT NULL,
  `status` enum('AWAITING_CONFIRMATION','ACCEPTED','SCHEDULED','IN_PROGRESS','COMPLETED','CANCELLED','DISPUTED') NOT NULL DEFAULT 'AWAITING_CONFIRMATION',
  `createdAt` datetime(3) NOT NULL DEFAULT current_timestamp(3),
  PRIMARY KEY (`id`),
  UNIQUE KEY `Booking_requestId_key` (`requestId`),
  UNIQUE KEY `Booking_quotationId_key` (`quotationId`),
  KEY `Booking_providerId_status_idx` (`providerId`,`status`),
  CONSTRAINT `Booking_providerId_fkey` FOREIGN KEY (`providerId`) REFERENCES `ProviderProfile` (`id`) ON UPDATE CASCADE,
  CONSTRAINT `Booking_quotationId_fkey` FOREIGN KEY (`quotationId`) REFERENCES `Quotation` (`id`) ON UPDATE CASCADE,
  CONSTRAINT `Booking_requestId_fkey` FOREIGN KEY (`requestId`) REFERENCES `ServiceRequest` (`id`) ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!40101 SET character_set_client = utf8 */;
CREATE TABLE `BookingStatusHistory` (
  `id` varchar(191) NOT NULL,
  `bookingId` varchar(191) NOT NULL,
  `status` enum('AWAITING_CONFIRMATION','ACCEPTED','SCHEDULED','IN_PROGRESS','COMPLETED','CANCELLED','DISPUTED') NOT NULL,
  `actorId` varchar(191) NOT NULL,
  `createdAt` datetime(3) NOT NULL DEFAULT current_timestamp(3),
  PRIMARY KEY (`id`),
  KEY `BookingStatusHistory_bookingId_createdAt_idx` (`bookingId`,`createdAt`),
  CONSTRAINT `BookingStatusHistory_bookingId_fkey` FOREIGN KEY (`bookingId`) REFERENCES `Booking` (`id`) ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!40101 SET character_set_client = utf8 */;
CREATE TABLE `BulkCampaign` (
  `id` varchar(191) NOT NULL,
  `societyId` varchar(191) NOT NULL,
  `categoryId` varchar(191) NOT NULL,
  `title` varchar(150) NOT NULL,
  `description` text NOT NULL,
  `deadline` datetime(3) NOT NULL,
  `status` enum('ACTIVE','CLOSED','CANCELLED') NOT NULL DEFAULT 'ACTIVE',
  `createdAt` datetime(3) NOT NULL DEFAULT current_timestamp(3),
  PRIMARY KEY (`id`),
  KEY `BulkCampaign_societyId_status_deadline_idx` (`societyId`,`status`,`deadline`),
  KEY `BulkCampaign_categoryId_fkey` (`categoryId`),
  CONSTRAINT `BulkCampaign_categoryId_fkey` FOREIGN KEY (`categoryId`) REFERENCES `ServiceCategory` (`id`) ON UPDATE CASCADE,
  CONSTRAINT `BulkCampaign_societyId_fkey` FOREIGN KEY (`societyId`) REFERENCES `Society` (`id`) ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!40101 SET character_set_client = utf8 */;
CREATE TABLE `CampaignOffer` (
  `id` varchar(191) NOT NULL,
  `campaignId` varchar(191) NOT NULL,
  `providerId` varchar(191) NOT NULL,
  `amountMinor` int(11) NOT NULL,
  `perHome` tinyint(1) NOT NULL DEFAULT 1,
  `scope` text NOT NULL,
  `validUntil` datetime(3) NOT NULL,
  PRIMARY KEY (`id`),
  UNIQUE KEY `CampaignOffer_campaignId_providerId_key` (`campaignId`,`providerId`),
  KEY `CampaignOffer_providerId_fkey` (`providerId`),
  CONSTRAINT `CampaignOffer_campaignId_fkey` FOREIGN KEY (`campaignId`) REFERENCES `BulkCampaign` (`id`) ON UPDATE CASCADE,
  CONSTRAINT `CampaignOffer_providerId_fkey` FOREIGN KEY (`providerId`) REFERENCES `ProviderProfile` (`id`) ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!40101 SET character_set_client = utf8 */;
CREATE TABLE `CampaignParticipation` (
  `campaignId` varchar(191) NOT NULL,
  `residentId` varchar(191) NOT NULL,
  `createdAt` datetime(3) NOT NULL DEFAULT current_timestamp(3),
  PRIMARY KEY (`campaignId`,`residentId`),
  KEY `CampaignParticipation_residentId_idx` (`residentId`),
  CONSTRAINT `CampaignParticipation_campaignId_fkey` FOREIGN KEY (`campaignId`) REFERENCES `BulkCampaign` (`id`) ON UPDATE CASCADE,
  CONSTRAINT `CampaignParticipation_residentId_fkey` FOREIGN KEY (`residentId`) REFERENCES `User` (`id`) ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!40101 SET character_set_client = utf8 */;
CREATE TABLE `CashPaymentRecord` (
  `id` varchar(191) NOT NULL,
  `bookingId` varchar(191) NOT NULL,
  `status` enum('UNRECORDED','REPORTED','CONFIRMED','DISPUTED') NOT NULL DEFAULT 'UNRECORDED',
  `amountMinor` int(11) NOT NULL,
  `actorId` varchar(191) DEFAULT NULL,
  `updatedAt` datetime(3) NOT NULL,
  PRIMARY KEY (`id`),
  UNIQUE KEY `CashPaymentRecord_bookingId_key` (`bookingId`),
  CONSTRAINT `CashPaymentRecord_bookingId_fkey` FOREIGN KEY (`bookingId`) REFERENCES `Booking` (`id`) ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!40101 SET character_set_client = utf8 */;
CREATE TABLE `Complaint` (
  `id` varchar(191) NOT NULL,
  `residentId` varchar(191) NOT NULL,
  `societyId` varchar(191) NOT NULL,
  `requestId` varchar(191) DEFAULT NULL,
  `subject` varchar(150) NOT NULL,
  `description` text NOT NULL,
  `status` enum('OPEN','UNDER_REVIEW','WAITING_FOR_RESIDENT','RESOLVED','ESCALATED','CLOSED') NOT NULL DEFAULT 'OPEN',
  `createdAt` datetime(3) NOT NULL DEFAULT current_timestamp(3),
  PRIMARY KEY (`id`),
  KEY `Complaint_societyId_status_idx` (`societyId`,`status`),
  KEY `Complaint_residentId_idx` (`residentId`),
  KEY `Complaint_requestId_fkey` (`requestId`),
  CONSTRAINT `Complaint_requestId_fkey` FOREIGN KEY (`requestId`) REFERENCES `ServiceRequest` (`id`) ON DELETE SET NULL ON UPDATE CASCADE,
  CONSTRAINT `Complaint_residentId_fkey` FOREIGN KEY (`residentId`) REFERENCES `User` (`id`) ON UPDATE CASCADE,
  CONSTRAINT `Complaint_societyId_fkey` FOREIGN KEY (`societyId`) REFERENCES `Society` (`id`) ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!40101 SET character_set_client = utf8 */;
CREATE TABLE `ComplaintHistory` (
  `id` varchar(191) NOT NULL,
  `complaintId` varchar(191) NOT NULL,
  `actorId` varchar(191) NOT NULL,
  `message` text NOT NULL,
  `status` enum('OPEN','UNDER_REVIEW','WAITING_FOR_RESIDENT','RESOLVED','ESCALATED','CLOSED') NOT NULL,
  `createdAt` datetime(3) NOT NULL DEFAULT current_timestamp(3),
  PRIMARY KEY (`id`),
  KEY `ComplaintHistory_complaintId_createdAt_idx` (`complaintId`,`createdAt`),
  CONSTRAINT `ComplaintHistory_complaintId_fkey` FOREIGN KEY (`complaintId`) REFERENCES `Complaint` (`id`) ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!40101 SET character_set_client = utf8 */;
CREATE TABLE `InAppNotification` (
  `id` varchar(191) NOT NULL,
  `userId` varchar(191) NOT NULL,
  `message` varchar(255) NOT NULL,
  `readAt` datetime(3) DEFAULT NULL,
  `createdAt` datetime(3) NOT NULL DEFAULT current_timestamp(3),
  PRIMARY KEY (`id`),
  KEY `InAppNotification_userId_readAt_createdAt_idx` (`userId`,`readAt`,`createdAt`),
  CONSTRAINT `InAppNotification_userId_fkey` FOREIGN KEY (`userId`) REFERENCES `User` (`id`) ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!40101 SET character_set_client = utf8 */;
CREATE TABLE `MediaAsset` (
  `id` varchar(191) NOT NULL,
  `ownerId` varchar(191) NOT NULL,
  `societyId` varchar(191) NOT NULL,
  `requestId` varchar(191) DEFAULT NULL,
  `providerId` varchar(191) DEFAULT NULL,
  `kind` enum('REQUEST_ATTACHMENT','VERIFICATION_DOCUMENT') NOT NULL,
  `originalName` varchar(150) NOT NULL,
  `mimeType` varchar(100) NOT NULL,
  `sizeBytes` int(11) NOT NULL,
  `storageKey` varchar(100) NOT NULL,
  `sha256` char(64) NOT NULL,
  `createdAt` datetime(3) NOT NULL DEFAULT current_timestamp(3),
  PRIMARY KEY (`id`),
  UNIQUE KEY `MediaAsset_storageKey_key` (`storageKey`),
  KEY `MediaAsset_requestId_idx` (`requestId`),
  KEY `MediaAsset_providerId_societyId_idx` (`providerId`,`societyId`),
  KEY `MediaAsset_ownerId_idx` (`ownerId`),
  KEY `MediaAsset_societyId_fkey` (`societyId`),
  CONSTRAINT `MediaAsset_ownerId_fkey` FOREIGN KEY (`ownerId`) REFERENCES `User` (`id`) ON UPDATE CASCADE,
  CONSTRAINT `MediaAsset_providerId_fkey` FOREIGN KEY (`providerId`) REFERENCES `ProviderProfile` (`id`) ON DELETE SET NULL ON UPDATE CASCADE,
  CONSTRAINT `MediaAsset_requestId_fkey` FOREIGN KEY (`requestId`) REFERENCES `ServiceRequest` (`id`) ON DELETE SET NULL ON UPDATE CASCADE,
  CONSTRAINT `MediaAsset_societyId_fkey` FOREIGN KEY (`societyId`) REFERENCES `Society` (`id`) ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!40101 SET character_set_client = utf8 */;
CREATE TABLE `PasswordResetToken` (
  `id` varchar(191) NOT NULL,
  `userId` varchar(191) NOT NULL,
  `expiresAt` datetime(3) NOT NULL,
  `usedAt` datetime(3) DEFAULT NULL,
  PRIMARY KEY (`id`),
  KEY `PasswordResetToken_userId_idx` (`userId`),
  CONSTRAINT `PasswordResetToken_userId_fkey` FOREIGN KEY (`userId`) REFERENCES `User` (`id`) ON DELETE CASCADE ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!40101 SET character_set_client = utf8 */;
CREATE TABLE `ProviderInvitation` (
  `requestId` varchar(191) NOT NULL,
  `providerId` varchar(191) NOT NULL,
  PRIMARY KEY (`requestId`,`providerId`),
  KEY `ProviderInvitation_providerId_idx` (`providerId`),
  CONSTRAINT `ProviderInvitation_providerId_fkey` FOREIGN KEY (`providerId`) REFERENCES `ProviderProfile` (`id`) ON UPDATE CASCADE,
  CONSTRAINT `ProviderInvitation_requestId_fkey` FOREIGN KEY (`requestId`) REFERENCES `ServiceRequest` (`id`) ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!40101 SET character_set_client = utf8 */;
CREATE TABLE `ProviderProfile` (
  `id` varchar(191) NOT NULL,
  `userId` varchar(191) NOT NULL,
  `businessName` varchar(150) NOT NULL,
  `description` text NOT NULL,
  `available` tinyint(1) NOT NULL DEFAULT 1,
  PRIMARY KEY (`id`),
  UNIQUE KEY `ProviderProfile_userId_key` (`userId`),
  CONSTRAINT `ProviderProfile_userId_fkey` FOREIGN KEY (`userId`) REFERENCES `User` (`id`) ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!40101 SET character_set_client = utf8 */;
CREATE TABLE `ProviderServiceCategory` (
  `providerId` varchar(191) NOT NULL,
  `categoryId` varchar(191) NOT NULL,
  PRIMARY KEY (`providerId`,`categoryId`),
  KEY `ProviderServiceCategory_categoryId_idx` (`categoryId`),
  CONSTRAINT `ProviderServiceCategory_categoryId_fkey` FOREIGN KEY (`categoryId`) REFERENCES `ServiceCategory` (`id`) ON UPDATE CASCADE,
  CONSTRAINT `ProviderServiceCategory_providerId_fkey` FOREIGN KEY (`providerId`) REFERENCES `ProviderProfile` (`id`) ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!40101 SET character_set_client = utf8 */;
CREATE TABLE `ProviderSocietyEligibility` (
  `id` varchar(191) NOT NULL,
  `providerId` varchar(191) NOT NULL,
  `societyId` varchar(191) NOT NULL,
  `status` enum('PENDING','VERIFIED','NEEDS_INFORMATION','REJECTED','SUSPENDED') NOT NULL DEFAULT 'PENDING',
  PRIMARY KEY (`id`),
  UNIQUE KEY `ProviderSocietyEligibility_providerId_societyId_key` (`providerId`,`societyId`),
  KEY `ProviderSocietyEligibility_societyId_status_idx` (`societyId`,`status`),
  CONSTRAINT `ProviderSocietyEligibility_providerId_fkey` FOREIGN KEY (`providerId`) REFERENCES `ProviderProfile` (`id`) ON UPDATE CASCADE,
  CONSTRAINT `ProviderSocietyEligibility_societyId_fkey` FOREIGN KEY (`societyId`) REFERENCES `Society` (`id`) ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!40101 SET character_set_client = utf8 */;
CREATE TABLE `ProviderVerificationRecord` (
  `id` varchar(191) NOT NULL,
  `eligibilityId` varchar(191) NOT NULL,
  `status` enum('PENDING','VERIFIED','NEEDS_INFORMATION','REJECTED','SUSPENDED') NOT NULL,
  `reviewerId` varchar(191) NOT NULL,
  `reason` text NOT NULL,
  `createdAt` datetime(3) NOT NULL DEFAULT current_timestamp(3),
  PRIMARY KEY (`id`),
  KEY `ProviderVerificationRecord_eligibilityId_idx` (`eligibilityId`),
  CONSTRAINT `ProviderVerificationRecord_eligibilityId_fkey` FOREIGN KEY (`eligibilityId`) REFERENCES `ProviderSocietyEligibility` (`id`) ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!40101 SET character_set_client = utf8 */;
CREATE TABLE `Quotation` (
  `id` varchar(191) NOT NULL,
  `requestId` varchar(191) NOT NULL,
  `providerId` varchar(191) NOT NULL,
  `amountMinor` int(11) NOT NULL,
  `scope` text NOT NULL,
  `exclusions` text NOT NULL,
  `durationHours` int(11) NOT NULL,
  `proposedAt` datetime(3) NOT NULL,
  `status` enum('SUBMITTED','SELECTED','NOT_SELECTED','WITHDRAWN') NOT NULL DEFAULT 'SUBMITTED',
  `createdAt` datetime(3) NOT NULL DEFAULT current_timestamp(3),
  PRIMARY KEY (`id`),
  UNIQUE KEY `Quotation_requestId_providerId_key` (`requestId`,`providerId`),
  KEY `Quotation_providerId_status_idx` (`providerId`,`status`),
  CONSTRAINT `Quotation_providerId_fkey` FOREIGN KEY (`providerId`) REFERENCES `ProviderProfile` (`id`) ON UPDATE CASCADE,
  CONSTRAINT `Quotation_requestId_fkey` FOREIGN KEY (`requestId`) REFERENCES `ServiceRequest` (`id`) ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!40101 SET character_set_client = utf8 */;
CREATE TABLE `Review` (
  `id` varchar(191) NOT NULL,
  `bookingId` varchar(191) NOT NULL,
  `residentId` varchar(191) NOT NULL,
  `rating` int(11) NOT NULL,
  `comment` text NOT NULL,
  `createdAt` datetime(3) NOT NULL DEFAULT current_timestamp(3),
  PRIMARY KEY (`id`),
  UNIQUE KEY `Review_bookingId_key` (`bookingId`),
  KEY `Review_residentId_idx` (`residentId`),
  CONSTRAINT `Review_bookingId_fkey` FOREIGN KEY (`bookingId`) REFERENCES `Booking` (`id`) ON UPDATE CASCADE,
  CONSTRAINT `Review_residentId_fkey` FOREIGN KEY (`residentId`) REFERENCES `User` (`id`) ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!40101 SET character_set_client = utf8 */;
CREATE TABLE `ServiceCategory` (
  `id` varchar(191) NOT NULL,
  `name` varchar(100) NOT NULL,
  `active` tinyint(1) NOT NULL DEFAULT 1,
  PRIMARY KEY (`id`),
  UNIQUE KEY `ServiceCategory_name_key` (`name`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!40101 SET character_set_client = utf8 */;
CREATE TABLE `ServiceRequest` (
  `id` varchar(191) NOT NULL,
  `residentId` varchar(191) NOT NULL,
  `societyId` varchar(191) NOT NULL,
  `categoryId` varchar(191) NOT NULL,
  `title` varchar(150) NOT NULL,
  `description` text NOT NULL,
  `preferredAt` datetime(3) DEFAULT NULL,
  `status` enum('MATCHING','QUOTES_RECEIVED','BOOKED','IN_PROGRESS','COMPLETED','CANCELLED') NOT NULL DEFAULT 'MATCHING',
  `createdAt` datetime(3) NOT NULL DEFAULT current_timestamp(3),
  PRIMARY KEY (`id`),
  KEY `ServiceRequest_societyId_status_createdAt_idx` (`societyId`,`status`,`createdAt`),
  KEY `ServiceRequest_residentId_createdAt_idx` (`residentId`,`createdAt`),
  KEY `ServiceRequest_categoryId_idx` (`categoryId`),
  CONSTRAINT `ServiceRequest_categoryId_fkey` FOREIGN KEY (`categoryId`) REFERENCES `ServiceCategory` (`id`) ON UPDATE CASCADE,
  CONSTRAINT `ServiceRequest_residentId_fkey` FOREIGN KEY (`residentId`) REFERENCES `User` (`id`) ON UPDATE CASCADE,
  CONSTRAINT `ServiceRequest_societyId_fkey` FOREIGN KEY (`societyId`) REFERENCES `Society` (`id`) ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!40101 SET character_set_client = utf8 */;
CREATE TABLE `Session` (
  `id` varchar(191) NOT NULL,
  `userId` varchar(191) NOT NULL,
  `expiresAt` datetime(3) NOT NULL,
  `createdAt` datetime(3) NOT NULL DEFAULT current_timestamp(3),
  PRIMARY KEY (`id`),
  KEY `Session_userId_idx` (`userId`),
  KEY `Session_expiresAt_idx` (`expiresAt`),
  CONSTRAINT `Session_userId_fkey` FOREIGN KEY (`userId`) REFERENCES `User` (`id`) ON DELETE CASCADE ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!40101 SET character_set_client = utf8 */;
CREATE TABLE `Society` (
  `id` varchar(191) NOT NULL,
  `name` varchar(150) NOT NULL,
  `address` varchar(255) NOT NULL,
  `active` tinyint(1) NOT NULL DEFAULT 1,
  `createdAt` datetime(3) NOT NULL DEFAULT current_timestamp(3),
  PRIMARY KEY (`id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!40101 SET character_set_client = utf8 */;
CREATE TABLE `SocietyMembership` (
  `id` varchar(191) NOT NULL,
  `userId` varchar(191) NOT NULL,
  `societyId` varchar(191) NOT NULL,
  `unitId` varchar(191) DEFAULT NULL,
  `approved` tinyint(1) NOT NULL DEFAULT 0,
  `status` enum('PENDING','APPROVED','REJECTED','SUSPENDED') NOT NULL DEFAULT 'PENDING',
  `reviewedById` varchar(191) DEFAULT NULL,
  `reviewedAt` datetime(3) DEFAULT NULL,
  `reviewReason` varchar(500) DEFAULT NULL,
  PRIMARY KEY (`id`),
  UNIQUE KEY `SocietyMembership_userId_societyId_key` (`userId`,`societyId`),
  KEY `SocietyMembership_societyId_idx` (`societyId`),
  KEY `SocietyMembership_unitId_fkey` (`unitId`),
  CONSTRAINT `SocietyMembership_societyId_fkey` FOREIGN KEY (`societyId`) REFERENCES `Society` (`id`) ON UPDATE CASCADE,
  CONSTRAINT `SocietyMembership_unitId_fkey` FOREIGN KEY (`unitId`) REFERENCES `Unit` (`id`) ON DELETE SET NULL ON UPDATE CASCADE,
  CONSTRAINT `SocietyMembership_userId_fkey` FOREIGN KEY (`userId`) REFERENCES `User` (`id`) ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!40101 SET character_set_client = utf8 */;
CREATE TABLE `Unit` (
  `id` varchar(191) NOT NULL,
  `societyId` varchar(191) NOT NULL,
  `label` varchar(80) NOT NULL,
  `blockId` varchar(191) DEFAULT NULL,
  `houseNumber` varchar(80) DEFAULT NULL,
  PRIMARY KEY (`id`),
  UNIQUE KEY `Unit_societyId_label_key` (`societyId`,`label`),
  UNIQUE KEY `Unit_blockId_houseNumber_key` (`blockId`,`houseNumber`),
  KEY `Unit_blockId_societyId_fkey` (`blockId`,`societyId`),
  CONSTRAINT `Unit_blockId_societyId_fkey` FOREIGN KEY (`blockId`, `societyId`) REFERENCES `Block` (`id`, `societyId`) ON UPDATE CASCADE,
  CONSTRAINT `Unit_societyId_fkey` FOREIGN KEY (`societyId`) REFERENCES `Society` (`id`) ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!40101 SET character_set_client = utf8 */;
CREATE TABLE `User` (
  `id` varchar(191) NOT NULL,
  `name` varchar(100) NOT NULL,
  `email` varchar(191) NOT NULL,
  `passwordHash` varchar(255) NOT NULL,
  `role` enum('SUPER_ADMIN','SOCIETY_ADMIN','RESIDENT','PROVIDER') NOT NULL,
  `active` tinyint(1) NOT NULL DEFAULT 1,
  `createdAt` datetime(3) NOT NULL DEFAULT current_timestamp(3),
  PRIMARY KEY (`id`),
  UNIQUE KEY `User_email_key` (`email`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!40101 SET character_set_client = utf8 */;
CREATE TABLE `UserImage` (
  `id` varchar(191) NOT NULL,
  `userId` varchar(191) NOT NULL,
  `kind` enum('PROFILE','CNIC') NOT NULL,
  `mimeType` varchar(100) NOT NULL,
  `sizeBytes` int(11) NOT NULL,
  `sha256` char(64) NOT NULL,
  `data` mediumblob NOT NULL,
  `createdAt` datetime(3) NOT NULL DEFAULT current_timestamp(3),
  `updatedAt` datetime(3) NOT NULL,
  PRIMARY KEY (`id`),
  UNIQUE KEY `UserImage_userId_kind_key` (`userId`,`kind`),
  CONSTRAINT `UserImage_userId_fkey` FOREIGN KEY (`userId`) REFERENCES `User` (`id`) ON DELETE CASCADE ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;
/*!40103 SET TIME_ZONE=@OLD_TIME_ZONE */;

/*!40101 SET SQL_MODE=@OLD_SQL_MODE */;
/*!40014 SET FOREIGN_KEY_CHECKS=@OLD_FOREIGN_KEY_CHECKS */;
/*!40014 SET UNIQUE_CHECKS=@OLD_UNIQUE_CHECKS */;
/*!40101 SET CHARACTER_SET_CLIENT=@OLD_CHARACTER_SET_CLIENT */;
/*!40101 SET CHARACTER_SET_RESULTS=@OLD_CHARACTER_SET_RESULTS */;
/*!40101 SET COLLATION_CONNECTION=@OLD_COLLATION_CONNECTION */;
/*!40111 SET SQL_NOTES=@OLD_SQL_NOTES */;



/*!40101 SET @OLD_CHARACTER_SET_CLIENT=@@CHARACTER_SET_CLIENT */;
/*!40101 SET @OLD_CHARACTER_SET_RESULTS=@@CHARACTER_SET_RESULTS */;
/*!40101 SET @OLD_COLLATION_CONNECTION=@@COLLATION_CONNECTION */;
/*!40101 SET NAMES utf8mb4 */;
/*!40103 SET @OLD_TIME_ZONE=@@TIME_ZONE */;
/*!40103 SET TIME_ZONE='+00:00' */;
/*!40014 SET @OLD_FOREIGN_KEY_CHECKS=@@FOREIGN_KEY_CHECKS, FOREIGN_KEY_CHECKS=0 */;
/*!40101 SET @OLD_SQL_MODE=@@SQL_MODE, SQL_MODE='NO_AUTO_VALUE_ON_ZERO' */;
/*!40111 SET @OLD_SQL_NOTES=@@SQL_NOTES, SQL_NOTES=0 */;

/*!40000 ALTER TABLE `_prisma_migrations` DISABLE KEYS */;
INSERT INTO `_prisma_migrations` VALUES ('4537aeb4-9cff-47f6-b4b4-a80c353ef229','c86bb691397930b9858cd5f506a5ba06fff1bf2687196ff770f4d4c0d462ce64','2026-10-22 08:31:02.032','202610160002_recovery',NULL,NULL,'2026-10-22 08:31:02.003',1);
INSERT INTO `_prisma_migrations` VALUES ('524ab9cf-c6e7-43b6-828d-456bf06e9fcd','4a14bd48a7f793b54f385cc384190465ffda8da0fee498d951b4ef425fbbe6b5','2026-10-23 05:52:59.010','202610230001_profile_images',NULL,NULL,'2026-10-23 05:52:58.928',1);
INSERT INTO `_prisma_migrations` VALUES ('57e51ac9-10ee-4358-8e19-75d243e14c91','cbc8e51f83b6d576ca4e8acdfdbf297d1873195a45a8a842b31557ca7d13b8ad','2026-10-22 13:07:57.199','202610220001_community_media',NULL,NULL,'2026-10-22 13:07:57.065',1);
INSERT INTO `_prisma_migrations` VALUES ('b65b74a1-0302-4cd6-92a2-97e133e585b4','60087176d1a3a1e400cc6839387400ad1e24104ea93f7e0034c506c58d2c95d8','2026-10-22 08:31:02.001','202610160001_initial',NULL,NULL,'2026-10-22 08:30:59.572',1);
/*!40000 ALTER TABLE `_prisma_migrations` ENABLE KEYS */;
/*!40103 SET TIME_ZONE=@OLD_TIME_ZONE */;

/*!40101 SET SQL_MODE=@OLD_SQL_MODE */;
/*!40014 SET FOREIGN_KEY_CHECKS=@OLD_FOREIGN_KEY_CHECKS */;
/*!40101 SET CHARACTER_SET_CLIENT=@OLD_CHARACTER_SET_CLIENT */;
/*!40101 SET CHARACTER_SET_RESULTS=@OLD_CHARACTER_SET_RESULTS */;
/*!40101 SET COLLATION_CONNECTION=@OLD_COLLATION_CONNECTION */;
/*!40111 SET SQL_NOTES=@OLD_SQL_NOTES */;

