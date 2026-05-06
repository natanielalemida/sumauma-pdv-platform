const {getDefaultConfig, mergeConfig} = require('@react-native/metro-config');
const path = require('path');

const projectRoot = __dirname;
const workspaceRoot = path.resolve(projectRoot, '../..');
const sumaumaPosReactNative = 'C:/Users/Natan/Documents/sumauma-pos/packages/react-native';

/**
 * Metro configuration
 * https://reactnative.dev/docs/metro
 *
 * @type {import('metro-config').MetroConfig}
 */
const config = {
  watchFolders: [workspaceRoot, 'C:/Users/Natan/Documents/sumauma-pos'],
  resolver: {
    nodeModulesPaths: [
      path.resolve(projectRoot, 'node_modules'),
      path.resolve(workspaceRoot, 'node_modules'),
    ],
    extraNodeModules: {
      '@sumauma-pos/react-native': sumaumaPosReactNative,
      '@sumauma-pdv/shared-types': path.resolve(
        workspaceRoot,
        'packages/shared-types/src',
      ),
    },
  },
};

module.exports = mergeConfig(getDefaultConfig(__dirname), config);
