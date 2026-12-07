-- Etapa 1: Criação do banco de dados do sistema de controle de estoque (Keener)
-- SGBD: MySQL 8.4 LTS | Engine: InnoDB | Charset: utf8mb4 | Collation: utf8mb4_0900_ai_ci | Fuso: UTC

SET NAMES utf8mb4 COLLATE utf8mb4_0900_ai_ci;
SET SESSION time_zone = '+00:00';
SET SESSION default_storage_engine = InnoDB;

CREATE DATABASE IF NOT EXISTS `inventory_management`
  CHARACTER SET utf8mb4
  COLLATE utf8mb4_0900_ai_ci;

USE `inventory_management`;

SELECT
  SCHEMA_NAME AS banco_de_dados,
  DEFAULT_CHARACTER_SET_NAME AS charset_padrao,
  DEFAULT_COLLATION_NAME AS collation_padrao,
  @@global.time_zone AS timezone_global,
  @@session.time_zone AS timezone_sessao,
  @@default_storage_engine AS engine_padrao
FROM information_schema.SCHEMATA
WHERE SCHEMA_NAME = 'inventory_management';
