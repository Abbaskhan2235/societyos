-- Additive migration. Existing accounts, units and workflow records are retained.
CREATE TABLE `Block` (
 `id` VARCHAR(191) NOT NULL,
 `societyId` VARCHAR(191) NOT NULL,
 `name` VARCHAR(80) NOT NULL,
 `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
 UNIQUE INDEX `Block_societyId_name_key` (`societyId`, `name`),
 UNIQUE INDEX `Block_id_societyId_key` (`id`, `societyId`),
 PRIMARY KEY (`id`),
 CONSTRAINT `Block_societyId_fkey` FOREIGN KEY (`societyId`) REFERENCES `Society` (`id`) ON DELETE RESTRICT ON UPDATE CASCADE
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
ALTER TABLE `Unit`
 ADD COLUMN `blockId` VARCHAR(191) NULL,
 ADD COLUMN `houseNumber` VARCHAR(80) NULL,
 ADD UNIQUE INDEX `Unit_blockId_houseNumber_key` (`blockId`, `houseNumber`),
 ADD CONSTRAINT `Unit_blockId_societyId_fkey` FOREIGN KEY (`blockId`, `societyId`) REFERENCES `Block` (`id`, `societyId`) ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE `SocietyMembership`
 MODIFY COLUMN `approved` BOOLEAN NOT NULL DEFAULT false,
 ADD COLUMN `status` ENUM('PENDING','APPROVED','REJECTED','SUSPENDED') NOT NULL DEFAULT 'PENDING',
 ADD COLUMN `reviewedById` VARCHAR(191) NULL,
 ADD COLUMN `reviewedAt` DATETIME(3) NULL,
 ADD COLUMN `reviewReason` VARCHAR(500) NULL;
UPDATE `SocietyMembership` SET `status` = IF(`approved`, 'APPROVED', 'SUSPENDED');
CREATE TABLE `MediaAsset` (
 `id` VARCHAR(191) NOT NULL,
 `ownerId` VARCHAR(191) NOT NULL,
 `societyId` VARCHAR(191) NOT NULL,
 `requestId` VARCHAR(191) NULL,
 `providerId` VARCHAR(191) NULL,
 `kind` ENUM('REQUEST_ATTACHMENT','VERIFICATION_DOCUMENT') NOT NULL,
 `originalName` VARCHAR(150) NOT NULL,
 `mimeType` VARCHAR(100) NOT NULL,
 `sizeBytes` INTEGER NOT NULL,
 `storageKey` VARCHAR(100) NOT NULL,
 `sha256` CHAR(64) NOT NULL,
 `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
 UNIQUE INDEX `MediaAsset_storageKey_key` (`storageKey`),
 INDEX `MediaAsset_requestId_idx` (`requestId`),
 INDEX `MediaAsset_providerId_societyId_idx` (`providerId`, `societyId`),
 INDEX `MediaAsset_ownerId_idx` (`ownerId`),
 PRIMARY KEY (`id`),
 CONSTRAINT `MediaAsset_ownerId_fkey` FOREIGN KEY (`ownerId`) REFERENCES `User` (`id`) ON DELETE RESTRICT ON UPDATE CASCADE,
 CONSTRAINT `MediaAsset_societyId_fkey` FOREIGN KEY (`societyId`) REFERENCES `Society` (`id`) ON DELETE RESTRICT ON UPDATE CASCADE,
 CONSTRAINT `MediaAsset_requestId_fkey` FOREIGN KEY (`requestId`) REFERENCES `ServiceRequest` (`id`) ON DELETE SET NULL ON UPDATE CASCADE,
 CONSTRAINT `MediaAsset_providerId_fkey` FOREIGN KEY (`providerId`) REFERENCES `ProviderProfile` (`id`) ON DELETE SET NULL ON UPDATE CASCADE
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
