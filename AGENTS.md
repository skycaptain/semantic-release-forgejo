# Agent Guidelines for semantic-release-forgejo

## Commands

- **Install**: `bun install`
- **Lint**: `bun run lint` (runs all lefthook `pre-commit` checks: EditorConfig, Biome, actionlint, publint)
- **Preflight**: `bun run test:preflight` (checks Node.js engine compatibility via `ls-engines`)
- **Test**: `bun run test`
- **Coverage**: Tests include coverage reporting via c8

## Code Style

- **Node.js Version**: 26.13+ (matching `semantic-release` v26)
- **Package Manager**: Bun (`bun` / `bunx`)
- **Module type**: ES modules (`"type": "module"`)
- **Linting & Formatting**: Biome (`biome.json`: 2-space indent, 100-character line width)
- **Testing**: AVA test framework
- **Coverage**: c8 for code coverage

## Development Guidelines

- **Perform minimal changes**: Focus on the specific issue and make the smallest possible changes
- **Focus on reviewers**: Write clear, understandable code that is easy to review
- **Use semantic commits**: Follow conventional commit format (e.g., `feat:`, `fix:`, `docs:`, `test:`)
- **Run tests and linting before committing**: Always run `bun run test` and `bun run lint` before making commits

## Project Structure

- `lib/` - Core library modules
- `test/` - Test files (using AVA)
- `index.js` - Main entry point
- Configuration files support semantic-release conventions

## Testing Requirements

- All changes must maintain or improve test coverage
- Tests use `fetch-mock` for HTTP mocking
- Integration tests verify Forgejo API interactions
- Run `bun run test` to execute the full test suite

## Semantic Release Integration

This is a semantic-release plugin targeting `semantic-release` v26+, so changes should follow semantic versioning principles and conventional commit formats for automated releases.
