/** Jest — golden parity suite only (pure node; the ported core is plain JS).
    RN component tests come later via jest-expo in a separate project. */
module.exports = {
  testEnvironment: 'node',
  testMatch: ['<rootDir>/parity/**/*.test.js'],
  transform: {}, // core is plain CommonJS — no babel needed
};
