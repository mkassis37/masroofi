const path = require("node:path");
const { getDefaultConfig } = require("@react-native/metro-config");
const { withNativeWind } = require("nativewind/metro");

const config = withNativeWind(getDefaultConfig(__dirname), {
  input: "./global.css",
  forceWriteFileSystem: true,
});

const nativeWindResolveRequest = config.resolver.resolveRequest;
config.resolver.resolveRequest = (context, moduleName, platform) => {
  let resolvedName = moduleName;
  if (moduleName.startsWith("@/")) {
    resolvedName = path.resolve(__dirname, moduleName.slice(2));
  } else if (moduleName.startsWith("@shared/")) {
    resolvedName = path.resolve(__dirname, "shared", moduleName.slice("@shared/".length));
  }
  return nativeWindResolveRequest(context, resolvedName, platform);
};

module.exports = config;
