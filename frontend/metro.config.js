const { getDefaultConfig } = require("expo/metro-config");
const { withNativeWind } = require("nativewind/metro");
const path = require("path");

const projectRoot = __dirname;
const workspaceRoot = path.resolve(projectRoot, "..");

const config = getDefaultConfig(projectRoot);

// Monorepo-style layout: frontend/ is the Expo app, backend/shared is imported.
config.watchFolders = [workspaceRoot];
config.resolver.nodeModulesPaths = [
  path.resolve(projectRoot, "node_modules"),
  path.resolve(workspaceRoot, "node_modules"),
];

// Resolve "@/..." -> frontend/... and "@shared/..." -> backend/shared/...
const defaultResolve = config.resolver.resolveRequest;
config.resolver.resolveRequest = (context, moduleName, platform) => {
  let target = moduleName;
  if (moduleName === "@" ) target = projectRoot;
  else if (moduleName.startsWith("@/")) target = path.join(projectRoot, moduleName.slice(2));
  else if (moduleName === "@shared") target = path.resolve(workspaceRoot, "backend", "shared");
  else if (moduleName.startsWith("@shared/")) target = path.resolve(workspaceRoot, "backend", "shared", moduleName.slice("@shared/".length));

  if (defaultResolve) return defaultResolve(context, target, platform);
  return context.resolveRequest(context, target, platform);
};

module.exports = withNativeWind(config, {
  input: "./global.css",
});
