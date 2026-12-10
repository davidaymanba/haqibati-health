-- Separate database for integration tests.
CREATE DATABASE IF NOT EXISTS haqibati_test CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci;
GRANT ALL PRIVILEGES ON haqibati_test.* TO 'haqibati'@'%';
FLUSH PRIVILEGES;
