// Jest manual mock (https://jestjs.io/docs/manual-mocks) for a node_modules
// package — a file at __mocks__/<module-path>.js adjacent to node_modules
// is applied automatically to EVERY test file, no jest.mock() call needed
// per file, unlike a user-module mock. Re-exports the library's own
// official in-memory mock rather than redefining one.
module.exports = require('@react-native-async-storage/async-storage/jest/async-storage-mock')
