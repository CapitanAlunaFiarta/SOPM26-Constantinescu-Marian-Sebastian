const path = require("path");
const { getDefaultConfig } = require("expo/metro-config");

const config = getDefaultConfig(__dirname);
// Aplicația folosește aceleași reguli și același program ca site-ul și serverul.
config.watchFolders = [
  path.resolve(__dirname, "../backend/supabase/functions/cinema-api"),
  path.resolve(__dirname, "../src/data")
];

module.exports = config;
