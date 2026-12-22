-- ایجاد جدول لاگ استعلام بیمه (MySQL 8 / MariaDB 10.4+)
CREATE TABLE `insurance_inquiry_logs` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `userId` VARCHAR(64) NULL,
    `username` VARCHAR(64) NULL,
    `role` VARCHAR(32) NULL,
    `insurer` VARCHAR(32) NOT NULL,
    `nationalId` VARCHAR(32) NOT NULL,
    `birthDate` VARCHAR(32) NULL,
    `ok` BOOLEAN NOT NULL,
    `eligible` BOOLEAN NULL,
    `source` VARCHAR(16) NULL,
    `message` TEXT NULL,
    `errorCode` VARCHAR(64) NULL,
    `errorMessage` TEXT NULL,

    INDEX `insurance_inquiry_logs_createdAt_idx`(`createdAt`),
    INDEX `insurance_inquiry_logs_nationalId_idx`(`nationalId`),
    INDEX `insurance_inquiry_logs_insurer_createdAt_idx`(`insurer`, `createdAt`),
    INDEX `insurance_inquiry_logs_username_createdAt_idx`(`username`, `createdAt`),
    INDEX `insurance_inquiry_logs_ok_createdAt_idx`(`ok`, `createdAt`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
