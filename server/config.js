require('dotenv').config();

const config = {
  port: parseInt(process.env.PORT, 10) || 3000,
  databaseUrl: process.env.DATABASE_URL || 'postgresql://postgres:postgres@localhost:5432/basket_scoreboard',
  databaseUrlTest: process.env.DATABASE_URL_TEST || 'postgresql://postgres:postgres@localhost:5432/basket_scoreboard_test',
  sessionSecret: process.env.SESSION_SECRET || 'kunci-rahasia-basket-scoreboard-2026',
  adminUser: process.env.ADMIN_USER || 'admin',
  adminPass: process.env.ADMIN_PASS || 'basket123',
  nodeEnv: process.env.NODE_ENV || 'development',
  isProduction: process.env.NODE_ENV === 'production'
};

module.exports = config;
